import { createHash, randomUUID } from 'node:crypto';
import { deliverLead, type DeliveryOptions } from './deliver.ts';
import { renderFallbackPage } from './fallback-page.ts';
import { attributionKeys, type Attribution } from './attribution-keys.ts';
import {
  HONEYPOT_FIELD,
  MIN_FILL_MS,
  validateLead,
  type LeadErrorCode,
  type LeadResponse,
} from './schema.ts';
import type { IdempotencyStore, RateLimiter } from './stores.ts';
import type { TurnstileVerifier } from './turnstile.ts';
import type { Lead, LeadNotifier, Log } from './types.ts';

export interface LeadDeps {
  notifiers: readonly LeadNotifier[];
  rateLimiter: RateLimiter;
  idempotency: IdempotencyStore;
  allowedOrigins: readonly string[];
  log: Log;
  verifyTurnstile?: TurnstileVerifier;
  delivery?: DeliveryOptions;
}

export const MAX_BODY_BYTES = 10 * 1024;

const statusByError: Record<LeadErrorCode, number> = {
  bad_request: 400,
  rejected: 400,
  too_fast: 400,
  forbidden: 403,
  too_large: 413,
  validation: 422,
  rate_limited: 429,
  delivery: 502,
};

async function readBody(request: Request): Promise<string | null> {
  if (Number(request.headers.get('content-length')) > MAX_BODY_BYTES) return null;
  if (!request.body) return '';
  const chunks: Uint8Array[] = [];
  let size = 0;
  for await (const chunk of request.body) {
    size += chunk.byteLength;
    if (size > MAX_BODY_BYTES) return null;
    chunks.push(chunk);
  }
  return Buffer.concat(chunks).toString('utf8');
}

/** Оставляет только строковые поля: остальное форма не отправляет. */
function parseBody(body: string, isJson: boolean): Record<string, string> | null {
  if (!isJson) return Object.fromEntries(new URLSearchParams(body));
  try {
    const parsed: unknown = JSON.parse(body);
    if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) return null;
    return Object.fromEntries(
      Object.entries(parsed).filter(
        (entry): entry is [string, string] => typeof entry[1] === 'string',
      ),
    );
  } catch {
    return null;
  }
}

function isAllowedOrigin(request: Request, allowed: readonly string[]): boolean {
  const origin = request.headers.get('origin');
  if (!origin || !URL.canParse(origin)) return false;
  return allowed.includes(origin) || new URL(origin).host === request.headers.get('host');
}

/** Без JavaScript рекламные метки берём из адреса страницы, с которой отправлена форма. */
function readAttribution(fields: Record<string, string>, referer: string | null): Attribution {
  const query = referer && URL.canParse(referer) ? new URL(referer).searchParams : null;
  const attribution: Attribution = {};
  for (const key of attributionKeys) {
    const value = fields[key] ?? query?.get(key);
    if (value) attribution[key] = value.slice(0, 200);
  }
  return attribution;
}

/** Внутренний путь без параметров: он попадает в сообщение мастеру. */
const readPage = (value: string | undefined): string =>
  value && /^\/[a-z0-9/-]{0,100}$/.test(value) ? value : '/';

export async function handleLead(
  request: Request,
  clientIp: string,
  deps: LeadDeps,
): Promise<Response> {
  const isJson = (request.headers.get('content-type') ?? '').startsWith('application/json');
  let fields: Record<string, string> = {};

  const respond = (result: LeadResponse): Response => {
    const status = result.ok ? 200 : statusByError[result.error];
    if (!result.ok) deps.log('lead_rejected', { error: result.error });
    if (isJson) {
      return Response.json(result, { status, headers: { 'cache-control': 'no-store' } });
    }
    const lang = fields['lang'] === 'ky' ? 'ky' : 'ru';
    if (result.ok) {
      const location = lang === 'ky' ? '/ky/spasibo/' : '/spasibo/';
      return new Response(null, { status: 303, headers: { location } });
    }
    return new Response(renderFallbackPage({ lang, fields, result }), {
      status,
      headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' },
    });
  };
  const fail = (error: LeadErrorCode) => respond({ ok: false, error });

  if (!isAllowedOrigin(request, deps.allowedOrigins)) return fail('forbidden');

  const body = await readBody(request);
  if (body === null) return fail('too_large');
  const parsed = parseBody(body, isJson);
  if (!parsed) return fail('bad_request');
  // Метки из Referer возвращаются в форму, иначе они потеряются при повторной отправке.
  fields = { ...parsed, ...readAttribution(parsed, request.headers.get('referer')) };

  if (fields[HONEYPOT_FIELD]) return fail('rejected');
  // Без JavaScript время заполнения неизвестно, тогда работают остальные проверки.
  if (fields['elapsed'] !== undefined && !(Number(fields['elapsed']) >= MIN_FILL_MS)) {
    return fail('too_fast');
  }

  const validation = validateLead(fields);
  if (!validation.ok) {
    return respond({ ok: false, error: 'validation', fields: validation.errors });
  }

  const fingerprint = createHash('sha256').update(JSON.stringify(validation.data)).digest('hex');
  const clientKey = fields['key'];
  // Содержимое входит в ключ: исправленная заявка с той же страницы считается новой.
  const key = `${clientKey?.slice(0, 64) ?? ''}:${fingerprint}`;

  let refusal: LeadErrorCode = 'delivery';
  const id = await deps.idempotency.once(key, async () => {
    if (!(await deps.rateLimiter.allow(clientIp))) {
      refusal = 'rate_limited';
      return null;
    }
    if (
      deps.verifyTurnstile &&
      !(await deps.verifyTurnstile(fields['cf-turnstile-response'] ?? '', clientIp))
    ) {
      refusal = 'rejected';
      return null;
    }
    const lead: Lead = {
      ...validation.data,
      id: randomUUID(),
      receivedAt: new Date(),
      lang: fields['lang'] === 'ky' ? 'ky' : 'ru',
      page: readPage(fields['page']),
      attribution: readAttribution(fields, null),
    };
    const channel = await deliverLead(lead, deps.notifiers, deps.log, deps.delivery);
    return channel ? lead.id : null;
  });

  return id ? respond({ ok: true, id }) : fail(refusal);
}
