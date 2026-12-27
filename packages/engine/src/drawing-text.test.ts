import { createI18n } from '@astl/core';
import { type DrawingItem, readDrawing } from '@astl/core/drawing';
import { describe, expect, it } from 'vitest';
import { DRAWINGS } from '../../core/src/testing/drawings.js';
import { drawingText, FIGURE_NAMESPACE } from './drawing-text.js';
import { engineMessages } from './messages.js';

const i18n = createI18n({ catalogs: engineMessages });
const said = (value: string, lang = 'en'): string =>
  drawingText(readDrawing(value) as readonly DrawingItem[], lang, i18n.translator(lang, FIGURE_NAMESPACE));
const drawing = (...items: readonly object[]): string => JSON.stringify({ format: 'drawing/3', items });

/** What every drawing of the tests says to who does not see it. */
const SAID: Readonly<Record<keyof typeof DRAWINGS, readonly [en: string, pl: string]>> = {
  garden: [
    'Rectangle, line. Text: 24 m; 10 m; 24² + 10² = c²; c = 26',
    'Prostokąt, linia. Napis: 24 m; 10 m; 24² + 10² = c²; c = 26',
  ],
  forces: [
    'Rectangle, 2 arrows, line. Text: F = 10 N; tarcie jest mniejsze od F',
    'Prostokąt, 2 strzałki, linia. Napis: F = 10 N; tarcie jest mniejsze od F',
  ],
  experiment: [
    'Freehand drawing, line, 2 circles. Text: Zn + 2 HCl → ZnCl₂ + H₂↑',
    'Rysunek odręczny, linia, 2 okręgi. Napis: Zn + 2 HCl → ZnCl₂ + H₂↑',
  ],
  handwriting: ['Freehand drawing', 'Rysunek odręczny'],
  lines: [
    'Coordinate axes, x from −2 to 6, y from −2 to 6. Graph of y = 2x − 1. Graph of y = −x + 5. Circle. Text: x = 2; y = 3',
    'Układ współrzędnych, x od −2 do 6, y od −2 do 6. Wykres funkcji y = 2x − 1. Wykres funkcji y = −x + 5. Okrąg. Napis: x = 2; y = 3',
  ],
  wave: [
    'Coordinate axes, x from −4π/3 to 4π/3, y from −2 to 2. Graph of y = sin x',
    'Układ współrzędnych, x od −4π/3 do 4π/3, y od −2 do 2. Wykres funkcji y = sin x',
  ],
  people: [
    'Coordinate axes, x from 1990 to 2025, y from 4400 to 4500. 2 lines',
    'Układ współrzędnych, x od 1990 do 2025, y od 4400 do 4500. 2 linie',
  ],
  // The height from C is called by the name the triangle gives that corner.
  triangle: [
    'Triangle ABC. Angle A: 40°, angle B: 75°, angle C: ? Line segment CD: h',
    'Trójkąt ABC. Kąt A: 40°, kąt B: 75°, kąt C: ? Odcinek CD: h',
  ],
  figures: [
    'Triangle ABC. Angle B: 90°, angle C: 30°. Side AB: a, side BC: 12 cm, side CA: c. ' +
      'Parallelogram. Angles: 60°, 120°. Sides: 8, 5. Trapezium KLMN. ' +
      'Sector of a circle with centre O. Angle: 60°. Radius: r, arc: l. Rectangle, ellipse',
    'Trójkąt ABC. Kąt B: 90°, kąt C: 30°. Bok AB: a, bok BC: 12 cm, bok CA: c. ' +
      'Równoległobok. Kąty: 60°, 120°. Boki: 8, 5. Trapez KLMN. ' +
      'Wycinek koła o środku O. Kąt: 60°. Promień: r, łuk: l. Prostokąt, elipsa',
  ],
  angles: [
    'Point P. Line segment KL: 5 cm. Angle O: α. Broken line ABCD. Segment AB: 3, segment BC: 4, segment CD: 5',
    'Punkt P. Odcinek KL: 5 cm. Kąt O: α. Łamana ABCD. Odcinek AB: 3, odcinek BC: 4, odcinek CD: 5',
  ],
  solids: [
    'Cuboid. Length: a, width: b, height: c. Triangular prism ABCDEF. Rectangular pyramid ABCDS. Height: H. ' +
      'Cylinder. Radius: r, height: H. Cone. Radius: r, height: H, slant height: l. Sphere. Radius: r = 5',
    'Prostopadłościan. Długość: a, szerokość: b, wysokość: c. Graniastosłup trójkątny ABCDEF. ' +
      'Ostrosłup czworokątny ABCDS. Wysokość: H. Walec. Promień: r, wysokość: H. ' +
      'Stożek. Promień: r, wysokość: H, tworząca: l. Kula. Promień: r = 5',
  ],
  // Numbers with a decimal comma stand apart with a semicolon.
  pieces: [
    'Coordinate axes, x from −4 to 5, y from −3 to 3.5. ' +
      'Graph of f: straight lines through (−4, 1) with a full circle, (−2, 3), (2, −1), (4, −1) with an empty circle. ' +
      'Graph: a curve through (−3.5, −2), (−2, −0.5), (0, −2.5), (1, −2). ' +
      'Graph: x from 1.5 with an empty circle to 4.5 with a full circle, goes through (2, 1), (3, 0), (4, 1)',
    'Układ współrzędnych, x od −4 do 5, y od −3 do 3,5. ' +
      'Wykres funkcji f: łamana przez punkty (−4, 1) z pełnym kółkiem, (−2, 3), (2, −1), (4, −1) z pustym kółkiem. ' +
      'Wykres: krzywa przez punkty (−3,5; −2), (−2; −0,5), (0; −2,5), (1; −2). ' +
      'Wykres: x od 1,5 z pustym kółkiem do 4,5 z pełnym kółkiem, przechodzi przez punkty (2, 1), (3, 0), (4, 1)',
  ],
  period: [
    'Coordinate axes, x from 0 to 2π, y from −2 to 2. ' +
      'Graph of y = 2 sin x: x from π/2 with a full circle to 3π/2 with a full circle',
    'Układ współrzędnych, x od 0 do 2π, y od −2 do 2. ' +
      'Wykres funkcji y = 2 sin x: x od π/2 z pełnym kółkiem do 3π/2 z pełnym kółkiem',
  ],
  intervals: [
    'Number line from −5 to 7. Interval from −3 with an empty circle to 4 with a full circle. ' +
      'Interval from 2 with a full circle to the right',
    'Oś liczbowa od −5 do 7. Przedział od −3 z pustym kółkiem do 4 z pełnym kółkiem. ' +
      'Przedział od 2 z pełnym kółkiem w prawo',
  ],
  sketch: [
    'Coordinate axes without numbers. Graph: goes through (−2, 3), (−1, 0), (0, −1), (1, 0), (2, 3)',
    'Układ współrzędnych bez liczb. Wykres: przechodzi przez punkty (−2, 3), (−1, 0), (0, −1), (1, 0), (2, 3)',
  ],
};

