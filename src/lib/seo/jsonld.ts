import { isTodo, type Business, type Weekday } from '../../config/business.schema.ts';
import type { Lang } from '../../i18n/ui.ts';

type Json = string | number | boolean | Json[] | { [key: string]: Json };
type JsonObject = { [key: string]: Json };

const dayNames: Record<Weekday, string> = {
  Mo: 'Monday',
  Tu: 'Tuesday',
  We: 'Wednesday',
  Th: 'Thursday',
  Fr: 'Friday',
  Sa: 'Saturday',
  Su: 'Sunday',
};

const businessId = (origin: string) => `${origin}/#business`;

/** Неизвестные данные не попадают в разметку: лучше без поля, чем с заглушкой. */
export function localBusinessNode(business: Business, lang: Lang, origin: string): JsonObject {
  const { hours, address } = business;
  const node: JsonObject = {
    '@type': 'HomeAndConstructionBusiness',
    '@id': businessId(origin),
    url: `${origin}/`,
    areaServed: { '@type': 'City', name: business.city[lang] },
    currenciesAccepted: 'KGS',
  };
  if (!isTodo(business.name)) node['name'] = business.name;
  if (!isTodo(business.phone)) node['telephone'] = business.phone;
  if (!isTodo(business.email)) node['email'] = business.email;
  if (typeof address !== 'string') {
    node['address'] = {
      '@type': 'PostalAddress',
      streetAddress: address[lang],
      addressLocality: business.city[lang],
      addressCountry: 'KG',
    };
  }
  if (typeof hours.days !== 'string' && !isTodo(hours.opens) && !isTodo(hours.closes)) {
    node['openingHoursSpecification'] = {
      '@type': 'OpeningHoursSpecification',
      dayOfWeek: hours.days.map((day) => dayNames[day]),
      opens: hours.opens,
      closes: hours.closes,
    };
  }
  return node;
}

export function websiteNode(business: Business, lang: Lang, url: string, origin: string) {
  const node: JsonObject = {
    '@type': 'WebSite',
    '@id': `${origin}/#website`,
    url,
    inLanguage: lang,
    publisher: { '@id': businessId(origin) },
  };
  if (!isTodo(business.name)) node['name'] = business.name;
  return node;
}

export function serviceNode(
  business: Business,
  lang: Lang,
  page: { name: string; description: string; url: string },
  origin: string,
): JsonObject {
  const provider: JsonObject = {
    '@type': 'HomeAndConstructionBusiness',
    '@id': businessId(origin),
  };
  if (!isTodo(business.name)) provider['name'] = business.name;
  if (!isTodo(business.phone)) provider['telephone'] = business.phone;
  return {
    '@type': 'Service',
    name: page.name,
    description: page.description,
    url: page.url,
    provider,
    areaServed: { '@type': 'City', name: business.city[lang] },
  };
}

export function breadcrumbNode(items: { name: string; url: string }[]): JsonObject {
  return {
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: item.name,
      item: item.url,
    })),
  };
}

/** Экранирует «<», чтобы текст не мог закрыть тег script. */
export const serializeJsonLd = (nodes: JsonObject[]): string =>
  JSON.stringify({ '@context': 'https://schema.org', '@graph': nodes }).replaceAll('<', '\\u003c');
