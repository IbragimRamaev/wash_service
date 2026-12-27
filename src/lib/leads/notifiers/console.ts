import type { Lead, LeadNotifier, Log } from '../types.ts';

/** Для разработки без ключей. Показывает, что заявка дошла, но не её содержимое. */
export class ConsoleNotifier implements LeadNotifier {
  readonly channel = 'console';
  readonly #log: Log;

  constructor(log: Log) {
    this.#log = log;
  }

  send(lead: Lead): Promise<void> {
    this.#log('lead_console', {
      id: lead.id,
      phone: `+996 *** *** *${lead.phone.slice(-2)}`,
      hasName: lead.name !== '',
      hasComment: lead.comment !== '',
      issue: lead.issue || 'none',
      lang: lead.lang,
      page: lead.page,
    });
    return Promise.resolve();
  }
}
