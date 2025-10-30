import { PersistedClient, Persister } from '@tanstack/query-persist-client-core';

const DB_NAME = 'gg-react-query-cache';
const STORE_NAME = 'query-cache';
const DB_VERSION = 1;
const CACHE_KEY = 'root';

const isBrowser = typeof window !== 'undefined';
const hasIndexedDB = () => isBrowser && 'indexedDB' in window;

const openDatabase = (): Promise<IDBDatabase> =>
  new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });

const setItem = async (value: string) => {
  const db = await openDatabase();
  return new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    const request = store.put(value, CACHE_KEY);

    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error);
    tx.oncomplete = () => db.close();
    tx.onerror = () => reject(tx.error);
  });
};

const getItem = async (): Promise<string | undefined> => {
  const db = await openDatabase();
  return new Promise<string | undefined>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const store = tx.objectStore(STORE_NAME);
    const request = store.get(CACHE_KEY);

    request.onsuccess = () => resolve(request.result as string | undefined);
    request.onerror = () => reject(request.error);
    tx.oncomplete = () => db.close();
    tx.onerror = () => reject(tx.error);
  });
};

const removeItem = async () => {
  const db = await openDatabase();
  return new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    const request = store.delete(CACHE_KEY);

    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error);
    tx.oncomplete = () => db.close();
    tx.onerror = () => reject(tx.error);
  });
};

const safePersister: Persister = {
  persistClient: async () => {},
  restoreClient: async () => undefined,
  removeClient: async () => {},
};

export const createIndexedDbPersister = (): Persister => {
  if (!hasIndexedDB()) {
    return safePersister;
  }

  return {
    persistClient: async (client: PersistedClient) => {
      await setItem(JSON.stringify(client));
    },
    restoreClient: async () => {
      try {
        const cached = await getItem();
        if (!cached) {
          return undefined;
        }
        return JSON.parse(cached) as PersistedClient;
      } catch (error) {
        console.error('Failed to restore query cache from IndexedDB', error);
        return undefined;
      }
    },
    removeClient: async () => {
      await removeItem();
    },
  };
};
