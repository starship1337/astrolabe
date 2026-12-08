import { DEFAULT_PROFILE, type JsonObject } from '@astl/core';
import { describe, expect, it } from 'vitest';
import { choiceSlot, flagSlot, letterSlot, numberSlot, openSlot, textSlot } from './slot-kinds.js';

const ctx = { lang: 'pl' };
const profile = { ...DEFAULT_PROFILE };

describe('text slot', () => {
  const key = { accept: ['ssak', 'ssaki'], profile, lang: 'pl' };

  it('validates keys strictly', () => {
    expect(textSlot.isKey(key)).toBe(true);
    const bad: JsonObject[] = [
      { accept: [], profile, lang: 'pl' },
      { accept: [''], profile, lang: 'pl' },
      { accept: ['x', 1], profile, lang: 'pl' },
      { accept: ['x'], profile: { ...profile, case: 'upper' }, lang: 'pl' },
      { accept: ['x'], profile: { ...profile, extra: true }, lang: 'pl' },
      { accept: ['x'], profile },
      { accept: ['x'], profile, lang: 'pl', more: 1 },
    ];
    for (const k of bad) expect(textSlot.isKey(k), JSON.stringify(k)).toBe(false);
  });

  it('compares normalised text with every accepted answer', () => {
    expect(textSlot.isCorrect(key, ' Ssaki. ', ctx)).toBe(true);
    expect(textSlot.isCorrect(key, 'ryba', ctx)).toBe(false);
    const sensitive = { ...key, profile: { ...profile, case: 'sensitive' as const } };
    expect(textSlot.isCorrect(sensitive, 'Ssak', ctx)).toBe(false);
    expect(textSlot.solution(key)).toBe('ssak');
  });
});

describe('number slot', () => {
  const key = { values: [0.5, 2], tolerance: 0, lang: 'pl' };

  it('validates keys strictly', () => {
    expect(numberSlot.isKey(key)).toBe(true);
    for (const k of [
      { values: [], tolerance: 0, lang: 'pl' },
      { values: ['1'], tolerance: 0, lang: 'pl' },
      { values: [1], tolerance: -1, lang: 'pl' },
      { values: [1], lang: 'pl' },
    ] as JsonObject[])
      expect(numberSlot.isKey(k), JSON.stringify(k)).toBe(false);
  });

  it('parses in the key language and applies the tolerance', () => {
    expect(numberSlot.isCorrect(key, '0,5', ctx)).toBe(true);
    expect(numberSlot.isCorrect(key, '2', ctx)).toBe(true);
    expect(numberSlot.isCorrect(key, '0,51', ctx)).toBe(false);
    expect(numberSlot.isCorrect({ ...key, tolerance: 0.01 }, '0,51', ctx)).toBe(true);
    expect(numberSlot.isCorrect({ values: [0.3], tolerance: 0, lang: 'en' }, '0.30000000001', ctx)).toBe(
      true,
    );
    expect(numberSlot.isCorrect(key, 'pół', ctx)).toBe(false);
  });

  it('takes fractions only where the key says so, as a student types them', () => {
    const quarters = { values: [0.75, 1.5], tolerance: 0, lang: 'pl', fractions: true } as const;
    expect(numberSlot.isKey(quarters)).toBe(true);
    expect(numberSlot.isKey({ ...quarters, fractions: false } as unknown as JsonObject)).toBe(false);
    for (const answer of ['3/4', ' 3 / 4 ', '0,75', '1 1/2', '3/2', '1,5'])
      expect(numberSlot.isCorrect(quarters, answer, ctx), answer).toBe(true);
    for (const answer of ['3/5', '1/0', '1 1/2/3', '¾'])
      expect(numberSlot.isCorrect(quarters, answer, ctx), answer).toBe(false);
    expect(numberSlot.isCorrect({ ...quarters, values: [-0.5] }, '\u22121/2', ctx)).toBe(true);
    // A key written without the flag grades as before: a fraction is no number.
    expect(numberSlot.isCorrect({ values: [0.75], tolerance: 0, lang: 'pl' }, '3/4', ctx)).toBe(false);
  });

  it('shows the first value in the content language', () => {
    expect(numberSlot.solution(key)).toBe('0,5');
    expect(numberSlot.solution({ ...key, lang: 'en' })).toBe('0.5');
  });
});

