import { writeFile } from 'node:fs/promises';
import node from '@astrojs/node';
import tailwindcss from '@tailwindcss/vite';
import type { AstroIntegration } from 'astro';
import { defineConfig } from 'astro/config';
import { loadEnv } from 'vite';
import { siteOrigin } from './src/config/site.ts';

const env = { ...loadEnv('', process.cwd(), ''), ...process.env };

let serverDir: URL;

/** Передаёт серверу решения, принятые при сборке: от них зависят заголовки. */
const buildInfo: AstroIntegration = {
  name: 'build-info',
  hooks: {
    'astro:config:done': ({ config }) => {
      serverDir = config.build.server;
    },
    'astro:build:done': async () => {
      const info = {
        indexable: env['SITE_ENV'] === 'production',
        gtm: Boolean(env['PUBLIC_GTM_ID']),
        turnstile: Boolean(env['PUBLIC_TURNSTILE_SITE_KEY']),
      };
      await writeFile(new URL('build-info.json', serverDir), JSON.stringify(info));
    },
  },
};

export default defineConfig({
  site: siteOrigin,
  outDir: env['OUT_DIR'] ?? './dist',
  // Единое правило «слеш в конце» для страниц обеспечивает server/index.mjs.
  // Значение 'always' ломало бы POST /api/lead редиректом.
  trailingSlash: 'ignore',
  // Режим 'jsx' (новое значение по умолчанию) склеивает слова на границе строк.
  compressHTML: true,
  build: { format: 'directory', inlineStylesheets: 'never' },
  adapter: node({ mode: 'standalone', bodySizeLimit: 16 * 1024 }),
  integrations: [buildInfo],
  // Origin, размер тела и частоту проверяет src/lib/leads: с понятными ответами и тестами.
  security: { checkOrigin: false },
  devToolbar: { enabled: false },
  vite: {
    plugins: [tailwindcss()],
    // CSP запрещает встроенные скрипты, поэтому мелкие модули не встраиваются в HTML.
    build: { assetsInlineLimit: 0 },
  },
});
