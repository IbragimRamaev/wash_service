import { readAttribution } from '@/lib/analytics/attribution.ts';
import { pageParams, rememberSuccess, track } from '@/lib/analytics/events.ts';
import { formatPhone, normalizePhone } from '@/lib/leads/phone.ts';
import type { FieldErrors, LeadErrorCode, LeadResponse } from '@/lib/leads/schema.ts';
import { session } from './storage.ts';

const REQUEST_TIMEOUT_MS = 25_000;
const PLACE = 'lead_form';

declare global {
  interface Window {
    turnstile?: { render(target: HTMLElement, options: { sitekey: string }): void; reset(): void };
  }
}

function loadTurnstile(form: HTMLFormElement): void {
  const target = form.querySelector<HTMLElement>('[data-turnstile]');
  const sitekey = target?.dataset['turnstile'];
  if (!target || !sitekey) return;
  const script = document.createElement('script');
  script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
  script.onload = () => window.turnstile?.render(target, { sitekey });
  document.head.append(script);
}

async function send(url: string, payload: Record<string, string>): Promise<LeadResponse> {
  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
    return (await response.json()) as LeadResponse;
  } catch {
    return { ok: false, error: 'delivery' };
  }
}

export function initLeadForm(): void {
  const form = document.querySelector<HTMLFormElement>('[data-lead-form]');
  const button = form?.querySelector<HTMLButtonElement>('button[type="submit"]');
  const alertBox = form?.querySelector<HTMLElement>('[data-form-error]');
  const alertText = form?.querySelector<HTMLElement>('[data-form-error-text]');
  const phone = form?.querySelector<HTMLInputElement>('[name="phone"]');
  if (!form || !button || !alertBox || !alertText || !phone) return;

  const messages = JSON.parse(form.dataset['messages'] ?? '{}') as Record<string, string>;
  const buttonLabel = button.textContent;
  const loadedAt = performance.now();
  // Один ключ на одну заявку: повторное нажатие и повтор после обрыва сети не создадут дубль.
  const key = Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) =>
    byte.toString(16).padStart(2, '0'),
  ).join('');
  let busy = false;
  let started = false;

  form.noValidate = true;

  const showFieldErrors = (errors: FieldErrors) => {
    let first: HTMLElement | null = null;
    for (const output of form.querySelectorAll<HTMLElement>('[data-error-for]')) {
      const name = output.dataset['errorFor'] ?? '';
      const code = Object.entries(errors).find(([field]) => field === name)?.[1];
      const input = form.elements.namedItem(name);
      output.textContent = code ? (messages[code] ?? '') : '';
      if (!(input instanceof HTMLElement)) continue;
      if (code) {
        input.setAttribute('aria-invalid', 'true');
        first ??= input;
      } else input.removeAttribute('aria-invalid');
    }
    return first;
  };

  const showError = (error: LeadErrorCode, fields: FieldErrors = {}) => {
    const first = showFieldErrors(fields);
    alertText.textContent = messages[error] ?? '';
    alertBox.hidden = false;
    (first ?? alertBox).focus();
    track('lead_error', { ...pageParams(PLACE), error_code: error });
  };

  form.addEventListener('focusin', () => {
    if (started) return;
    started = true;
    track('form_start', pageParams(PLACE));
    loadTurnstile(form);
  });

  // Номер приводим к общему виду после ввода, чтобы не мешать вставке и автозаполнению.
  phone.addEventListener('blur', () => {
    const normalized = normalizePhone(phone.value);
    if (normalized) phone.value = formatPhone(normalized);
  });

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    if (busy) return;
    busy = true;
    void submit().finally(() => {
      busy = false;
      button.removeAttribute('aria-disabled');
      button.textContent = buttonLabel;
    });
  });

  async function submit(): Promise<void> {
    if (!form || !button || !alertBox) return;
    alertBox.hidden = true;
    button.setAttribute('aria-disabled', 'true');
    button.textContent = messages['sending'] ?? buttonLabel;

    // Схема нужна только при отправке, поэтому не утяжеляет загрузку страницы.
    const { MIN_FILL_MS, validateLead } = await import('@/lib/leads/schema.ts');
    const fields: Record<string, string> = {};
    for (const [name, value] of new FormData(form)) {
      if (typeof value === 'string') fields[name] = value;
    }
    const validation = validateLead(fields);
    if (!validation.ok) {
      showError('validation', validation.errors);
      return;
    }
    showFieldErrors({});

    const wait = MIN_FILL_MS - (performance.now() - loadedAt);
    if (wait > 0) await new Promise((resolve) => setTimeout(resolve, wait + 50));

    const result = await send(form.action, {
      ...fields,
      ...readAttribution(session, location.search),
      key,
      elapsed: String(Math.round(performance.now() - loadedAt)),
    });
    if (!result.ok) {
      window.turnstile?.reset();
      showError(result.error, result.fields);
      return;
    }
    rememberSuccess(session, pageParams(PLACE));
    location.assign(form.dataset['thanks'] ?? '/spasibo/');
    // Пока открывается «Спасибо», форма остаётся занятой.
    await new Promise((resolve) => setTimeout(resolve, 10_000));
  }
}
