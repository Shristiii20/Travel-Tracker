/**
 * A tiny in-memory cache where every entry expires after `ttlMs`.
 * Used so we don't call a third-party API again and again for the same
 * country. It lives in this Node process only (it resets on restart), which
 * is fine for public data like "population of Japan".
 */
export class TtlCache {
  constructor(ttlMs, maxEntries = 500) {
    this.ttlMs = ttlMs;
    this.maxEntries = maxEntries;
    this.store = new Map(); // key -> { value, expiresAt }
  }

  get(key) {
    const hit = this.store.get(key);
    if (!hit) return undefined;
    if (Date.now() > hit.expiresAt) {
      this.store.delete(key); // expired
      return undefined;
    }
    return hit.value;
  }

  set(key, value) {
    // A Map remembers insertion order, so the first key is the oldest one.
    if (this.store.size >= this.maxEntries) {
      this.store.delete(this.store.keys().next().value);
    }
    this.store.set(key, { value, expiresAt: Date.now() + this.ttlMs });
  }
}