describe('a drawing in words', () => {
  it.each(Object.entries(SAID))('says what is on it, in English and in Polish: %s', (name, [en, pl]) => {
    const value = DRAWINGS[name as keyof typeof DRAWINGS];
    expect([said(value, 'en-GB'), said(value, 'pl')]).toEqual([en, pl]);
  });

  it('is in English where nobody gave the words of a language, with its numbers', () => {
    expect(said(DRAWINGS.pieces, 'de')).toContain('Coordinate axes, x from −4 to 5, y from −3 to 3,5.');
  });

  it('has the words a host gives for its language', () => {
    const more = i18n.with([
      { namespace: FIGURE_NAMESPACE, locale: 'de', messages: { triangle: 'dreieck', point: 'punkt' } },
    ]);
    const triangle = readDrawing(DRAWINGS.triangle)?.slice(0, 1) as readonly DrawingItem[];
    expect(drawingText(triangle, 'de', more.translator('de', FIGURE_NAMESPACE))).toMatch(/^Dreieck ABC\./);
  });
});

describe('figures in words', () => {
  const polygon = (points: readonly (readonly number[])[], more: object = {}): string =>
    said(drawing({ type: 'polygon', points, ...more }));

  it.each<[kind: string, points: readonly (readonly number[])[]]>([
    [
      'Square',
      [
        [0, 0],
        [100, 0],
        [100, 100],
        [0, 100],
      ],
    ],
    // On its corner, as in a notebook.
    [
      'Square',
      [
        [60, 0],
        [120, 60],
        [60, 120],
        [0, 60],
      ],
    ],
    [
      'Rectangle',
      [
        [0, 0],
        [160, 0],
        [160, 100],
        [0, 100],
      ],
    ],
    [
      'Rhombus',
      [
        [60, 0],
        [100, 80],
        [60, 160],
        [20, 80],
      ],
    ],
    [
      'Parallelogram',
      [
        [0, 100],
        [140, 100],
        [200, 0],
        [60, 0],
      ],
    ],
    [
      'Trapezium',
      [
        [0, 100],
        [200, 100],
        [140, 0],
        [40, 0],
      ],
    ],
    [
      'Quadrilateral',
      [
        [60, 0],
        [120, 60],
        [60, 200],
        [0, 60],
      ],
    ],
    [
      'Pentagon',
      [
        [60, 0],
        [120, 50],
        [100, 120],
        [20, 120],
        [0, 50],
      ],
    ],
    [
      'Hexagon',
      [
        [40, 0],
        [80, 0],
        [120, 60],
        [80, 120],
        [40, 120],
        [0, 60],
      ],
    ],
    [
      'Polygon with 7 corners',
      [
        [40, 0],
        [80, 0],
        [120, 60],
        [100, 90],
        [80, 120],
        [40, 120],
        [0, 60],
      ],
    ],
  ])('%s', (kind, points) => {
    expect(polygon(points)).toBe(kind);
    // Half a unit is what a hand leaves a corner off by.
    const moved = points.map(([x = 0, y = 0], i) => (i === 0 ? [x + 0.5, y] : [x, y]));
    expect(polygon(moved)).toBe(kind);
  });

  it('names the corners that have a name, and lists labels where one has no place to name', () => {
    const points = [
      [0, 100],
      [100, 100],
      [60, 0],
    ];
    expect(polygon(points, { names: ['A'] })).toBe('Triangle. Corner: A');
    expect(polygon(points, { names: ['A', 'B'], angles: ['40°', '75°'], sides: ['c', 'a'] })).toBe(
      'Triangle. Corners: A, B. Angle A: 40°, angle B: 75°. Sides: c, a',
    );
    expect(polygon(points, { angles: ['', '', '90°'], sides: ['', '5'] })).toBe(
      'Triangle. Angle: 90°. Side: 5',
    );
  });

  it('tells an angle from a broken line, and names its arms where they measure something', () => {
    const points = [
      [100, 0],
      [0, 100],
      [120, 100],
    ];
    const open = { open: true };
    expect(polygon(points, open)).toBe('Angle');
    expect(polygon(points, { ...open, names: ['A', 'O', 'B'], sides: ['5'] })).toBe('Angle AOB. Arm AO: 5');
    expect(polygon(points, { ...open, dots: true })).toBe('Broken line');
    expect(polygon(points, { ...open, dots: true, names: ['A'], sides: ['3', '4'] })).toBe(
      'Broken line. Point: A. Segments: 3, 4',
    );
    expect(
      polygon(
        [
          [0, 0],
          [100, 0],
        ],
        { ...open, names: ['', 'K'], sides: ['x'] },
      ),
    ).toBe('Line segment: x. Point: K');
    expect(polygon([[0, 0]], open)).toBe('Point');
  });

  it('measures a sector and solids by what has a label', () => {
    const points = [
      [0, 100],
      [100, 100],
      [60, 20],
    ];
    expect(said(drawing({ type: 'sector', points }))).toBe('Sector of a circle');
    expect(said(drawing({ type: 'sector', points, names: ['O', 'A', 'B'], sides: ['', 'l'] }))).toBe(
      'Sector of a circle OAB. Arc: l',
    );
    const solid = (kind: string, more: object = {}): string =>
      said(drawing({ type: 'solid', kind, at: [0, 0], size: [100, 100], ...more }));
    expect(solid('prism', { sides: ['a'] })).toBe('Triangular prism. Base edge: a');
    expect(solid('pyramid', { sides: ['a', 'b', 'H'] })).toBe(
      'Rectangular pyramid. Base edge 1: a, base edge 2: b, height: H',
    );
    expect(solid('cuboid', { names: ['A', '', 'C'] })).toBe('Cuboid. Corners: A, C');
    expect(solid('sphere')).toBe('Sphere');
  });

  it('gives no answer away: what has no label is not said', () => {
    expect(
      polygon(
        [
          [0, 0],
          [0, 100],
          [100, 100],
        ],
        { names: ['A', 'B', 'C'] },
      ),
    ).toBe('Triangle ABC');
  });
});

