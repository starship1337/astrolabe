/**
 * Drawings as answers, read by every test that needs one: the format's own (core), the picture of an answer (engine),
 * the server's and the board's.
 */

const value = (...items: readonly Readonly<Record<string, unknown>>[]): string =>
  JSON.stringify({ format: items.some(({ type }) => type === 'axes') ? 'drawing/2' : 'drawing/1', items });

/** Drawings as a board writes them: read and written again they are the same string. */
export const DRAWINGS = {
  /** A garden's diagonal: a figure on squares, its lengths and the calculation. */
  garden: value(
    { type: 'rect', at: [40, 60], size: [240, 100] },
    { type: 'line', from: [40, 160], to: [280, 60], color: 'red', dashed: true },
    { type: 'text', at: [140, 28], text: '24 m', size: [48, 26] },
    { type: 'text', at: [292, 97], text: '10 m', size: [48, 26] },
    { type: 'formula', at: [40, 200], latex: '24^{2}+10^{2}=c^{2}', size: [142.5, 28] },
    { type: 'formula', at: [40, 240], latex: 'c=26', size: [58, 28], color: 'green', large: true },
  ),
  /** Forces on a block: arrows, an axis, a note of two lines. */
  forces: value(
    { type: 'rect', at: [160, 120], size: [80, 60], thick: true },
    { type: 'arrow', from: [240, 160], to: [360, 160], color: 'blue', thick: true },
    { type: 'arrow', from: [200, 180], to: [200, 260], color: 'red' },
    { type: 'line', from: [40, 180], to: [380, 180] },
    { type: 'text', at: [300, 120], text: 'F = 10 N', size: [78, 26], color: 'blue', bold: true },
    { type: 'text', at: [40, 200], text: 'tarcie jest\nmniejsze od F', size: [126, 52] },
  ),
  /** An experiment: a flask, bubbles and the reaction. */
  experiment: value(
    { type: 'pen', path: 'M80 40l0 60-30 80 120 0-30-80 0-60' },
    { type: 'line', from: [66, 140], to: [154, 140], color: 'blue', dashed: true },
    { type: 'ellipse', at: [100, 110], size: [14, 14], color: 'blue' },
    { type: 'ellipse', at: [118, 84], size: [10, 10], color: 'blue' },
    { type: 'formula', at: [200, 100], latex: '\\ce{Zn + 2HCl -> ZnCl2 + H2 ^}', notation: 'chemistry' },
  ),
  /** Handwriting with a stylus: long strokes with half units, a dot, a thick mark. */
  handwriting: value(
    {
      type: 'pen',
      path: 'M20 40l1.5-6 4-9 5.5-7.5 3 .5-1 8.5-4 10-.5 6 3.5-1 6-8 4.5-3 1 4-1.5 7 3 1.5 6-5',
    },
    { type: 'pen', path: 'M64 18' },
    { type: 'pen', path: 'M20 60l12-1 20 2.5 24-3.5', color: 'green', thick: true },
  ),
  /** Where two lines meet: axes that fit both, their graphs, the point marked by hand and the answer. */
  lines: value(
    {
      type: 'axes',
      at: [120, 280],
      x: { from: -2, to: 6, square: 0.5 },
      y: { from: -2, to: 6, square: 0.5 },
      graphs: [
        { latex: 'y=2x-1', color: 'blue' },
        { latex: 'y=-x+5', color: 'red' },
      ],
    },
    { type: 'ellipse', at: [195, 155], size: [10, 10], color: 'green', thick: true },
    { type: 'formula', at: [420, 100], latex: 'x=2', size: [48.5, 28], color: 'green' },
    { type: 'formula', at: [420, 140], latex: 'y=3', size: [48.5, 28], color: 'green' },
  ),
  /** A wave, on an axis in units of pi. */
  wave: value({
    type: 'axes',
    at: [200, 120],
    x: { from: '-4pi/3', to: '4pi/3', square: 'pi/6' },
    y: { from: -2, to: 2, square: 0.5 },
    fixed: true,
    graphs: [{ latex: '\\sin x' }],
  }),
  /** A town's people over the years, by hand: axes with a break in each. */
  people: value(
    {
      type: 'axes',
      at: [80, 260],
      x: { from: 1990, to: 2025, square: 5 },
      y: { from: 4400, to: 4500, square: 10 },
      fixed: true,
    },
    { type: 'line', from: [120, 180], to: [200, 100], color: 'blue' },
    { type: 'line', from: [200, 100], to: [260, 60], color: 'blue' },
  ),
} as const;

