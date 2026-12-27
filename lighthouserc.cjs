const base = 'http://localhost:4510';
const quality = {
  'categories:performance': ['error', { minScore: 0.95 }],
  'categories:accessibility': ['error', { minScore: 0.95 }],
  'categories:best-practices': ['error', { minScore: 0.95 }],
  'largest-contentful-paint': ['error', { maxNumericValue: 2000 }],
  'cumulative-layout-shift': ['error', { maxNumericValue: 0.05 }],
  'total-blocking-time': ['error', { maxNumericValue: 150 }],
};

module.exports = {
  ci: {
    collect: {
      startServerCommand: 'PORT=4510 node server/index.mjs',
      startServerReadyPattern: 'listening',
      url: ['/', '/ky/', '/ne-slivaet-vodu/', '/remont-lg/', '/ceny/', '/lp/remont/'].map(
        (path) => base + path,
      ),
      // Один прогон для быстрой локальной проверки, медиана из трёх в CI.
      numberOfRuns: process.env.CI ? 3 : 1,
      settings: { chromeFlags: '--headless=new --no-sandbox' },
    },
    assert: {
      assertMatrix: [
        { matchingUrlPattern: '.*', assertions: quality },
        {
          // Рекламные страницы закрыты noindex намеренно, поэтому SEO у них не измеряется.
          matchingUrlPattern: '^(?!.*/lp/).*$',
          assertions: { 'categories:seo': ['error', { minScore: 0.95 }] },
        },
      ],
    },
    upload: { target: 'filesystem', outputDir: '.lighthouseci/reports' },
  },
};
