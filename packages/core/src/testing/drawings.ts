/**
 * Drawings as answers, read by every test that needs one: the format's own (core), the picture of an answer (engine),
 * the server's and the board's.
 */

type Items = readonly Readonly<Record<string, unknown>>[];

const value = (...items: Items): string =>
  JSON.stringify({ format: items.some(({ type }) => type === 'axes') ? 'drawing/2' : 'drawing/1', items });
/** With figures, solids, tints, a number line, or a graph that is more than its formula. */
const third = (...items: Items): string => JSON.stringify({ format: 'drawing/3', items });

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
  /** What is given of a triangle and what is looked for, and the height somebody drew into it. */
  triangle: third(
    {
      type: 'polygon',
      points: [
        [60, 240],
        [340, 240],
        [240, 60],
      ],
      names: ['A', 'B', 'C'],
      angles: ['40°', '75°', '?'],
      fill: true,
    },
    {
      type: 'polygon',
      points: [
        [240, 60],
        [240, 240],
      ],
      open: true,
      names: ['', 'D'],
      sides: ['h'],
      color: 'red',
      dashed: true,
    },
  ),
  /** Flat figures: a right angle, named sides, a sector, tints. */
  figures: third(
    {
      type: 'polygon',
      points: [
        [60, 60],
        [60, 200],
        [220, 200],
      ],
      names: ['A', 'B', 'C'],
      angles: ['', '90°', '30°'],
      sides: ['a', '12 cm', 'c'],
    },
    {
      type: 'polygon',
      points: [
        [320, 200],
        [460, 200],
        [520, 80],
        [380, 80],
      ],
      angles: ['60°', '120°'],
      sides: ['8', '5'],
      fill: true,
      color: 'green',
    },
    {
      type: 'polygon',
      points: [
        [60, 400],
        [240, 400],
        [185, 280],
        [110, 280],
      ],
      names: ['K', 'L', 'M', 'N'],
      thick: true,
      dashed: true,
    },
    {
      type: 'sector',
      points: [
        [340, 400],
        [480, 400],
        [410, 279],
      ],
      names: ['O'],
      angles: ['60°'],
      sides: ['r', 'l'],
      fill: true,
      color: 'blue',
    },
    { type: 'rect', at: [580, 80], size: [100, 120], fill: true, color: 'red' },
    { type: 'ellipse', at: [580, 280], size: [100, 120], fill: true },
  ),
  /** Lines and angles: a point, a segment, an angle, a broken line. */
  angles: third(
    { type: 'polygon', points: [[60, 60]], open: true, dots: true, names: ['P'] },
    {
      type: 'polygon',
      points: [
        [120, 80],
        [300, 60],
      ],
      open: true,
      dots: true,
      names: ['K', 'L'],
      sides: ['5 cm'],
    },
    {
      type: 'polygon',
      points: [
        [240, 240],
        [60, 240],
        [190, 140],
      ],
      open: true,
      names: ['', 'O'],
      angles: ['', 'α'],
      color: 'blue',
    },
    {
      type: 'polygon',
      points: [
        [320, 240],
        [370, 130],
        [430, 210],
        [500, 120],
      ],
      open: true,
      dots: true,
      names: ['A', 'B', 'C', 'D'],
      sides: ['3', '4', '5'],
      thick: true,
    },
  ),
  /** The solids, each with what it measures. */
  solids: third(
    {
      type: 'solid',
      kind: 'cuboid',
      at: [60, 60],
      size: [160, 140],
      sides: ['a', 'b', 'c'],
      fill: true,
    },
    {
      type: 'solid',
      kind: 'prism',
      at: [300, 60],
      size: [140, 150],
      names: ['A', 'B', 'C', 'D', 'E', 'F'],
    },
    {
      type: 'solid',
      kind: 'pyramid',
      at: [520, 50],
      size: [160, 170],
      names: ['A', 'B', 'C', 'D', 'S'],
      sides: ['', '', 'H'],
    },
    { type: 'solid', kind: 'cylinder', at: [80, 280], size: [120, 160], sides: ['r', 'H'], color: 'blue' },
    {
      type: 'solid',
      kind: 'cone',
      at: [300, 280],
      size: [130, 160],
      sides: ['r', 'H', 'l'],
      fill: true,
      color: 'green',
    },
    { type: 'solid', kind: 'sphere', at: [520, 290], size: [140, 140], sides: ['r = 5'], thick: true },
  ),
  /** A function in pieces, from its points; one through points as a curve; one on a part of the axis. */
  pieces: third({
    type: 'axes',
    at: [200, 160],
    x: { from: -4, to: 5, square: 0.5 },
    y: { from: -3, to: 3.5, square: 0.5 },
    fixed: true,
    graphs: [
      {
        latex: 'f',
        points: [
          [-4, 1],
          [-2, 3],
          [2, -1],
          [4, -1],
        ],
        ends: ['full', 'empty'],
        color: 'blue',
      },
      {
        points: [
          [-3.5, -2],
          [-2, -0.5],
          [0, -2.5],
          [1, -2],
        ],
        curve: true,
        color: 'green',
      },
      { latex: 'y=x^2-6x+9', from: 1.5, to: 4.5, ends: ['empty', 'full'], unnamed: true, color: 'red' },
    ],
  }),
  /** Where a sine is looked at: over one of its waves. */
  period: third({
    type: 'axes',
    at: [60, 120],
    x: { from: 0, to: '2pi', square: 'pi/6' },
    y: { from: -2, to: 2, square: 0.5 },
    graphs: [{ latex: '2\\sin x', from: 'pi/2', to: '3pi/2', ends: ['full', 'full'], color: 'red' }],
  }),
  /** The solutions of two inequalities on a number line. */
  intervals: third({
    type: 'axes',
    at: [160, 80],
    x: { from: -5, to: 7, square: 0.5 },
    graphs: [
      { from: -3, to: 4, ends: ['empty', 'full'], color: 'blue' },
      { from: 2, ends: ['full', 'none'], color: 'red' },
    ],
  }),
  /** One of the answers of a question: the shape of a graph alone. */
  sketch: third({
    type: 'axes',
    at: [120, 120],
    x: { from: -3, to: 3, square: 1 },
    y: { from: -3, to: 3, square: 1 },
    plain: true,
    graphs: [{ latex: 'y=x^2-1', unnamed: true, color: 'blue' }],
  }),
} as const;

