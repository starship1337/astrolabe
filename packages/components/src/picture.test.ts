/** The geometry the picture types share: regions read and checked, bounds, centres, areas, reading order. */
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import {
  areaOf,
  boundsOf,
  centreOf,
  parsePoints,
  readingOrder,
  readRegion,
  regionProblem,
} from './picture.js';

const read =
  (attrs: Record<string, string>) =>
  (name: string): string | null =>
    attrs[name] ?? null;

describe('parsePoints', () => {
  it('reads x,y pairs separated by any whitespace, and refuses anything else', () => {
    expect(parsePoints(' 10,20\n30.5,40  0,100 ')).toEqual([
      [10, 20],
      [30.5, 40],
      [0, 100],
    ]);
    expect(parsePoints('')).toEqual([]);
    expect(parsePoints('10,20 30')).toBeNull();
    expect(parsePoints('10,20,30')).toBeNull();
    expect(parsePoints('1e1,2')).toBeNull();
  });
});

describe('regionProblem', () => {
  it.each([
    [{ x: '10', y: '10', width: '20', height: '30' }, null],
    [{ x: '10', y: '10', width: '20' }, 'incomplete'],
    [{ x: '90', y: '10', width: '20', height: '30' }, 'outside'],
    [{ x: '10', y: '80', width: '20', height: '30' }, 'outside'],
    [{ x: '33.3', y: '0', width: '66.7', height: '100' }, null],
    [{ x: '10', y: '10', width: '0', height: '30' }, 'empty'],
    [{ shape: 'circle', x: '50', y: '50', r: '10' }, null],
    [{ shape: 'circle', x: '50', y: '50' }, 'incomplete'],
    [{ shape: 'circle', x: '5', y: '50', r: '10' }, 'outside'],
    [{ shape: 'circle', x: '50', y: '50', r: '0' }, 'empty'],
    [{ shape: 'polygon', points: '10,10 50,10 30,40' }, null],
    [{ shape: 'polygon', points: '10,10 50,10' }, 'points'],
    [{ shape: 'polygon', points: '10,10 50,10 30' }, 'points'],
    [{ shape: 'polygon', points: '10,10 50,10 30,140' }, 'outside'],
    [{ shape: 'polygon', points: '10,10 20,20 30,30' }, 'empty'],
  ])('%j: %s', (attrs, problem) => {
    expect(regionProblem(read(attrs))).toBe(problem);
  });

  it('takes polygons of 3 to 64 points', () => {
    const ring = (n: number) =>
      Array.from({ length: n }, (_, i) => {
        const a = (2 * Math.PI * i) / n;
        return `${(50 + 40 * Math.cos(a)).toFixed(3)},${(50 + 40 * Math.sin(a)).toFixed(3)}`;
      }).join(' ');
    expect(regionProblem(read({ shape: 'polygon', points: ring(64) }))).toBeNull();
    expect(regionProblem(read({ shape: 'polygon', points: ring(65) }))).toBe('points');
  });

  it('accepts every rectangle inside the picture with a size, and its bounds are its own', () => {
    const inside = fc
      .tuple(fc.integer({ min: 0, max: 999 }), fc.integer({ min: 0, max: 999 }))
      .chain(([x, y]) =>
        fc.tuple(
          fc.constant(x),
          fc.constant(y),
          fc.integer({ min: 1, max: 1000 - x }),
          fc.integer({ min: 1, max: 1000 - y }),
        ),
      );
    fc.assert(
      fc.property(inside, ([x, y, w, h]) => {
        const attrs = { x: String(x / 10), y: String(y / 10), width: String(w / 10), height: String(h / 10) };
        expect(regionProblem(read(attrs))).toBeNull();
        const box = boundsOf(readRegion(read(attrs)), 1);
        expect(box.left).toBe(x / 10);
        expect(box.right).toBeCloseTo((x + w) / 10, 9);
      }),
    );
  });
});

describe('bounds, centres and areas', () => {
  it('draws a circle round: its height in percent grows with the aspect of the picture', () => {
    const circle = readRegion(read({ shape: 'circle', x: '50', y: '40', r: '10' }));
    expect(boundsOf(circle, 2)).toEqual({ left: 40, top: 20, right: 60, bottom: 60 });
    expect(centreOf(circle)).toEqual([50, 40]);
    expect(areaOf(circle, 2)).toBeCloseTo(Math.PI * 200, 9);
  });

  it('puts a polygon marker at the centre of its bounding box, and measures its area', () => {
    const polygon = readRegion(read({ shape: 'polygon', points: '0,0 40,0 40,20 0,20' }));
    expect(centreOf(polygon)).toEqual([20, 10]);
    expect(areaOf(polygon, 1)).toBe(800);
  });

  it('orders items top to bottom, then left to right, and keeps ties in source order', () => {
    const items = [
      { id: 'b', at: [60, 10] },
      { id: 'c', at: [10, 50] },
      { id: 'a', at: [5, 10] },
      { id: 'd', at: [10, 50] },
    ] as const;
    expect(readingOrder(items, (i) => i.at).map((i) => i.id)).toEqual(['a', 'b', 'c', 'd']);
  });
});
