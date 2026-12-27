import type { Page } from '@playwright/test';
import { chooseCookies, events, expect, messagesFor, test } from './helpers.ts';

const phoneField = (page: Page) => page.getByLabel('Телефон', { exact: true });
const submitButton = (page: Page) => page.locator('[data-lead-form] button[type="submit"]');
const alertBox = (page: Page) => page.locator('[data-form-error]');

test('заявка доходит, конверсия считается один раз', async ({ page, phone, consoleErrors }) => {
  await page.goto('/techet/?utm_source=google&gclid=test-click');
  await chooseCookies(page, 'granted');
  await phoneField(page).fill(phone.local);
  await page.getByRole('textbox', { name: /^Имя/ }).fill('Тест');
  await submitButton(page).click();
  await expect(page).toHaveURL('/spasibo/');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(/спасибо/);

  const messages = await messagesFor(page, phone.full);
  expect(messages).toHaveLength(1);
  expect(messages[0]).toContain('Поломка: Течёт');
  expect(messages[0]).toContain('gclid: test-click');
  expect(messages[0]).toContain('Страница: /techet/');

  expect(await events(page, 'lead_success')).toEqual([
    { event: 'lead_success', page_language: 'ru', page_type: 'fault', placement: 'lead_form' },
  ]);
  await page.reload();
  expect(await events(page, 'lead_success')).toEqual([]);
  expect(consoleErrors).toEqual([]);
});

test('ошибки полей понятны и связаны с полями', async ({ page }) => {
  await page.goto('/ky/ceny/');
  await chooseCookies(page, 'denied');
  await submitButton(page).click();
  const field = page.locator('[name="phone"]');
  await expect(field).toBeFocused();
  await expect(field).toHaveAttribute('aria-invalid', 'true');
  await expect(field).toHaveAccessibleDescription(/телефон номериңизди жазыңыз/);
  await field.fill('0700 12');
  await submitButton(page).click();
  await expect(field).toHaveAccessibleDescription(/9 сан болушу керек/);
  expect(await events(page, 'form_start')).toHaveLength(1);
  expect(await events(page, 'lead_error')).toMatchObject([
    { error_code: 'validation' },
    { error_code: 'validation' },
  ]);
});

test('если каналы не приняли заявку, данные остаются и предлагается связь', async ({
  page,
  phone,
}) => {
  await page.goto('/');
  await chooseCookies(page, 'denied');
  await phoneField(page).fill(phone.local);
  await page.getByRole('textbox', { name: /^Комментарий/ }).fill('[fail] не включается');
  await submitButton(page).click();
  await expect(alertBox(page)).toBeVisible();
  await expect(alertBox(page)).toBeFocused();
  await expect(alertBox(page)).toContainText('Заявка не дошла');
  await expect(alertBox(page).getByRole('link')).toHaveCount(2);
  await expect(page).toHaveURL('/');
  await expect(phoneField(page)).toHaveValue(phone.full.replace(/(\d{3})(?=\d)/g, '$1 '));
  expect(await events(page, 'lead_error')).toMatchObject([{ error_code: 'delivery' }]);
  expect(await messagesFor(page, phone.full)).toEqual([]);

  // Та же форма отправляется, когда связь восстановилась.
  await page.getByRole('textbox', { name: /^Комментарий/ }).fill('');
  await submitButton(page).click();
  await expect(page).toHaveURL('/spasibo/');
  expect(await messagesFor(page, phone.full)).toHaveLength(1);
});

test('сервер недоступен: форма не теряет данные', async ({ page, phone }) => {
  await page.route('**/api/lead', (route) => route.abort());
  await page.goto('/');
  await chooseCookies(page, 'denied');
  await phoneField(page).fill(phone.local);
  await submitButton(page).click();
  await expect(alertBox(page)).toBeVisible();
  await expect(phoneField(page)).not.toHaveValue('');
  await expect(submitButton(page)).toHaveText('Отправить заявку');
});

test('отправка сразу после ввода не теряет нажатие', async ({ page }) => {
  // Кнопка у нижнего края: раньше здесь появлялась панель «Позвонить» и перехватывала клик.
  await page.goto('/ceny/');
  await chooseCookies(page, 'denied');
  await phoneField(page).fill('123');
  const button = submitButton(page);
  await button.evaluate((node) => node.scrollIntoView({ block: 'end', behavior: 'instant' }));
  await phoneField(page).evaluate((node) => node.focus({ preventScroll: true }));
  const box = await button.boundingBox();
  await page.mouse.move((box?.x ?? 0) + 40, (box?.y ?? 0) + (box?.height ?? 0) / 2);
  await page.mouse.down();
  await page.waitForTimeout(60);
  await page.mouse.up();
  await expect(alertBox(page)).toBeVisible();
});

test('двойное нажатие создаёт одну заявку', async ({ page, phone }) => {
  await page.goto('/');
  await chooseCookies(page, 'denied');
  await phoneField(page).fill(phone.local);
  await submitButton(page).dblclick();
  await expect(page).toHaveURL('/spasibo/');
  expect(await messagesFor(page, phone.full)).toHaveLength(1);
});

test('без согласия метки не сохраняются между страницами', async ({ page, phone }) => {
  await page.goto('/?gclid=secret-click');
  await chooseCookies(page, 'denied');
  await page.goto('/ceny/');
  await phoneField(page).fill(phone.local);
  await submitButton(page).click();
  await expect(page).toHaveURL('/spasibo/');
  expect((await messagesFor(page, phone.full))[0]).not.toContain('secret-click');
});

test('с согласием метки доходят со следующей страницы', async ({ page, phone }) => {
  await page.goto('/lp/remont/?gclid=kept-click');
  await chooseCookies(page, 'granted');
  await page.goto('/ceny/');
  await phoneField(page).fill(phone.local);
  await submitButton(page).click();
  await expect(page).toHaveURL('/spasibo/');
  expect((await messagesFor(page, phone.full))[0]).toContain('gclid: kept-click');
});

test.describe('без JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  test('форма отправляется, ошибки сохраняют ввод', async ({ page, phone }) => {
    await page.goto('/ky/techet/');
    await page.locator('[name="phone"]').fill('123');
    await page.locator('[name="name"]').fill('Асан');
    await submitButton(page).click();
    await expect(page.locator('#phone-error')).toContainText('9 сан');
    await expect(page.locator('[name="name"]')).toHaveValue('Асан');
    await expect(page.locator('[name="issue"]')).toHaveValue('techet');
    await page.locator('[name="phone"]').fill(phone.local);
    await page.getByRole('button').click();
    await expect(page).toHaveURL('/ky/spasibo/');
    expect((await messagesFor(page, phone.full))[0]).toContain('Язык: кыргызский');
  });
});
