import * as z from 'zod/mini';
import { normalizePhone } from './phone.ts';

// Без этого Zod пробует new Function(), и браузер пишет в консоль о нарушении CSP.
z.config({ jitless: true });

export const issueIds = [
  'ne-slivaet-vodu',
  'ne-greet-vodu',
  'ne-otzhimaet',
  'ne-krutit-baraban',
  'techet',
  'shumit',
  'ne-otkryvaetsya-dverca',
  'ne-vklyuchaetsya',
  'other',
] as const;
export type IssueId = (typeof issueIds)[number];

export const attributionKeys = [
  'utm_source',
  'utm_medium',
  'utm_campaign',
  'utm_term',
  'utm_content',
  'gclid',
  'gbraid',
  'wbraid',
] as const;
export type AttributionKey = (typeof attributionKeys)[number];
export type Attribution = Partial<Record<AttributionKey, string>>;

const text = (max: number, code: string) =>
  z._default(z.string().check(z.trim(), z.maxLength(max, code)), '');

/** Коды ошибок вместо текста: перевод подставляет тот, кто показывает ошибку. */
export const leadSchema = z.object({
  phone: z.pipe(
    z.string('phone_required').check(z.trim(), z.minLength(1, 'phone_required')),
    z.pipe(
      z.transform((value: string) => normalizePhone(value) ?? ''),
      z.string().check(z.minLength(1, 'phone_invalid')),
    ),
  ),
  name: text(80, 'too_long'),
  issue: z._default(z.union([z.enum(issueIds), z.literal('')], 'issue_invalid'), ''),
  comment: text(1000, 'too_long'),
});

export type LeadInput = z.infer<typeof leadSchema>;
export type LeadField = keyof LeadInput;
export type FieldErrorCode = 'phone_required' | 'phone_invalid' | 'too_long' | 'issue_invalid';
export type FieldErrors = Partial<Record<LeadField, FieldErrorCode>>;

const fieldErrorCodes: readonly string[] = [
  'phone_required',
  'phone_invalid',
  'too_long',
  'issue_invalid',
];
const isFieldErrorCode = (value: string): value is FieldErrorCode =>
  fieldErrorCodes.includes(value);
const isLeadField = (value: unknown): value is LeadField =>
  value === 'phone' || value === 'name' || value === 'issue' || value === 'comment';

export type LeadValidation = { ok: true; data: LeadInput } | { ok: false; errors: FieldErrors };

export function validateLead(input: unknown): LeadValidation {
  const result = leadSchema.safeParse(input);
  if (result.success) return { ok: true, data: result.data };
  const errors: FieldErrors = {};
  for (const issue of result.error.issues) {
    const field = issue.path[0];
    if (!isLeadField(field) || errors[field]) continue;
    errors[field] = isFieldErrorCode(issue.message) ? issue.message : 'phone_invalid';
  }
  return { ok: false, errors };
}

/** Имя ловушки для ботов. Человек это поле не видит. */
export const HONEYPOT_FIELD = 'website';
export const MIN_FILL_MS = 1500;

export type LeadErrorCode =
  | 'validation'
  | 'rejected'
  | 'too_fast'
  | 'rate_limited'
  | 'too_large'
  | 'forbidden'
  | 'bad_request'
  | 'delivery';

export type LeadResponse =
  | { ok: true; id: string }
  | { ok: false; error: LeadErrorCode; fields?: FieldErrors };
