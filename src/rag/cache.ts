/** Small in-memory LRU cache with expiry, for AI answers to identical requests. */
import { createHash } from 'node:crypto';

export const hashKey = (...parts: unknown[]): string =>
  createHash('sha256').update(JSON.stringify(parts)).digest('hex');

export class TtlCache<T> {
  private items = new Map<string, { value: T; expires: number }>();
  hits = 0;
  misses = 0;

  constructor(
    private maxItems = 500,
    private ttlMs = 60 * 60 * 1000,
    private now: () => number = Date.now
  ) {}

  get(key: string): T | undefined {
    const item = this.items.get(key);
    if (!item || item.expires <= this.now()) {
      this.items.delete(key);
      this.misses++;
      return undefined;
    }
    // Re-insert so the oldest entry in the map is the least recently used.
    this.items.delete(key);
    this.items.set(key, item);
    this.hits++;
    return item.value;
  }

  set(key: string, value: T): void {
    this.items.delete(key);
    this.items.set(key, { value, expires: this.now() + this.ttlMs });
    if (this.items.size > this.maxItems) this.items.delete(this.items.keys().next().value!);
  }

  stats() {
    return { size: this.items.size, hits: this.hits, misses: this.misses };
  }
}
