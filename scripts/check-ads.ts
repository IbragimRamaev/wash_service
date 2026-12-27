// Проверяет объявления из docs/google-ads/ads.md: число строк, длину и повторы.
import { readFileSync } from 'node:fs';

const LIMITS = { Заголовки: { count: 15, max: 30 }, Описания: { count: 4, max: 90 } } as const;
const isSection = (name: string): name is keyof typeof LIMITS => name in LIMITS;

const problems: string[] = [];
const groups = readFileSync(new URL('../docs/google-ads/ads.md', import.meta.url), 'utf8')
  .split(/^## /m)
  .slice(1);

for (const group of groups) {
  const name = group.slice(0, group.indexOf('\n')).trim();
  if (!/^Посадочная: `\/\S*`$/m.test(group)) problems.push(`${name}: нет посадочной страницы`);
  const sections = new Map(
    group
      .split(/^### /m)
      .slice(1)
      .map((section): [string, string[]] => {
        const [title = '', ...lines] = section.split('\n');
        return [title.trim(), lines.flatMap((line) => /^\d+\. (.+)$/.exec(line)?.[1] ?? [])];
      }),
  );
  for (const section of Object.keys(LIMITS).filter(isSection)) {
    const { count, max } = LIMITS[section];
    const items = sections.get(section) ?? [];
    if (items.length !== count) {
      problems.push(`${name}: ${section}: ${items.length} вместо ${count}`);
    }
    if (new Set(items.map((item) => item.toLowerCase())).size !== items.length) {
      problems.push(`${name}: ${section}: есть повторы`);
    }
    for (const item of items) {
      const length = [...item].length;
      if (length > max) problems.push(`${name}: «${item}»: ${length} знаков, максимум ${max}`);
      if (section === 'Заголовки' && item.includes('!')) {
        problems.push(`${name}: «${item}»: Google не допускает «!» в заголовках`);
      }
    }
  }
}

if (groups.length === 0) problems.push('Не найдено ни одной группы объявлений');
if (problems.length > 0) {
  console.error(problems.join('\n'));
  process.exit(1);
}
console.log(`Объявления в порядке, групп: ${groups.length}.`);
