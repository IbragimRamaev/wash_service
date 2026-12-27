import { expect, it } from 'vitest';
import { stepWater, surfacePath } from '@/scripts/water.ts';

it('вода не выплёскивается за пределы и успокаивается', () => {
  const heights = Array.from({ length: 17 }, () => 0);
  const speeds = heights.map((_, index) => (index === 8 ? 40 : 0));
  let highest = 0;
  for (let step = 0; step < 1500; step++) {
    stepWater(heights, speeds);
    highest = Math.max(highest, ...heights.map(Math.abs));
  }
  expect(highest).toBeGreaterThan(1);
  expect(highest).toBeLessThanOrEqual(34);
  expect(Math.max(...heights.map(Math.abs))).toBeLessThan(0.5);
});

it('контур воды замкнут и не содержит ошибок вычислений', () => {
  const path = surfacePath([0, 5, -5, 0]);
  expect(path).toMatch(/^M100 270\.0Q.*V470H100Z$/);
  expect(path).not.toMatch(/NaN|undefined/);
});
