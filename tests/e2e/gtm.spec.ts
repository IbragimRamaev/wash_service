import { chooseCookies, expect, test } from './helpers.ts';

test('GTM ждёт действия посетителя, согласие по умолчанию запрещено', async ({ page }) => {
  let loaded = 0;
  await page.route('https://www.googletagmanager.com/**', (route) => {
    loaded++;
    return route.fulfill({ contentType: 'text/javascript', body: '' });
  });
  // Тестовая сборка идёт без GTM, поэтому контейнер и CSP добавляются на лету.
  await page.route('http://localhost:4500/', async (route) => {
    const response = await route.fetch();
    const headers = response.headers();
    delete headers['content-security-policy'];
    const body = (await response.text()).replace('<body ', '<body data-gtm="GTM-TEST" ');
    await route.fulfill({ response, headers, body });
  });
  await page.goto('/');
  expect(loaded).toBe(0);
  const consent = () =>
    page.evaluate(() =>
      (window.dataLayer ?? [])
        .filter((item) => Object.prototype.toString.call(item) === '[object Arguments]')
        .map((item) => Array.from(item as ArrayLike<unknown>)),
    );
  expect(await consent()).toMatchObject([['consent', 'default', { ad_storage: 'denied' }]]);
  await chooseCookies(page, 'granted');
  await expect.poll(() => loaded).toBe(1);
  expect((await consent()).at(-1)).toMatchObject(['consent', 'update', { ad_storage: 'granted' }]);
});
