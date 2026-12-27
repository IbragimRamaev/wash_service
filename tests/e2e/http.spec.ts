import { expect, test } from './helpers.ts';

test('несуществующие страницы отдают 404 на нужном языке', async ({ page }) => {
  const ru = await page.goto('/net-takoy/');
  expect(ru?.status()).toBe(404);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Страница не найдена');
  const ky = await page.goto('/ky/net-takoy');
  expect(ky?.status()).toBe(404);
  await expect(page.locator('html')).toHaveAttribute('lang', 'ky');
});

test('редирект на адрес со слешем в один шаг и с параметрами', async ({ request }) => {
  const response = await request.get('/ky/ceny?gclid=1', { maxRedirects: 0 });
  expect(response.status()).toBe(301);
  expect(response.headers()['location']).toBe('/ky/ceny/?gclid=1');
  expect((await request.get('/..%2f..%2fpackage.json', { maxRedirects: 0 })).status()).toBe(404);
  expect((await request.post('/ceny/')).status()).toBe(405);
});

test('production открыт для индексации, preview закрыт', async ({ request }) => {
  const production = await request.get('/');
  expect(production.headers()['x-robots-tag']).toBeUndefined();
  expect(production.headers()['strict-transport-security']).toBeDefined();
  expect(await production.text()).not.toContain('noindex');
  const preview = await request.get('http://localhost:4502/');
  expect(preview.headers()['x-robots-tag']).toContain('noindex');
  expect(await preview.text()).toContain('noindex');
});

test('заголовки безопасности, сжатие и кэш', async ({ request }) => {
  const response = await request.get('/', { headers: { 'accept-encoding': 'br' } });
  const headers = response.headers();
  expect(headers['content-security-policy']).toContain("frame-ancestors 'none'");
  expect(headers['x-content-type-options']).toBe('nosniff');
  expect(headers['content-encoding']).toBe('br');
  const asset = /\/_astro\/[^"]+\.css/.exec(await response.text())?.[0] ?? '';
  expect((await request.get(asset)).headers()['cache-control']).toContain('immutable');
});

test('без каналов доставки сервер честно отвечает ошибкой', async ({ request }) => {
  const response = await request.post('http://localhost:4502/api/lead', {
    headers: { origin: 'http://localhost:4502' },
    data: { phone: '0700123456', elapsed: '5000' },
  });
  expect(response.status()).toBe(502);
});
