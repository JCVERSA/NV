/**
 * Generic atomic JSON store with debounced writes.
 *
 * - Writes to temp file + atomic rename (no partial reads)
 * - Debounced saves (default 500ms) to batch rapid updates
 * - TTL-based optional expiry for cache-like usage
 * - Type-safe with branded nominal types support
 */

import fs from "fs";
import path from "path";
import os from "os";

export interface JsonStoreOptions<T> {
  /** Directory for store files (default: os.tmpdir()/nebula-json-store) */
  dir?: string;
  /** Debounce delay in ms (default: 500ms) */
  debounceMs?: number;
  /** Optional TTL in ms for auto-expiry (e.g., 1 hour = 3600000) */
  ttlMs?: number;
  /** Custom serializer (default: JSON.stringify) */
  serialize?: (value: T) => string;
  /** Custom deserializer (default: JSON.parse) */
  deserialize?: (text: string) => T;
  /** Called before write for validation/transformation */
  beforeWrite?: (value: T) => T;
}

/**
 * Creates a persisted key-value store backed by individual JSON files.
 * Each key gets its own file for atomic updates and easy debugging.
 */
export function createJsonStore<T>(name: string, options: JsonStoreOptions<T> = {}) {
  const dir = options.dir || path.join(os.tmpdir(), "nebula-json-store", name);
  const debounceMs = options.debounceMs ?? 500;
  const ttlMs = options.ttlMs;
  const serialize = options.serialize ?? JSON.stringify;
  const deserialize = options.deserialize ?? JSON.parse;
  const beforeWrite = options.beforeWrite ?? ((v: T) => v);

  fs.mkdirSync(dir, { recursive: true });

  const pendingWrites = new Map<string, NodeJS.Timeout>();
  const memoryCache = new Map<string, { value: T; expiresAt: number }>();

  function filePath(key: string): string {
    // Sanitize key for filesystem safety
    const safe = key.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 200);
    return path.join(dir, `${safe}.json`);
  }

  function isExpired(entry: { value: T; expiresAt: number }): boolean {
    return ttlMs !== undefined && Date.now() > entry.expiresAt;
  }

  function stripMeta(obj: any): T {
    if (!obj || typeof obj !== "object") return obj;
    const { _meta, ...rest } = obj;
    return rest as T;
  }

  async function readFromDisk(key: string): Promise<T | null> {
    const fp = filePath(key);
    try {
      const content = await fs.promises.readFile(fp, "utf-8");
      const parsed = deserialize(content);
      if (ttlMs && parsed._meta?.expiresAt && Date.now() > parsed._meta.expiresAt) {
        await fs.promises.unlink(fp).catch(() => {});
        return null;
      }
      return stripMeta(parsed);
    } catch (e: any) {
      if (e.code === "ENOENT") return null;
      throw e;
    }
  }

  async function writeToDisk(key: string, value: T): Promise<void> {
    const fp = filePath(key);
    const tmp = `${fp}.tmp`;
    const toWrite = beforeWrite(value);
    const data = serialize(ttlMs ? { ...toWrite, _meta: { expiresAt: Date.now() + ttlMs } } : toWrite);
    await fs.promises.writeFile(tmp, data, "utf-8");
    await fs.promises.rename(tmp, fp);
  }

  return {
    /**
     * Get a value by key. Checks memory cache first, then disk.
     */
    async get(key: string): Promise<T | null> {
      const cached = memoryCache.get(key);
      if (cached && !isExpired(cached)) return cached.value;

      const value = await readFromDisk(key);
      if (value !== null) {
        memoryCache.set(key, { value, expiresAt: Date.now() + (ttlMs ?? 86400000) });
      }
      return value;
    },

    /**
     * Set a value. Writes are debounced.
     */
    async set(key: string, value: T): Promise<void> {
      memoryCache.set(key, { value, expiresAt: Date.now() + (ttlMs ?? 86400000) });

      const existing = pendingWrites.get(key);
      if (existing) clearTimeout(existing);

      const timeout = setTimeout(async () => {
        pendingWrites.delete(key);
        await writeToDisk(key, value);
      }, debounceMs);

      pendingWrites.set(key, timeout);
    },

    /**
     * Set a value and flush immediately (no debounce).
     */
    async setSync(key: string, value: T): Promise<void> {
      memoryCache.set(key, { value, expiresAt: Date.now() + (ttlMs ?? 86400000) });
      const existing = pendingWrites.get(key);
      if (existing) clearTimeout(existing);
      pendingWrites.delete(key);
      await writeToDisk(key, value);
    },

    /**
     * Delete a value from memory and disk.
     */
    async delete(key: string): Promise<void> {
      memoryCache.delete(key);
      const existing = pendingWrites.get(key);
      if (existing) {
        clearTimeout(existing);
        pendingWrites.delete(key);
      }
      await fs.promises.unlink(filePath(key)).catch(() => {});
    },

    /**
     * Check if a key exists (memory or disk).
     */
    async has(key: string): Promise<boolean> {
      const cached = memoryCache.get(key);
      if (cached && !isExpired(cached)) return true;
      try {
        await fs.promises.access(filePath(key));
        return true;
      } catch {
        return false;
      }
    },

    /**
     * Get all keys in the store.
     */
    async keys(): Promise<string[]> {
      const files = await fs.promises.readdir(dir).catch(() => []);
      return files
        .filter((f) => f.endsWith(".json"))
        .map((f) => f.slice(0, -5));
    },

    /**
     * Get all entries as key-value pairs.
     * Includes in-memory entries that haven't been flushed to disk yet.
     */
    async entries(): Promise<[string, T][]> {
      const diskKeys = await this.keys();
      const result: [string, T][] = [];
      const seen = new Set<string>();
      // First, get all keys from disk
      for (const k of diskKeys) {
        const v = await this.get(k);
        if (v !== null) {
          result.push([k, v]);
          seen.add(k);
        }
      }
      // Then add any keys from memory cache that aren't on disk yet
      for (const [k, cached] of memoryCache) {
        if (!seen.has(k) && !isExpired(cached)) {
          result.push([k, cached.value]);
        }
      }
      return result;
    },

    /**
     * Clear all entries (memory and disk).
     */
    async clear(): Promise<void> {
      memoryCache.clear();
      for (const t of pendingWrites.values()) clearTimeout(t);
      pendingWrites.clear();
      await fs.promises.rm(dir, { recursive: true, force: true });
      fs.mkdirSync(dir, { recursive: true });
    },

    /**
     * Flush all pending debounced writes.
     */
    async flush(): Promise<void> {
      const promises: Promise<void>[] = [];
      for (const [key, timeout] of pendingWrites) {
        clearTimeout(timeout);
        const cached = memoryCache.get(key);
        if (cached) {
          promises.push(writeToDisk(key, cached.value));
        }
      }
      pendingWrites.clear();
      await Promise.all(promises);
    },

    /**
     * Clean up expired entries from disk (call periodically).
     */
    async gc(): Promise<number> {
      if (!ttlMs) return 0;
      const files = await fs.promises.readdir(dir).catch(() => []);
      let removed = 0;
      for (const f of files) {
        if (!f.endsWith(".json")) continue;
        try {
          const content = await fs.promises.readFile(path.join(dir, f), "utf-8");
          const parsed = JSON.parse(content);
          if (parsed._meta?.expiresAt && Date.now() > parsed._meta.expiresAt) {
            await fs.promises.unlink(path.join(dir, f));
            removed++;
          }
        } catch {}
      }
      return removed;
    },

    /** Store directory path (for debugging) */
    get dir() {
      return dir;
    },
  };
}

/**
 * Creates a Map-like interface backed by JsonStore.
 * Useful for drop-in replacement of in-memory Maps.
 */
export function createMapStore<T>(name: string, options: JsonStoreOptions<T> = {}) {
  const store = createJsonStore<T>(name, options);
  return {
    async get(key: string): Promise<T | undefined> {
      const v = await store.get(key);
      return v ?? undefined;
    },
    async set(key: string, value: T): Promise<void> {
      await store.set(key, value);
    },
    async setSync(key: string, value: T): Promise<void> {
      await store.setSync(key, value);
    },
    async has(key: string): Promise<boolean> {
      return store.has(key);
    },
    async delete(key: string): Promise<boolean> {
      const existed = await store.has(key);
      await store.delete(key);
      return existed;
    },
    async keys(): Promise<string[]> {
      return store.keys();
    },
    async values(): Promise<T[]> {
      const entries = await store.entries();
      return entries.map(([, v]) => v);
    },
    async entries(): Promise<[string, T][]> {
      return store.entries();
    },
    async size(): Promise<number> {
      return (await store.keys()).length;
    },
    async clear(): Promise<void> {
      await store.clear();
    },
    async flush(): Promise<void> {
      await store.flush();
    },
  };
}

export default createJsonStore;