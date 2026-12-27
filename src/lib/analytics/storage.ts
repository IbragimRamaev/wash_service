export type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

/**
 * Если браузер запрещает хранилище, обращение к нему выбрасывает ошибку.
 * Тогда данные живут до закрытия страницы, а форма и кнопки продолжают работать.
 */
export function safeStorage(open: () => Storage): Store {
  try {
    const storage = open();
    storage.setItem('storage_test', '1');
    storage.removeItem('storage_test');
    return storage;
  } catch {
    const memory = new Map<string, string>();
    return {
      getItem: (key) => memory.get(key) ?? null,
      setItem: (key, value) => void memory.set(key, value),
      removeItem: (key) => void memory.delete(key),
    };
  }
}
