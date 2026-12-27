// Lighthouse CI на production-сборке с порогами из lighthouserc.cjs.
import { execFileSync } from 'node:child_process';
import { chromium } from '@playwright/test';

execFileSync(process.execPath, ['node_modules/@lhci/cli/src/cli.js', 'autorun'], {
  env: { CHROME_PATH: chromium.executablePath(), ...process.env },
  stdio: 'inherit',
});
