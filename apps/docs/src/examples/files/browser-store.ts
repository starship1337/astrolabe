/**
 * Keeps the files in the student's own browser, for a page that keeps the whole attempt there (`persist`): nothing is
 * sent, and no teacher sees them. A file is forgotten 30 days after it was attached.
 */
import type { FileStore } from '@astl/astrolabe/player';

const MONTH = 30 * 24 * 60 * 60 * 1000;

/** A file as the database has it: its bytes, for a private window of Safari takes no file there. */
interface Row {
  readonly bytes: ArrayBuffer;
  readonly type: string;
  readonly at: number;
}

/** Asks the browser's database for something. Resolves once it is done and, for a change, written. */
function ask<T>(mode: IDBTransactionMode, request: (kept: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    const opening = indexedDB.open('student-files', 1);
    opening.onupgradeneeded = () => opening.result.createObjectStore('files').createIndex('at', 'at');
    opening.onerror = () => reject(opening.error);
    opening.onsuccess = () => {
      const transaction = opening.result.transaction('files', mode);
      const asked = request(transaction.objectStore('files'));
      transaction.oncomplete = () => resolve(asked.result);
      transaction.onabort = () => reject(transaction.error);
    };
  });
}

export const files: FileStore = {
  // Recordings too: nobody else hears them.
  kinds: ['image', 'pdf', 'audio'],

  async upload(file) {
    const address = crypto.randomUUID();
    const row: Row = { bytes: await file.arrayBuffer(), type: file.type, at: Date.now() };
    await ask('readwrite', (kept) => {
      const old = kept.index('at').openKeyCursor(IDBKeyRange.upperBound(Date.now() - MONTH));
      old.onsuccess = () => {
        if (old.result === null) return;
        kept.delete(old.result.primaryKey);
        old.result.continue();
      };
      return kept.add(row, address);
    });
    return { address };
  },

  async open(address) {
    const row = await ask<Row | undefined>('readonly', (kept) => kept.get(address));
    if (row === undefined) throw new Error(`No file ${address} in this browser`);
    return new Blob([row.bytes], { type: row.type });
  },

  remove: (address) => ask('readwrite', (kept) => kept.delete(address)),
};
