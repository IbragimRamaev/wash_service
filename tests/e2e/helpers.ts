import { test as base, expect, type Page } from '@playwright/test';

let counter = 0;

/** У каждого теста свой «клиент»: свой IP для лимита частоты и свой номер телефона. */
export const test = base.extend<{
  phone: { local: string; full: string };
  consoleErrors: string[];
}>({
  extraHTTPHeaders: async ({ browserName }, use, info) => {
    const n = ++counter;
    const network = browserName === 'webkit' ? 11 : 10;
    await use({ 'x-forwarded-for': `${network}.${info.workerIndex % 250}.${n >> 8}.${n & 255}` });
  },
  phone: async ({ browserName }, use) => {
    const random = String(Math.floor(Math.random() * 1e7)).padStart(7, '0');
    const digits = `${['chromium', 'firefox', 'webkit'].indexOf(browserName)}${random}`;
    await use({
      local: `07${digits.slice(0, 2)} ${digits.slice(2, 5)} ${digits.slice(5)}`,
      full: `+9967${digits}`,
    });
  },
  consoleErrors: async ({ page }, use) => {
    const errors: string[] = [];
    page.on('console', (message) => {
      if (message.type() === 'error') errors.push(message.text());
    });
    page.on('pageerror', (error) => errors.push(error.message));
    await use(errors);
  },
});
export { expect };

/** Одна страница каждого типа. */
export const samplePages = [
  '/',
  '/ne-slivaet-vodu/',
  '/remont-bosch/',
  '/ceny/',
  '/o-servise/',
  '/garantiya/',
  '/kontakty/',
  '/politika/',
  '/spasibo/',
  '/lp/remont/',
  '/lp/brendy/',
  '/ky/',
  '/ky/shumit/',
  '/ky/remont-indesit/',
  '/ky/lp/srochno/',
];

export async function chooseCookies(page: Page, choice: 'granted' | 'denied') {
  await page.locator(`[data-consent-choice="${choice}"]`).click();
}

export async function messagesFor(page: Page, phone: string): Promise<string[]> {
  const response = await page.request.get('http://localhost:4501/messages');
  return ((await response.json()) as string[]).filter((text) => text.includes(phone));
}

export interface LayerEvent {
  event?: string;
  [key: string]: unknown;
}

export const events = (page: Page, name: string) =>
  page.evaluate(
    (event) =>
      ((window.dataLayer ?? []) as { event?: string }[]).filter((item) => item.event === event),
    name,
  ) as Promise<LayerEvent[]>;
