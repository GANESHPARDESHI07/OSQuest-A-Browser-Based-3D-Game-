import { Logger } from '../core/Logger';
import { SaveData } from './SaveSchema';
import { migrateAndValidateSave } from './Migrations';

const log = new Logger('IndexedDBAdapter');
const DB_NAME = 'cs_universe_db';
const DB_VERSION = 1;
const STORE_NAME = 'saves';
const PRIMARY_SLOT_KEY = 'primary_save';
const FALLBACK_KEY = 'cs_universe_idb_fallback_v1';

/**
 * Structured IndexedDB persistence adapter with automatic fallback if IndexedDB
 * is unavailable (e.g., private browsing or Node test environments).
 */
export class IndexedDBAdapter {
  private openDb(): Promise<IDBDatabase> {
    return new Promise((resolve, reject) => {
      if (typeof indexedDB === 'undefined') {
        reject(new Error('IndexedDB unavailable'));
        return;
      }
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error ?? new Error('Failed to open IndexedDB'));
    });
  }

  async save(data: SaveData): Promise<void> {
    const payload = { ...data, savedAt: Date.now() };
    try {
      const db = await this.openDb();
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        const store = tx.objectStore(STORE_NAME);
        const req = store.put(payload, PRIMARY_SLOT_KEY);
        req.onsuccess = () => resolve();
        req.onerror = () => reject(req.error);
        tx.oncomplete = () => db.close();
      });
    } catch (err) {
      log.warn('IndexedDB save failed, using localStorage backup', err);
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(FALLBACK_KEY, JSON.stringify(payload));
      }
    }
  }

  async load(): Promise<{ data: SaveData; hasExisting: boolean; recovered: boolean }> {
    try {
      const db = await this.openDb();
      const raw = await new Promise<unknown>((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const store = tx.objectStore(STORE_NAME);
        const req = store.get(PRIMARY_SLOT_KEY);
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
        tx.oncomplete = () => db.close();
      });
      if (raw !== undefined && raw !== null) {
        const validated = migrateAndValidateSave(raw);
        return { data: validated.data, hasExisting: true, recovered: validated.recovered };
      }
    } catch (err) {
      log.warn('IndexedDB load unavailable, checking fallback storage', err);
    }

    if (typeof localStorage !== 'undefined') {
      const fallbackRaw = localStorage.getItem(FALLBACK_KEY);
      if (fallbackRaw) {
        try {
          const parsed = JSON.parse(fallbackRaw);
          const validated = migrateAndValidateSave(parsed);
          return { data: validated.data, hasExisting: true, recovered: validated.recovered };
        } catch {
          const validated = migrateAndValidateSave(null);
          return { data: validated.data, hasExisting: false, recovered: true };
        }
      }
    }

    const fresh = migrateAndValidateSave(null);
    return { data: fresh.data, hasExisting: false, recovered: false };
  }

  async clear(): Promise<void> {
    try {
      const db = await this.openDb();
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        const req = tx.objectStore(STORE_NAME).delete(PRIMARY_SLOT_KEY);
        req.onsuccess = () => resolve();
        req.onerror = () => reject(req.error);
        tx.oncomplete = () => db.close();
      });
    } catch {
      // Ignore
    }
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem(FALLBACK_KEY);
    }
  }
}
