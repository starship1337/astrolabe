/**
 * Music as a picture, in units (ten are the space between two lines of a staff): at which height a sign stands, which
 * way stems go and what shares a beam, where lines break, and that nothing covers anything else or goes past its place.
 * How it shows on a page is ../player/music.browser.test.ts.
 */
import type { MusicKind } from '@astl/core';
import type { MathNode } from '@astl/core/formula';
import { type Music, type MusicNote, readMusic } from '@astl/core/music';
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import type { Measure } from './layout.js';
import { drawMusic, EM, type MusicPicture, musicWidths } from './sheet.js';
import { DIGITS, SIGNS } from './signs.js';

const ROOM = 100_000;
const measure: Measure = (words, weight, size) => words.length * (weight > 400 ? 0.6 : 0.5) * size;

function music(abc: string): Music {
  const read = readMusic(abc);
  if (read.music === null) throw new Error(`nothing to draw in ${abc}`);
  return read.music;
}

type Box = readonly [left: number, top: number, right: number, bottom: number];
interface Sign {
  readonly name: string;
  readonly x: number;
  readonly y: number;
  readonly over: boolean;
  readonly box: Box;
}
interface Words {
  readonly text: string;
  readonly x: number;
  readonly y: number;
  readonly left: number;
  readonly right: number;
  readonly size: number;
  readonly attrs: Readonly<Record<string, string>>;
}

const NAMES = new Map<string, readonly [name: string, outline: (typeof DIGITS)[number]]>([
  ...Object.entries(SIGNS).map(([name, outline]) => [outline[0], [name, outline]] as const),
  ...DIGITS.map((outline, i) => [outline[0], [String(i), outline]] as const),
]);

/** What a picture shows: its signs by name, its straight strokes, dots, beams, bows and words, all in its own units. */
function read(picture: MusicPicture) {
  const signs: Sign[] = [];
  const boxes: Box[] = [];
  const dots: { readonly x: number; readonly y: number }[] = [];
  const shapes: (readonly (readonly [number, number])[])[] = [];
  const bows: { readonly from: number; readonly to: number; readonly y: number; readonly top: number }[] = [];
  const words: Words[] = [];
  const numbers = (text: string): number[] => (text.match(/-?\d*\.?\d+/g) ?? []).map(Number);
  const walk = (nodes: readonly MathNode[], dx: number, dy: number, scale: number): void => {
    for (const node of nodes) {
      if (typeof node === 'string') continue;
      const { tag, attrs, children } = node;
      const [, x = 0, y = 0] = /translate\((\S+) (\S+)\)/.exec(attrs['transform'] ?? '')?.map(Number) ?? [];
      const over = attrs['transform']?.includes('scale(1 -1)') ?? false;
      const by = over ? 1 : Number(/scale\((\S+)\)/.exec(attrs['transform'] ?? '')?.[1] ?? 1);
      const [atX, atY] = [dx + x * scale, dy + y * scale];
      if (tag === 'g') walk(children, atX, atY, scale * by);
      else if (tag === 'text') {
        const [text, size, long] = [
          String(children[0]),
          Number(attrs['font-size']),
          Number(attrs['textLength']),
        ];
        const [left, top] = [dx + Number(attrs['x']) * scale, dy + Number(attrs['y']) * scale];
        const from = left - (attrs['text-anchor'] === 'middle' ? (long * scale) / 2 : 0);
        words.push({
          text,
          x: left,
          y: top,
          left: from,
          right: from + long * scale,
          size: size * scale,
          attrs,
        });
      } else {
        const d = attrs['d'] ?? '';
        const known = NAMES.get(d);
        if (known !== undefined) {
          const [name, [, left, top, right, bottom]] = known;
          const [up, down] = over ? [-bottom, -top] : [top, bottom];
          signs.push({
            name,
            x: atX,
            y: atY,
            over,
            box: [atX + left * scale, atY + up * scale, atX + right * scale, atY + down * scale],
          });
          continue;
        }
        for (const part of d.split('Z').filter((one) => one.trim() !== '')) {
          const n = numbers(part);
          const put = (i: number): number => (i % 2 === 0 ? dx : dy) + (n[i] ?? 0) * scale;
          if (part.includes('A')) dots.push({ x: put(0) + 2 * scale, y: put(1) });
          else if (part.includes('C'))
            bows.push({ from: put(0), y: put(1), to: put(6), top: Math.min(put(3), put(5)) });
          else if (part.includes('L'))
            shapes.push(
              Array.from({ length: n.length / 2 }, (_, i) => [put(2 * i), put(2 * i + 1)] as const),
            );
          else boxes.push([put(0), put(1), dx + (n[2] ?? 0) * scale, dy + (n[3] ?? 0) * scale]);
        }
      }
    }
  };
  walk(picture.nodes, 0, 0, 1);
  /** The lines of a staff are the longest flat strokes, five of them at a time. */
  const flat = boxes.filter(([l, t, r, b]) => b - t < 2 && r - l > 45);
  const staffs = Array.from({ length: Math.floor(flat.length / 5) }, (_, i) => flat.slice(5 * i, 5 * i + 5));
  const middles = staffs.map((lines) => ((lines[2]?.[1] ?? 0) + (lines[2]?.[3] ?? 0)) / 2);
  return { signs, boxes, dots, shapes, bows, words, staffs, middles };
}

interface Place {
  readonly kind?: MusicKind;
  readonly width?: number;
  readonly pixel?: number;
  readonly fill?: boolean;
}
const draw = (abc: string, { kind = 'staff', width = ROOM, pixel = 0.01, fill = false }: Place = {}) =>
  drawMusic(music(abc), kind, measure, { width, pixel, fill });
const show = (abc: string, place: Place = {}) => read(draw(abc, place));

const HEADS = ['head', 'half', 'whole'];
const headsOf = ({ signs }: ReturnType<typeof read>): Sign[] =>
  signs.filter(({ name }) => HEADS.includes(name));
/** The heights of the heads over the middle line of the first staff, in steps. */
const steps = (abc: string): number[] => {
  const shown = show(abc);
  return headsOf(shown).map(({ y }) => Math.round((shown.middles[0] ?? 0) - y) / 5);
};
/** Upright strokes as wide as a stem: their ends, from the left. */
const stemsOf = ({ boxes }: ReturnType<typeof read>, wide = 1.2): Box[] =>
  boxes.filter(([l, t, r, b]) => Math.abs(r - l - wide) < 0.05 && b - t > 15).sort((a, b) => a[0] - b[0]);
