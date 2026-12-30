import { DEFAULT_PROFILE, type JsonObject } from '@astl/core';
import { describe, expect, it } from 'vitest';
import {
  choiceSlot,
  countSlot,
  drawingSlot,
  fileSlot,
  flagSlot,
  fractionSlot,
  letterSlot,
  markSlot,
  mathSlot,
  numberSlot,
  openSlot,
  textSlot,
  writingSlot,
} from './slot-kinds.js';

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

describe('mark slot', () => {
  const noun = { correct: 'knounaaaaaaaaaaaa' };

  it('takes the id of a mark, or an empty one for an item without a mark', () => {
    expect([markSlot.isKey(noun), markSlot.isKey({ correct: '' })]).toEqual([true, true]);
    for (const key of [{ correct: true }, {}, { correct: 'kx', more: 1 }] as JsonObject[])
      expect(markSlot.isKey(key), JSON.stringify(key)).toBe(false);
  });

  it('is a selection kind any mark selects; its answer is the mark, none where none belongs', () => {
    expect([markSlot.selection, markSlot.selects?.('kverbaaaaaaaaaaaa')]).toEqual([true, true]);
    expect(markSlot.isCorrect(noun, 'knounaaaaaaaaaaaa', ctx)).toBe(true);
    expect(markSlot.isCorrect(noun, 'kverbaaaaaaaaaaaa', ctx)).toBe(false);
    expect(markSlot.isCorrect({ correct: '' }, 'knounaaaaaaaaaaaa', ctx)).toBe(false);
    expect([markSlot.solution(noun), markSlot.solution({ correct: '' })]).toEqual(['knounaaaaaaaaaaaa', '']);
  });
});

