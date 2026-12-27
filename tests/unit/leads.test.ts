import { describe, expect, it, vi } from 'vitest';
import { deliverLead } from '@/lib/leads/deliver.ts';
import { createLeadDeps, createNotifiers } from '@/lib/leads/deps.ts';
import { handleLead, MAX_BODY_BYTES, type LeadDeps } from '@/lib/leads/handler.ts';
import { ConsoleNotifier } from '@/lib/leads/notifiers/console.ts';
import { EmailNotifier } from '@/lib/leads/notifiers/email.ts';
import { TelegramNotifier } from '@/lib/leads/notifiers/telegram.ts';
import { MemoryIdempotencyStore, MemoryRateLimiter } from '@/lib/leads/stores.ts';
import { createTurnstileVerifier } from '@/lib/leads/turnstile.ts';
import { PermanentDeliveryError, type Lead, type LeadNotifier } from '@/lib/leads/types.ts';

const lead: Lead = {
  id: 'lead-1',
  phone: '+996700123456',
  name: 'Айгүл <b>',
  issue: 'techet',
  comment: 'Течёт & шумит',
  receivedAt: new Date('2026-12-27T06:00:00Z'),
  lang: 'ky',
  page: '/ky/techet/',
  attribution: { utm_source: 'google', gclid: 'abc' },
};

const channel = (name: string, send: LeadNotifier['send']) => ({
  channel: name,
  send: vi.fn(send),
});
const ok = () => Promise.resolve();
const fail = () => Promise.reject(new Error('boom'));
const fast = { sleep: ok, backoffMs: 0 };

describe('deliverLead', () => {
  it('не трогает резервный канал, если основной принял заявку', async () => {
    const main = channel('main', ok);
    const backup = channel('backup', ok);
    expect(await deliverLead(lead, [main, backup], vi.fn(), fast)).toBe('main');
    expect(backup.send).not.toHaveBeenCalled();
  });

  it('повторяет попытку после временной ошибки', async () => {
    const main = channel('main', ok);
    main.send.mockRejectedValueOnce(new Error('boom'));
    expect(await deliverLead(lead, [main], vi.fn(), fast)).toBe('main');
    expect(main.send).toHaveBeenCalledTimes(2);
  });

  it('ограничивает повторы и переходит к резервному каналу', async () => {
    const main = channel('main', fail);
    const backup = channel('backup', ok);
    expect(await deliverLead(lead, [main, backup], vi.fn(), fast)).toBe('backup');
    expect(main.send).toHaveBeenCalledTimes(2);
  });

  it('не повторяет постоянную ошибку', async () => {
    const main = channel('main', () => Promise.reject(new PermanentDeliveryError('401')));
    expect(await deliverLead(lead, [main], vi.fn(), fast)).toBeNull();
    expect(main.send).toHaveBeenCalledTimes(1);
  });

  it('прерывает зависший канал по таймауту', async () => {
    let aborted = false;
    const hanging = channel('main', (_lead, signal) => {
      signal.addEventListener('abort', () => (aborted = true));
      return new Promise(() => undefined);
    });
    const options = { ...fast, attempts: 1, timeoutMs: 10 };
    expect(await deliverLead(lead, [hanging], vi.fn(), options)).toBeNull();
    expect(aborted).toBe(true);
  });
});