/** Bar lines are thicker than stems, and as high as a staff. */
const barsOf = ({ boxes }: ReturnType<typeof read>): Box[] =>
  boxes.filter(([l, t, r, b]) => r - l >= 1.45 && r - l < 5.1 && Math.abs(b - t - 40) < 0.1);
const named = ({ signs }: ReturnType<typeof read>, ...names: string[]): Sign[] =>
  signs.filter(({ name }) => names.includes(name));

describe('notes on a staff', () => {
  it('stand on the line or in the space of their name, in both clefs', () => {
    // The middle line is B in one clef and D in the other.
    expect(steps('K:C\nCDEFGAB cdefgab')).toEqual([-6, -5, -4, -3, -2, -1, 0, 1, 2, 3, 4, 5, 6, 7]);
    expect(steps("K:C\nC, B,, c' b'")).toEqual([-13, -14, 8, 14]);
    expect(steps('K:C bass\nD, G,, A, C')).toEqual([0, -4, 4, 6]);
  });

  it('have short lines beyond the staff, as many as it takes to reach them', () => {
    const linesOf = (abc: string): number[] => {
      const { boxes, middles } = show(abc);
      const middle = middles[0] ?? 0;
      return boxes
        .filter(([l, t, r, b]) => b - t < 1.05 && Math.abs(r - l - 19.2) < 0.1)
        .map(([, t]) => Math.round((middle - t - 0.5) / 5));
    };
    expect(linesOf('K:C\nD')).toEqual([]);
    expect(linesOf('K:C\nC')).toEqual([-6]);
    // B under the first of them needs no more than that one.
    expect(linesOf('K:C\nB,')).toEqual([-6]);
    expect(linesOf('K:C\nA,')).toEqual([-6, -8]);
    expect(linesOf('K:C\ng')).toEqual([]);
    expect(linesOf("K:C\na c'")).toEqual([6, 6, 8]);
    // Two heads of one note share them.
    expect(linesOf('K:C\n[A,C]')).toEqual([-6, -8]);
  });

  it('have stems that go up under the middle line and down from it on, and reach it from far off', () => {
    const shown = show("K:C\nL:1/4\nA B c C, c''");
    const [a, b, c, low, high] = stemsOf(shown).map(([l, t, , bottom]) => [l, t, bottom] as const);
    const heads = headsOf(shown);
    const middle = shown.middles[0] ?? 0;
    // On the right of the head up from it, on its left down from it.
    expect(a?.[0]).toBeGreaterThan(heads[0]?.x ?? 0);
    expect((heads[0]?.y ?? 0) - (a?.[1] ?? 0)).toBeCloseTo(35);
    expect(b?.[0]).toBeLessThan(heads[1]?.x ?? 0);
    expect((b?.[2] ?? 0) - (heads[1]?.y ?? 0)).toBeCloseTo(35);
    expect((c?.[2] ?? 0) - (heads[2]?.y ?? 0)).toBeCloseTo(35);
    expect(low?.[1]).toBeCloseTo(middle);
    expect(high?.[2]).toBeCloseTo(middle);
  });

  it('say how long they are: open or full, with a stem, with flags, with dots', () => {
    const shown = show('K:C\nL:1/4\nA4 A2 A A/ A/4 A/8 A3 A3/2 A7/4');
    expect(headsOf(shown).map(({ name }) => name)).toEqual([
      'whole',
      'half',
      ...Array.from({ length: 4 }, () => 'head'),
      'half',
      'head',
      'head',
    ]);
    expect(stemsOf(shown)).toHaveLength(8);
    // An eighth note has one flag, each half of that one more: all but the last are the short ones.
    expect(named(shown, 'flag')).toHaveLength(3);
    expect(named(shown, 'shortFlag')).toHaveLength(3);
    expect(shown.dots).toHaveLength(4);
    // In the space over the line that a note stands on, next to one in a space.
    const [half, quarter] = [show('K:C\nG3'), show('K:C\nA3')];
    expect((headsOf(half)[0]?.y ?? 0) - (half.dots[0]?.y ?? 0)).toBeCloseTo(5);
    expect((headsOf(quarter)[0]?.y ?? 0) - (quarter.dots[0]?.y ?? 0)).toBeCloseTo(0);
    // The flags of a stem that goes down hang the other way.
    expect(named(show('K:C\nc'), 'flag')[0]?.over).toBe(true);
  });

  it('have their sharps, flats and naturals on their left, none over another', () => {
    const shown = show('K:C\n^F _B =c __A ^^G [_E^F_B]');
    const signs = named(shown, 'sharp', 'flat', 'natural', 'double');
    expect(signs.map(({ name }) => name)).toEqual([
      'sharp',
      'flat',
      'natural',
      'flat',
      'flat',
      'double',
      'flat',
      'sharp',
      'flat',
    ]);
    const heads = headsOf(shown);
    // One head each, but for the double flat, and three at the end.
    const own = [0, 1, 2, 3, 3, 4, 5, 6, 7];
    for (const [i, { box, y }] of signs.entries()) {
      const head = heads[own[i] ?? 0] as Sign;
      expect(box[2]).toBeLessThan(head.box[0]);
      expect(y).toBeCloseTo(head.y);
    }
    // Two flats of a double one touch.
    for (const [i, one] of signs.entries())
      for (const other of signs.slice(i + 1)) expect(covers(one.box, other.box, 0.6)).toBe(false);
  });

  it('of one stem stand over each other, and two next to each other on both sides of it', () => {
    const triad = show('K:C\nL:1/4\n[CEG]');
    expect(new Set(headsOf(triad).map(({ x }) => x)).size).toBe(1);
    expect(stemsOf(triad)).toHaveLength(1);
    const second = show('K:C\nL:1/4\n[FG]');
    const [upper, lower] = headsOf(second).sort((a, b) => a.y - b.y);
    const [stem] = stemsOf(second);
    expect(lower?.box[2]).toBeCloseTo(stem?.[2] ?? 0, 0);
    expect(upper?.box[0]).toBeCloseTo(stem?.[0] ?? 0, 0);
  });
});

