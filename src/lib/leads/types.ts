import type { Attribution } from './attribution-keys.ts';
import type { LeadInput } from './schema.ts';

export interface Lead extends LeadInput {
  id: string;
  receivedAt: Date;
  lang: 'ru' | 'ky';
  page: string;
  attribution: Attribution;
}

/** Канал доставки. send() завершается успешно, только если канал подтвердил приём. */
export interface LeadNotifier {
  readonly channel: string;
  send(lead: Lead, signal: AbortSignal): Promise<void>;
}

/** Ошибка, при которой повтор не поможет: неверный токен, чат или формат. */
export class PermanentDeliveryError extends Error {}

export type LogFields = Record<string, string | number | boolean>;
/** В поля журнала нельзя передавать телефон, имя и комментарий. */
export type Log = (event: string, fields?: LogFields) => void;
