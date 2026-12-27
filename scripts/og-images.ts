// Рисует картинки для соцсетей 1200×630 по заголовкам H1 из готовой сборки.
// Запуск после npm run build: npm run og
import { globSync, mkdirSync, readFileSync, rmSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { parse } from 'node-html-parser';
import sharp from 'sharp';

const root = new URL('..', import.meta.url).pathname;
const client = `${root}dist/client/`;
const font = readFileSync(`${root}src/assets/fonts/golos-text.woff2`).toString('base64');
const display = readFileSync(`${root}src/assets/fonts/rubik-800.woff2`).toString('base64');
const logo = readFileSync(`${root}public/favicon.svg`, 'utf8');

const html = (title: string, city: string) => `<!doctype html><style>
@font-face { font-family: Golos; src: url(data:font/woff2;base64,${font}); font-weight: 400 900; }
@font-face { font-family: Rubik; src: url(data:font/woff2;base64,${display}); font-weight: 800; }
* { margin: 0; box-sizing: border-box; }
body { width: 1200px; height: 630px; padding: 72px; display: flex; flex-direction: column;
  justify-content: space-between; background: #1338d6; color: #fff; font-family: Golos;
  border-left: 28px solid #ff6b3d; }
h1 { font-size: ${title.length > 48 ? 72 : 84}px; line-height: 1.08; font-family: Rubik; font-weight: 800; letter-spacing: -0.02em; text-wrap: balance; }
p { display: flex; align-items: center; gap: 24px; font-size: 38px; font-weight: 600; color: #fff; }
svg { width: 84px; }
</style><h1>${title}</h1><p>${logo}${city}</p>`;

rmSync(`${root}public/og`, { recursive: true, force: true });
mkdirSync(`${root}public/og`, { recursive: true });
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });

let count = 0;
for (const file of globSync('**/index.html', { cwd: client })) {
  const dom = parse(readFileSync(client + file, 'utf8'));
  const image = dom.querySelector('meta[property="og:image"]')?.getAttribute('content');
  const title = dom.querySelector('h1')?.text.trim();
  if (!image || !title) continue;
  const isKyrgyz = file.startsWith('ky/');
  await page.setContent(
    html(title, isKyrgyz ? 'Бишкек. Үйүңүзгө барып оңдойбуз' : 'Бишкек. Ремонт у вас дома'),
  );
  await page.evaluate(async () => {
    await document.fonts.ready;
  });
  await sharp(await page.screenshot())
    .png({ palette: true, colours: 64 })
    .toFile(`${root}public/og/${image.split('/').at(-1)}`);
  count++;
}
await browser.close();

await sharp(Buffer.from(logo), { density: 400 })
  .resize(180)
  .png()
  .toFile(`${root}public/apple-touch-icon.png`);
await sharp(Buffer.from(logo), { density: 400 })
  .resize(48)
  .png()
  .toFile(`${root}public/favicon-48.png`);
console.log(`Готово: ${count} изображений в public/og`);