describe('notes that share a beam', () => {
  /** The beams of a line, each as the heights of its left and its right end, from the top. */
  const beamsOf = (abc: string) => {
    const shown = show(abc);
    return {
      ...shown,
      beams: shown.shapes
        // The stem of a rest has slanted ends.
        .filter((shape) => shape[0]?.[0] === shape[3]?.[0])
        .map((shape) => {
          const [xs, ys] = [shape.map(([x]) => x), shape.map(([, y]) => y)];
          return {
            left: Math.min(...xs),
            right: Math.max(...xs),
            top: Math.min(...ys),
            bottom: Math.max(...ys),
          };
        })
        .sort((a, b) => a.left - b.left || a.top - b.top),
    };
  };

  it('are those written together, each as many as its flags would be', () => {
    expect(beamsOf('K:C\nL:1/8\nAB').beams).toHaveLength(1);
    expect(beamsOf('K:C\nL:1/8\nA B').beams).toHaveLength(0);
    expect(beamsOf('K:C\nL:1/16\nABcd').beams).toHaveLength(2);
    // A quarter note and a rest have none, and end one.
    expect(beamsOf('K:C\nL:1/8\nAB2cd').beams).toHaveLength(1);
    expect(beamsOf('K:C\nL:1/8\nABzcd').beams).toHaveLength(2);
    expect(named(show('K:C\nL:1/8\nABcd'), 'flag')).toEqual([]);
  });

  it('of different lengths: the shorter one has a second beam that points at the longer', () => {
    // A dotted eighth note, then a sixteenth one.
    const { beams } = beamsOf('K:C\nL:1/8\nA>B');
    expect(beams).toHaveLength(2);
    const [long, short] = beams;
    expect((short?.right ?? 0) - (short?.left ?? 0)).toBeLessThan(12);
    expect(short?.right).toBeCloseTo(long?.right ?? 0);
    const other = beamsOf('K:C\nL:1/8\nA<B').beams;
    expect(other[1]?.left).toBeCloseTo(other[0]?.left ?? 0);
  });

  it('have stems all one way, the way of the note farthest from the middle line, that end at the beam', () => {
    for (const [abc, up] of [
      ['K:C\nL:1/8\nDc', true],
      ['K:C\nL:1/8\nAf', false],
      ['K:C\nL:1/16\nCEGc', true],
      ["K:C\nL:1/16\nc'geG", false],
    ] as const) {
      const shown = beamsOf(abc);
      const [heads, stems] = [headsOf(shown), stemsOf(shown)];
      expect(stems).toHaveLength(heads.length);
      const [top, bottom] = [
        Math.min(...shown.beams.map((beam) => beam.top)),
        Math.max(...shown.beams.map((beam) => beam.bottom)),
      ];
      for (const [i, [, from, , to]] of stems.entries()) {
        const { y } = heads[i] as Sign;
        const end = up ? from : to;
        expect(end).toBeGreaterThanOrEqual(top - 0.05);
        expect(end).toBeLessThanOrEqual(bottom + 0.05);
        // Never as short as to have a beam at its head.
        expect(Math.abs(end - y)).toBeGreaterThan(22);
        expect(up ? y > end : y < end).toBe(true);
      }
    }
  });

  it('have a beam that goes up and down with them, never steeply, and is level over one as high as its ends', () => {
    const rise = (abc: string): number => {
      const [shape] = show(abc).shapes;
      return (shape?.[0]?.[1] ?? 0) - (shape?.[1]?.[1] ?? 0);
    };
    expect(Math.abs(rise('K:C\nL:1/8\nCE'))).toBeGreaterThan(2);
    expect(Math.abs(rise('K:C\nL:1/8\nCc'))).toBeLessThanOrEqual(10);
    expect(rise('K:C\nL:1/8\nEE')).toBeCloseTo(0);
    expect(rise('K:C\nL:1/8\nDFD')).toBeCloseTo(0);
    expect(Math.sign(rise('K:C\nL:1/8\nCE'))).toBe(-Math.sign(rise('K:C\nL:1/8\nEC')));
  });
});

describe('silence', () => {
  it('has a sign for each length, on the staff or hanging from it', () => {
    const shown = show('K:C\nL:1/4\nz z/ z/4 z/8 z2 A');
    expect(named(shown, 'rest4')).toHaveLength(1);
    expect(named(shown, 'hook')).toHaveLength(1 + 2 + 3);
    const middle = shown.middles[0] ?? 0;
    const blocks = (abc: string) => {
      const { boxes, middles } = show(abc);
      return boxes
        .filter(([l, t, r, b]) => Math.abs(r - l - 13) < 0.05 && Math.abs(b - t - 5) < 0.05)
        .map(([, t]) => Math.round(t - (middles[0] ?? 0)));
    };
    // One for half a bar stands on the middle line, one for a whole one hangs from the line over it.
    expect(blocks('K:C\nL:1/4\nz2 A')).toEqual([-5]);
    expect(blocks('K:C\nL:1/4\nz4 A')).toEqual([-10]);
    expect(named(shown, 'rest4')[0]?.y).toBeCloseTo(middle);
  });

  it('for a whole bar stands in the middle of it; one that is not to be seen leaves its room', () => {
    const middleOf = (abc: string, bar: number): number => {
      const shown = show(abc);
      const block = shown.boxes.find(([l, t, r, b]) => r - l > 12.9 && r - l < 13.1 && b - t > 4.9) as Box;
      const bars = barsOf(shown);
      return (block[0] + block[2]) / 2 - ((bars[bar - 1]?.[2] ?? 0) + (bars[bar]?.[0] ?? 0)) / 2;
    };
    expect(middleOf('M:4/4\nK:C\nL:1/4\nABcd|z4|ABcd|', 1)).toBeCloseTo(0, 0);
    expect(middleOf('M:3/4\nK:C\nL:1/4\nABc|Z|ABc|', 1)).toBeCloseTo(0, 0);
    const [hidden, without] = [show('K:C\nL:1/4\nA x A'), show('K:C\nL:1/4\nA A')];
    expect(named(hidden, 'rest4')).toEqual([]);
    expect((headsOf(hidden)[1]?.x ?? 0) - (headsOf(without)[1]?.x ?? 0)).toBeGreaterThan(20);
  });
});

