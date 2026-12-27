import { isTodo, type Business } from '../config/business.schema.ts';
import { ui, type Lang } from '../i18n/ui.ts';
import { formatPhone } from './leads/phone.ts';

/** Превращает факты из business.ts в готовые к показу строки. Заглушки проходят как есть. */
export function createFacts(business: Business, lang: Lang) {
  const t = ui[lang];
  const number = (value: number) => String(value).replace(/\B(?=(\d{3})+$)/g, '\u00a0');

  const som = (value: number | string): string => {
    if (typeof value === 'string') return `${value}\u00a0сом`;
    return value === 0 ? t.price.free : `${number(value)}\u00a0сом`;
  };
  const somFrom = (value: number | string): string => {
    const amount = typeof value === 'string' ? value : number(value);
    return [t.price.from_, amount, t.price.currency].filter(Boolean).join('\u00a0');
  };
  const months = (value: number | string): string => {
    if (typeof value === 'string' || lang === 'ky')
      return `${value}\u00a0${lang === 'ky' ? 'ай' : 'мес.'}`;
    const form = { one: 'месяц', few: 'месяца' }[
      new Intl.PluralRules('ru').select(value) as string
    ];
    return `${value}\u00a0${form ?? 'месяцев'}`;
  };

  const { days, opens, closes } = business.hours;
  const daysText = isTodo(days)
    ? days
    : typeof days === 'string' || days.length === 7
      ? t.days.all
      : days.map((day) => t.days[day]).join(', ');

  const repairPrices = Object.values(business.prices.repairsFrom);
  const known = repairPrices.filter((price) => typeof price === 'number');
  const minPrice = known.length === repairPrices.length ? Math.min(...known) : 'TODO_PRICE';

  const rule = business.prices.diagnosticsFreeWithRepair;
  const localized = (value: string | { ru: string; ky: string }) =>
    typeof value === 'string' ? value : value[lang];

  return {
    name: business.name,
    legalName: business.legalName,
    registrationNumber: business.registrationNumber,
    city: business.city[lang],
    phone: formatPhone(business.phone),
    phoneHref: `tel:${business.phone}`,
    whatsappHref: `https://wa.me/${business.whatsapp.replace('+', '')}?text=${encodeURIComponent(t.whatsappText)}`,
    telegramHref: `https://t.me/${business.telegram}`,
    email: business.email,
    address: localized(business.address),
    hours: `${daysText}, ${opens}–${closes}`,
    visitPrice: som(business.prices.visit),
    diagnosticsPrice: som(business.prices.diagnostics),
    diagnosticsRule:
      typeof rule === 'string' ? rule : rule ? t.price.diagnosticsFree : t.price.diagnosticsPaid,
    minPrice: somFrom(minPrice),
    repairFrom: (id: keyof Business['prices']['repairsFrom']) =>
      somFrom(business.prices.repairsFrom[id]),
    warrantyLabor: months(business.warranty.laborMonths),
    warrantyParts: months(business.warranty.partsMonths),
    payment:
      typeof business.payment === 'string'
        ? business.payment
        : business.payment.map((kind) => t.payment[kind]).join(', '),
    foundedYear: typeof business.foundedYear === 'number' ? String(business.foundedYear) : null,
    legalUpdated: isTodo(business.legalUpdated)
      ? business.legalUpdated
      : business.legalUpdated.split('-').reverse().join('.'),
  };
}

export type Facts = ReturnType<typeof createFacts>;
type TextFact = { [K in keyof Facts]: Facts[K] extends string ? K : never }[keyof Facts];

/** Подставляет факты вместо {{имя}}. Опечатка в имени останавливает сборку. */
export function fillFacts(text: string, facts: Facts): string {
  return text.replace(/\{\{(\w+)\}\}/g, (_, name: string) => {
    const value = Object.hasOwn(facts, name) ? facts[name as TextFact] : undefined;
    if (typeof value !== 'string') throw new Error(`Неизвестный факт {{${name}}} в тексте`);
    return value;
  });
}
