/** Client-side storage for the Memories page. Photos and videos are kept as files in the browser's IndexedDB,
 *  which (unlike localStorage) has room for large images and videos. */
export type MemoryRecord = { id: string; name: string; type: string; blob: Blob; addedAt: number };

const DB_NAME = "our-space-memories";
const STORE = "memories";

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") return reject(new Error("no-indexeddb"));
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains(STORE)) request.result.createObjectStore(STORE, { keyPath: "id" });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("open-failed"));
  });
}

function run<T>(mode: IDBTransactionMode, action: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return openDb().then((db) => new Promise<T>((resolve, reject) => {
    const tx = db.transaction(STORE, mode);
    const request = action(tx.objectStore(STORE));
    tx.oncomplete = () => { db.close(); resolve(request.result); };
    tx.onerror = () => { db.close(); reject(tx.error ?? new Error("transaction-failed")); };
    tx.onabort = () => { db.close(); reject(tx.error ?? new Error("transaction-aborted")); };
  }));
}

export async function loadMemories(): Promise<MemoryRecord[]> {
  const records = await run<MemoryRecord[]>("readonly", (store) => store.getAll());
  return records.sort((a, b) => a.addedAt - b.addedAt);
}

export async function saveMemory(record: MemoryRecord): Promise<void> {
  await run("readwrite", (store) => store.put(record));
}

export async function deleteMemory(id: string): Promise<void> {
  await run("readwrite", (store) => store.delete(id));
}