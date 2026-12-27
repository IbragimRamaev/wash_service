import { globSync, readFileSync } from 'node:fs';
import { HtmlValidate, FileSystemConfigLoader } from 'html-validate';
import { parse } from 'node-html-parser';
import { describe, expect, it } from 'vitest';
import { siteOrigin } from '@/config/site.ts';

const root = new URL('../../', import.meta.url).pathname;
const client = `${root}dist/client/`;

const pages = globSync('**/*.html', { cwd: client })
  .map((file) => {
    const html = readFileSync(client + file, 'utf8');
    return { url: `/${file.replace(/index\.html$/, '')}`, html, dom: parse(html) };
  })
  .sort((a, b) => a.url.localeCompare(b.url));

type Page = (typeof pages)[number];
const byUrl = new Map(pages.map((page) => [page.url, page]));
const attr = (page: Page, selector: string, name: string) =>
  page.dom.querySelector(selector)?.getAttribute(name);
const isNoindex = (page: Page) =>
  attr(page, 'meta[name="robots"]', 'content')?.includes('noindex') ?? false;
const isError = (page: Page) => page.url.includes('404');
const real = pages.filter((page) => !isError(page));
const indexable = real.filter((page) => !isNoindex(page));

const slugs = {
  faults:
    'ne-slivaet-vodu ne-greet-vodu ne-otzhimaet ne-krutit-baraban techet shumit ne-otkryvaetsya-dverca ne-vklyuchaetsya',
  brands: 'remont-lg remont-samsung remont-indesit remont-bosch remont-beko remont-haier',
  pages: 'ceny o-servise garantiya kontakty politika usloviya',
};
const expectedIndexable = [
  '/',
  ...Object.values(slugs).flatMap((group) => group.split(' ').map((slug) => `/${slug}/`)),
].flatMap((path) => [path, `/ky${path}`]);
const expectedNoindex = ['/spasibo/', '/lp/remont/', '/lp/srochno/', '/lp/brendy/'].flatMap(
  (path) => [path, `/ky${path}`],
);

it('собраны все страницы на двух языках, и закрыты только нужные', () => {
  expect(indexable.map((page) => page.url).sort()).toEqual(expectedIndexable.sort());
  expect(
    real
      .filter(isNoindex)
      .map((page) => page.url)
      .sort(),
  ).toEqual(expectedNoindex.sort());
  expect(pages.filter(isError).every(isNoindex)).toBe(true);
});

it('title и description уникальны', () => {
  for (const read of [
    (page: Page) => page.dom.querySelector('title')?.text,
    (page: Page) => attr(page, 'meta[name="description"]', 'content'),
    (page: Page) => page.dom.querySelector('h1')?.text,
  ]) {
    const values = real.map(read);
    expect(values.every(Boolean)).toBe(true);
    const repeated = values.filter((value, index) => values.indexOf(value) !== index);
    expect(repeated).toEqual([]);
  }
});