describe('count slot', () => {
  const three = { count: 3, of: 8, from: 1 };
  const none = { count: 0, of: 8, from: 1 };

  it('validates keys strictly: whole numbers, and room for the ones the solution shows', () => {
    for (const key of [three, none, { count: 1, of: 8, from: 8 }, { count: 8, of: 8, from: 1 }])
      expect(countSlot.isKey(key), JSON.stringify(key)).toBe(true);
    for (const key of [
      { count: 3, of: 8 },
      { count: -1, of: 8, from: 1 },
      { count: 1.5, of: 8, from: 1 },
      { count: '3', of: 8, from: 1 },
      { count: 0, of: 0, from: 1 },
      { count: 1, of: 8, from: 0 },
      { count: 3, of: 8, from: 7 },
      { count: 9, of: 8, from: 1 },
      { count: 3, of: 8, from: 1, more: 1 },
    ] as JsonObject[])
      expect(countSlot.isKey(key), JSON.stringify(key)).toBe(false);
  });

  it('takes any items, as many as the key counts', () => {
    for (const answer of ['1 2 3', '2 5 8', '8 1 4'])
      expect(countSlot.isCorrect(three, answer, ctx), answer).toBe(true);
    for (const answer of ['1', '1 2', '1 2 3 4'])
      expect(countSlot.isCorrect(three, answer, ctx), answer).toBe(false);
  });

  it('counts an item once, and only those there are', () => {
    for (const answer of [
      '1 2 2',
      '1 2 9',
      '0 1 2',
      '1 2 03',
      '1 2 x',
      '1, 2, 3',
      '1  2 3',
      ' 1 2 3',
      '1 2 2.0',
    ])
      expect(countSlot.isCorrect(three, answer, ctx), JSON.stringify(answer)).toBe(false);
  });

  it('is a selection kind any answer selects; where no item belongs it is right left alone', () => {
    expect([countSlot.selection, countSlot.selects?.('4')]).toEqual([true, true]);
    expect(countSlot.solution(none)).toBe('');
    expect(countSlot.isCorrect(none, '4', ctx)).toBe(false);
  });

  it('shows as its solution the items in a row from the first the key names', () => {
    expect(countSlot.solution(three)).toBe('1 2 3');
    expect(countSlot.solution({ count: 2, of: 8, from: 4 })).toBe('4 5');
    expect(countSlot.isCorrect(three, countSlot.solution(three), ctx)).toBe(true);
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

describe('open, writing, drawing and file slots', () => {
  it('are never graded: an empty key, no correct answer, no solution', () => {
    const slots = [openSlot, writingSlot, drawingSlot, fileSlot];
    expect(slots.map((slot) => slot.kind)).toEqual(['open', 'writing', 'drawing', 'file']);
    for (const slot of slots) {
      expect([slot.graded, slot.selection]).toEqual([false, false]);
      expect(slot.isKey({})).toBe(true);
      expect(slot.isKey({ accept: ['x'] } as JsonObject)).toBe(false);
      expect(slot.isCorrect({}, 'anything', ctx)).toBe(false);
      expect(slot.solution({})).toBe('');
    }
    const graded = [textSlot, numberSlot, choiceSlot, flagSlot, markSlot, countSlot, letterSlot];
    expect(graded.every((k) => k.graded ?? true)).toBe(true);
  });
});

describe('fraction slot', () => {
  const key = { accept: ['3/8'], exact: false };

  it('validates keys strictly', () => {
    expect(fractionSlot.isKey(key)).toBe(true);
    expect(fractionSlot.isKey({ accept: ['1 1/2', '2'], exact: true })).toBe(true);
    for (const k of [
      { accept: [], exact: false },
      { accept: ['3/0'], exact: false },
      { accept: ['0,375'], exact: false },
      { accept: ['3/8'] },
      { accept: ['3/8'], exact: 'yes' },
      { accept: ['3/8'], exact: false, lang: 'pl' },
    ] as JsonObject[])
      expect(fractionSlot.isKey(k), JSON.stringify(k)).toBe(false);
  });

  it('takes any equal fraction, or with exact only the same numbers', () => {
    expect(fractionSlot.isCorrect(key, '6/16', ctx)).toBe(true);
    expect(fractionSlot.isCorrect(key, '3/8', ctx)).toBe(true);
    expect(fractionSlot.isCorrect(key, '3/9', ctx)).toBe(false);
    expect(fractionSlot.isCorrect({ ...key, exact: true }, '6/16', ctx)).toBe(false);
    expect(fractionSlot.isCorrect({ ...key, exact: true }, '3/8', ctx)).toBe(true);
    expect(fractionSlot.solution(key)).toBe('3/8');
  });

  it('compares mixed numbers, whole numbers and negatives by value, exactly', () => {
    const half = { accept: ['1 1/2'], exact: false };
    expect(fractionSlot.isCorrect(half, '3/2', ctx)).toBe(true);
    expect(fractionSlot.isCorrect(half, '1 2/4', ctx)).toBe(true);
    expect(fractionSlot.isCorrect({ ...half, exact: true }, '3/2', ctx)).toBe(false);
    expect(fractionSlot.isCorrect({ accept: ['2'], exact: false }, '8/4', ctx)).toBe(true);
    expect(fractionSlot.isCorrect({ accept: ['-3/8'], exact: false }, '−6/16', ctx)).toBe(true);
    expect(fractionSlot.isCorrect({ accept: ['-3/8'], exact: false }, '3/8', ctx)).toBe(false);
    expect(fractionSlot.isCorrect({ accept: ['1/3'], exact: false }, '333333333/999999999', ctx)).toBe(true);
    expect(fractionSlot.isCorrect({ accept: ['1/3'], exact: false }, '333333333/1000000000', ctx)).toBe(
      false,
    );
  });

  it('takes nothing but a fraction', () => {
    for (const answer of ['3/', '/8', '3/0', '0,375', 'trzy ósme', '3 / 8 / 2'])
      expect(fractionSlot.isCorrect(key, answer, ctx), answer).toBe(false);
  });
});

describe('math slot', () => {
  const key = { accept: ['x^2+1'], notation: 'maths', lang: 'pl' } as const;

  it('validates keys strictly', () => {
    expect(mathSlot.isKey(key)).toBe(true);
    for (const k of [
      { accept: [], notation: 'maths', lang: 'pl' },
      { accept: [''], notation: 'maths', lang: 'pl' },
      { accept: ['x'], notation: 'physics', lang: 'pl' },
      { accept: ['x'], notation: 'maths' },
      { accept: ['x'], notation: 'maths', lang: 'pl', exact: true },
    ] as JsonObject[])
      expect(mathSlot.isKey(k), JSON.stringify(k)).toBe(false);
  });

  it('compares the normal form of the stored LaTeX', () => {
    expect(mathSlot.isCorrect(key, 'x^{2}+1', ctx)).toBe(true);
    expect(mathSlot.isCorrect(key, 'x^{2} + 1', ctx)).toBe(true);
    expect(mathSlot.isCorrect(key, '1+x^{2}', ctx)).toBe(false);
    expect(mathSlot.isCorrect(key, 'x^{2}+', ctx)).toBe(false);
    expect(mathSlot.solution(key)).toBe('x^{2}+1');
  });

  it('reads decimal commas by the key language', () => {
    expect(mathSlot.isCorrect({ ...key, accept: ['3,5x'] }, '3.5x', ctx)).toBe(true);
    expect(mathSlot.isCorrect({ ...key, accept: ['3,5x'], lang: 'en' }, '3.5x', ctx)).toBe(false);
  });

  it('never takes an answer with a problem, even one that reads like an accepted one', () => {
    expect(mathSlot.isCorrect({ ...key, accept: ['\\int x'] }, '\\int x', ctx)).toBe(false);
  });

  it('grades chemistry in mhchem notation', () => {
    const water = { accept: ['2H2 + O2 -> 2H2O'], notation: 'chemistry', lang: 'pl' } as const;
    expect(mathSlot.isCorrect(water, '\\ce{2H2 + O2 -> 2H2O}', ctx)).toBe(true);
    expect(mathSlot.isCorrect(water, '\\ce{2H2 + O2 -> H2O}', ctx)).toBe(false);
    expect(mathSlot.solution(water)).toBe('\\ce{2H2 + O2 -> 2H2O}');
  });
});
