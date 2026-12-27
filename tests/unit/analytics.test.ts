import { beforeEach, describe, expect, it } from 'vitest';
import {
  parseAttribution,
  readAttribution,
  rememberAttribution,
} from '@/lib/analytics/attribution.ts';
import { rememberSuccess, takeSuccess } from '@/lib/analytics/events.ts';
import { safeStorage } from '@/lib/analytics/storage.ts';

class FakeStorage implements Storage {
  readonly #items = new Map<string, string>();
  get length() {
    return this.#items.size;
  }
  clear() {
    this.#items.clear();
  }
  key(index: number) {
    return [...this.#items.keys()][index] ?? null;
  }
  getItem(key: string) {
    return this.#items.get(key) ?? null;
  }
  setItem(key: string, value: string) {
    this.#items.set(key, value);
  }
  removeItem(key: string) {
    this.#items.delete(key);
  }
}

let store: FakeStorage;
beforeEach(() => {
  store = new FakeStorage();
});

describe('рекламные метки', () => {
  it('берёт только известные параметры', () => {
    expect(parseAttribution('?gclid=1&utm_source=google&phone=0700')).toEqual({
      gclid: '1',
      utm_source: 'google',
    });
  });

  it('сохраняет метки только с согласия и стирает при отказе', () => {
    rememberAttribution(store, '?gclid=1', false);
    expect(readAttribution(store, '')).toEqual({});
    rememberAttribution(store, '?gclid=1', true);
    expect(readAttribution(store, '')).toEqual({ gclid: '1' });
    expect(readAttribution(store, '?gclid=2')).toEqual({ gclid: '2' });
    rememberAttribution(store, '', false);
    expect(store.length).toBe(0);
  });
});

it('запрещённое браузером хранилище не ломает сайт', () => {
  const storage = safeStorage(() => {
    throw new DOMException('denied', 'SecurityError');
  });
  storage.setItem('a', '1');
  expect(storage.getItem('a')).toBe('1');
  storage.removeItem('a');
  expect(storage.getItem('a')).toBeNull();
});

it('успех заявки выдаётся один раз', () => {
  const params = { page_language: 'ru', page_type: 'home', placement: 'lead_form' };
  rememberSuccess(store, params);
  expect(takeSuccess(store)).toEqual(params);
  expect(takeSuccess(store)).toBeNull();
});
