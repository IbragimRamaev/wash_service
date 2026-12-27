import { langs, localizedPath, type Lang } from '../../i18n/ui.ts';

export interface Alternate {
  hreflang: Lang | 'x-default';
  href: string;
}

export const canonicalUrl = (path: string, lang: Lang, origin: string): string =>
  origin + localizedPath(path, lang);

/** Полный взаимный набор hreflang. Версия по умолчанию русская. */
export function alternates(path: string, origin: string): Alternate[] {
  return [
    ...langs.map((lang) => ({ hreflang: lang, href: canonicalUrl(path, lang, origin) })),
    { hreflang: 'x-default', href: canonicalUrl(path, 'ru', origin) },
  ];
}

export function renderSitemap(paths: string[], origin: string): string {
  const urls = paths.flatMap((path) =>
    langs.map((lang) => {
      const links = alternates(path, origin)
        .map((a) => `<xhtml:link rel="alternate" hreflang="${a.hreflang}" href="${a.href}"/>`)
        .join('');
      return `<url><loc>${canonicalUrl(path, lang, origin)}</loc>${links}</url>`;
    }),
  );
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${urls.join('\n')}
</urlset>
`;
}
