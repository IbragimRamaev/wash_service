import { chooseCookies, events, expect, samplePages, test } from './helpers.ts';

test('страницы открываются без ошибок и горизонтальной прокрутки', async ({
  page,
  consoleErrors,
}) => {
  for (const path of samplePages) {
    const response = await page.goto(path);
    expect(response?.status(), path).toBe(200);
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow, `прокрутка на ${path}`).toBeLessThanOrEqual(0);
  }
  expect(consoleErrors).toEqual([]);
});

test('меню ведёт к разделам и закрывается с клавиатуры', async ({ page, viewport }) => {
  await page.goto('/');
  await chooseCookies(page, 'denied');
  const isMobile = (viewport?.width ?? 0) < 1024;
  const prices = page
    .getByRole('banner')
    .getByRole('navigation', {
      name: isMobile ? 'Меню' : 'Основное меню',
      exact: true,
      includeHidden: true,
    })
    .getByText('Цены');
  if (isMobile) {
    const button = page.locator('[data-menu] summary');
    await expect(prices).toBeHidden();
    await button.focus();
    await page.keyboard.press('Enter');
    await expect(prices).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(prices).toBeHidden();
    await expect(button).toBeFocused();
    await button.click();
  }
  await prices.click();
  await expect(page).toHaveURL('/ceny/');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(/Цены/);
});

test('смена языка сохраняет страницу', async ({ page }) => {
  await page.goto('/remont-lg/');
  await page.locator('[data-lang-switch]').click();
  await expect(page).toHaveURL('/ky/remont-lg/');
  await expect(page.locator('html')).toHaveAttribute('lang', 'ky');
  await page.locator('[data-lang-switch]').click();
  await expect(page).toHaveURL('/remont-lg/');
});

test('кнопки связи ведут на телефон и WhatsApp и отправляют события', async ({ page }) => {
  await page.goto('/kontakty/');
  const main = page.getByRole('main');
  const call = main.getByRole('link', { name: 'Позвонить', exact: true });
  const whatsapp = main.getByRole('link', { name: 'Написать в WhatsApp' });
  const telegram = main.getByRole('link', { name: 'Написать в Telegram' });
  // Пока владелец не дал номер, в ссылках стоят заглушки.
  await expect(call).toHaveAttribute('href', /^tel:(\+996\d{9}|TODO_PHONE)$/);
  await expect(whatsapp).toHaveAttribute(
    'href',
    /^https:\/\/wa\.me\/(996\d{9}|TODO_WHATSAPP)\?text=/,
  );
  await expect(telegram).toHaveAttribute('href', /^https:\/\/t\.me\/\w+$/);

  await page.evaluate(() =>
    document.addEventListener('click', (event) => event.preventDefault(), { capture: true }),
  );
  await chooseCookies(page, 'denied');
  await call.click();
  await whatsapp.click();
  await telegram.click();
  for (const name of ['call_click', 'whatsapp_click', 'telegram_click']) {
    expect(await events(page, name)).toEqual([
      { event: name, page_language: 'ru', page_type: 'contacts', placement: 'contacts' },
    ]);
  }
});

test('нижняя панель видна только на телефоне и не перекрывает cookie', async ({
  page,
  viewport,
}) => {
  await page.goto('/');
  const bar = page.getByRole('region', { name: 'Быстрая связь' });
  const banner = page.locator('[data-consent]');
  await expect(banner).toBeVisible();
  if ((viewport?.width ?? 0) >= 768) {
    await expect(bar).toBeHidden();
    return;
  }
  const barBox = await bar.boundingBox();
  const bannerBox = await banner.boundingBox();
  expect((bannerBox?.y ?? 0) + (bannerBox?.height ?? 0)).toBeLessThanOrEqual((barBox?.y ?? 0) + 1);

  // Конец страницы можно прокрутить выше панели.
  await chooseCookies(page, 'denied');
  await page.evaluate(() => window.scrollTo({ top: 1e6, behavior: 'instant' }));
  const footer = await page.locator('footer').boundingBox();
  expect((footer?.y ?? 0) + (footer?.height ?? 0)).toBeLessThanOrEqual((barBox?.y ?? 0) + 1);

  await page.locator('[name="phone"]').focus();
  await expect(bar).toBeHidden();
});

test('кнопки и ссылки-кнопки не меньше 44 px', async ({ page }) => {
  await page.goto('/');
  const small = await page
    .locator('.btn:visible, header a:visible, summary:visible, footer a:visible, .field:visible')
    .evaluateAll((nodes) =>
      nodes
        .map((node) => ({ text: node.textContent.trim(), box: node.getBoundingClientRect() }))
        .filter(({ box }) => box.height < 43.5)
        .map(({ text, box }) => `${text}: ${box.width}×${box.height}`),
    );
  expect(small).toEqual([]);
});

test('карта загружается только по нажатию', async ({ page }) => {
  const requests: string[] = [];
  await page.route('https://www.openstreetmap.org/**', (route) => {
    requests.push(route.request().url());
    return route.fulfill({ contentType: 'text/html', body: '<title>map</title>' });
  });
  await page.goto('/kontakty/');
  await chooseCookies(page, 'denied');
  await expect(page.locator('iframe')).toHaveCount(0);
  expect(requests).toEqual([]);
  await page.getByRole('link', { name: 'Показать карту' }).click();
  await expect(page.locator('iframe')).toBeVisible();
  await expect.poll(() => requests.length).toBe(1);
});

test('ссылка «перейти к содержанию» первая с клавиатуры', async ({ page, browserName }) => {
  await page.goto('/ceny/');
  // Safari переходит по ссылкам клавишей Option+Tab.
  await page.keyboard.press(browserName === 'webkit' ? 'Alt+Tab' : 'Tab');
  const skip = page.getByRole('link', { name: 'Перейти к содержанию' });
  await expect(skip).toBeFocused();
  await expect(skip).toBeInViewport();
  await page.keyboard.press('Enter');
  await expect(page.locator('main')).toBeFocused();
});
