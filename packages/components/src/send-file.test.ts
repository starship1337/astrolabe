/**
 * The contract with a host's file store: what it gets, what counts as an address, how it says no, and how long the
 * player waits for it.
 */
import { UploadRefused } from '@astl/core';
import type { FileStore, FileUploadOptions } from '@astl/player';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { type Sent, SILENCE_MS, sendFile } from './send-file.js';

const PHOTO = new File(['x'.repeat(5000)], 'model.jpg', { type: 'image/jpeg' });

/** A host that does what `upload` says; what the student's page saw of it. */
function sending(upload: (file: File, options: FileUploadOptions) => unknown, file: File = PHOTO) {
  const student = new AbortController();
  const progress: (number | null)[] = [];
  const seen: { how?: Sent | null; options?: FileUploadOptions } = {};
  const store: FileStore = {
    upload: (given, options) => {
      expect(given).toBe(file);
      seen.options = options;
      return upload(given, options) as Promise<{ address: string }>;
    },
  };
  const ended = sendFile(store, file, {
    element: 'kphoto',
    signal: student.signal,
    progress: (fraction) => progress.push(fraction),
  }).then((how) => {
    seen.how = how;
    return how;
  });
  return { student, progress, seen, ended };
}
const never = () => new Promise(() => undefined);

beforeEach(() => {
  vi.useFakeTimers();
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('a file sent to the host', () => {
  it('ends with the address the host gives; the host knows the question', async () => {
    const { ended, seen } = sending(async () => ({ address: 'files/7' }));
    expect(await ended).toEqual({ address: 'files/7' });
    expect(seen.options).toMatchObject({ element: 'kphoto' });
    expect(seen.options?.signal.aborted).toBe(false);
    expect(vi.getTimerCount()).toBe(0);
    expect(console.error).not.toHaveBeenCalled();
  });

  it('shows how much is there, as a part of the whole whatever the host says', async () => {
    const { ended, progress } = sending(async (_file, options) => {
      for (const fraction of [0, 0.25, 7, -1, Number.NaN]) options.progress(fraction);
      return { address: 'files/7' };
    });
    await ended;
    expect(progress).toEqual([0, 0.25, 1, 0, null]);
  });

  it('ends with the words of a host that refuses it', async () => {
    const { ended } = sending(async () => {
      throw new UploadRefused('Twoja klasa ma już 100 zdjęć.');
    });
    expect(await ended).toEqual({ problem: 'refused', words: 'Twoja klasa ma już 100 zdjęć.' });
    expect(console.error).not.toHaveBeenCalled();
  });

  it.each<[string, () => unknown]>([
    ['an error', () => Promise.reject(new Error('offline'))],
    [
      'an error before anything is sent',
      () => {
        throw new Error('no such bucket');
      },
    ],
    ['a refusal without words', () => Promise.reject(new UploadRefused(' '))],
    ['nothing', async () => undefined],
    ['an empty address', async () => ({ address: ' ' })],
    ['an address that is no text', async () => ({ address: 7 })],
    ['an address longer than a slot keeps', async () => ({ address: 'x'.repeat(2001) })],
  ])('fails with %s, which the console says to whoever builds the host', async (_name, upload) => {
    expect(await sending(upload).ended).toEqual({ problem: 'failed' });
    expect(console.error).toHaveBeenCalledTimes(1);
  });

  it('takes an address of 2000 characters', async () => {
    const address = 'ż'.repeat(2000);
    expect(await sending(async () => ({ address })).ended).toEqual({ address });
  });
});

describe('a host that says nothing', () => {
  it('has a minute and the time a slow connection takes for the file, then sending ends and its signal aborts', async () => {
    // 5000 bytes at 50 a millisecond: a tenth of a second.
    const { seen } = sending(never);
    await vi.advanceTimersByTimeAsync(SILENCE_MS + 99);
    expect(seen.how).toBeUndefined();
    await vi.advanceTimersByTimeAsync(1);
    expect(seen.how).toEqual({ problem: 'slow' });
    expect(seen.options?.signal.aborted).toBe(true);
  });

  it('has a minute more after each word', async () => {
    const { seen, progress } = sending(never);
    for (const fraction of [0.1, 0.2, Number.NaN]) {
      await vi.advanceTimersByTimeAsync(SILENCE_MS - 1);
      seen.options?.progress(fraction);
    }
    await vi.advanceTimersByTimeAsync(SILENCE_MS - 1);
    expect([seen.how, progress]).toEqual([undefined, [0.1, 0.2, null]]);
    await vi.advanceTimersByTimeAsync(1);
    expect(seen.how).toEqual({ problem: 'slow' });
  });

  it('changes nothing with what it says too late', async () => {
    let give: (value: { address: string }) => void = () => undefined;
    const { seen, progress } = sending(() => new Promise((resolve) => (give = resolve)));
    await vi.advanceTimersByTimeAsync(SILENCE_MS + 100);
    seen.options?.progress(0.5);
    give({ address: 'files/7' });
    await vi.advanceTimersByTimeAsync(0);
    expect([seen.how, progress, vi.getTimerCount()]).toEqual([{ problem: 'slow' }, [], 0]);
  });
});

describe('a student who gives up', () => {
  it('ends it at once: the host hears it, and its own error is no news', async () => {
    const { student, ended, seen } = sending(
      (_file, { signal }) =>
        new Promise((_resolve, reject) => signal.addEventListener('abort', () => reject(signal.reason))),
    );
    await vi.advanceTimersByTimeAsync(10);
    student.abort();
    expect(await ended).toBeNull();
    expect([seen.options?.signal.aborted, vi.getTimerCount()]).toEqual([true, 0]);
    expect(console.error).not.toHaveBeenCalled();
  });

  it('sends nothing once it has given up', async () => {
    const student = new AbortController();
    student.abort();
    const upload = vi.fn();
    expect(
      await sendFile({ upload }, PHOTO, {
        element: 'kphoto',
        signal: student.signal,
        progress: () => undefined,
      }),
    ).toBeNull();
    expect(upload).not.toHaveBeenCalled();
  });
});
