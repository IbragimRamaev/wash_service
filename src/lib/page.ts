import { business } from '@/config/business.ts';
import { siteOrigin } from '@/config/site.ts';
import { ui, type Lang } from '@/i18n/ui.ts';
import type { PageType } from './content.ts';
import { createFacts, fillFacts } from './facts.ts';

export interface PageMeta {
  lang: Lang;
  /** Адрес без языкового префикса, со слешем в конце. */
  path: string;
  type: PageType;
  title: string;
  description: string;
  h1: string;
  indexable: boolean;
}

/** Всё, что нужно компоненту, чтобы показать текст на нужном языке. */
export function pageContext(lang: Lang) {
  const facts = createFacts(business, lang);
  return {
    lang,
    t: ui[lang],
    facts,
    origin: siteOrigin,
    fill: (text: string) => fillFacts(text, facts),
  };
}

export const isIndexableBuild = import.meta.env.SITE_ENV === 'production';
