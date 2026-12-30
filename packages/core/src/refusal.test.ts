/** What a host says when it takes no file: known by its name, shown only with words in it. */
import { describe, expect, it } from 'vitest';
import { refusalOf, UploadRefused } from './refusal.js';

describe('a host that takes no file', () => {
  it('says why, also with an error of another copy of the package', () => {
    const cause = new Error('413');
    const refused = new UploadRefused('Plik jest za duży.', { cause });
    expect(refused).toBeInstanceOf(Error);
    expect(refused).toMatchObject({ name: 'UploadRefused', message: 'Plik jest za duży.', cause });
    expect(refusalOf(refused)).toBe('Plik jest za duży.');
    const elsewhere = Object.assign(new Error('Too large.'), { name: 'UploadRefused' });
    expect(refusalOf(elsewhere)).toBe('Too large.');
  });

  it.each([
    ['another error', new Error('offline')],
    ['a refusal without words', new UploadRefused('  ')],
    ['what is no error', { name: 'UploadRefused', message: 'x' }],
    ['a text', 'x'],
  ])('says nothing with %s: the generic failure text shows', (_name, error) => {
    expect(refusalOf(error)).toBeUndefined();
  });
});
