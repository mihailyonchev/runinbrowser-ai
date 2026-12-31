import type { StoredDocument } from "./types";

/** Documents live in IndexedDB: localStorage is too small, and chats already share it. */

const DB_NAME = "pocket-brain";
const STORE = "documents";
const BY_CONVERSATION = "conversationId";
/** Documents of an unsent chat have no saved conversation yet, possibly in another tab. */
const ORPHAN_AGE_MS = 24 * 60 * 60 * 1000;

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      request.result
        .createObjectStore(STORE, { keyPath: "id" })
        .createIndex(BY_CONVERSATION, BY_CONVERSATION);
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("IndexedDB is unavailable"));
  });
}

async function run<T>(
  mode: IDBTransactionMode,
  work: (store: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  const db = await openDb();
  try {
    return await new Promise<T>((resolve, reject) => {
      const transaction = db.transaction(STORE, mode);
      const request = work(transaction.objectStore(STORE));
      transaction.oncomplete = () => resolve(request.result);
      transaction.onerror = () => reject(transaction.error ?? new Error("Storage failed"));
      transaction.onabort = () => reject(transaction.error ?? new Error("Storage failed"));
    });
  } finally {
    db.close();
  }
}

export async function loadDocuments(conversationId: string): Promise<StoredDocument[]> {
  const found = await run<StoredDocument[]>("readonly", (store) =>
    store.index(BY_CONVERSATION).getAll(conversationId),
  );
  return found.sort((a, b) => a.addedAt - b.addedAt);
}

export const saveDocument = (doc: StoredDocument) => run("readwrite", (store) => store.put(doc));
export const deleteDocument = (id: string) => run("readwrite", (store) => store.delete(id));
export const deleteAllDocuments = () => run("readwrite", (store) => store.clear());

export async function deleteDocumentsOf(conversationId: string) {
  for (const doc of await loadDocuments(conversationId)) await deleteDocument(doc.id);
}

/** Remove documents whose chat is gone, e.g. dropped because the history was full. */
export async function pruneDocuments(conversationIds: ReadonlySet<string>) {
  const all = await run<StoredDocument[]>("readonly", (store) => store.getAll());
  const cutoff = Date.now() - ORPHAN_AGE_MS;
  for (const doc of all) {
    if (!conversationIds.has(doc.conversationId) && doc.addedAt < cutoff) {
      await deleteDocument(doc.id);
    }
  }
}
