import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { inOrder, type Place, spread } from './outside.js';

const fields = (...wanted: number[]) =>
  spread(
    wanted,
    wanted.map(() => 40),
    10,
    400,
  );

describe('spread', () => {
  it('leaves fields where they want to be while they have the room', () => {
    expect(fields(20, 90, 300)).toEqual([20, 90, 300]);
    expect(fields()).toEqual([]);
  });

  it('opens fields that want the same place evenly around it', () => {
    expect(fields(200, 200)).toEqual([175, 225]);
    expect(fields(200, 200, 200)).toEqual([150, 200, 250]);
  });

  it('moves only those in the way of one another', () => {
    expect(fields(20, 200, 210, 340)).toEqual([20, 180, 230, 340]);
    // The second pushes the third, which then stands in the way of the fourth: the three move as one.
    expect(fields(20, 200, 210, 250)).toEqual([20, 170, 220, 270]);
  });

  it('keeps them within the room, at both ends', () => {
    expect(fields(-15, 0)).toEqual([0, 50]);
    expect(fields(380, 390)).toEqual([310, 360]);
  });

  it('packs them from the top when there is no room to spare', () => {
    expect(spread([300, 300, 300], [40, 40, 40], 10, 100)).toEqual([0, 50, 100]);
  });

  it('takes fields of different heights (a solution under one)', () => {
    expect(spread([100, 120], [80, 40], 10, 400)).toEqual([65, 155]);
  });

  it('never lets two fields touch, nor one leave the room, and moving one brings them no nearer', () => {
    const side = fc
      .array(
        fc.record({ want: fc.integer({ min: -50, max: 500 }), height: fc.integer({ min: 20, max: 90 }) }),
        {
          minLength: 1,
          maxLength: 8,
        },
      )
      .map((list) => [...list].sort((a, b) => a.want - b.want));
    fc.assert(
      fc.property(
        side,
        fc.integer({ min: 0, max: 300 }),
        fc.integer({ min: -30, max: 30 }),
        (list, spare, move) => {
          const wanted = list.map((f) => f.want);
          const heights = list.map((f) => f.height);
          const room = heights.reduce((sum, h) => sum + h + 8, -8) + spare;
          const tops = spread(wanted, heights, 8, room);
          const cost = (places: readonly number[]) =>
            places.reduce((sum, top, i) => sum + (top - (wanted[i] ?? 0)) ** 2, 0);
          tops.forEach((top, i) => {
            const low = i === 0 ? 0 : (tops[i - 1] ?? 0) + (heights[i - 1] ?? 0) + 8;
            const high = (i === tops.length - 1 ? room : (tops[i + 1] ?? 0) - 8) - (heights[i] ?? 0);
            expect(top).toBeGreaterThanOrEqual(low - 1e-9);
            expect(top).toBeLessThanOrEqual(high + 1e-9);
            const other = tops.map((one, j) => (j === i ? Math.min(Math.max(top + move, low), high) : one));
            expect(cost(tops)).toBeLessThanOrEqual(cost(other) + 1e-6);
          });
        },
      ),
    );
  });
});

describe('inOrder', () => {
  const place = (name: string, x: number, y: number) => ({ name, x, y });
  const names = (places: readonly { readonly name: string }[]) => places.map((p) => p.name).join(' ');

  it('goes from the top down, the nearer first of two as high', () => {
    const places = [place('c', 0.3, 0.7), place('b', 0.4, 0.4), place('a', 0.1, 0.1), place('d', 0.2, 0.4)];
    expect(names(inOrder(places, 1))).toBe('a d b c');
  });

  it('lets two trade places whose lines would cross, and leaves the others', () => {
    // Six fields beside a low picture reach past its foot. The last goes down to a place near the side, across the
    // line of the one before it, which goes far in, hardly higher.
    const bike = [
      place('handlebars', 0.59, 0.15),
      place('saddle', 0.35, 0.18),
      place('rack', 0.19, 0.27),
      place('frame', 0.31, 0.34),
      place('chain', 0.41, 0.49),
      place('tyre', 0.09, 0.5),
    ];
    expect(names(inOrder(bike, 0.67))).toBe('handlebars saddle rack frame tyre chain');
    // On a picture high enough for every field to stand beside its place, from the top down.
    expect(names(inOrder(bike.slice(-2), 2))).toBe('chain tyre');
  });

  it('takes several places in one', () => {
    const places = Array.from({ length: 20 }, (_, i) => place(`${i}`, 1 / 3, 0.7));
    expect(inOrder(places, 0.7)).toEqual(places);
    expect(inOrder([], 1)).toEqual([]);
  });

  it('leaves no two lines crossing, whatever the places', () => {
    const side = fc.array(
      fc.record({ x: fc.integer({ min: 0, max: 100 }), y: fc.integer({ min: 0, max: 100 }) }),
      { minLength: 2, maxLength: 20 },
    );
    fc.assert(
      fc.property(side, fc.constantFrom(0.4, 0.75, 1, 1.5), (percents, height) => {
        const places = percents.map(({ x, y }): Place => ({ x: x / 100, y: (y / 100) * height }));
        const order = inOrder(places, height);
        expect([...order].sort((a, b) => a.y - b.y || a.x - b.x)).toEqual(
          [...places].sort((a, b) => a.y - b.y || a.x - b.x),
        );
        // The fields stand where they would by themselves: from the top down, each at its place's height.
        const room = Math.max(height, places.length * 0.154 - 0.024);
        const above = (room - height) / 2;
        const heights = [...places].map((p) => p.y).sort((a, b) => a - b);
        const starts = spread(
          heights.map((y) => above + y - 0.065),
          heights.map(() => 0.13),
          0.024,
          room,
        ).map((top) => top + 0.065 - above);
        const line = (i: number, x: number) => {
          const [start, end] = [starts[i] ?? 0, order[i] as Place];
          return start + ((end.y - start) * (x + 0.035)) / (end.x + 0.035);
        };
        for (let i = 0; i < order.length; i++)
          for (let j = i + 1; j < order.length; j++) {
            const x = Math.min((order[i] as Place).x, (order[j] as Place).x);
            expect(line(i, x)).toBeLessThanOrEqual(line(j, x) + 1e-9);
          }
      }),
    );
  });
});
