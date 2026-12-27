/**
 * Drawings written out as SVG documents. The goldens are pictures (`testing/drawings/*.svg`): write them again with
 * `UPDATE_GOLDENS=1` and look at each one that changed.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { readDrawing } from '@astl/core/drawing';
import { describe, expect, it } from 'vitest';
import { BROKEN, DRAWINGS } from '../../core/src/testing/drawings.js';
import { tokens } from '../../tokens/src/index.js';
import { type DrawingSvgOptions, drawingSvg } from './drawing.js';

const UPDATE = process.env.UPDATE_GOLDENS === '1';

const map =
  'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 180"%3E%3Crect width="300" height="180" fill="%23e4efe2"/%3E%3C/svg%3E';

const PICTURES: readonly (readonly [name: string, value: string, options: DrawingSvgOptions])[] = [
  ['garden-squares', DRAWINGS.garden, { paper: 'squares' }],
  ['forces-dots', DRAWINGS.forces, { paper: 'dots' }],
  ['experiment-plain', DRAWINGS.experiment, {}],
  ['handwriting-lines', DRAWINGS.handwriting, { paper: 'lines' }],
  ['forces-picture', DRAWINGS.forces, { picture: { href: map, width: 300, height: 180 } }],
  ['lines-squares', DRAWINGS.lines, { paper: 'squares' }],
  ['wave-squares', DRAWINGS.wave, { paper: 'squares', lang: 'pl' }],
  ['people-plain', DRAWINGS.people, {}],
  ['forces-cropped', DRAWINGS.forces, { paper: 'squares', cropped: true }],
  ['triangle-plain', DRAWINGS.triangle, {}],
  ['triangle-cropped', DRAWINGS.triangle, { paper: 'squares', cropped: true, lang: 'pl' }],
  ['figures-plain', DRAWINGS.figures, {}],
  ['figures-squares', DRAWINGS.figures, { paper: 'squares', lang: 'pl' }],
  ['angles-plain', DRAWINGS.angles, {}],
  ['angles-squares', DRAWINGS.angles, { paper: 'squares', lang: 'pl' }],
  ['solids-plain', DRAWINGS.solids, {}],
  ['solids-squares', DRAWINGS.solids, { paper: 'squares', lang: 'pl' }],
  ['pieces-plain', DRAWINGS.pieces, {}],
  ['pieces-squares', DRAWINGS.pieces, { paper: 'squares', lang: 'pl' }],
  ['period-squares', DRAWINGS.period, { paper: 'squares', lang: 'pl' }],
  ['intervals-plain', DRAWINGS.intervals, {}],
  ['intervals-squares', DRAWINGS.intervals, { paper: 'squares', lang: 'pl' }],
  ['sketch-plain', DRAWINGS.sketch, {}],
];

const TAGS = 'svg|rect|g|path|circle|ellipse|text|tspan|switch|foreignObject|image';

describe('drawingSvg', () => {
  it.each(PICTURES)('draws %s', (name, value, options) => {
    const svg = `${drawingSvg(value, options)}\n`;
    const golden = new URL(`./testing/drawings/${name}.svg`, import.meta.url);
    if (UPDATE) writeFileSync(golden, svg);
    expect(svg).toBe(readFileSync(golden, 'utf8'));
  });

  it.each(BROKEN)('has no picture of %s', (_name, value) => {
    expect(drawingSvg(value)).toBeNull();
  });

  it('reaches a square past what is drawn, also left of the sheet and above it', () => {
    const size = (item: object, options?: DrawingSvgOptions) =>
      /width="(\d+)" height="(\d+)" viewBox="([^"]+)"/
        .exec(drawingSvg(JSON.stringify({ format: 'drawing/1', items: [item] }), options) ?? '')
        ?.slice(1);
    const rect = (at: readonly number[]) => ({ type: 'rect', at, size: [100, 50] });
    expect(size(rect([0, 0]))).toEqual(['140', '80', '0 0 140 80']);
    expect(size(rect([-30, -10]))).toEqual(['140', '100', '-40 -20 140 100']);
    // The whole of the picture under it shows, whatever is drawn on it.
    const picture = { href: 'map.png', width: 300, height: 180 };
    expect(size(rect([0, 0]), { picture })).toEqual(['360', '240', '0 0 360 240']);
  });

  it('cropped is the squares it is on and one around them, wherever on the sheet they are', () => {
    const box = (at: readonly number[], options: DrawingSvgOptions = {}) => {
      const items = [{ type: 'rect', at, size: [100, 50] }];
      const svg = drawingSvg(JSON.stringify({ format: 'drawing/1', items }), { ...options, cropped: true });
      return /viewBox="([^"]+)"/.exec(svg ?? '')?.[1];
    };
    expect(box([200, 400])).toBe('180 380 140 100');
    expect(box([-31, 9])).toBe('-60 -20 160 100');
    // With the picture it is drawn on.
    expect(box([40, 40], { picture: { href: 'map.png', width: 300, height: 180 } })).toBe('0 0 340 220');
  });

  it("draws in the light theme's colours, as the board shows them there", () => {
    const light = tokens.themes.light;
    const strokes = (color?: string) =>
      /<path [^>]*stroke="([^"]+)"/.exec(
        drawingSvg(
          JSON.stringify({
            format: 'drawing/1',
            items: [{ type: 'line', from: [0, 0], to: [20, 0], ...(color === undefined ? {} : { color }) }],
          }),
        ) ?? '',
      )?.[1];
    expect([undefined, 'blue', 'red', 'green'].map(strokes)).toEqual([
      light.ink,
      light['pen-blue'],
      light['pen-red'],
      light['pen-green'],
    ]);
  });

  it('cropped to a figure is as large as its labels need', () => {
    const box = (sides: readonly string[]) => {
      const points = [
        [200, 300],
        [200, 200],
      ];
      const items = [{ type: 'polygon', points, open: true, sides }];
      const svg = drawingSvg(JSON.stringify({ format: 'drawing/3', items }), { cropped: true });
      return /viewBox="([^"]+)"/
        .exec(svg ?? '')?.[1]
        ?.split(' ')
        .map(Number);
    };
    const [bare, short, long] = [[], ['a'], ['twelve and a half']].map(box);
    expect(bare).toEqual([180, 180, 40, 140]);
    expect(short?.[2]).toBeGreaterThan(40);
    expect(long?.[2]).toBeGreaterThan((short?.[2] ?? 0) + 60);
  });

  it("writes the numbers on axes in the question's language", () => {
    const x = { from: 0, to: 1, square: 0.1 };
    const value = JSON.stringify({ format: 'drawing/2', items: [{ type: 'axes', at: [60, 260], x, y: x }] });
    expect(drawingSvg(value)).toContain('>0.2</text>');
    expect(drawingSvg(value, { lang: 'pl' })).toContain('>0,2</text>');
  });

  it('writes nothing of a value as markup', () => {
    const hostile = [
      { type: 'text', at: [0, 0], text: '</text><script>alert(1)</script>' },
      { type: 'text', at: [0, 0], text: '"><image href=x onerror=alert(1)>' },
      { type: 'formula', at: [0, 0], latex: '\\text{</math><script>alert(1)</script>}' },
      { type: 'formula', at: [0, 0], latex: '\\href{javascript:alert(1)}{x}<b onclick="a">' },
      {
        type: 'axes',
        at: [100, 100],
        x: { from: -2, to: 2, square: 1 },
        y: { from: -2, to: 2, square: 1 },
        graphs: [{ latex: '</math><script>alert(1)</script>' }, { latex: 'f(x)=x' }],
      },
      {
        type: 'polygon',
        points: [
          [0, 100],
          [100, 100],
          [60, 0],
        ],
        names: ['</text><script>alert(1)</script>'],
        angles: ['"><image href=x onerror=alert(1)>'],
        sides: ['<b onclick="a">'],
      },
    ];
    const value = JSON.stringify({ format: 'drawing/3', items: hostile });
    expect(readDrawing(value)).toHaveLength(6);
    const svg = drawingSvg(value, { picture: { href: '"><script>', width: 10, height: 10 } }) ?? '';
    const tags = [...svg.matchAll(/<\/?([\w-]*)/g)].map((m) => m[1]);
    expect(tags.filter((tag) => !new RegExp(`^(?:${TAGS}|m[a-z]+)$`).test(tag as string))).toEqual([]);
    const names = [...svg.matchAll(/<[^>]*>/g)].flatMap((tag) =>
      [...tag[0].matchAll(/ ([\w:-]+)="[^"]*"/g)].map((m) => m[1] as string),
    );
    expect(names.filter((name) => name === 'style' || name.startsWith('on'))).toEqual([]);
  });
});