describe('graphs in words', () => {
  const square = (from: number, to: number, size = 1) => ({ from, to, square: size });
  const axes = (more: object, x: object = square(-4, 4), y: object = square(-4, 4)): string =>
    said(drawing({ type: 'axes', at: [120, 120], x, y, ...more }))
      .split('. ')
      .slice(1)
      .join('. ');
  const graph = (latex: string, more: object = {}, x?: object, y?: object): string =>
    axes({ graphs: [{ latex, unnamed: true, ...more }] }, x, y);

  it.each([
    ['y=2x-1', 'Graph: a straight line through (0, −1), (1, 1)'],
    ['0.5x+1', 'Graph: a straight line through (0, 1), (2, 2)'],
    ['y=3', 'Graph: a straight line through (0, 3), (1, 3)'],
    ['y=x^{2}-1', 'Graph: goes through (−2, 3), (−1, 0), (0, −1), (1, 0), (2, 3)'],
    ['y=\\frac{4}{x}', 'Graph: goes through (−4, −1), (−2, −2), (−1, −4), (1, 4), (2, 2), (4, 1)'],
    // Hardly on the lines anywhere: about where it is, to a fifth of a square.
    [
      'y=0.3x^{2}',
      'Graph: goes about through (−3, 2.6), (−2, 1.2), (−1, 0.2), (0, 0), (1, 0.2), (2, 1.2), (3, 2.6)',
    ],
  ])('a graph without its formula by what it goes through: %s', (latex, expected) => {
    expect(graph(latex)).toBe(expected);
    expect(graph(latex)).not.toContain('x');
  });

  it('thins the points of a long one, its ends kept', () => {
    const wide = [square(-10, 10), square(0, 100, 10)] as const;
    expect(graph('y=10|x|', {}, ...wide)).toBe(
      'Graph: goes through (−10, 100), (−8, 80), (−4, 40), (0, 0), (4, 40), (8, 80), (10, 100)',
    );
  });

  it('says a part of a graph as far as the axes show it', () => {
    expect(graph('y=x', { from: -2, to: 9, ends: ['full', 'empty'] })).toBe(
      'Graph: x from −2 with a full circle, a straight line through (0, 0), (1, 1)',
    );
    expect(graph('y=x', { unnamed: false, to: 0.75 })).toBe('Graph of y = x: x up to 0.75');
    expect(graph('y=x', { from: 5 })).toBe('');
  });

  it('says nothing of a graph the axes do not show', () => {
    expect(graph('y=x^{2}+40')).toBe('');
    expect(graph('y=2t')).toBe('');
  });

  it('one point, and points in units of pi', () => {
    expect(axes({ graphs: [{ latex: 'P', points: [[2, 3]] }] })).toBe('Graph of P: point (2, 3)');
    const pi = { from: 0, to: '2pi', square: 'pi/2' };
    expect(graph('\\sin x', {}, pi)).toBe(
      'Graph: goes through (0, 0), (π/2, 1), (π, 0), (3π/2, −1), (2π, 0)',
    );
  });

  it('intervals to either side of a number line, and the whole of it', () => {
    const line = (graph: object, more: object = {}): string =>
      said(drawing({ type: 'axes', at: [120, 120], x: square(-5, 5), graphs: [graph], ...more }));
    expect(line({ to: 3, ends: ['none', 'empty'] })).toBe(
      'Number line from −5 to 5. Interval from 3 with an empty circle to the left',
    );
    expect(line({ from: -9, to: 9 })).toBe('Number line from −5 to 5. Interval: the whole line');
    expect(line({ from: 1, to: 2 }, { plain: true })).toBe(
      'Number line without numbers. Interval from 1 to 2',
    );
  });
});

describe('a long description', () => {
  it('ends where an alt still helps, and says that there is more', () => {
    const text = (i: number) => ({ type: 'text', at: [0, 40 * i], text: `line ${i} ${'x'.repeat(90)}` });
    const long = said(drawing(...Array.from({ length: 20 }, (_, i) => text(i))));
    expect(long).toHaveLength(1000);
    expect(long).toMatch(/^Text: line 0 x+; line 1 x+; .*line 9 x+; lin…$/);
    // What came whole stays whole.
    const point = (i: number) => ({ type: 'polygon', open: true, points: [[20 * i, 0]], names: [`P${i}`] });
    const points = said(drawing(...Array.from({ length: 150 }, (_, i) => point(i))));
    expect(points.length).toBeLessThanOrEqual(1000);
    expect(points).toMatch(/^Point P0\. Point P1\. .*Point P\d+…$/);
  });
});
