import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';
import { repairIds } from './config/business.schema.ts';

const text = z.string().min(1);
const seo = {
  title: z.string().min(20).max(65),
  description: z.string().min(70).max(170),
  h1: text,
  lead: text,
};
const faq = z.array(z.strictObject({ q: text, a: text }));
const titled = z.array(z.strictObject({ title: text, text }));
const slug = z.string().regex(/^[a-z0-9-]+$/);
const repairs = z.array(z.enum(repairIds));

const load = (name: string) => glob({ pattern: '{ru,ky}/*.yaml', base: `./src/content/${name}` });

export const collections = {
  faults: defineCollection({
    loader: load('faults'),
    schema: z.strictObject({
      ...seo,
      order: z.number().int(),
      card: text,
      cardHint: text,
      warning: text,
      safeChecks: z.array(text).min(2),
      safeChecksNote: text,
      causes: titled.min(3),
      diagnostics: z.array(text).min(3),
      price: text,
      repairs: repairs.min(1),
      notWorth: text,
      faq: faq.min(3).max(5),
      related: z.array(slug).min(2),
    }),
  }),
  brands: defineCollection({
    loader: load('brands'),
    schema: z.strictObject({
      ...seo,
      order: z.number().int(),
      name: text,
      typical: titled.min(3),
      codesIntro: text,
      codes: z.array(z.strictObject({ code: text, meaning: text, action: text })),
      codesSource: z.url().optional(),
      care: text,
      faq: faq.min(3).max(5),
      relatedFaults: z.array(slug).min(3),
    }),
  }),
  pages: defineCollection({
    loader: load('pages'),
    schema: z.strictObject({
      ...seo,
      /** Какие готовые блоки добавить к тексту страницы. */
      blocks: z.array(z.enum(['prices', 'contacts', 'form', 'photos'])).default([]),
      indexable: z.boolean().default(true),
      sections: z.array(
        z.strictObject({
          heading: text,
          body: z.array(text).default([]),
          list: z.array(text).default([]),
        }),
      ),
      faq: faq.default([]),
    }),
  }),
  landings: defineCollection({
    loader: load('landings'),
    schema: z.strictObject({
      ...seo,
      picker: z.enum(['faults', 'brands']),
      pickerTitle: text,
      points: titled.min(3),
      pricesTitle: text,
      repairs: repairs.min(3),
      faq: faq.min(3),
    }),
  }),
  home: defineCollection({
    loader: glob({ pattern: '{ru,ky}.yaml', base: './src/content/home' }),
    schema: z.strictObject({
      ...seo,
      machine: z.strictObject({ title: text, panel: text, door: text, drum: text, pump: text }),
      faults: z.strictObject({ title: text, text }),
      prices: z.strictObject({ title: text, text }),
      steps: z.strictObject({ title: text, items: titled.length(4) }),
      warranty: z.strictObject({ title: text, items: z.array(text).min(2), more: text }),
      brands: z.strictObject({ title: text, text }),
      faq: faq.min(6),
      area: z.strictObject({ title: text, text }),
    }),
  }),
  repairs: defineCollection({
    loader: glob({ pattern: '{ru,ky}.yaml', base: './src/content/repairs' }),
    schema: z.record(z.enum(repairIds), z.strictObject({ name: text, depends: text })),
  }),
};
