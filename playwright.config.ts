import { defineConfig, devices } from '@playwright/test';

const browsers = {
  chromium: devices['Desktop Chrome'],
  firefox: devices['Desktop Firefox'],
  webkit: devices['Desktop Safari'],
};
const sizes = [
  { width: 320, height: 640 },
  { width: 390, height: 844 },
  { width: 768, height: 1024 },
  { width: 1440, height: 900 },
];

const node = 'node server/index.mjs';

export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  forbidOnly: true,
  retries: 0,
  workers: process.env['CI'] ? 2 : 6,
  reporter: [
    ['list', { printSteps: false }],
    ['html', { open: 'never' }],
  ],
  use: { baseURL: 'http://localhost:4500', locale: 'ru-RU', trace: 'retain-on-failure' },
  webServer: [
    { command: 'node tests/e2e/mock-telegram.mjs', url: 'http://localhost:4501/messages' },
    {
      command: node,
      url: 'http://localhost:4500/api/health',
      env: {
        PORT: '4500',
        TRUST_PROXY: '1',
        TELEGRAM_BOT_TOKEN: 'test',
        TELEGRAM_CHAT_ID: '1',
        TELEGRAM_API_BASE: 'http://localhost:4501',
        SMTP_URL: '',
      },
    },
    {
      command: node,
      url: 'http://localhost:4502/api/health',
      env: { PORT: '4502', OUT_DIR: 'dist-preview', TELEGRAM_BOT_TOKEN: '', SMTP_URL: '' },
    },
  ],
  projects: [
    ...Object.entries(browsers).flatMap(([name, device]) =>
      sizes.map((viewport) => ({
        name: `${name}-${viewport.width}`,
        testMatch: /(site|form|motion)\.spec\.ts/,
        use: { ...device, viewport },
      })),
    ),
    {
      name: 'chromium-http',
      testMatch: /(http|axe|gtm)\.spec\.ts/,
      use: { ...browsers.chromium },
    },
  ],
});
