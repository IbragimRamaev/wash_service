// Собирает сайт в двух режимах для тестов: production в dist и preview в dist-preview.
// Ключи из локального .env не должны влиять на проверку, поэтому они сброшены.
import { execFileSync } from 'node:child_process';

const clean = { PUBLIC_GTM_ID: '', PUBLIC_TURNSTILE_SITE_KEY: '' };
for (const [SITE_ENV, OUT_DIR] of [
  ['production', 'dist'],
  ['preview', 'dist-preview'],
]) {
  execFileSync(process.execPath, ['node_modules/astro/bin/astro.mjs', 'build'], {
    env: { ...process.env, ...clean, SITE_ENV, OUT_DIR },
    stdio: ['ignore', 'ignore', 'inherit'],
  });
  console.log(`Собрано: ${SITE_ENV} → ${OUT_DIR}`);
}
