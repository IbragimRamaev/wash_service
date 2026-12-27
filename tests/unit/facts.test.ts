import { describe, expect, it } from 'vitest';
import { business } from '@/config/business.ts';
import { createFacts, fillFacts } from '@/lib/facts.ts';
import { parseRichText } from '@/lib/rich-text.ts';
import { filledBusiness } from '../fixtures/business.ts';

const plain = (value: string) => value.replaceAll('\u00a0', ' ');

describe('createFacts', () => {
  it('показывает заполненные данные по-русски', () => {
    const facts = createFacts(filledBusiness, 'ru');
    expect(facts.phone).toBe('+996 700 123 456');
    expect(facts.phoneHref).toBe('tel:+996700123456');
    expect(facts.whatsappHref).toMatch(/^https:\/\/wa\.me\/996700123456\?text=%D0/);
    expect(facts.hours).toBe('ежедневно, 09:00–20:00');
    expect(facts.visitPrice).toBe('бесплатно');
    expect(plain(facts.diagnosticsPrice)).toBe('500 сом');
    expect(plain(facts.minPrice)).toBe('от 1 500 сом');
    expect(plain(facts.warrantyLabor)).toBe('3 месяца');
    expect(plain(facts.warrantyParts)).toBe('6 месяцев');
    expect(facts.payment).toBe('наличные, оплата по QR-коду');
    expect(facts.legalUpdated).toBe('15.01.2027');
  });

  it('показывает заполненные данные по-кыргызски', () => {
    const facts = createFacts(filledBusiness, 'ky');
    expect(plain(facts.minPrice)).toBe('1 500 сомдон');
    expect(plain(facts.warrantyLabor)).toBe('3 ай');
    expect(facts.address).toBe('Тест көчөсү, 1');
  });

  it('перечисляет дни, если работаем не каждый день', () => {
    const facts = createFacts(
      { ...filledBusiness, hours: { days: ['Mo', 'Sa'], opens: '10:00', closes: '18:00' } },
      'ru',
    );
    expect(facts.hours).toBe('пн, сб, 10:00–18:00');
  });

  it('оставляет заглушки видимыми', () => {
    expect(createFacts(business, 'ru').phone).toBe('TODO_PHONE');
  });
});

describe('тексты', () => {
  it('подставляет факты и не принимает опечатки', () => {
    const facts = createFacts(filledBusiness, 'ru');
    expect(fillFacts('Пишите: {{email}}', facts)).toBe('Пишите: test@example.kg');
    expect(() => fillFacts('{{emial}}', facts)).toThrow('emial');
    expect(() => fillFacts('{{toString}}', facts)).toThrow('toString');
  });

  it('разбирает ссылки, выделение и заглушки', () => {
    expect(parseRichText('См. [цены](/ceny/) и **важно** TODO_PHONE.', 'ky')).toEqual([
      { type: 'text', text: 'См. ' },
      { type: 'link', text: 'цены', href: '/ky/ceny/' },
      { type: 'text', text: ' и ' },
      { type: 'strong', text: 'важно' },
      { type: 'text', text: ' ' },
      { type: 'todo', text: 'TODO_PHONE' },
      { type: 'text', text: '.' },
    ]);
  });
});