describe('the beginning of a line', () => {
  /** The signs of a key as steps over the middle line. */
  const keyOf = (abc: string) => {
    const shown = show(abc);
    return named(shown, 'sharp', 'flat', 'natural').map(
      ({ name, y }) => `${name} ${Math.round(((shown.middles[0] ?? 0) - y) / 5)}`,
    );
  };

  it('has the clef, on the line it names', () => {
    const [treble, bass] = [show('K:C\nC'), show('K:C bass\nC,')];
    expect(((treble.middles[0] ?? 0) - (named(treble, 'treble')[0]?.y ?? 0)) / 5).toBeCloseTo(-2);
    expect(((bass.middles[0] ?? 0) - (named(bass, 'bass')[0]?.y ?? 0)) / 5).toBeCloseTo(2);
  });

  it('has the sharps or flats of its key in their order, lower by a line in the bass clef', () => {
    expect(keyOf('K:A\nA')).toEqual(['sharp 4', 'sharp 1', 'sharp 5']);
    expect(keyOf('K:Eb\nA')).toEqual(['flat 0', 'flat 3', 'flat -1']);
    expect(keyOf('K:D bass\nA,')).toEqual(['sharp 2', 'sharp -1']);
    expect(keyOf('K:Am\nA')).toEqual([]);
    // Another key: its own, or the naturals that end the one before.
    expect(keyOf('K:G\nA|[K:C]A|')).toEqual(['sharp 4', 'natural 4']);
    expect(keyOf('K:G\nA|[K:F]A|')).toEqual(['sharp 4', 'flat 0']);
  });

  it('has the metre: a number over a number between the lines, or its sign', () => {
    const digits = (abc: string) => {
      const shown = show(abc);
      return shown.signs
        .filter(({ name }) => /^(?:\d|common)$/.test(name))
        .map(({ name, y }) => `${name} ${Math.round((shown.middles[0] ?? 0) - y)}`);
    };
    expect(digits('M:3/4\nK:C\nA')).toEqual(['3 10', '4 -10']);
    expect(digits('M:12/8\nK:C\nA')).toEqual(['1 10', '2 10', '8 -10']);
    expect(digits('M:C\nK:C\nA')).toEqual(['common 0']);
    expect(digits('M:none\nK:C\nA')).toEqual([]);
    // Cut time has a stroke through it.
    const strokes = (abc: string) => show(abc).boxes.filter(([, t, , b]) => Math.abs(b - t - 28) < 0.05);
    expect([strokes('M:C\nK:C\nA').length, strokes('M:C|\nK:C\nA').length]).toEqual([0, 1]);
  });
});

describe('a rhythm', () => {
  const RHYTHM = 'M:4/4\nL:1/4\nK:C\nB B B/B/ z|B2 ^c z|]';

  it('stands on no line: its metre, one head a note, all stems up, bar lines and a double one at its end', () => {
    const shown = show(RHYTHM, { kind: 'rhythm' });
    expect(shown.staffs).toEqual([]);
    expect(named(shown, 'treble', 'sharp', 'flat', 'natural')).toEqual([]);
    expect(named(shown, '4')).toHaveLength(2);
    const heads = headsOf(shown);
    expect(heads.map(({ name }) => name)).toEqual(['head', 'head', 'head', 'head', 'half', 'head']);
    expect(new Set(heads.map(({ y }) => y)).size).toBe(1);
    const stems = stemsOf(shown);
    expect(stems).toHaveLength(6);
    for (const [i, [left, top]] of stems.entries()) {
      expect(left).toBeGreaterThan(heads[i]?.x ?? 0);
      expect(top).toBeLessThan((heads[i]?.y ?? 0) - 30);
    }
    expect(shown.shapes).toHaveLength(1);
    expect(named(shown, 'rest4')).toHaveLength(2);
    // Thin ones, and a thick one last, as high as the notes are.
    const bars = barsOf(shown);
    expect(bars.map(([l, , r]) => Math.round((r - l) * 10) / 10)).toEqual([1.5, 1.5, 5]);
    for (const [, top, , bottom] of bars) {
      expect(top).toBeCloseTo((heads[0]?.y ?? 0) - 35);
      expect(bottom).toBeCloseTo((heads[0]?.y ?? 0) + 5);
    }
  });

  it('has one head for a chord, and no short lines, however high it is written', () => {
    const shown = show("K:G\nL:1/4\n[CEG] c'' C,,|", { kind: 'rhythm' });
    expect(headsOf(shown)).toHaveLength(3);
    expect(shown.boxes.filter(([l, t, r, b]) => b - t < 1.05 && r - l > 15)).toEqual([]);
  });

  it('has rests with a line of their own to hang from or stand on', () => {
    const flat = (abc: string) =>
      show(abc, { kind: 'rhythm' }).boxes.filter(
        ([l, t, r, b]) => b - t < 1.05 && Math.abs(r - l - 22) < 0.1,
      );
    expect(flat('L:1/4\nK:C\nz2 B')).toHaveLength(1);
    expect(flat('L:1/4\nK:C\nz4 B')).toHaveLength(1);
    expect(flat('L:1/4\nK:C\nz B')).toHaveLength(0);
  });
});

const covers = (a: Box, b: Box, by: number): boolean =>
  a[0] < b[2] - by && b[0] < a[2] - by && a[1] < b[3] - by && b[1] < a[3] - by;

