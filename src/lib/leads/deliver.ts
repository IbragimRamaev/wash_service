import { PermanentDeliveryError, type Lead, type LeadNotifier, type Log } from './types.ts';

export interface DeliveryOptions {
  attempts?: number;
  timeoutMs?: number;
  backoffMs?: number;
  sleep?: (ms: number) => Promise<void>;
}

function withTimeout(notifier: LeadNotifier, lead: Lead, timeoutMs: number): Promise<void> {
  const controller = new AbortController();
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      controller.abort();
      reject(new Error('timeout'));
    }, timeoutMs);
    notifier
      .send(lead, controller.signal)
      .then(resolve, reject)
      .finally(() => clearTimeout(timer));
  });
}

/**
 * Пробует каналы по порядку и останавливается на первом, который подтвердил приём.
 * Возвращает имя канала или null, если заявку не принял никто.
 */
export async function deliverLead(
  lead: Lead,
  notifiers: readonly LeadNotifier[],
  log: Log,
  options: DeliveryOptions = {},
): Promise<string | null> {
  const {
    attempts = 2,
    timeoutMs = 4000,
    backoffMs = 400,
    sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
  } = options;

  for (const notifier of notifiers) {
    for (let attempt = 1; attempt <= attempts; attempt++) {
      try {
        await withTimeout(notifier, lead, timeoutMs);
        log('lead_delivered', { id: lead.id, channel: notifier.channel, attempt });
        return notifier.channel;
      } catch (error) {
        const permanent = error instanceof PermanentDeliveryError;
        // Имя ошибки, а не текст: в тексте SMTP-ошибки может оказаться адрес или телефон.
        const reason = error instanceof Error ? error.name : 'unknown';
        log('lead_delivery_failed', {
          id: lead.id,
          channel: notifier.channel,
          attempt,
          permanent,
          reason,
        });
        if (permanent) break;
        if (attempt < attempts) await sleep(backoffMs * attempt);
      }
    }
  }
  return null;
}
