import { writeFile } from 'node:fs/promises';
import node from '@astrojs/node';
import tailwindcss from '@tailwindcss/vite';
import type { AstroIntegration } from 'astro';
import { defineConfig } from 'astro/config';
import { loadEnv } from 'vite';
import { siteOrigin } from './src/config/site.ts';

const env = { ...loadEnv('', process.cwd(), ''), ...process.env };

/** Передаёт серверу решения, принятые при сборке: от них зависят заголовки. */
const buildInfo: AstroIntegration = {
  name: 'build-info',
  hooks: {
    'astro:build:done': async () => {
      const info = {
        indexable: env['SITE_ENV'] === 'production',
        gtm: Boolean(env['PUBLIC_GTM_ID']),
        turnstile: Boolean(env['PUBLIC_TURNSTILE_SITE_KEY']),
      };
      await writeFile(
        new URL('./dist/server/build-info.json', import.meta.url),
        JSON.stringify(info),
      );
    },
  },
};

export default defineConfig({
  site: siteOrigin,
  // Единое правило «слеш в конце» для страниц обеспечивает server/index.mjs.
  // Значение 'always' ломало бы POST /api/lead редиректом.
  trailingSlash: 'ignore',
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