describe('каналы', () => {
  const reply = (status: number, body: unknown) =>
    vi.fn<typeof fetch>(() => Promise.resolve(Response.json(body, { status })));
  const telegram = (request: typeof fetch) =>
    new TelegramNotifier({ token: 'T', chatId: '42', fetch: request });
  const signal = new AbortController().signal;

  it('Telegram получает экранированное сообщение', async () => {
    const request = reply(200, { ok: true });
    await telegram(request).send(lead, signal);
    const [url, init] = request.mock.calls[0] ?? [];
    expect(url).toBe('https://api.telegram.org/botT/sendMessage');
    const body = init?.body;
    expect(body).toContain('Айгүл &lt;b&gt;');
    expect(body).toContain('Течёт &amp; шумит');
    expect(body).toContain('utm_source: google');
    expect(body).toContain('27.12.2026, 12:00');
  });

  it('Telegram различает временные и постоянные ошибки', async () => {
    const denied = telegram(reply(401, { ok: false })).send(lead, signal);
    await expect(denied).rejects.toBeInstanceOf(PermanentDeliveryError);
    const limited = telegram(reply(429, { ok: false })).send(lead, signal);
    await expect(limited).rejects.not.toBeInstanceOf(PermanentDeliveryError);
    await expect(telegram(reply(200, { ok: false })).send(lead, signal)).rejects.toThrow();
  });

  it('email считается доставленным, только если сервер принял адресата', async () => {
    const sendMail = vi.fn(() => Promise.resolve({ accepted: ['a@b.kg'] as unknown[] }));
    const email = new EmailNotifier({ transport: { sendMail }, from: 'x@b.kg', to: 'a@b.kg' });
    await email.send(lead);
    expect(sendMail).toHaveBeenCalledWith(
      expect.objectContaining({ to: 'a@b.kg', messageId: '<lead-1@lead>' }),
    );
    sendMail.mockResolvedValueOnce({ accepted: [] });
    await expect(email.send(lead)).rejects.toThrow('email_not_accepted');
  });

  it('консольный канал скрывает личные данные', async () => {
    const log = vi.fn();
    await new ConsoleNotifier(log).send(lead);
    expect(JSON.stringify(log.mock.calls)).not.toMatch(/700123|Айгүл|шумит/);
  });

  it('консольный канал включается только в разработке', () => {
    const none = () => undefined;
    expect(createNotifiers(none, true, vi.fn()).map((n) => n.channel)).toEqual(['console']);
    expect(createNotifiers(none, false, vi.fn())).toEqual([]);
  });

  it('порядок каналов: Telegram, затем email', () => {
    const env: Record<string, string> = {
      TELEGRAM_BOT_TOKEN: 'T',
      TELEGRAM_CHAT_ID: '1',
      SMTP_URL: 'smtp://localhost:1025',
      LEAD_EMAIL_FROM: 'a@b.kg',
      LEAD_EMAIL_TO: 'c@b.kg',
    };
    const deps = createLeadDeps((name) => env[name], false);
    expect(deps.notifiers.map((n) => n.channel)).toEqual(['telegram', 'email']);
    expect(deps.verifyTurnstile).toBeUndefined();
  });
});

describe('хранилища', () => {
  it('rate limit считает по ключу и сбрасывается со временем', async () => {
    let now = 0;
    const limiter = new MemoryRateLimiter(2, 1000, () => now);
    expect(await limiter.allow('a')).toBe(true);
    expect(await limiter.allow('a')).toBe(true);
    expect(await limiter.allow('a')).toBe(false);
    expect(await limiter.allow('b')).toBe(true);
    now = 1001;
    expect(await limiter.allow('a')).toBe(true);
  });

  it('идемпотентность: параллельные вызовы выполняют работу один раз', async () => {
    const store = new MemoryIdempotencyStore(1000);
    const work = vi.fn(() => Promise.resolve('id'));
    expect(await Promise.all([store.once('k', work), store.once('k', work)])).toEqual(['id', 'id']);
    expect(work).toHaveBeenCalledTimes(1);
  });

  it('идемпотентность: неудача не запоминается, запись устаревает', async () => {
    let now = 0;
    const store = new MemoryIdempotencyStore(1000, () => now);
    expect(await store.once('k', () => Promise.resolve(null))).toBeNull();
    expect(await store.once('k', () => Promise.resolve('1'))).toBe('1');
    now = 1001;
    expect(await store.once('k', () => Promise.resolve('2'))).toBe('2');
  });
});

