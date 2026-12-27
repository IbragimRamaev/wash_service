import { describe, expect, it } from 'vitest';
import { business } from '@/config/business.ts';
import {
  breadcrumbNode,
  localBusinessNode,
  serializeJsonLd,
  serviceNode,
  websiteNode,
} from '@/lib/seo/jsonld.ts';
import { alternates, canonicalUrl, renderSitemap } from '@/lib/seo/urls.ts';
import { filledBusiness } from '../fixtures/business.ts';

const origin = 'https://example.kg';

describe('адреса', () => {
  it('строит canonical с префиксом только для кыргызского', () => {
    expect(canonicalUrl('/', 'ru', origin)).toBe('https://example.kg/');
    expect(canonicalUrl('/ceny/', 'ky', origin)).toBe('https://example.kg/ky/ceny/');
  });

  it('даёт взаимный hreflang с x-default', () => {
    expect(alternates('/ceny/', origin)).toEqual([
      { hreflang: 'ru', href: 'https://example.kg/ceny/' },
      { hreflang: 'ky', href: 'https://example.kg/ky/ceny/' },
      { hreflang: 'x-default', href: 'https://example.kg/ceny/' },
    ]);
  });

  it('добавляет в sitemap обе версии страницы', () => {
    const xml = renderSitemap(['/', '/ceny/'], origin);
    expect(xml.match(/<loc>/g)).toHaveLength(4);
    expect(xml.match(/hreflang="x-default"/g)).toHaveLength(4);
  });
});

describe('JSON-LD', () => {
  it('берёт сведения о компании из данных', () => {
    expect(localBusinessNode(filledBusiness, 'ru', origin)).toMatchObject({
      '@type': 'HomeAndConstructionBusiness',
      name: 'Тестовый сервис',
      telephone: '+996700123456',
      address: { streetAddress: 'ул. Тестовая, 1', addressCountry: 'KG' },
      openingHoursSpecification: { opens: '09:00', closes: '20:00' },
    });
  });

  it('не выдаёт заглушки, рейтинг и отзывы', () => {
    const json = serializeJsonLd([
      localBusinessNode(business, 'ru', origin),
      websiteNode(business, 'ru', `${origin}/`, origin),
      serviceNode(business, 'ru', { name: 'Ремонт', description: 'x', url: origin }, origin),
    ]);
    expect(json).not.toMatch(/TODO_|AggregateRating|Review/);
  });

  it('нумерует хлебные крошки', () => {
    expect(breadcrumbNode([{ name: 'Главная', url: origin }])).toMatchObject({
      itemListElement: [{ position: 1, name: 'Главная', item: origin }],
    });
  });

  it('не позволяет закрыть тег script', () => {
    const json = serializeJsonLd([{ name: '</script><b>' }]);
    expect(json).not.toContain('</script>');
    expect(JSON.parse(json)).toMatchObject({ '@graph': [{ name: '</script><b>' }] });
  });
});
