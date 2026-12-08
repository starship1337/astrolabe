/**
 * The timeline's axis: values written as integers, decimals and fractions, kept exact; an axis from its first and last
 * tick and its step; places on it by whole steps.
 */
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { axisOf, compare, MAX_TICKS, parseValue, share, stepsTo, tickValue, toNumber } from './axis.js';

describe('timeline values', () => {
  it.each([
    ['-800', -800, 1],
    ['2.5', 5, 2],
    ['0.25', 1, 4],
    ['3/4', 3, 4],
    ['-1/2', -1, 2],
    ['1 1/2', 3, 2],
    ['6/8', 3, 4],
    ['+7', 7, 1],
  ])('reads %s exactly', (text, n, d) => {
    expect(parseValue(text)).toEqual({ n, d });
  });

  it.each(['', '1,5', '1/0', 'abc', '1e3', '½', '2.', '.5', '1 / 2'])('refuses %j', (text) => {
    expect(parseValue(text)).toBeNull();
  });
});

describe('a timeline axis', () => {
  it('counts its ticks from min to max by step, exactly, fractions included', () => {
    const years = axisOf('950', '1050', '10');
    expect(typeof years === 'object' && years.ticks).toBe(11);
    const quarters = axisOf('0', '2', '1/4');
    if (typeof quarters !== 'object') throw new Error(String(quarters));
    expect(quarters.ticks).toBe(9);
    expect(tickValue(quarters, 3)).toEqual({ n: 3, d: 4 });
    expect(share(quarters, { n: 3, d: 2 })).toBe(0.75);
    // Tenths written as decimals add up with no rounding: 0.1 x 3 is 0.3.
    const tenths = axisOf('0', '1', '0.1');
    if (typeof tenths !== 'object') throw new Error(String(tenths));
    expect(stepsTo(tenths.min, tenths.step, { n: 3, d: 10 })).toBe(3);
  });

  it('is no axis when min is not under max, the step is not positive or misses max, or it has too many ticks', () => {
    expect(axisOf('10', '10', '1')).toBe('range');
    expect(axisOf('x', '10', '1')).toBe('range');
    expect(axisOf('0', '10', '0')).toBe('step');
    expect(axisOf('0', '10', '-1')).toBe('step');
    expect(axisOf('0', '10', '3')).toBe('step');
    expect(axisOf('0', String(MAX_TICKS), '1')).toBe('ticks');
    expect(axisOf('0', String(MAX_TICKS - 1), '1')).not.toBeTypeOf('string');
  });

  it('puts every tick on the axis in order, the first at 0 and the last at 1 (properties)', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: -3000, max: 3000 }),
        fc.integer({ min: 1, max: 60 }),
        fc.integer({ min: 1, max: 8 }),
        fc.integer({ min: 1, max: 12 }),
        (min, count, n, d) => {
          const step = `${n}/${d}`;
          const max = toNumber({ n: min * d + count * n, d });
          const axis = axisOf(String(min), `${min * d + count * n}/${d}`, step);
          if (typeof axis !== 'object') throw new Error(String(axis));
          expect(axis.ticks).toBe(count + 1);
          expect(share(axis, tickValue(axis, 0))).toBe(0);
          expect(share(axis, tickValue(axis, count))).toBeCloseTo(1, 12);
          expect(toNumber(tickValue(axis, count))).toBeCloseTo(max, 9);
          for (let k = 1; k <= count; k++)
            expect(compare(tickValue(axis, k - 1), tickValue(axis, k))).toBeLessThan(0);
        },
      ),
      { numRuns: 200 },
    );
  });
});