describe('handleLead', () => {
  const setup = (overrides: Partial<LeadDeps> = {}) => {
    const notifier = channel('main', ok);
    const deps: LeadDeps = {
      notifiers: [notifier],
      rateLimiter: new MemoryRateLimiter(3, 60_000),
      idempotency: new MemoryIdempotencyStore(60_000),
      allowedOrigins: ['https://example.kg'],
      log: vi.fn(),
      delivery: fast,
      ...overrides,
    };
    return { deps, notifier };
  };
  const json = (body: unknown, headers: Record<string, string> = {}) =>
    new Request('http://localhost/api/lead', {
      method: 'POST',
      headers: { 'content-type': 'application/json', origin: 'https://example.kg', ...headers },
      body: typeof body === 'string' ? body : JSON.stringify(body),
    });
  const form = (fields: Record<string, string>, headers: Record<string, string> = {}) =>
    new Request('http://localhost/api/lead', {
      method: 'POST',
      headers: { origin: 'https://example.kg', ...headers },
      body: new URLSearchParams(fields),
    });
  const valid = { phone: '0700 123 456', elapsed: '5000', key: 'k'.repeat(20) };

  it('принимает заявку и передаёт контекст', async () => {
    const { deps, notifier } = setup();
    const response = await handleLead(
      json({ ...valid, lang: 'ky', page: '/ky/techet/', gclid: 'abc', utm_source: 'google' }),
      '1.1.1.1',
      deps,
    );
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ ok: true });
    expect(notifier.send.mock.calls[0]?.[0]).toMatchObject({
      phone: '+996700123456',
      lang: 'ky',
      page: '/ky/techet/',
      attribution: { gclid: 'abc', utm_source: 'google' },
    });
  });

  it('не подтверждает заявку, если все каналы отказали, и позволяет повторить', async () => {
    const notifier = channel('main', fail);
    const { deps } = setup({ notifiers: [notifier] });
    const response = await handleLead(json(valid), '1.1.1.1', deps);
    expect(response.status).toBe(502);
    expect(await response.json()).toEqual({ ok: false, error: 'delivery' });
    notifier.send.mockImplementation(ok);
    expect((await handleLead(json(valid), '1.1.1.1', deps)).status).toBe(200);
  });

  it('не создаёт дублей: ни по ключу, ни по содержимому без ключа', async () => {
    const { deps, notifier } = setup();
    await Promise.all([1, 2].map(() => handleLead(json(valid), '1.1.1.1', deps)));
    expect(notifier.send).toHaveBeenCalledTimes(1);
    const noKey = { phone: '0555 123 456' };
    await handleLead(form(noKey), '1.1.1.1', deps);
    await handleLead(form(noKey), '1.1.1.1', deps);
    expect(notifier.send).toHaveBeenCalledTimes(2);
  });

  it('исправленная заявка с тем же ключом доставляется заново', async () => {
    const { deps, notifier } = setup();
    await handleLead(json(valid), '1.1.1.1', deps);
    await handleLead(json({ ...valid, phone: '0555 000 111' }), '1.1.1.1', deps);
    expect(notifier.send.mock.calls.map(([sent]) => sent.phone)).toEqual([
      '+996700123456',
      '+996555000111',
    ]);
  });

  it.each([
    ['ловушка', { ...valid, website: 'spam' }, 400, 'rejected'],
    ['слишком быстро', { ...valid, elapsed: '100' }, 400, 'too_fast'],
    ['время подделано', { ...valid, elapsed: 'x' }, 400, 'too_fast'],
    ['неверный JSON', '{', 400, 'bad_request'],
    ['массив вместо объекта', [], 400, 'bad_request'],
    ['неверный телефон', { ...valid, phone: '1' }, 422, 'validation'],
  ])('отклоняет: %s', async (_name, body, status, error) => {
    const { deps, notifier } = setup();
    const response = await handleLead(json(body), '1.1.1.1', deps);
    expect(response.status).toBe(status);
    expect(await response.json()).toMatchObject({ ok: false, error });
    expect(notifier.send).not.toHaveBeenCalled();
  });

  it('проверяет Origin', async () => {
    const { deps } = setup();
    const evil = await handleLead(json(valid, { origin: 'https://evil.kg' }), '1.1.1.1', deps);
    expect(evil.status).toBe(403);
    const opaque = await handleLead(json(valid, { origin: 'null' }), '1.1.1.1', deps);
    expect(opaque.status).toBe(403);
    const sameHost = json(valid, { origin: 'https://preview.kg', host: 'preview.kg' });
    expect((await handleLead(sameHost, '1.1.1.1', deps)).status).toBe(200);
  });

  it('ограничивает размер тела', async () => {
    const { deps } = setup();
    const response = await handleLead(
      json({ ...valid, comment: 'x'.repeat(MAX_BODY_BYTES) }),
      '1.1.1.1',
      deps,
    );
    expect(response.status).toBe(413);
  });

  it('ограничивает частоту по IP', async () => {
    const { deps } = setup();
    const statuses: number[] = [];
    for (let i = 0; i < 4; i++) {
      const request = json({ ...valid, key: `key-number-${i}-abcdef` });
      statuses.push((await handleLead(request, '1.1.1.1', deps)).status);
    }
    expect(statuses).toEqual([200, 200, 200, 429]);
  });

  it('проверяет Turnstile, когда он включён', async () => {
    const verifyTurnstile = vi.fn((token: string) => Promise.resolve(token === 'good'));
    const { deps } = setup({ verifyTurnstile });
    expect((await handleLead(json(valid), '1.1.1.1', deps)).status).toBe(400);
    const good = json({ ...valid, 'cf-turnstile-response': 'good' });
    expect((await handleLead(good, '1.1.1.1', deps)).status).toBe(200);
  });

  it('без JavaScript: перенаправляет на «Спасибо» и берёт метки из Referer', async () => {
    const { deps, notifier } = setup();
    const response = await handleLead(
      form(
        { phone: '0700123456', lang: 'ky' },
        { referer: 'https://example.kg/ky/lp/remont/?gclid=xyz&utm_source=google' },
      ),
      '1.1.1.1',
      deps,
    );
    expect(response.status).toBe(303);
    expect(response.headers.get('location')).toBe('/ky/spasibo/');
    expect(notifier.send.mock.calls[0]?.[0].attribution).toEqual({
      gclid: 'xyz',
      utm_source: 'google',
    });
  });

  it('без JavaScript: возвращает форму с введёнными данными и экранирует их', async () => {
    const { deps } = setup();
    const response = await handleLead(
      form(
        { phone: '12', name: '"><script>alert(1)</script>', issue: 'techet' },
        { referer: 'https://example.kg/techet/?gclid=xyz' },
      ),
      '1.1.1.1',
      deps,
    );
    const html = await response.text();
    expect(response.status).toBe(422);
    expect(html).not.toContain('<script>');
    expect(html).toContain('value="12"');
    expect(html).toContain('name="gclid" value="xyz"');
    expect(html).toContain('value="techet" selected');
    expect(html).toContain('aria-invalid="true"');
  });

  it('не пишет личные данные в журнал', async () => {
    const log = vi.fn();
    const { deps } = setup({ log, notifiers: [channel('main', fail)] });
    await handleLead(json({ ...valid, name: 'Айгүл', comment: 'секрет' }), '1.1.1.1', deps);
    await handleLead(json({ ...valid, phone: '0700123' }), '1.1.1.1', deps);
    expect(log).toHaveBeenCalled();
    expect(JSON.stringify(log.mock.calls)).not.toMatch(/700|Айгүл|секрет/);
  });
});

describe('Turnstile', () => {
  it('верит только явному успеху, но не теряет заявки при сбое Cloudflare', async () => {
    const verify = (body: unknown) =>
      createTurnstileVerifier('s', () => Promise.resolve(Response.json(body)));
    expect(await verify({ success: true })('t', 'ip')).toBe(true);
    expect(await verify({ success: false })('t', 'ip')).toBe(false);
    expect(await verify({ success: true })('', 'ip')).toBe(false);
    const down = createTurnstileVerifier('s', () => Promise.reject(new Error('down')));
    expect(await down('t', 'ip')).toBe(true);
  });
});
