import { DEFAULT_PROFILE, type JsonObject } from '@astrolabe/core';
import { describe, expect, it } from 'vitest';
import { choiceSlot, flagSlot, numberSlot, openSlot, textSlot } from './slot-kinds.js';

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

describe('open slot', () => {
  it('is never graded: an empty key, no correct answer, no solution', () => {
    expect([openSlot.kind, openSlot.graded, openSlot.selection]).toEqual(['open', false, false]);
    expect(openSlot.isKey({})).toBe(true);
    expect(openSlot.isKey({ accept: ['x'] } as JsonObject)).toBe(false);
    expect(openSlot.isCorrect({}, 'anything', ctx)).toBe(false);
    expect(openSlot.solution({})).toBe('');
    expect([textSlot, numberSlot, choiceSlot, flagSlot].map((k) => k.graded ?? true)).toEqual([
      true,
      true,
      true,
      true,
    ]);
  });
});
