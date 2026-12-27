import AxeBuilder from '@axe-core/playwright';
import { chooseCookies, expect, samplePages, test } from './helpers.ts';

for (const viewport of [
  { width: 390, height: 844 },
  { width: 1440, height: 900 },
]) {
  test.describe(`axe, ширина ${viewport.width}`, () => {
    test.use({ viewport });
    for (const path of [...samplePages, '/404-test/']) {
      test(path, async ({ page }) => {
        await page.goto(path);
        const scan = async () => {
          const { violations } = await new AxeBuilder({ page })
            .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'])
            .analyze();
          return violations
            .filter(({ impact }) => impact === 'serious' || impact === 'critical')
            .map(({ id, nodes }) => `${id}: ${nodes.map((node) => node.html).join(' | ')}`);
        };
        expect(await scan()).toEqual([]);
        await chooseCookies(page, 'denied');
        const submit = page.locator('[data-lead-form] button[type="submit"]');
        if ((await submit.count()) > 0) {
          await submit.click();
          await expect(page.locator('[data-form-error]')).toBeVisible();
          expect(await scan()).toEqual([]);
        }
      });
    }
  });
}
