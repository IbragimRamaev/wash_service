import { attributionKeys, type Attribution } from '../leads/attribution-keys.ts';

export function parseAttribution(search: string): Attribution {
  const params = new URLSearchParams(search);
  const result: Attribution = {};
  for (const key of attributionKeys) {
    const value = params.get(key)?.slice(0, 200);
    if (value) result[key] = value;
  }
  return result;
}

const STORAGE_KEY = 'ad_click';
type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

/** Сохраняет метки для следующих страниц, только если человек разрешил рекламные cookie. */
export function rememberAttribution(store: Store, search: string, allowed: boolean): void {
  if (!allowed) {
    store.removeItem(STORAGE_KEY);
    return;
  }
  const query = new URLSearchParams(Object.entries(parseAttribution(search))).toString();
  if (query) store.setItem(STORAGE_KEY, query);
}

/** Метки текущего адреса важнее сохранённых. */
export function readAttribution(store: Store, search: string): Attribution {
  const current = parseAttribution(search);
  return Object.keys(current).length > 0
    ? current
    : parseAttribution(store.getItem(STORAGE_KEY) ?? '');
}