describe('choice slot', () => {
  it('matches the opaque option id exactly', () => {
    const key = { correct: 'kabcdefghijklmnop' };
    expect(choiceSlot.isKey(key)).toBe(true);
    expect(choiceSlot.isKey({ correct: '' })).toBe(false);
    expect(choiceSlot.isCorrect(key, 'kabcdefghijklmnop', ctx)).toBe(true);
    expect(choiceSlot.isCorrect(key, 'KABCDEFGHIJKLMNOP', ctx)).toBe(false);
    expect(choiceSlot.solution(key)).toBe('kabcdefghijklmnop');
  });
});

describe('flag slot', () => {
  it('is a selection kind whose correct answer is the selected state', () => {
    expect(flagSlot.selection).toBe(true);
    expect(flagSlot.isKey({ correct: true })).toBe(true);
    expect(flagSlot.isKey({ correct: 'true' })).toBe(false);
    expect(flagSlot.isCorrect({ correct: true }, 'true', ctx)).toBe(true);
    expect(flagSlot.isCorrect({ correct: false }, 'true', ctx)).toBe(false);
    expect(flagSlot.solution({ correct: true })).toBe('true');
    expect(flagSlot.solution({ correct: false })).toBe('');
  });
});

describe('letter slot', () => {
  const key = { letter: 'Ż', lang: 'pl' };

  it('validates keys strictly: one code point and a language', () => {
    expect(letterSlot.isKey(key)).toBe(true);
    for (const k of [
      { letter: '', lang: 'pl' },
      { letter: 'AB', lang: 'pl' },
      { letter: 1, lang: 'pl' },
      { letter: 'A' },
      { letter: 'A', lang: 'pl', more: 1 },
    ] as JsonObject[])
      expect(letterSlot.isKey(k), JSON.stringify(k)).toBe(false);
    // A letter outside the BMP is one code point (two UTF-16 units).
    expect(letterSlot.isKey({ letter: '𝔸', lang: 'en' })).toBe(true);
  });

  it('compares one letter in capitals of the key language, decomposed or not, spaces ignored', () => {
    expect(letterSlot.isCorrect(key, 'ż', ctx)).toBe(true);
    expect(letterSlot.isCorrect(key, ' Ż ', ctx)).toBe(true);
    expect(letterSlot.isCorrect(key, 'ż', ctx)).toBe(true);
    expect(letterSlot.isCorrect(key, 'z', ctx)).toBe(false);
    expect(letterSlot.isCorrect(key, 'żż', ctx)).toBe(false);
    expect(letterSlot.isCorrect({ letter: 'İ', lang: 'tr' }, 'i', ctx)).toBe(true);
    expect(letterSlot.isCorrect({ letter: 'I', lang: 'en' }, 'i', ctx)).toBe(true);
    expect(letterSlot.isCorrect({ letter: 'A', lang: 'not a tag!' }, 'a', ctx)).toBe(true);
    expect(letterSlot.solution(key)).toBe('Ż');
  });
});

describe('open slot', () => {
  it('is never graded: an empty key, no correct answer, no solution', () => {
    expect([openSlot.kind, openSlot.graded, openSlot.selection]).toEqual(['open', false, false]);
    expect(openSlot.isKey({})).toBe(true);
    expect(openSlot.isKey({ accept: ['x'] } as JsonObject)).toBe(false);
    expect(openSlot.isCorrect({}, 'anything', ctx)).toBe(false);
    expect(openSlot.solution({})).toBe('');
    expect([textSlot, numberSlot, choiceSlot, flagSlot, letterSlot].map((k) => k.graded ?? true)).toEqual([
      true,
      true,
      true,
      true,
      true,
    ]);
  });
});
