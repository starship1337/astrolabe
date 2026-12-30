/**
 * How a size reads (`sizeText`): a file over the limit never reads as one within it. What a question answered with a
 * file does is tested on `<astl-upload>`.
 */
import { describe, expect, it } from 'vitest';
import { sizeText } from './file-answer.js';

const read = (bytes: number, of: 'file' | 'limit', locale = 'en') =>
  sizeText(bytes, locale, of).replaceAll('\u00a0', ' ');

const MB = 1024 ** 2;

describe('sizeText', () => {
  it.each([
    [1, '1 kB'],
    [999, '1 kB'],
    [1001, '2 kB'],
    [412_300, '413 kB'],
    [999_001, '1 MB'],
    [1_000_001, '1.1 MB'],
    [2_340_000, '2.4 MB'],
  ])('rounds a file of %i bytes up: %s', (bytes, words) => {
    expect(read(bytes, 'file')).toBe(words);
  });

  it.each([
    [10 * MB, '10 MB'],
    [MB, '1 MB'],
    [4_560_000, '4.5 MB'],
    [500_900, '500 kB'],
  ])(
    'rounds a limit of %i bytes down, and reads whole binary megabytes as their number: %s',
    (bytes, words) => {
      expect(read(bytes, 'limit')).toBe(words);
    },
  );

  it.each([MB, 8 * MB, 10 * MB, 4_500_000, 4_560_000, 500_000, 500_900])(
    'one byte over a limit of %i reads larger than the limit',
    (limit) => {
      expect(Number.parseFloat(read(limit + 1, 'file'))).toBeGreaterThan(
        Number.parseFloat(read(limit, 'limit')),
      );
    },
  );

  it("is in the interface's language", () => {
    expect(read(2_340_000, 'file', 'pl')).toBe('2,4 MB');
  });

  it.each(['en', 'pl'])('keeps the number and its unit on one line in %s', (locale) => {
    expect(sizeText(10 * MB, locale, 'limit')).toBe('10\u00a0MB');
  });
});
