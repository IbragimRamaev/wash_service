import { describe, expect, it } from 'vitest';
import { formatPhone, normalizePhone } from '@/lib/leads/phone.ts';

describe('normalizePhone', () => {
  it.each([
    '+996700123456',
    '996700123456',
    '0700123456',
    '700123456',
    '00996700123456',
    '0700 12-34-56',
    '+996 (700) 123-456',
    ' +996 700 123 456 ',
    '0(700)12.34.56',
    '+996\u00a0700\u00a0123\u00a0456',
  ])('принимает %s', (input) => {
    expect(normalizePhone(input)).toBe('+996700123456');
  });

  it.each([
    '',
    '12345',
    '+7 900 123 45 67',
    '07001234567',
    '0100123456',
    'позвоните',
    '0700123456 Аня',
  ])('отклоняет «%s»', (input) => {
    expect(normalizePhone(input)).toBeNull();
  });
});

it('форматирует номер, а заглушку не трогает', () => {
  expect(formatPhone('+996700123456')).toBe('+996 700 123 456');
  expect(formatPhone('TODO_PHONE')).toBe('TODO_PHONE');
});
