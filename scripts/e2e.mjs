// Запускает E2E во всех браузерах. Если системе не хватает библиотек для WebKit,
// его тесты идут параллельно в официальном Docker-образе Playwright. Ничего не пропускается.
import { spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { userInfo } from 'node:os';
import { webkit } from '@playwright/test';

/** @param {string} command @param {string[]} args @returns {Promise<number>} */
const run = (command, args) =>
  new Promise((resolve) => {
    const child = spawn(command, args, { stdio: 'inherit' });
    child.on('error', (error) => {
      console.error(error.message);
      resolve(1);
    });
    child.on('exit', (code) => resolve(code ?? 1));
  });

const cli = 'node_modules/@playwright/test/cli.js';
const hasWebkit = await webkit.launch().then(
  (browser) => browser.close().then(() => true),
  () => false,
);

if (hasWebkit) {
  process.exitCode = await run(process.execPath, [cli, 'test']);
} else {
  const { version } = JSON.parse(
    readFileSync('node_modules/@playwright/test/package.json', 'utf8'),
  );
  const { uid, gid } = userInfo();
  console.log('WebKit не запускается в этой системе, его тесты идут в Docker.');
  const codes = await Promise.all([
    run(process.execPath, [
      cli,
      'test',
      '--workers=5',
      '--project=chromium-*',
      '--project=firefox-*',
    ]),
    // Без сети: новый интерфейс Docker обрывал запросы Chromium (ERR_NETWORK_CHANGED).
    run('docker', [
      ...[
        'run',
        '--rm',
        '--network=none',
        '--ipc=host',
        '--user',
        `${uid}:${gid}`,
        '--env',
        'HOME=/tmp',
      ],
      ...['--volume', `${process.cwd()}:/work:ro`, '--workdir', '/work'],
      `mcr.microsoft.com/playwright:v${version}-noble`,
      ...['node', cli, 'test', '--workers=4', '--project=webkit-*'],
      ...['--reporter=list', '--output=/tmp/results'],
    ]),
  ]);
  process.exitCode = Math.max(...codes);
}