const plain = { from: -5, to: 5, square: 1 };
const axes = (change: object): string =>
  value({ type: 'axes', at: [120, 120], x: plain, y: plain, ...change });

/** Drawings somebody wrote by hand or a model made: read as they are, written back in the short form. */
export const LOOSE: readonly (readonly [name: string, given: string, written: string])[] = [
  [
    'defaults spelled out, in another order',
    value({
      size: [40, 20],
      thick: false,
      color: 'ink',
      dashed: false,
      type: 'rect',
      at: [0, 0],
    }),
    value({ type: 'rect', at: [0, 0], size: [40, 20] }),
  ],
  [
    'maths named, no size',
    value({ type: 'formula', at: [20, 20], latex: 'x^2', notation: 'maths' }),
    value({ type: 'formula', at: [20, 20], latex: 'x^2' }),
  ],
  [
    'a path of points, with commas and spaces',
    value({ type: 'pen', path: 'M 10,10 L 20,10 20,20 L10 20' }),
    value({ type: 'pen', path: 'M10 10l10 0 0 10-10 0' }),
  ],
  [
    'finer than half a unit',
    value({ type: 'line', from: [10.26, 9.74], to: [99.9, 0.1] }),
    value({ type: 'line', from: [10.5, 9.5], to: [100, 0] }),
  ],
  [
    'left of the sheet and above it',
    value({ type: 'pen', path: 'M-.5-20.5l-.5.5' }),
    value({ type: 'pen', path: 'M-.5-20.5l-.5 .5' }),
  ],
  [
    'the second version without axes',
    value({ type: 'rect', at: [0, 0], size: [40, 20] }).replace('drawing/1', 'drawing/2'),
    value({ type: 'rect', at: [0, 0], size: [40, 20] }),
  ],
  [
    'axes with what they have anyway, and a sum of decimals',
    axes({
      x: { square: 0.1, from: -0.30000000000000004, to: 0.7999999999999999 },
      fixed: false,
      graphs: [{ color: 'ink', latex: 'x' }],
    }),
    axes({ x: { from: -0.3, to: 0.8, square: 0.1 }, graphs: [{ latex: 'x' }] }),
  ],
  [
    'multiples of pi in other words',
    axes({ x: { from: '-4pi/2', to: '1pi', square: '6pi/12' } }),
    axes({ x: { from: '-2pi', to: 'pi', square: 'pi/2' } }),
  ],
];

const item = (change: object): string => value({ type: 'rect', at: [0, 0], size: [40, 20], ...change });

