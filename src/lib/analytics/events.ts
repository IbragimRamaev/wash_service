import type { Store } from './storage.ts';

export type EventName =
  'call_click' | 'whatsapp_click' | 'telegram_click' | 'form_start' | 'lead_success' | 'lead_error';

export interface EventParams {
  page_language: string;
  page_type: string;
  placement: string;
  error_code?: string;
}

declare global {
  interface Window {
    dataLayer?: unknown[];
  }
}

/** Отправляет событие. Набор параметров закрыт типом, персональным данным здесь нет места. */
export function track(event: EventName, params: EventParams): void {
  window.dataLayer ??= [];
  window.dataLayer.push({ event, ...params });
}

export const pageParams = (placement: string): EventParams => ({
  page_language: document.documentElement.lang,
  page_type: document.body.dataset['pageType'] ?? 'unknown',
  placement,
});

const isTrackable = (
  name: string | undefined,
): name is 'call_click' | 'whatsapp_click' | 'telegram_click' =>
  name === 'call_click' || name === 'whatsapp_click' || name === 'telegram_click';

export function trackLink(link: HTMLElement): void {
  const name = link.dataset['track'];
  if (isTrackable(name)) track(name, pageParams(link.dataset['place'] ?? 'unknown'));
}

const SUCCESS_KEY = 'lead_success';

/** Запоминает успешную заявку, чтобы страница «Спасибо» отправила событие ровно один раз. */
export function rememberSuccess(store: Store, params: EventParams): void {
  store.setItem(SUCCESS_KEY, JSON.stringify(params));
}

export function takeSuccess(store: Store): EventParams | null {
  const saved = store.getItem(SUCCESS_KEY);
  store.removeItem(SUCCESS_KEY);
  if (!saved) return null;
  const parsed: unknown = JSON.parse(saved);
  if (typeof parsed !== 'object' || parsed === null) return null;
  const read = (key: string) => {
    const value: unknown = Object.entries(parsed).find(([name]) => name === key)?.[1];
    return typeof value === 'string' ? value : 'unknown';
  };
  return {
    page_language: read('page_language'),
    page_type: read('page_type'),
    placement: read('placement'),
  };
}
