import { describe, expect, it } from 'vitest';
import { BROKEN, DRAWINGS } from '../../core/src/testing/drawings.js';
import { isStorable } from './storable.js';

describe('isStorable', () => {
  it('keeps what fits its slot, and only drawings in a drawing slot', () => {
    expect([isStorable('x'.repeat(500), 'text'), isStorable('x'.repeat(501), 'text')]).toEqual([true, false]);
    expect([isStorable('x'.repeat(2000), 'open'), isStorable('x'.repeat(2001), 'open')]).toEqual([
      true,
      false,
    ]);
    expect(isStorable('x'.repeat(501), undefined)).toBe(false);
    // Whatever a client sends is text: a formatted answer has a length limit only.
    for (const value of ['', '**a', '{"format":1}', 'ż'.repeat(20_000)])
      expect(isStorable(value, 'writing')).toBe(true);
    expect(isStorable('ż'.repeat(20_001), 'writing')).toBe(false);
    for (const [name, value] of Object.entries(DRAWINGS))
      expect(isStorable(value, 'drawing'), name).toBe(true);
    for (const [name, value] of BROKEN) expect(isStorable(value, 'drawing'), name).toBe(value === '');
  });
});
