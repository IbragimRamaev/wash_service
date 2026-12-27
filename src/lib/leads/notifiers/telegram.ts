import { escapeHtml, leadRows } from '../message.ts';
import { PermanentDeliveryError, type Lead, type LeadNotifier } from '../types.ts';

export interface TelegramOptions {
  token: string;
  chatId: string;
  apiBase?: string;
  fetch?: typeof fetch;
}

export class TelegramNotifier implements LeadNotifier {
  readonly channel = 'telegram';
  readonly #options: TelegramOptions;

  constructor(options: TelegramOptions) {
    this.#options = options;
  }

  async send(lead: Lead, signal: AbortSignal): Promise<void> {
    const { token, chatId, apiBase = 'https://api.telegram.org' } = this.#options;
    const request = this.#options.fetch ?? fetch;
    const text = [
      '<b>Новая заявка</b>',
      ...leadRows(lead).map(([label, value]) => `${escapeHtml(label)}: ${escapeHtml(value)}`),
    ].join('\n');
    const response = await request(`${apiBase}/bot${token}/sendMessage`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        chat_id: chatId,
        text,
        parse_mode: 'HTML',
        link_preview_options: { is_disabled: true },
      }),
      signal,
    });
    const body: unknown = await response.json().catch(() => null);
    const confirmed =
      typeof body === 'object' && body !== null && 'ok' in body && body.ok === true;
    if (response.ok && confirmed) return;
    // Текст ответа не включаем: он может содержать данные заявки.
    const message = `telegram_http_${response.status}`;
    const permanent = response.status >= 400 && response.status < 500 && response.status !== 429;
    throw permanent ? new PermanentDeliveryError(message) : new Error(message);
  }
}
