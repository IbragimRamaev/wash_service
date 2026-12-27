import { z } from 'zod';

const TODO = /^TODO_[A-Z0-9_]+$/;
export const isTodo = (value: unknown): value is `TODO_${string}` =>
  typeof value === 'string' && TODO.test(value);

const orTodo = <T extends z.ZodType>(schema: T) => z.union([z.string().regex(TODO), schema]);

const e164 = z.string().regex(/^\+996\d{9}$/, 'Формат: +996XXXXXXXXX');
const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Формат: ЧЧ:ММ');
const som = z.number().int().nonnegative();
const months = z.number().int().positive();
const localized = z.strictObject({ ru: z.string().min(1), ky: z.string().min(1) });

export const weekdays = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'] as const;
export const paymentKinds = ['cash', 'card', 'transfer', 'qr'] as const;
export const repairIds = [
  'clog',
  'pump',
  'heater',
  'inlet-valve',
  'belt-brushes',
  'bearings',
  'suspension',
  'door-lock',
  'door-seal',
  'electronics',
] as const;
export const photoSlots = ['about', 'work', 'parts'] as const;

export const businessSchema = z.strictObject({
  name: orTodo(z.string().min(2)),
  legalName: orTodo(z.string().min(2)),
  registrationNumber: orTodo(z.string().regex(/^\d{14}$/, 'ИНН Кыргызстана: 14 цифр')),
  domain: orTodo(z.string().regex(/^[a-z0-9.-]+\.[a-z]{2,}$/, 'Домен без https:// и слеша')),
  city: localized,
  phone: orTodo(e164),
  whatsapp: orTodo(e164),
  telegram: orTodo(z.string().regex(/^[A-Za-z]\w{4,31}$/, 'Имя пользователя без @')),
  email: orTodo(z.email()),
  address: z.union([z.string().regex(TODO), localized]),
  hours: z.strictObject({
    days: z.union([z.string().regex(TODO), z.array(z.enum(weekdays)).min(1)]),
    opens: orTodo(time),
    closes: orTodo(time),
  }),
  prices: z.strictObject({
    visit: orTodo(som),
    diagnostics: orTodo(som),
    /** true: при согласии на ремонт диагностика не оплачивается. */
    diagnosticsFreeWithRepair: orTodo(z.boolean()),
    repairsFrom: z.record(z.enum(repairIds), orTodo(som)),
  }),
  warranty: z.strictObject({ laborMonths: orTodo(months), partsMonths: orTodo(months) }),
  payment: z.union([z.string().regex(TODO), z.array(z.enum(paymentKinds)).min(1)]),
  foundedYear: orTodo(z.number().int().min(1990).max(2100)),
  legalUpdated: orTodo(z.iso.date()),
  serviceDistricts: z.array(localized).min(1),
  serviceAreas: z.array(localized).min(1),
  /** Только настоящие отзывы. Пустой список скрывает раздел. */
  reviews: z.array(
    z.strictObject({
      author: z.string().min(1),
      date: z.iso.date(),
      text: z.string().min(10),
      lang: z.enum(['ru', 'ky']),
      sourceName: z.string().min(1),
      sourceUrl: z.url({ protocol: /^https$/ }),
    }),
  ),
  /** Файлы из src/assets/photos. Пока фото нет, место на сайте не показывается. */
  photos: z.partialRecord(z.enum(photoSlots), z.strictObject({ file: z.string(), alt: localized })),
});

export type Business = z.infer<typeof businessSchema>;
export type Weekday = (typeof weekdays)[number];
export type RepairId = (typeof repairIds)[number];
export type PhotoSlot = (typeof photoSlots)[number];

/** Список заглушек вида «prices.visit: TODO_PRICE_VISIT». */
export function findPlaceholders(value: unknown, path = ''): { path: string; token: string }[] {
  if (isTodo(value)) return [{ path, token: value }];
  if (typeof value !== 'object' || value === null) return [];
  return Object.entries(value).flatMap(([key, child]) =>
    findPlaceholders(child, path ? `${path}.${key}` : key),
  );
}