describe('bars', () => {
  const barsAt = (abc: string, place: Place = {}) =>
    barsOf(show(abc, place)).map(([l, , r]) => (r - l > 3 ? 'thick' : 'thin'));

  it('end as they are written: with a line, two, a thick one, and the dots of a repeat', () => {
    expect(barsAt('K:C\nA|')).toEqual(['thin']);
    expect(barsAt('K:C\nA||')).toEqual(['thin', 'thin']);
    expect(barsAt('K:C\nA|]')).toEqual(['thin', 'thick']);
    expect(barsAt('K:C\nA:|')).toEqual(['thin', 'thick']);
    expect(barsAt('K:C\n|:A')).toEqual(['thick', 'thin']);
    expect(barsAt('K:C\nA::B')).toEqual(['thin', 'thick', 'thin']);
    const dotsOf = (abc: string) => {
      const shown = show(abc);
      const [first] = barsOf(shown);
      return shown.dots.map(({ x, y }) => [x < (first?.[0] ?? 0), Math.round((shown.middles[0] ?? 0) - y)]);
    };
    expect(dotsOf('K:C\nA:|')).toEqual([
      [true, 5],
      [true, -5],
    ]);
    expect(dotsOf('K:C\n|:A')).toEqual([
      [false, 5],
      [false, -5],
    ]);
    expect(dotsOf('K:C\nA::B')).toHaveLength(4);
  });

  it('have a bracket with its number over an ending, open where it goes on', () => {
    const shown = show('K:C\nL:1/4\nA|1 B c:|2 d e|f|]');
    expect(shown.words.map(({ text }) => text)).toEqual(['1.', '2.']);
    const top = Math.min(...shown.boxes.map(([, t]) => t));
    const flat = shown.boxes.filter(([l, t, r, b]) => t < top + 1 && b - t < 1.05 && r - l > 10);
    expect(flat).toHaveLength(2);
    // The hooks: both ends of the first, only the beginning of the second.
    const hooks = shown.boxes.filter(([l, t, r, b]) => t < top + 1 && b - t > 10 && r - l < 1.3);
    expect(hooks).toHaveLength(3);
    // Its first one is over the notes it belongs to.
    const heads = headsOf(shown);
    expect(flat[0]?.[0]).toBeLessThan(heads[1]?.box[0] ?? 0);
    expect(flat[0]?.[2]).toBeGreaterThan(heads[2]?.box[2] ?? 0);
    expect(flat[1]?.[0]).toBeGreaterThan(flat[0]?.[2] ?? 0);
  });
});

describe('what goes over several notes', () => {
  it('is a tie at the heads and a slur past the stems, on the side without them', () => {
    const tie = show('K:C\nL:1/4\nA2-|A');
    const [first, second] = headsOf(tie);
    expect(tie.bows).toHaveLength(1);
    const [bow] = tie.bows;
    expect(bow?.from).toBeGreaterThan(first?.x ?? 0);
    expect(bow?.to).toBeLessThan(second?.x ?? 0);
    // The stems go up, so it is under them.
    expect(bow?.y).toBeGreaterThan(first?.y ?? 0);
    expect(show('K:C\nL:1/4\nc2-|c').bows[0]?.y).toBeLessThan(headsOf(show('K:C\nL:1/4\nc2-|c'))[0]?.y ?? 0);
    // Not where the next note is another one, but in a rhythm, where all are one.
    expect(show('K:C\nL:1/4\nA2-|B').bows).toEqual([]);
    expect(show('K:C\nL:1/4\nA2-|B', { kind: 'rhythm' }).bows).toHaveLength(1);
    const slur = show('K:C\nL:1/4\n(A c e) f');
    expect(slur.bows).toHaveLength(1);
    // Over the highest of them.
    expect(slur.bows[0]?.top).toBeLessThan(headsOf(slur)[2]?.y ?? 0);
  });

  it('goes on in the next line where one ends within it', () => {
    const { bows, middles } = show('K:C\nL:1/4\n(A2 B-|\nB c) d|');
    expect(middles).toHaveLength(2);
    const rows = bows.map(({ y }) => (y < ((middles[0] ?? 0) + (middles[1] ?? 0)) / 2 ? 0 : 1)).sort();
    expect(rows).toEqual([0, 0, 1, 1]);
    // A line of a rhythm begins with its first note: a tie to it has room before it.
    const rhythm = show('L:1/4\nK:C\nB2-|\nB2|', { kind: 'rhythm' });
    expect(rhythm.bows).toHaveLength(2);
    for (const { from, to } of rhythm.bows) expect(to - from).toBeGreaterThan(8);
  });

  it('is the number of a tuplet: alone at its beam, else in a bracket', () => {
    const beamed = show('K:C\nL:1/8\n(3ABc');
    expect(beamed.words.map(({ text }) => text)).toEqual(['3']);
    const flat = ({ boxes }: ReturnType<typeof read>) =>
      boxes.filter(([l, t, r, b]) => b - t < 1.05 && r - l > 5 && r - l < 45);
    expect(flat(beamed)).toHaveLength(0);
    const apart = show('K:C\nL:1/4\n(3ABc');
    expect(apart.words.map(({ text }) => text)).toEqual(['3']);
    expect(flat(apart)).toHaveLength(2);
    // On the side of the beam, clear of it.
    const [number] = beamed.words;
    const tops = beamed.shapes.flat().map(([, y]) => y);
    expect((number?.y ?? 0) < Math.min(...tops) || (number?.y ?? 0) - 9 > Math.max(...tops)).toBe(true);
  });
});

