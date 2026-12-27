import { getCollection, getEntry } from 'astro:content';
import type { Lang } from '@/i18n/ui.ts';

export type PageType =
  | 'home'
  | 'fault'
  | 'brand'
  | 'prices'
  | 'about'
  | 'warranty'
  | 'contacts'
  | 'legal'
  | 'thanks'
  | 'not_found'
  | 'landing';

const isLang = (value: string | undefined): value is Lang => value === 'ru' || value === 'ky';

/** Делит идентификатор «ru/ceny» на язык и адрес страницы. */
export function splitId(id: string): { lang: Lang; slug: string } {
  const [lang, slug] = id.split('/');
  if (!isLang(lang) || !slug) throw new Error(`Неверный идентификатор контента: ${id}`);
  return { lang, slug };
}

const forLang = <D>(entries: { id: string; data: D }[], lang: Lang) =>
  entries
    .map((entry) => ({ ...splitId(entry.id), data: entry.data }))
    .filter((entry) => entry.lang === lang)
    .map(({ slug, data }) => ({ slug, path: `/${slug}/`, data }));

const byOrder = <T extends { data: { order: number } }>(items: T[]) =>
  items.sort((a, b) => a.data.order - b.data.order);

export const listFaults = async (lang: Lang) =>
  byOrder(forLang(await getCollection('faults'), lang));
export const listBrands = async (lang: Lang) =>
  byOrder(forLang(await getCollection('brands'), lang));
export const listPages = async (lang: Lang) => forLang(await getCollection('pages'), lang);
export const listLandings = async (lang: Lang) => forLang(await getCollection('landings'), lang);

function required<D>(entry: { data: D } | undefined, name: string): D {
  if (!entry) throw new Error(`Нет текста: ${name}`);
  return entry.data;
}

export const getHome = async (lang: Lang) => required(await getEntry('home', lang), `home/${lang}`);
export const getRepairs = async (lang: Lang) =>
  required(await getEntry('repairs', lang), `repairs/${lang}`);

/** Адреса страниц, открытых для индексации, без языкового префикса. */
export async function listIndexablePaths(): Promise<string[]> {
  const pages = await listPages('ru');
  return [
    '/',
    ...(await listFaults('ru')).map((item) => item.path),
    ...(await listBrands('ru')).map((item) => item.path),
    ...pages.filter((item) => item.data.indexable).map((item) => item.path),
  ];
}

/** Значение параметра [...lang]: у русской версии префикса нет. */
export const langParam = (lang: Lang): string | undefined => (lang === 'ky' ? 'ky' : undefined);