/** What is no drawing: each reads as no answer. */
export const BROKEN: readonly (readonly [name: string, value: string])[] = [
  ['nothing', ''],
  ['words', 'not json'],
  ['JSON that is no object', '"drawing/1"'],
  ['null', 'null'],
  ['a list', '[]'],
  ['no format', '{"items":[]}'],
  ['no items', '{"format":"drawing/1"}'],
  ['items that are no list', '{"format":"drawing/1","items":{}}'],
  ['an empty sheet', '{"format":"drawing/1","items":[]}'],
  ['a version to come', value({ type: 'rect', at: [0, 0], size: [1, 1] }).replace('drawing/1', 'drawing/3')],
  ['more than the format has', '{"format":"drawing/1","items":[{"type":"pen","path":"M1 1"}],"html":"<b>"}'],
  ['an item that is no object', '{"format":"drawing/1","items":["rect"]}'],
  ['an item of no type', value({ at: [0, 0], size: [40, 20] })],
  ['a type to come', item({ type: 'image', href: 'https://example.org/x.png' })],
  ['a type of every object', item({ type: 'toString' })],
  ['a field that is not of the type', item({ text: 'x' })],
  ['a field of every object', item({ constructor: 'x' })],
  ['a missing field', value({ type: 'rect', at: [0, 0] })],
  ['a point of three numbers', item({ at: [0, 0, 0] })],
  ['a point in words', item({ at: ['0', '0'] })],
  ['a number JSON cannot hold', item({}).replace('[40,20]', '[1e999,20]')],
  ['a sheet with no end', item({ at: [0, 1e9] })],
  ['a size below nothing', item({ size: [-40, 20] })],
  ['a colour nobody has', item({ color: 'url(#x)' })],
  ['a flag in words', item({ thick: 'yes' })],
  ['an empty text', value({ type: 'text', at: [0, 0], text: ' \n ' })],
  ['a text without end', value({ type: 'text', at: [0, 0], text: 'x'.repeat(2001) })],
  ['a control character', value({ type: 'text', at: [0, 0], text: 'a\u0000b' })],
  ['half a character', '{"format":"drawing/1","items":[{"type":"text","at":[0,0],"text":"a\\ud83c"}]}'],
  ['a formula of two lines', value({ type: 'formula', at: [0, 0], latex: 'x\ny' })],
  ['a formula without end', value({ type: 'formula', at: [0, 0], latex: 'x'.repeat(501) })],
  ['a notation nobody has', value({ type: 'formula', at: [0, 0], latex: 'x', notation: 'music' })],
  ['an empty path', value({ type: 'pen', path: '' })],
  ['a path without a start', value({ type: 'pen', path: 'l10 10' })],
  ['a path of two starts', value({ type: 'pen', path: 'M0 0l1 1M5 5' })],
  ['a path with half a point', value({ type: 'pen', path: 'M0 0l1 1 2' })],
  ['a path with a curve', value({ type: 'pen', path: 'M0 0C1 1 2 2 3 3' })],
  ['a path with something after it', value({ type: 'pen', path: 'M0 0l1 1"/><script>' })],
  ['a path off the sheet', value({ type: 'pen', path: 'M0 0l19999 0 2 0' })],
  ['axes in the first version', axes({}).replace('drawing/2', 'drawing/1')],
  ['one axis', value({ type: 'axes', at: [120, 120], x: plain })],
  ['an axis that is no object', axes({ x: 5 })],
  ['an axis that goes nowhere', axes({ x: { from: 5, to: 5, square: 1 } })],
  ['an axis from right to left', axes({ x: { from: 5, to: -5, square: 1 } })],
  ['squares worth nothing', axes({ x: { from: -5, to: 5, square: 0 } })],
  ['squares worth less than nothing', axes({ x: { from: 5, to: -5, square: -1 } })],
  ['an end between the lines of the squares', axes({ x: { from: -5, to: 4.5, square: 1 } })],
  ['more squares than a sheet has', axes({ x: { from: -12, to: 13, square: 1 } })],
  ['more squares than a sheet has with the break', axes({ x: { from: 100, to: 123, square: 1 } })],
  ['an axis further than numbers go', axes({ x: { from: 1e7, to: 1e7 + 1, square: 1 } })],
  ['an axis JSON cannot hold', axes({}).replace('"to":5', '"to":1e999')],
  ['an axis that holds more', axes({ x: { ...plain, name: 't' } })],
  ['an axis with half of its units of pi', axes({ x: { from: '-pi', to: 3, square: 'pi/2' } })],
  ['units of pi on an axis of numbers', axes({ x: { from: '-pi', to: 'pi', square: 1 } })],
  ['a part of pi nobody marks', axes({ x: { from: 0, to: 'pi', square: 'pi/7' } })],
  ['units that are no multiple of pi', axes({ x: { from: 0, to: 'pi+1', square: 'pi' } })],
  ['axes set in words', axes({ fixed: 'yes' })],
  ['no graphs', axes({ graphs: [] })],
  ['graphs that are no list', axes({ graphs: 'y=x' })],
  ['more graphs than colours', axes({ graphs: Array.from({ length: 5 }, () => ({ latex: 'x' })) })],
  ['a graph of nothing', axes({ graphs: [{ latex: ' ' }] })],
  ['a graph that is no object', axes({ graphs: ['y=x'] })],
  ['a graph in a colour nobody has', axes({ graphs: [{ latex: 'x', color: 'pink' }] })],
  ['a graph that holds more', axes({ graphs: [{ latex: 'x', points: [[0, 0]] }] })],
];
