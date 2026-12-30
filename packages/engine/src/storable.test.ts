import { describe, expect, it } from 'vitest';
import { BROKEN, DRAWINGS } from '../../core/src/testing/drawings.js';
import { DRAWN_WRITINGS } from '../../core/src/testing/writings.js';
import { isModelAnswer, isStorable } from './storable.js';

describe('isStorable', () => {
  it('keeps what fits its slot, and only drawings in a drawing slot', () => {
    expect([isStorable('x'.repeat(500), 'text'), isStorable('x'.repeat(501), 'text')]).toEqual([true, false]);
    for (const kind of ['open', 'file'])
      expect([isStorable('x'.repeat(2000), kind), isStorable('x'.repeat(2001), kind)]).toEqual([true, false]);
    expect(isStorable('x'.repeat(501), undefined)).toBe(false);
    // Whatever a client sends is text: a formatted answer has a length limit only.
    for (const value of ['', '**a', '{"format":1}', 'ż'.repeat(20_000)])
      expect(isStorable(value, 'writing')).toBe(true);
    expect(isStorable('ż'.repeat(20_001), 'writing')).toBe(false);
    for (const [name, value] of Object.entries(DRAWINGS))
      expect(isStorable(value, 'drawing'), name).toBe(true);
    for (const [name, value] of BROKEN) expect(isStorable(value, 'drawing'), name).toBe(value === '');
  });

  it('keeps a formatted answer with drawings, also one of a later player', () => {
    const later = 'a\n{"format":"drawing/9","items":[{"type":"cube"}]}';
    for (const value of [...Object.values(DRAWN_WRITINGS), later])
      expect(isStorable(value, 'writing')).toBe(true);
    // As long as text it would be too long.
    const sheets = `${'ż'.repeat(19_900)}\n${Array.from({ length: 100 }, () => DRAWINGS.garden).join('\n')}`;
    expect([sheets.length > 60_000, isStorable(sheets, 'writing')]).toEqual([true, true]);
    expect(isStorable(`ż${sheets}`, 'writing')).toBe(false);
  });
});

describe('isModelAnswer', () => {
  it('is what a slot may keep, with drawings anybody can read', () => {
    for (const value of ['', '**a**', ...Object.values(DRAWN_WRITINGS)])
      expect(isModelAnswer(value, 'writing')).toBe(true);
    for (const value of ['a\n{"format":"drawing/9","items":[]}', 'ż'.repeat(20_001)])
      expect(isModelAnswer(value, 'writing')).toBe(false);
    expect([isModelAnswer(DRAWINGS.wave, 'drawing'), isModelAnswer('a', 'drawing')]).toEqual([true, false]);
    // In a plain answer it is text like any other.
    expect(isModelAnswer('{"format":"drawing/9"', 'open')).toBe(true);
  });
});
