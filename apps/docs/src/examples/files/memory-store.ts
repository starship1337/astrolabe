/** A place for files that forgets them with the page: for the editor's preview, a demo, a test. */
import type { FileStore } from '@astl/astrolabe/player';

export function filesInMemory(): FileStore {
  const kept = new Map<string, File>();
  return {
    kinds: ['image', 'pdf', 'audio'],
    async upload(file) {
      const address = crypto.randomUUID();
      kept.set(address, file);
      return { address };
    },
    async open(address) {
      const file = kept.get(address);
      if (file === undefined) throw new Error(`No file ${address}`);
      return file;
    },
    remove: (address) => kept.delete(address),
  };
}
