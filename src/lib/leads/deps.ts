import { createTransport } from 'nodemailer';
import { siteOrigin } from '../../config/site.ts';
import type { LeadDeps } from './handler.ts';
import { ConsoleNotifier } from './notifiers/console.ts';
import { EmailNotifier } from './notifiers/email.ts';
import { TelegramNotifier } from './notifiers/telegram.ts';
import { MemoryIdempotencyStore, MemoryRateLimiter } from './stores.ts';
import { createTurnstileVerifier } from './turnstile.ts';
import type { LeadNotifier, Log } from './types.ts';

export type GetEnv = (name: string) => string | undefined;

export const jsonLog: Log = (event, fields = {}) => {
  console.log(JSON.stringify({ time: new Date().toISOString(), event, ...fields }));
};

export function createNotifiers(getEnv: GetEnv, isDev: boolean, log: Log): LeadNotifier[] {
  const notifiers: LeadNotifier[] = [];
  const token = getEnv('TELEGRAM_BOT_TOKEN');
  const chatId = getEnv('TELEGRAM_CHAT_ID');
  if (token && chatId) {
    const apiBase = getEnv('TELEGRAM_API_BASE');
    notifiers.push(new TelegramNotifier({ token, chatId, ...(apiBase ? { apiBase } : {}) }));
  }
  const smtpUrl = getEnv('SMTP_URL');
  const from = getEnv('LEAD_EMAIL_FROM');
  const to = getEnv('LEAD_EMAIL_TO');
  if (smtpUrl && from && to) {
    notifiers.push(new EmailNotifier({ transport: createTransport(smtpUrl), from, to }));
  }
  if (notifiers.length === 0) {
    // В production заявка без канала считается недоставленной: человек увидит просьбу позвонить.
    if (isDev) notifiers.push(new ConsoleNotifier(log));
    else log('lead_channels_missing');
  }
  return notifiers;
}

export function createLeadDeps(getEnv: GetEnv, isDev: boolean): LeadDeps {
  const secret = getEnv('TURNSTILE_SECRET_KEY');
  const extraOrigins = (getEnv('ALLOWED_ORIGINS') ?? '')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);
  return {
    notifiers: createNotifiers(getEnv, isDev, jsonLog),
    // Мобильные операторы выпускают много абонентов через один IP, поэтому лимит нестрогий.
    rateLimiter: new MemoryRateLimiter(10, 10 * 60_000),
    idempotency: new MemoryIdempotencyStore(10 * 60_000),
    allowedOrigins: [siteOrigin, ...extraOrigins],
    log: jsonLog,
    ...(secret ? { verifyTurnstile: createTurnstileVerifier(secret) } : {}),
  };
}
