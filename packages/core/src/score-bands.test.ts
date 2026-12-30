import { describe, expect, it } from 'vitest';
import { scoreBandFaults, scoreBandOf } from './score-bands.js';

const band = (min: number, max: number) => ({ min, max });
const LOW = band(0, 49);
const MIDDLE = band(50, 84);
const HIGH = band(85, 100);

describe('scoreBandOf', () => {
  it.each([
    ['nothing', 0, 5, LOW],
    ['one of three, 33.3%', 1, 3, LOW],
    ['49.9%, whose half is not reached', 49.9, 100, LOW],
    ['a half', 2.5, 5, MIDDLE],
    ['three of five', 3, 5, MIDDLE],
    ['84.99%', 84.99, 100, MIDDLE],
    ['85%', 17, 20, HIGH],
    ['everything', 5, 5, HIGH],
  ])('finds the band of %s: whole percentages reached, both ends in the band', (_, score, max, expected) => {
    expect(scoreBandOf([HIGH, LOW, MIDDLE], { score, max })).toBe(expected);
  });

  it('reads 0.29 of a point as 29%, which its division falls just short of', () => {
    expect(0.29 * 100).toBeLessThan(29);
    expect(scoreBandOf([band(29, 29)], { score: 0.29, max: 1 })).toEqual(band(29, 29));
  });

  it('finds none in a gap, and none where there are no points to get', () => {
    expect(scoreBandOf([LOW, HIGH], { score: 3, max: 5 })).toBeNull();
    expect(scoreBandOf([LOW, MIDDLE, HIGH], { score: 0, max: 0 })).toBeNull();
    expect(scoreBandOf([], { score: 1, max: 1 })).toBeNull();
  });
});

describe('scoreBandFaults', () => {
  it('finds nothing wrong with bands that share no percentage and leave none out, in any order', () => {
    expect(scoreBandFaults([HIGH, LOW, MIDDLE])).toEqual({ overlaps: [], gaps: [] });
    expect(scoreBandFaults([band(0, 100)])).toEqual({ overlaps: [], gaps: [] });
  });

  it('says from where to where bands overlap', () => {
    expect(scoreBandFaults([band(0, 60), band(50, 100)]).overlaps).toEqual([band(50, 60)]);
    expect(scoreBandFaults([band(0, 50), band(50, 100)]).overlaps).toEqual([band(50, 50)]);
    expect(scoreBandFaults([band(0, 20), band(10, 80), band(70, 100)]).overlaps).toEqual([
      band(10, 20),
      band(70, 80),
    ]);
  });

  it('says what no band has, the ends included', () => {
    expect(scoreBandFaults([band(10, 49), band(51, 90)])).toEqual({
      overlaps: [],
      gaps: [band(0, 9), band(50, 50), band(91, 100)],
    });
    expect(scoreBandFaults([]).gaps).toEqual([band(0, 100)]);
  });
});
