/**
 * Sends a student's file to the host (`FileStore.upload`) and says how it ended, for the questions answered with one.
 * The host is given time, not trusted to end: a minute without a word of it, and at first the time the file takes on a
 * slow connection besides, and the player gives up. No element is in here, so the contract is tested without a page.
 */
import { FILE_SLOT_KIND, fitsAnswer, refusalOf } from '@astl/core';
import type { FileStore, FileUploadOptions } from '@astl/player';

/** How long a host may say nothing. */
export const SILENCE_MS = 60_000;
/** Bytes a millisecond on a slow connection: 50 kB a second. */
const SLOW = 50;

/** The address the host gave the file, or what went wrong: `refused` has the host's own words for it. */
export type Sent =
  | { readonly address: string }
  | { readonly problem: 'refused'; readonly words: string }
  | { readonly problem: 'failed' | 'slow' };

/**
 * Resolves with how it ended, or with null once `signal` aborts. The host's own signal aborts with it, and when the
 * player gives up. `progress` gets null for a word of the host that is no number.
 */
export function sendFile(
  store: FileStore,
  file: File,
  {
    element,
    signal,
    progress,
  }: Omit<FileUploadOptions, 'progress'> & { readonly progress: (fraction: number | null) => void },
): Promise<Sent | null> {
  return new Promise((resolve) => {
    const host = new AbortController();
    let timer: ReturnType<typeof setTimeout> | undefined;
    let over = false;
    const end = (how: Sent | null): void => {
      if (over) return;
      over = true;
      clearTimeout(timer);
      signal.removeEventListener('abort', stop);
      resolve(how);
    };
    const stop = (): void => {
      end(null);
      host.abort();
    };
    const wait = (ms: number): void => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        end({ problem: 'slow' });
        host.abort();
      }, ms);
    };
    if (signal.aborted) return end(null);
    signal.addEventListener('abort', stop);
    wait(SILENCE_MS + file.size / SLOW);
    const upload = async (): Promise<Sent> => {
      const given = await store.upload(file, {
        element,
        signal: host.signal,
        progress: (fraction) => {
          if (over) return;
          wait(SILENCE_MS);
          progress(Number.isFinite(fraction) ? Math.min(1, Math.max(0, fraction)) : null);
        },
      });
      const address: unknown = given?.address;
      // Nothing a slot could keep: the answer would be lost at the hand-in.
      if (typeof address !== 'string' || address.trim() === '' || !fitsAnswer(address, FILE_SLOT_KIND))
        throw new TypeError('FileStore.upload gave no address of up to 2000 characters');
      return { address };
    };
    upload().then(end, (error: unknown) => {
      if (over) return;
      const words = refusalOf(error);
      if (words === undefined) console.error(error);
      end(words === undefined ? { problem: 'failed' } : { problem: 'refused', words });
    });
  });
}
