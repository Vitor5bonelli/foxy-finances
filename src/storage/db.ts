import { openDB, type IDBPDatabase } from 'idb';
import type { AppData, Settings } from '../domain/types';
import { newId } from '../domain/ids';
import { createSeedData } from './seed';

export type StoreName = 'accounts' | 'cards' | 'categories' | 'transactions' | 'recurring' | 'budgets' | 'goals' | 'goalContributions';

const DB_NAME = 'foxy-finances';
const SETTINGS_KEY = 'settings';
const STORES: StoreName[] = ['accounts', 'cards', 'categories', 'transactions', 'recurring', 'budgets', 'goals', 'goalContributions'];

let dbPromise: Promise<IDBPDatabase> | null = null;

function getDb(): Promise<IDBPDatabase> {
  if (!dbPromise) {
    const p = openDB(DB_NAME, 1, {
      upgrade(db) {
        for (const s of STORES) db.createObjectStore(s, { keyPath: s === 'budgets' ? 'categoryId' : 'id' });
        db.createObjectStore('settings');
      },
    });
    p.catch(() => {
      if (dbPromise === p) dbPromise = null;
    });
    dbPromise = p;
  }
  return dbPromise;
}

export async function closeDb(): Promise<void> {
  if (!dbPromise) return;
  const p = dbPromise;
  dbPromise = null;
  (await p).close();
}

export async function loadAll(): Promise<AppData> {
  const db = await getDb();
  const st = db.transaction([...STORES, 'settings'], 'readwrite');
  if ((await st.objectStore('settings').get(SETTINGS_KEY)) === undefined) {
    const seed = createSeedData(newId);
    for (const s of STORES) for (const v of seed[s]) st.objectStore(s).put(v);
    st.objectStore('settings').put(seed.settings, SETTINGS_KEY);
  }
  await st.done;
  const t = db.transaction([...STORES, 'settings'], 'readonly');
  const [accounts, cards, categories, transactions, recurring, budgets, goals, goalContributions, settings] = await Promise.all([
    ...STORES.map((s) => t.objectStore(s).getAll()),
    t.objectStore('settings').get(SETTINGS_KEY),
  ]);
  return { accounts, cards, categories, transactions, recurring, budgets, goals, goalContributions, settings } as AppData;
}

export async function put<T>(store: StoreName, value: T): Promise<void> {
  await (await getDb()).put(store, value);
}

export async function putMany<T>(store: StoreName, values: T[]): Promise<void> {
  const t = (await getDb()).transaction(store, 'readwrite');
  for (const v of values) t.store.put(v);
  await t.done;
}

export async function remove(store: StoreName, key: string): Promise<void> {
  await (await getDb()).delete(store, key);
}

export async function removeMany(store: StoreName, keys: string[]): Promise<void> {
  const t = (await getDb()).transaction(store, 'readwrite');
  for (const k of keys) t.store.delete(k);
  await t.done;
}

export async function saveSettings(s: Settings): Promise<void> {
  await (await getDb()).put('settings', s, SETTINGS_KEY);
}

export async function replaceAll(data: AppData): Promise<void> {
  const db = await getDb();
  const t = db.transaction([...STORES, 'settings'], 'readwrite');
  const pending: Promise<unknown>[] = [];
  try {
    for (const s of STORES) {
      const os = t.objectStore(s);
      pending.push(os.clear());
      for (const v of data[s]) pending.push(os.put(v));
    }
    const ss = t.objectStore('settings');
    pending.push(ss.clear(), ss.put(data.settings, SETTINGS_KEY));
  } catch (e) {
    for (const p of pending) p.catch(() => undefined);
    t.abort();
    await t.done.catch(() => undefined);
    throw e;
  }
  for (const p of pending) p.catch(() => undefined);
  await t.done;
}

export async function requestPersist(): Promise<boolean> {
  try {
    return (await navigator.storage?.persist?.()) ?? false;
  } catch {
    return false;
  }
}
