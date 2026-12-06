import type { VoterRecord } from '../types/voter';

const DB_NAME = 'voter_offline_db_v3';
const LEGACY_DB_NAME = 'voter_offline_db_v2';
const DB_VERSION = 1;
const STORE_NAME = 'datasets';
const RECORD_KEY = 'one_time_voters';
const LEGACY_LOCALSTORAGE_KEY = 'voter_search_custom_data_v1';

export interface StoredDataset {
  voters: VoterRecord[];
  sourceLabel: string;
  updatedAt: number;
}

function openDatabase(): Promise<IDBDatabase> {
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

export async function loadOfflineDataset(): Promise<StoredDataset | null> {
  try {
    localStorage.removeItem(LEGACY_LOCALSTORAGE_KEY);
  } catch {
    // Ignore storage access errors
  }

  try {
    if (typeof indexedDB !== 'undefined') {
      indexedDB.deleteDatabase(LEGACY_DB_NAME);
    }
  } catch {
    // Ignore IndexedDB delete errors
  }

  try {
    const db = await openDatabase();
    const result = await new Promise<StoredDataset | null>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(RECORD_KEY);
      req.onsuccess = () => resolve((req.result as StoredDataset | undefined) ?? null);
      req.onerror = () => reject(req.error);
    });
    db.close();
    if (result && Array.isArray(result.voters)) {
      return result;
    }
  } catch {
    // Ignore IndexedDB read errors
  }

  return null;
}

export async function saveOfflineDataset(
  voters: VoterRecord[],
  sourceLabel: string
): Promise<void> {
  const payload: StoredDataset = {
    voters,
    sourceLabel,
    updatedAt: Date.now(),
  };

  const db = await openDatabase();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    const req = store.put(payload, RECORD_KEY);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
  db.close();
}

export async function clearOfflineDataset(): Promise<void> {
  try {
    const db = await openDatabase();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const req = store.delete(RECORD_KEY);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
    db.close();
  } catch {
    // Ignore
  }
}
