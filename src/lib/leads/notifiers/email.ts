import { leadRows } from '../message.ts';
import type { Lead, LeadNotifier } from '../types.ts';

export interface MailTransport {
  sendMail(mail: {
    from: string;
    to: string;
    subject: string;
    text: string;
    messageId: string;
  }): Promise<{ accepted: unknown[] }>;
}

export interface EmailOptions {
  transport: MailTransport;
  from: string;
  to: string;
}

export class EmailNotifier implements LeadNotifier {
  readonly channel = 'email';
  readonly #options: EmailOptions;

  constructor(options: EmailOptions) {
    this.#options = options;
  }

  async send(lead: Lead): Promise<void> {
    const { transport, from, to } = this.#options;
    const result = await transport.sendMail({
      from,
      to,
      subject: 'Новая заявка на ремонт',
      text: leadRows(lead)
        .map(([label, value]) => `${label}: ${value}`)
        .join('\n'),
      messageId: `<${lead.id}@lead>`,
    });
    if (result.accepted.length === 0) throw new Error('email_not_accepted');
  }
}