describe('words', () => {
  it('stand under their notes, a verse under a verse, their numbers before them', () => {
    const shown = show('K:C\nL:1/4\nC D E\nw:1.~A-la ma\nw:2.~O-la ma');
    const heads = headsOf(shown);
    const [first, second] = [0, 1].map((verse) => {
      const rows = [...new Set(shown.words.map(({ y }) => y))].sort((a, b) => a - b);
      return shown.words.filter(({ y }) => y === rows[verse]);
    });
    expect(first?.map(({ text }) => text)).toEqual(['1.', 'A', '-', 'la', 'ma']);
    expect(second?.map(({ text }) => text)).toEqual(['2.', 'O', '-', 'la', 'ma']);
    for (const verse of [first, second]) {
      const syllables = verse?.filter(({ text }) => /^[a-z]+$/i.test(text)) ?? [];
      expect(syllables.map(({ x }) => Math.round(x))).toEqual(heads.map(({ x }) => Math.round(x)));
      expect(verse?.[0]?.right).toBeLessThan(verse?.[1]?.left ?? 0);
    }
    expect(second?.[0]?.y).toBeGreaterThan((first?.[0]?.y ?? 0) + EM.staff);
    // Under the staff and all that hangs under it.
    expect((first?.[0]?.y ?? 0) - 0.75 * EM.staff).toBeGreaterThan(
      Math.max(...heads.map(({ box }) => box[3])),
    );
  });

  it('have a hyphen between two syllables, more of them where there is room, and a line where one is held', () => {
    const near = show('K:C\nL:1/8\nC D\nw:la-la').words.filter(({ text }) => text === '-');
    expect(near).toHaveLength(1);
    const far = show('K:C\nL:1/1\nC4 D\nw:la-la', { width: 700, fill: true });
    expect(far.words.filter(({ text }) => text === '-').length).toBeGreaterThan(1);
    const line = (abc: string) => {
      const { boxes, middles } = show(abc);
      return boxes.filter(([, t, , b]) => b - t < 1.05 && t > (middles[0] ?? 0) + 40);
    };
    expect(line('K:C\nL:1/4\nC D E\nw:la_ la')).toHaveLength(1);
    expect(line('K:C\nL:1/4\nC D E\nw:la la la')).toEqual([]);
  });

  it('go on from line to line: a hyphen ends one, and begins the next only before a note without a syllable', () => {
    const rows = (abc: string) => {
      const { words, middles } = show(abc);
      const next = (middles[1] ?? 0) - 20;
      return [words.filter(({ y }) => y < next), words.filter(({ y }) => y > next)].map((row) =>
        row
          .sort((a, b) => a.x - b.x)
          .map(({ text }) => text)
          .join(' '),
      );
    };
    expect(rows('K:C\nL:1/4\nC D|\nw:la mo-\nE F|\nw:rze la')).toEqual(['la mo -', 'rze la']);
    expect(rows('K:C\nL:1/4\nC D|\nw:la mo-\nE F|\nw:_rze')).toEqual(['la mo -', '- rze']);
    // The second verse does what it does apart from the first.
    expect(rows('K:C\nL:1/4\nC D|\nw:la la\nw:la mo-\nE F|\nw:la la\nw:rze la')).toEqual([
      'la la la mo -',
      'la rze la la',
    ]);
  });

  it('stand over their notes, the last one lowest, the names of chords in bold; all quieter than the notes', () => {
    const shown = show('K:C\nL:1/4\n"^clap" "Am"C D "G7"E');
    const by = new Map(shown.words.map((words) => [words.text, words]));
    const [clap, minor, seventh] = ['clap', 'Am', 'G7'].map((text) => by.get(text) as Words);
    expect(clap?.y).toBeLessThan(minor?.y ?? 0);
    expect(minor?.y).toBeCloseTo(seventh?.y ?? 0);
    expect(minor?.y).toBeLessThan((shown.middles[0] ?? 0) - 20);
    expect([clap, minor].map((words) => words?.attrs['font-weight'])).toEqual(['400', '700']);
    expect(shown.words.map(({ attrs }) => attrs['fill'])).toEqual(
      Array.from({ length: 3 }, () => 'var(--astl-ink-muted)'),
    );
    // Clear of a note that goes over the staff.
    const high = show('K:C\nL:1/4\n"C"C c\'\'');
    expect(high.words[0]?.y).toBeLessThan(Math.min(...headsOf(high).map(({ box }) => box[1])));
  });

  it('say the tempo over the first line, with the note it counts', () => {
    const shown = show('Q:"Calmly" 1/4=80\nL:1/4\nK:C\nC D|\nE F|');
    expect(shown.words.map(({ text }) => text)).toEqual(['Calmly', '= 80']);
    const [words, count] = shown.words;
    const small = headsOf(shown).find(({ box }) => box[2] - box[0] < 10);
    expect(small?.x).toBeGreaterThan(words?.right ?? 0);
    expect(small?.x).toBeLessThan(count?.left ?? 0);
    expect(words?.y).toBeLessThan((shown.middles[0] ?? 0) - 20);
    expect(show('Q:"Calmly"\nK:C\nC').words.map(({ text }) => text)).toEqual(['Calmly']);
  });

  it('stand as far apart as they need: a long one moves the next note away, one over the staff too', () => {
    const apart = (abc: string): number => {
      const [a, b] = headsOf(show(abc));
      return (b?.x ?? 0) - (a?.x ?? 0);
    };
    const plain = apart('K:C\nC D');
    expect(apart('K:C\nC D\nw:strength strength')).toBeGreaterThan(plain + 20);
    expect(apart('K:C\n"^all together now"C "^one"D')).toBeGreaterThan(plain + 20);
    // Words over one note and under the next do not mind each other.
    expect(apart('K:C\n"^clap"C D\nw:a')).toBeLessThan(plain + 20);
  });
});

/** One long tune: eight bars of four quarter notes on one line of the notation. */
const TUNE = `M:4/4\nL:1/4\nK:G\n${Array.from({ length: 8 }, () => 'GABc').join('|')}|]`;

