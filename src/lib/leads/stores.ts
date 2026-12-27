export interface RateLimiter {
  /** true, если запрос укладывается в лимит. */
  allow(key: string): Promise<boolean>;
}

/** Скользящее окно в памяти процесса. Для нескольких копий сервера нужен общий Redis. */
export class MemoryRateLimiter implements RateLimiter {
  readonly #hits = new Map<string, number[]>();
  readonly #limit: number;
  readonly #windowMs: number;
  readonly #now: () => number;

  constructor(limit: number, windowMs: number, now: () => number = Date.now) {
    this.#limit = limit;
    this.#windowMs = windowMs;
    this.#now = now;
  }

  allow(key: string): Promise<boolean> {
    const now = this.#now();
    const since = now - this.#windowMs;
    if (this.#hits.size > 5000) {
      for (const [stored, times] of this.#hits) {
        if ((times.at(-1) ?? 0) <= since) this.#hits.delete(stored);
      }
    }
    const recent = (this.#hits.get(key) ?? []).filter((time) => time > since);
    const allowed = recent.length < this.#limit;
    if (allowed) recent.push(now);
    this.#hits.set(key, recent);
    return Promise.resolve(allowed);
  }
}

export interface IdempotencyStore {
  /**
   * Выполняет work один раз для ключа. Параллельные и повторные вызовы получают тот же результат.
   * Неудача (null) не запоминается: человек может отправить форму ещё раз.
   */
  once(key: string, work: () => Promise<string | null>): Promise<string | null>;
}

export class MemoryIdempotencyStore implements IdempotencyStore {
  readonly #entries = new Map<string, { expires: number; result: Promise<string | null> }>();
  readonly #ttlMs: number;
  readonly #now: () => number;

  constructor(ttlMs: number, now: () => number = Date.now) {
    this.#ttlMs = ttlMs;
    this.#now = now;
  }

  async once(key: string, work: () => Promise<string | null>): Promise<string | null> {
    const now = this.#now();
    for (const [stored, entry] of this.#entries) {
      if (entry.expires > now) break;
      this.#entries.delete(stored);
    }
    const existing = this.#entries.get(key);
    if (existing) return existing.result;

    const result = work();
    this.#entries.set(key, { expires: now + this.#ttlMs, result });
    try {
      const value = await result;
      if (value === null) this.#entries.delete(key);
      return value;
    } catch (error) {
      this.#entries.delete(key);
      throw error;
    }
  }
}
