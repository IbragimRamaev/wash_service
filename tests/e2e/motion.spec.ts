import { chooseCookies, expect, test } from './helpers.ts';

const water = '[data-water]';

test('машина показывает выбранную поломку и ведёт на её страницу', async ({ page }) => {
  await page.goto('/');
  await chooseCookies(page, 'denied');
  const puddle = page.locator('[data-machine] .puddle');
  const link = page.getByRole('link', { name: 'Что проверить и сколько стоит' });
  await expect(puddle).toHaveCSS('opacity', '0');
  await expect(link).toBeHidden();
  await page.getByText('Течёт', { exact: true }).first().click();
  await expect(page.getByRole('radio', { name: 'Течёт' })).toBeChecked();
  await expect(puddle).toHaveCSS('opacity', '1');
  await expect(link).toHaveCount(1);
  await link.click();
  await expect(page).toHaveURL('/techet/');
});

test('анимацию можно остановить, и выбор сохраняется', async ({ page }) => {
  await page.goto('/');
  await chooseCookies(page, 'denied');
  const surface = page.locator(water);
  const toggle = page.locator('[data-motion-toggle]');
  await toggle.scrollIntoViewIfNeeded();
  const first = await surface.getAttribute('d');
  await expect.poll(() => surface.getAttribute('d')).not.toBe(first);

  await toggle.click();
  await expect(toggle).toHaveText('Включить анимацию');
  await expect(page.locator('html')).not.toHaveClass(/motion/);
  const stopped = await surface.getAttribute('d');
  await page.waitForTimeout(300);
  expect(await surface.getAttribute('d')).toBe(stopped);

  await page.reload();
  await expect(toggle).toHaveText('Включить анимацию');
  await expect(page.locator('html')).not.toHaveClass(/motion/);
});

test('карточки поднимаются при прокрутке, шланг наполняется', async ({ page }) => {
  await page.goto('/');
  await chooseCookies(page, 'denied');
  await expect(page.locator('.rise-later')).not.toHaveCount(0);
  await page.locator('[data-hose]').scrollIntoViewIfNeeded();
  await page.evaluate(() => window.scrollTo({ top: 1e6, behavior: 'instant' }));
  await expect
    .poll(() =>
      page
        .locator('[data-hose]')
        .evaluate((node) => getComputedStyle(node).getPropertyValue('--p')),
    )
    .toBe('1');
  // Каждая карточка встаёт на место, как только попадает на экран.
  for (const card of await page.locator('[data-rise] > *').all()) {
    await card.evaluate((node) => node.scrollIntoView({ block: 'center', behavior: 'instant' }));
    await expect(card).not.toHaveClass(/rise-later/);
  }
});

test.describe('уменьшенное движение', () => {
  test.use({ contextOptions: { reducedMotion: 'reduce' } });
  test('ничего не двигается и ничего не спрятано', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('[data-consent]')).toBeVisible();
    await expect(page.locator('html')).not.toHaveClass(/motion/);
    await expect(page.locator('.rise-later')).toHaveCount(0);
    await expect(page.locator('[data-motion-toggle]')).toBeHidden();
    expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
  });
});

test.describe('без JavaScript', () => {
  test.use({ javaScriptEnabled: false });
  test('переключатели поломок работают', async ({ page }) => {
    await page.goto('/');
    await page.locator('label', { hasText: 'Не включается' }).click();
    await expect(page.getByRole('radio', { name: 'Не включается' })).toBeChecked();
    await expect(page.getByRole('link', { name: 'Что проверить и сколько стоит' })).toBeVisible();
  });
});
