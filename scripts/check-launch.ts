import { findPlaceholders } from '../src/config/business.schema.ts';
import { business } from '../src/config/business.ts';

const missing = findPlaceholders(business);
if (missing.length > 0) {
  console.error(
    `Сайт не готов к запуску. Заполните в src/config/business.ts (${missing.length}):\n`,
  );
  for (const { path, token } of missing) console.error(`  ${path.padEnd(36)} ${token}`);
  console.error('\nОписание каждого поля есть в LAUNCH_CHECKLIST.md.');
  process.exit(1);
}
console.log('Все данные о бизнесе заполнены. Остальные пункты запуска: LAUNCH_CHECKLIST.md.');