describe('the lines of a picture', () => {
  it('are those of the notation where there is room, each as wide as the widest', () => {
    const picture = draw('M:3/4\nL:1/4\nK:C\nCDE|FGA|\nCDE|FGA|Bcd|]');
    const { staffs, boxes } = read(picture);
    expect(staffs).toHaveLength(2);
    const ends = staffs.map((lines) => lines[0]?.[2] ?? 0);
    expect(ends[0]).toBeCloseTo(ends[1] ?? 0, 0);
    expect(picture.width).toBeCloseTo(
      musicWidths(music('M:3/4\nL:1/4\nK:C\nCDE|FGA|\nCDE|FGA|Bcd|]'), 'staff', measure).natural,
      0,
    );
    // The last bar line is at the very end of it.
    expect(Math.max(...boxes.map(([, , r]) => r))).toBeCloseTo(picture.width, 0);
    // So where words over the last note go further than it does.
    const long = draw('L:1/4\nK:C\nC "^and now all of us together"D|');
    const [bar] = barsOf(read(long));
    expect(bar?.[2]).toBeCloseTo(long.width, 0);
    expect(read(long).words[0]?.right).toBeCloseTo(long.width, 0);
  });

  it('break at bars, about as full as each other, with the clef and the key again and the metre only once', () => {
    const natural = musicWidths(music(TUNE), 'staff', measure).natural;
    const shown = show(TUNE, { width: natural / 1.9 });
    expect(shown.staffs).toHaveLength(2);
    expect(named(shown, 'treble')).toHaveLength(2);
    expect(named(shown, 'sharp')).toHaveLength(2);
    expect(named(shown, '4')).toHaveLength(2);
    const rowOf = (y: number) => (y < ((shown.middles[0] ?? 0) + (shown.middles[1] ?? 0)) / 2 ? 0 : 1);
    const rows = headsOf(shown).map(({ y }) => rowOf(y));
    expect(rows.filter((row) => row === 0)).toHaveLength(16);
    // Five bars do not stand over three.
    expect(show(TUNE, { width: natural / 1.5 }).staffs).toHaveLength(2);
  });

  it('end together, but for a last one with little on it; with `fill` at the end of the place', () => {
    const three = `M:4/4\nL:1/4\nK:C\nGABc|GABc|GABc|]`;
    const { natural } = musicWidths(music(three), 'staff', measure);
    const ends = (place: Place) => show(three, place).staffs.map((lines) => Math.round(lines[0]?.[2] ?? 0));
    const [first, last] = ends({ width: natural * 0.75 });
    expect(last).toBeLessThan((first ?? 0) * 0.8);
    expect(ends({ width: natural * 0.75, fill: true })).toEqual(
      [natural * 0.75, natural * 0.75].map(Math.round),
    );
    expect(draw(three, { width: natural * 2 }).width).toBeCloseTo(natural, 0);
    expect(draw(three, { width: natural * 2, fill: true }).width).toBeCloseTo(natural * 2, 0);
  });

  it('break within a bar only where one is wider than the place, never within a beam or a tuplet', () => {
    const long = 'M:none\nL:1/8\nK:C\nABcd efga (3ABc A2 B2 c2 d2|A8|]';
    const { least } = musicWidths(music(long), 'staff', measure);
    expect(show(long, { width: least + 1 }).staffs).toHaveLength(2);
    const shown = show(long, { width: least / 2 });
    expect(shown.staffs.length).toBeGreaterThan(2);
    // Every beam has all its notes: none is left with a flag.
    expect(named(shown, 'flag', 'shortFlag')).toEqual([]);
    expect(shown.shapes).toHaveLength(3);
    // Where not even that fits it goes past the place, and says so.
    expect(draw(long, { width: 60 }).width).toBeGreaterThan(62);
  });

  it('keep the notes of a beam together, and those of a tuplet without one, in a place of any width', () => {
    const abc = 'M:none\nL:1/8\nK:C\nABcd efga (3A2B2c2 A2 B2 c2 d2|A8|]';
    const { natural } = musicWidths(music(abc), 'staff', measure);
    const begun = new Set<number>();
    for (let width = 60; width < natural; width += 5) {
      const shown = show(abc, { width });
      const heads = headsOf(shown).map(({ y }) => y);
      // How many notes stand on the lines before each one: on a line are those nearer to it than to the next one.
      for (const [i, middle] of shown.middles.entries())
        begun.add(heads.filter((y) => y < (middle + (shown.middles[i - 1] ?? middle - ROOM)) / 2).length);
    }
    // Four, four and three belong together.
    expect([...begun].sort((a, b) => a - b)).toEqual([0, 4, 8, 11, 12, 13, 14, 15]);
  });

  it('never end with the sign that begins a repeat, nor with both halves of the one between two', () => {
    const rows = (abc: string, width: number) => {
      const shown = show(abc, { width });
      return shown.middles.map((middle) => {
        const near = barsOf(shown).filter(([, t]) => Math.abs(t + 20 - middle) < 1);
        const dots = shown.dots.filter(({ y }) => Math.abs(y - middle) < 6).map(({ x }) => x);
        return [
          ...near.map(([l, , r]) => [l, r - l > 3 ? 'thick' : 'thin'] as const),
          ...dots.map((x) => [x, ':'] as const),
        ]
          .sort((a, b) => a[0] - b[0])
          .map(([, what]) => what)
          .join(' ');
      });
    };
    const two = (sign: string) => `L:1/4\nK:C\nABcd${sign}ABcd:|`;
    const width = musicWidths(music(two('|')), 'staff', measure).natural * 0.7;
    expect(rows(two('|:'), width)).toEqual(['thin', 'thick thin : : : : thin thick']);
    expect(rows(two('::'), width)).toEqual([': : thin thick', 'thick thin : : : : thin thick']);
    // So where a line of the notation ends with one.
    expect(rows('L:1/4\nK:C\nABcd|:\nABcd:|', ROOM)).toEqual(['thin', 'thick thin : : : : thin thick']);
    expect(rows('L:1/4\nK:C\nABcd::\nABcd:|', ROOM)).toEqual([
      ': : thin thick',
      'thick thin : : : : thin thick',
    ]);
    expect(rows(two('::'), ROOM)).toEqual([': : thin thick thin : : : : thin thick']);
    expect(rows('L:1/4\nK:C\nABcd|:', ROOM)).toEqual(['thick thin : :']);
  });

  it('are one line of text in a sentence, whatever the place, on the line their letters stand on', () => {
    const picture = draw('M:3/4\nK:C\nA B|\nc d|', { kind: 'inline', width: 10 });
    const shown = read(picture);
    expect(new Set(headsOf(shown).map(({ y }) => y)).size).toBe(1);
    expect(headsOf(shown)).toHaveLength(4);
    // The heads stand on the line, which is three units under their middle.
    expect(picture.height - picture.under).toBeCloseTo((headsOf(shown)[0]?.y ?? 0) + 3, 0);
    const metre = draw('M:3/4', { kind: 'inline' });
    const [top, bottom] = read(metre).signs;
    expect(top?.y).toBeLessThan(bottom?.y ?? 0);
    // As high as capitals are, half over their middle and half under it.
    const base = metre.height - metre.under;
    expect(((top?.y ?? 0) + (bottom?.y ?? 0)) / 2).toBeCloseTo(base - 0.36 * EM.inline, 0);
  });

  it('have straight strokes on whole pixels of the screen', () => {
    const pixel = 0.7;
    const { boxes } = show(TUNE, { pixel, width: 900 });
    const off = (value: number): number => Math.abs(value / pixel - Math.round(value / pixel));
    const flat = boxes.filter(([l, t, r, b]) => r - l > 45 && b - t < 2);
    for (const [, top, , bottom] of flat) expect(Math.max(off(top), off(bottom))).toBeLessThan(0.02);
    for (const [left, , right] of [...barsOf({ boxes } as ReturnType<typeof read>)])
      expect(Math.max(off(left), off(right))).toBeLessThan(0.02);
    expect(new Set(flat.map(([, t, , b]) => Math.round((b - t) / pixel)))).toEqual(new Set([1]));
  });

  it('are drawn for a clef and a key alone, and for a metre alone', () => {
    expect(named(show('K:G\n[K:G]'), 'treble', 'sharp')).toHaveLength(2);
    expect(show('M:6/8', { kind: 'rhythm' }).signs.map(({ name }) => name)).toEqual(['6', '8']);
  });
});