const plain = { from: -5, to: 5, square: 1 };
const axes = (change: object): string =>
  value({ type: 'axes', at: [120, 120], x: plain, y: plain, ...change });
const graph = (change: object): string =>
  third({ type: 'axes', at: [120, 120], x: plain, y: plain, graphs: [change] });
const line = (change: object): string => third({ type: 'axes', at: [120, 120], x: plain, ...change });
const corners = [
  [0, 100],
  [100, 100],
  [60, 0],
];
const polygon = (change: object): string => third({ type: 'polygon', points: corners, ...change });
const cone = (change: object): string =>
  third({ type: 'solid', kind: 'cone', at: [0, 0], size: [80, 120], ...change });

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
  [
    'the third version with nothing of it',
    axes({ graphs: [{ latex: 'x' }] }).replace('drawing/2', 'drawing/3'),
    axes({ graphs: [{ latex: 'x' }] }),
  ],
  [
    'labels of nothing',
    polygon({ names: ['', '', ''], angles: [], sides: [' a ', ''], open: false, fill: false }),
    polygon({ sides: ['a'] }),
  ],
  ['a tint of what is open', polygon({ open: true, fill: true }), polygon({ open: true })],
  [
    'an angle at the end of an open one',
    polygon({ open: true, angles: ['45°', '60°'] }),
    polygon({ open: true, angles: ['', '60°'] }),
  ],
  [
    'ends of nothing, where the graph goes on with the axes, and a name nobody hides',
    graph({ latex: 'x', from: -2, ends: ['full', 'full'], unnamed: false }),
    graph({ latex: 'x', from: -2, ends: ['full', 'none'] }),
  ],
  [
    'a part of an axis of numbers in units of pi',
    graph({ latex: 'x', from: 'pi/2' }),
    graph({ latex: 'x', from: 1.57079632679 }),
  ],
  [
    'a part of nothing on a graph through points',
    graph({
      points: [
        [0, 0],
        [1, 1],
      ],
      from: 0,
      curve: false,
    }),
    graph({
      points: [
        [0, 0],
        [1, 1],
      ],
    }),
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
  ['a version to come', value({ type: 'rect', at: [0, 0], size: [1, 1] }).replace('drawing/1', 'drawing/4')],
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
  ['one axis in the second version', line({}).replace('drawing/3', 'drawing/2')],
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
  ['a graph through points in the second version', axes({ graphs: [{ latex: 'x', points: [[0, 0]] }] })],
  ['a graph that holds more', graph({ latex: 'x', dashed: true })],
  ['a graph with nothing but its look', graph({ color: 'red' })],
  ['a part of two axes without a graph', graph({ from: 0, to: 2 })],
  ['a graph through nothing', graph({ points: [] })],
  ['a graph through a point of three numbers', graph({ points: [[0, 0, 0]] })],
  ['a graph through more points than anybody types', graph({ points: Array(25).fill([0, 0]) })],
  ['a graph from words', graph({ latex: 'x', from: 'zero' })],
  ['a graph from no multiple of pi', graph({ latex: 'x', from: 'pi+1' })],
  ['a graph further than numbers go', graph({ latex: 'x', to: 1e13 })],
  ['one end of a graph', graph({ latex: 'x', from: 0, ends: ['full'] })],
  ['an end nobody draws', graph({ latex: 'x', from: 0, ends: ['arrow', 'none'] })],
  ['a formula on a number line', line({ graphs: [{ latex: 'x' }] })],
  ['points on a number line', line({ graphs: [{ points: [[0, 0]], from: 0 }] })],
  ['plain axes in the second version', axes({ plain: true })],
  ['a tint in the first version', item({ fill: true })],
  ['a figure in the second version', polygon({}).replace('drawing/3', 'drawing/2')],
  ['a figure of no points', polygon({ points: [] })],
  ['a figure of more points than anybody names', polygon({ points: Array(13).fill([0, 0]) })],
  ['a closed figure of two points', polygon({ points: corners.slice(1) })],
  ['more names than points', polygon({ names: ['A', 'B', 'C', 'D'] })],
  ['more sides than an open one has', polygon({ open: true, sides: ['a', 'b', 'c'] })],
  ['a name of two lines', polygon({ names: ['A\nB'] })],
  ['a name without end', polygon({ names: ['x'.repeat(41)] })],
  ['a name that is a number', polygon({ names: [1] })],
  ['a sector of two points', third({ type: 'sector', points: corners.slice(1) })],
  ['an open sector', third({ type: 'sector', points: corners, open: true })],
  ['a solid nobody draws', cone({ kind: 'torus' })],
  ['a solid that is open', cone({ open: true })],
  ['a dashed solid', cone({ dashed: true })],
  ['a cone with corners', cone({ names: ['A'] })],
  ['a cone of four measures', cone({ sides: ['r', 'H', 'l', 'd'] })],
];
