import { describe, expect, it } from 'vitest';
import { type Region, readRegion } from '../picture.js';
import { middleOf } from './middle.js';

const region = (attrs: Readonly<Record<string, string>>): Region => readRegion((name) => attrs[name] ?? null);
const box = (x: number, y: number, width: number, height: number) =>
  region({ x: `${x}`, y: `${y}`, width: `${width}`, height: `${height}` });

describe('the middle of an area', () => {
  it('is its centre when there is the most room there, or about as much', () => {
    expect(middleOf(box(10, 20, 40, 10), [], 1)).toEqual([30, 25]);
    expect(middleOf(region({ shape: 'circle', x: '30', y: '40', r: '10' }), [], 2)).toEqual([30, 40]);
  });

  it('lies well inside a shape whose box is centred on its edge', () => {
    // A right-angled triangle: the middle of its box is on the long side. The most room is where the circle that
    // touches all three sides has its centre, a little under 30 % of the way from the right angle.
    const [x, y] = middleOf(region({ shape: 'polygon', points: '0,0 0,100 100,100' }), [], 1);
    expect(x).toBeGreaterThan(24);
    expect(x).toBeLessThan(34);
    expect(y).toBeGreaterThan(66);
    expect(y).toBeLessThan(76);
  });

  it('keeps off the areas that lie on it', () => {
    const button = region({ shape: 'circle', x: '50', y: '50', r: '10' });
    const [x, y] = middleOf(box(20, 30, 60, 40), [button], 1);
    expect(Math.hypot(x - 50, y - 50)).toBeGreaterThan(15);
    expect(x).toBeGreaterThan(20);
    expect(x).toBeLessThan(80);
    expect(y).toBeGreaterThan(30);
    expect(y).toBeLessThan(70);
  });

  it('measures on the picture as it is drawn: a circle is round whatever the picture’s shape', () => {
    // On a picture twice as wide as high, 10 % of the width is 20 % of the height.
    const under = box(0, 0, 100, 60);
    const sun = region({ shape: 'circle', x: '50', y: '30', r: '10' });
    const [x, y] = middleOf(under, [sun], 2);
    expect(Math.hypot(x - 50, (y - 30) / 2)).toBeGreaterThan(10);
  });
});