describe.each(pages)('$url', (page) => {
  const isKyrgyz = page.url.startsWith('/ky/');

  it('один H1, верный язык, заголовки без пропусков уровней', () => {
    expect(page.dom.querySelectorAll('h1')).toHaveLength(1);
    expect(attr(page, 'html', 'lang')).toBe(isKyrgyz ? 'ky' : 'ru');
    const levels = page.dom.querySelectorAll('h1, h2, h3, h4').map((h) => Number(h.tagName[1]));
    levels.reduce((previous, level) => {
      expect(level).toBeLessThanOrEqual(previous + 1);
      return level;
    }, 0);
  });

  it('перед точкой и запятой нет лишнего пробела', () => {
    const texts = page.dom
      .querySelectorAll('p, li, dd, td, summary')
      .map((node) => node.text.replace(/\s+/g, ' '));
    expect(texts.filter((text) => / [.,;:!?)]/.test(text))).toEqual([]);
  });

  it('canonical на себя и взаимные hreflang', () => {
    if (isError(page)) {
      expect(attr(page, 'link[rel="canonical"]', 'href')).toBeUndefined();
      return;
    }
    expect(attr(page, 'link[rel="canonical"]', 'href')).toBe(siteOrigin + page.url);
    const read = (target: Page): Record<string, string | undefined> =>
      Object.fromEntries(
        target.dom
          .querySelectorAll('link[rel="alternate"]')
          .map((link) => [link.getAttribute('hreflang') ?? '', link.getAttribute('href')]),
      );
    const links = read(page);
    const ruPath = isKyrgyz ? page.url.slice(3) : page.url;
    expect(links).toEqual({
      ru: siteOrigin + ruPath,
      ky: `${siteOrigin}/ky${ruPath}`,
      'x-default': siteOrigin + ruPath,
    });
    const other = byUrl.get(isKyrgyz ? ruPath : `/ky${page.url}`);
    expect(other && read(other)).toEqual(links);
  });

  it('внутренние ссылки, якоря и файлы существуют', () => {
    const broken = page.dom
      .querySelectorAll('a[href], link[href], img[src], script[src]')
      .map((node) => node.getAttribute('href') ?? node.getAttribute('src') ?? '')
      .filter((href) => href.startsWith('/') || href.startsWith('#'))
      .filter((href) => {
        const [path = '', hash] = href.split('#');
        const target = path === '' ? page : byUrl.get(path);
        if (hash) return !target?.dom.querySelector(`[id="${hash}"]`);
        return !target && globSync(client + path.slice(1)).length === 0;
      });
    expect(broken).toEqual([]);
    expect(page.html).not.toMatch(/href="(#|javascript:[^"]*|)"/);
  });

  it('у картинок есть alt, а изображение для соцсетей лежит в сборке', () => {
    expect(page.dom.querySelectorAll('img:not([alt])')).toHaveLength(0);
    const image = attr(page, 'meta[property="og:image"]', 'content');
    if (isError(page)) return;
    expect(image).toMatch(new RegExp(`^${siteOrigin}/og/.+\\.png$`));
    expect(globSync(client + String(image).slice(siteOrigin.length + 1))).toHaveLength(1);
  });

  it('JSON-LD корректен и не содержит заглушек и отзывов', () => {
    for (const script of page.dom.querySelectorAll('script[type="application/ld+json"]')) {
      const data = JSON.parse(script.text) as { '@context': string; '@graph': unknown[] };
      expect(data['@context']).toBe('https://schema.org');
      expect(data['@graph'].length).toBeGreaterThan(0);
      expect(script.text).not.toMatch(/TODO_|AggregateRating|"Review"/);
    }
    if (indexable.includes(page)) expect(page.html).toContain('application/ld+json');
  });

  it('нет встроенных скриптов, стилей и следов шаблонов', () => {
    const inline = page.dom.querySelectorAll('script:not([src]):not([type="application/ld+json"])');
    expect(inline).toHaveLength(0);
    expect(page.dom.querySelectorAll('style, [style]')).toHaveLength(0);
    expect(page.html).not.toMatch(/\{\{|undefined|\[object/);
  });
});

it('sitemap содержит ровно индексируемые страницы, robots.txt ссылается на него', () => {
  const sitemap = readFileSync(`${client}sitemap.xml`, 'utf8');
  const locations = [...sitemap.matchAll(/<loc>(.+?)<\/loc>/g)].map((match) => match[1]);
  expect(locations.sort()).toEqual(indexable.map((page) => siteOrigin + page.url).sort());
  const robots = readFileSync(`${client}robots.txt`, 'utf8');
  expect(robots).toContain(`Sitemap: ${siteOrigin}/sitemap.xml`);
  expect(robots).not.toContain('/lp');
});

it('preview-сборка закрыта от индексации целиком', () => {
  const preview = `${root}dist-preview/client/`;
  const files = globSync('**/*.html', { cwd: preview });
  expect(files).toHaveLength(pages.length);
  for (const file of files) {
    expect(readFileSync(preview + file, 'utf8')).toContain('name="robots" content="noindex');
  }
});

it('HTML валиден', async () => {
  const validator = new HtmlValidate(new FileSystemConfigLoader());
  const report = await validator.validateMultipleFiles(
    globSync('**/*.html', { cwd: client }).map((file) => client + file),
  );
  const messages = report.results.flatMap((result) =>
    result.messages.map(
      (m) => `${result.filePath?.slice(client.length)}:${m.line} ${m.ruleId} ${m.message}`,
    ),
  );
  expect(messages).toEqual([]);
});

it('собственный JS страницы не больше 50 КБ gzip', async () => {
  const { gzipSync } = await import('node:zlib');
  const total = globSync('_astro/*.js', { cwd: client })
    .map((file) => gzipSync(readFileSync(client + file)).length)
    .reduce((sum, size) => sum + size, 0);
  expect(total).toBeGreaterThan(0);
  expect(total).toBeLessThanOrEqual(50 * 1024);
});
