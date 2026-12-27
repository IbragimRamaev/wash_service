import { describe, expect, it } from 'vitest';
import { businessSchema, findPlaceholders } from '@/config/business.schema.ts';
import { business } from '@/config/business.ts';
import { validateLead } from '@/lib/leads/schema.ts';
import { filledBusiness } from '../fixtures/business.ts';

describe('validateLead', () => {
  it('требует только телефон', () => {
    expect(validateLead({ phone: '0700 123 456' })).toEqual({
      ok: true,
      data: { phone: '+996700123456', name: '', issue: '', comment: '' },
    });
  });

  it('различает пустой и неверный телефон', () => {
    expect(validateLead({ phone: '  ' })).toEqual({
      ok: false,
      errors: { phone: 'phone_required' },
    });
    expect(validateLead({})).toEqual({ ok: false, errors: { phone: 'phone_required' } });
    expect(validateLead({ phone: '123' })).toEqual({
      ok: false,
      errors: { phone: 'phone_invalid' },
    });
  });

  it('проверяет необязательные поля', () => {
    expect(
      validateLead({
        phone: '0700123456',
        name: 'а'.repeat(81),
        issue: 'unknown',
        comment: 'б'.repeat(1001),
      }),
    ).toEqual({
      ok: false,
      errors: { name: 'too_long', issue: 'issue_invalid', comment: 'too_long' },
    });
  });
});

describe('данные о бизнесе', () => {
  it('находит заглушки вместе с путём', () => {
    expect(findPlaceholders(business)).toContainEqual({ path: 'phone', token: 'TODO_PHONE' });
    expect(findPlaceholders(business)).toContainEqual({
      path: 'prices.visit',
      token: 'TODO_PRICE_VISIT',
    });
  });

  it('не находит заглушек в заполненных данных', () => {
    expect(findPlaceholders(filledBusiness)).toEqual([]);
  });

  it.each([
    { phone: '0700123456' },
    { phone: 'TODO' },
    { domain: 'https://example.kg/' },
    { reviews: [{ author: 'А', date: '2026-01-01', text: 'Хороший сервис', lang: 'ru' }] },
  ])('отклоняет неверное значение %o', (patch) => {
    expect(businessSchema.safeParse({ ...filledBusiness, ...patch }).success).toBe(false);
  });
});