/** Music of every sign there is, as authors would hardly write it. */
const notation = (() => {
  const length = fc.constantFrom('', '2', '3', '4', '/', '/4', '3/2', '7/4', '8', '/8');
  const head = fc
    .tuple(
      fc.constantFrom('', '^', '_', '=', '^^', '__'),
      fc.constantFrom(...'CDEFGABcdefgab'),
      fc.constantFrom('', ',', "'", ',,'),
    )
    .map((parts) => parts.join(''));
  const note = fc.oneof(
    { weight: 6, arbitrary: head },
    fc.uniqueArray(head, { minLength: 2, maxLength: 4 }).map((heads) => `[${heads.join('')}]`),
    fc.constantFrom('z', 'x'),
  );
  const over = fc.constantFrom('', '', '', '"C"', '"F#m7"', '"^clap your hands"', '"^one""D"');
  const single = fc
    .tuple(over, note, length, fc.constantFrom('', '', ' ', ' ', '-', '>', '<'))
    .map((parts) => parts.join(''));
  const sign = fc.oneof(
    { weight: 12, arbitrary: single },
    fc.tuple(single, single, single).map((three) => `(3${three.join('')} `),
    fc.tuple(single, single).map((two) => `(${two.join('')}) `),
    { weight: 4, arbitrary: fc.constantFrom('|', '|', '||', '|:', ':|', '::', '|1 ', ':|2 ', '|]') },
    fc.constantFrom('[K:D]', '[K:Bb]', '[K:C]', '[M:3/4]', '[M:C|]', '[K:bass]', '[K:treble]'),
  );
  const line = fc.array(sign, { minLength: 1, maxLength: 24 }).map((signs) => signs.join(''));
  const words = fc
    .array(fc.constantFrom('la', 'la-', 'mor-', 'ze', '_', '*', 'strength', '1.~Ma-', 'i'), { maxLength: 24 })
    .map((all) => `w:${all.join(' ')}`);
  const lines = fc.array(fc.tuple(line, fc.array(words, { maxLength: 2 })), { minLength: 1, maxLength: 3 });
  return fc
    .tuple(
      fc.constantFrom('C', 'G', 'Eb', 'F#', 'C bass', 'Am'),
      fc.constantFrom('', 'M:3/4\n', 'M:12/8\n', 'M:C\n'),
      lines,
    )
    .map(
      ([key, metre, all]) =>
        `${metre}L:1/8\nK:${key}\n${all.map(([one, verses]) => [one, ...verses].join('\n')).join('\n')}`,
    );
})();

describe('any music in any place', () => {
  it('shows every note once, nothing over anything else, nothing past its place', () => {
    fc.assert(
      fc.property(
        notation,
        fc.constantFrom<MusicKind>('staff', 'rhythm', 'inline'),
        fc.integer({ min: 150, max: 1500 }),
        fc.boolean(),
        (abc, kind, width, fill) => {
          const { music: written } = readMusic(abc);
          if (written === null) return;
          const { natural, least } = musicWidths(written, kind, measure);
          expect(least).toBeLessThanOrEqual(natural);
          const picture = drawMusic(written, kind, measure, { width, pixel: 0.5, fill });
          const shown = read(picture);
          const notes = written.lines.flat().filter((sign): sign is MusicNote => sign.type === 'note');
          // Each note's heads, but one in a rhythm; the tempo has none here.
          expect(headsOf(shown)).toHaveLength(
            notes.reduce((sum, note) => sum + (kind === 'staff' ? note.heads.length : 1), 0),
          );
          if (kind !== 'inline' && least <= width) expect(picture.width).toBeLessThanOrEqual(width + 1.5);
          const all = [...shown.signs.map(({ box }) => box), ...shown.boxes];
          for (const [left, top, right, bottom] of all) {
            expect(left).toBeGreaterThanOrEqual(-1);
            expect(top).toBeGreaterThanOrEqual(-0.6);
            expect(right).toBeLessThanOrEqual(picture.width + 0.6);
            expect(bottom).toBeLessThanOrEqual(picture.height + 0.6);
          }
          for (const { left, right, y } of shown.words) {
            expect(left).toBeGreaterThanOrEqual(-1);
            expect(right).toBeLessThanOrEqual(picture.width + 0.6);
            expect(y).toBeLessThanOrEqual(picture.height);
          }
          // Signs of one line do not touch, nor do words in one row.
          const solid = shown.signs.filter(({ name }) => !['flag', 'shortFlag', 'hook'].includes(name));
          for (const [i, one] of solid.entries())
            for (const other of solid.slice(i + 1, i + 9))
              if (covers(one.box, other.box, 1.3))
                throw new Error(`${one.name} over ${other.name} in ${abc}`);
          const rows = new Map<string, Words[]>();
          for (const one of shown.words) rows.set(short(one.y), [...(rows.get(short(one.y)) ?? []), one]);
          for (const row of rows.values()) {
            row.sort((a, b) => a.left - b.left);
            for (const [i, one] of row.entries())
              if (one.right > (row[i + 1]?.left ?? Number.POSITIVE_INFINITY) + 0.1)
                throw new Error(`“${one.text}” over “${row[i + 1]?.text}” in ${abc}`);
          }
        },
      ),
      { numRuns: 400 },
    );
  });

  it('of the greatest length is laid out in a moment', () => {
    const long = `L:1/8\nK:C\n${'c'.repeat(9980)}`;
    const started = performance.now();
    const apart = `L:1/8\nK:C\n${'c '.repeat(4980)}`;
    expect(headsOf(show(long, { width: 700 }))).toHaveLength(9980);
    expect(headsOf(show(apart, { width: 700 }))).toHaveLength(4980);
    expect(performance.now() - started).toBeLessThan(5000);
  });
});

const short = (n: number): string => n.toFixed(1);
