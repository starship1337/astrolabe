/**
 * What is on a drawing (`@astl/core/drawing`), in words: the description of a figure (`astl-figure`) whose author wrote
 * none, for whoever does not see it. It says what the drawing shows and nothing worked out from it: an angle by its
 * label, `?` too, and a graph whose formula does not stand beside it by points it goes through, never by that formula.
 *
 * A sentence for each thing drawn, what is written on the sheet last, and no full stop at the end, as in any `alt`.
 */
import type { Translate } from '@astl/core';
import {
  type DrawingAxes,
  type DrawingAxis,
  type DrawingFigure,
  type DrawingGraph,
  type DrawingItem,
  type DrawingPoint,
  type DrawingSolid,
  type DrawingSolidKind,
  figurePlaces,
} from '@astl/core/drawing';
import { formulaText, readFormula } from '@astl/core/formula';
import { axisNumber, functionOf, type GraphFunction } from '@astl/core/function';

/** The words of these descriptions, beside the messages of the engine's issues. */
export const FIGURE_NAMESPACE = 'astl.figure';

/** The longest description, in UTF-16 units: an author who draws more on one sheet says what matters. */
const LONGEST = 1000;
/** The most points a graph is told by. */
const MOST_POINTS = 9;

type Labels = readonly (readonly [place: string, label: string])[];

/** What a solid measures, in the order of its labels. */
const MEASURES: Readonly<Record<DrawingSolidKind, readonly string[]>> = {
  cuboid: ['length', 'width', 'height'],
  prism: ['edge', 'edge', 'height'],
  pyramid: ['edge', 'edge', 'height'],
  cylinder: ['radius', 'height'],
  cone: ['radius', 'height', 'slant'],
  sphere: ['radius'],
};

const POLYGONS: Readonly<Record<number, string>> = { 3: 'triangle', 5: 'pentagon', 6: 'hexagon' };

const labelsOf = (given: readonly string[] | undefined, count: number): readonly string[] =>
  Array.from({ length: count }, (_, i) => given?.[i]?.trim() ?? '');

/** The word for four corners: by its sides and angles as they are drawn, give or take a degree. */
function quadrilateral(points: readonly DrawingPoint[]): string {
  const [a, b, c, d] = points.map((p, i) => {
    const [x, y] = points[(i + 1) % points.length] as DrawingPoint;
    return [x - p[0], y - p[1]] as const;
  }) as [DrawingPoint, DrawingPoint, DrawingPoint, DrawingPoint];
  const long = (v: DrawingPoint): number => Math.hypot(...v);
  const near = (value: number, v: DrawingPoint, w: DrawingPoint): boolean =>
    Math.abs(value) <= 0.02 * long(v) * long(w);
  const parallel = (v: DrawingPoint, w: DrawingPoint): boolean => near(v[0] * w[1] - v[1] * w[0], v, w);
  const pairs = [parallel(a, c), parallel(b, d)].filter(Boolean).length;
  if (pairs < 2) return pairs === 1 ? 'trapezium' : 'quadrilateral';
  const right = near(a[0] * b[0] + a[1] * b[1], a, b);
  const even = Math.abs(long(a) - long(b)) <= 0.02 * long(a);
  if (right) return even ? 'square' : 'rectangle';
  return even ? 'rhombus' : 'parallelogram';
}

class Teller {
  /** The names of the points on the sheet by their place: a height drawn from the corner C is called by it too. */
  readonly #named = new Map<string, string>();

  constructor(
    private readonly items: readonly DrawingItem[],
    private readonly lang: string,
    private readonly t: Translate,
  ) {
    for (const item of items) {
      if (item.type !== 'polygon' && item.type !== 'sector') continue;
      item.points.forEach((point, i) => {
        const name = item.names?.[i]?.trim() ?? '';
        if (name !== '') this.#named.set(point.join(), name);
      });
    }
  }

  tell(): readonly string[] {
    return [
      ...this.items.flatMap((item) => {
        if (item.type === 'axes') return this.#axes(item);
        if (item.type === 'solid') return this.#solid(item);
        return item.type === 'polygon' || item.type === 'sector' ? this.#figure(item) : [];
      }),
      ...this.#shapes(),
      ...this.#texts(),
    ];
  }

  #said(what: string, said: string): string {
    return this.t('said', { what, said });
  }

  /** What it is with its name: one of all its corners, else the corners that have one after it. */
  #title(what: string, names: readonly string[], one: 'corner' | 'point'): readonly string[] {
    const { t } = this;
    const given = names.filter((name) => name !== '');
    if (given.length === 0) return [what];
    if (given.length === names.length) return [t('named', { what, name: names.join('') })];
    return [what, this.#said(t(given.length === 1 ? one : `${one}s`), given.join(', '))];
  }

  /** Labels, each with its place where all of them have a name: `angle A: 40°, angle B: 75°`, else `angles: 40°, 75°`. */
  #labels(one: string, labels: Labels): readonly string[] {
    const { t } = this;
    const given = labels.filter(([, label]) => label !== '');
    if (given.length === 0) return [];
    if (given.every(([place]) => place !== '')) {
      return [given.map(([name, label]) => this.#said(t('named', { what: t(one), name }), label)).join(', ')];
    }
    const what = t(given.length === 1 ? one : `${one}s`);
    return [this.#said(what, given.map(([, label]) => label).join(', '))];
  }

  #figure(item: DrawingFigure): readonly string[] {
    const { t } = this;
    const { type, points, open = false, dots = false } = item;
    const count = points.length;
    const places = figurePlaces(item);
    const names = labelsOf(item.names, count).map(
      (name, i) => name || (this.#named.get((points[i] as DrawingPoint).join()) ?? ''),
    );
    const angles = labelsOf(item.angles, places.angles);
    const sides = labelsOf(item.sides, places.sides);
    const side = (i: number): string => {
      const ends = [names[i], names[(i + 1) % count]];
      return ends.includes('') ? '' : ends.join('');
    };
    const told = (what: string, label = ''): string => (label === '' ? what : this.#said(what, label));
    if (type === 'sector') {
      const [centre = '', ...others] = names;
      const what =
        centre !== '' && others.includes('')
          ? [t('sector.centre', { name: centre })]
          : this.#title(t('sector'), names, 'point');
      const measured = ['radius', 'arc', 'radius']
        .map((word, i) => told(t(word), sides[i]))
        .filter((_, i) => sides[i] !== '');
      return [
        ...what,
        ...this.#labels('angle', [['', angles[0] ?? '']]),
        ...(measured.length > 0 ? [measured.join(', ')] : []),
      ];
    }
    if (count <= 2) {
      const [what = '', ...more] = this.#title(t(count === 1 ? 'point' : 'segment'), names, 'point');
      return [told(what, sides[0]), ...more];
    }
    if (open && count === 3 && !dots) {
      // An angle is named by its corner alone where its arms have no names.
      const name = names.includes('') ? (names[1] as string) : names.join('');
      const what = name === '' ? t('angle') : t('named', { what: t('angle'), name });
      return [
        told(what, angles[1]),
        ...this.#labels(
          'arm',
          sides.map((label, i) => [side(i), label]),
        ),
      ];
    }
    const kind = open ? 'path' : count === 4 ? quadrilateral(points) : (POLYGONS[count] ?? 'polygon');
    return [
      ...this.#title(t(kind, { count }), names, open ? 'point' : 'corner'),
      ...this.#labels(
        'angle',
        angles.map((label, i) => [names[i] as string, label]),
      ),
      ...this.#labels(
        open ? 'part' : 'side',
        sides.map((label, i) => [side(i), label]),
      ),
    ];
  }

  #solid(item: DrawingSolid): readonly string[] {
    const { t } = this;
    const places = figurePlaces(item);
    const sides = labelsOf(item.sides, places.sides);
    const words = MEASURES[item.kind];
    const edges = words.filter((word, i) => word === 'edge' && sides[i] !== '').length;
    const measured = words.flatMap((word, i) =>
      sides[i] === '' ? [] : [this.#said(t(word, { count: edges > 1 ? i + 1 : 0 }), sides[i] as string)],
    );
    return [
      ...this.#title(t(item.kind), labelsOf(item.names, places.names), 'corner'),
      ...(measured.length > 0 ? [measured.join(', ')] : []),
    ];
  }

  // ------------------------------------------------------------------------------------------------------------- axes

  /** A number on an axis: a part of pi in its words, any other to three places. */
  #number(value: number, { pi = false }: DrawingAxis): string {
    const twelfths = (value / Math.PI) * 12;
    if (pi && Math.abs(twelfths - Math.round(twelfths)) < 1e-6)
      return axisNumber(Math.round(twelfths) / 12, true, this.lang);
    return axisNumber(
      Number(Math.abs(value) < 0.1 ? value.toPrecision(3) : value.toFixed(3)),
      false,
      this.lang,
    );
  }

  /** With what stands at an end of a graph, where something does. */
  #end(at: string, end: string | undefined): string {
    return end === 'full' || end === 'empty' ? this.t('end', { at, end }) : at;
  }

  /** Points in brackets; numbers with a decimal comma stand apart with a semicolon, as in any textbook. */
  #points(
    { x, y }: DrawingPlane,
    points: readonly DrawingPoint[],
    ends: DrawingGraph['ends'] = undefined,
  ): string {
    const said = points.map(([a, b]) => [this.#number(a, x), this.#number(b, y)]);
    const apart = said.flat().some((number) => number.includes(',')) ? '; ' : ', ';
    return said
      .map((pair) => `(${pair.join(apart)})`)
      .map((at, i) => this.#end(at, i === 0 ? ends?.[0] : i === said.length - 1 ? ends?.[1] : undefined))
      .join(', ');
  }

  #axes(item: DrawingAxes): readonly string[] {
    const { t, lang } = this;
    const { x, y, plain = false, graphs = [] } = item;
    const [x1, x2] = [x.from, x.to].map((v) => axisNumber(v, x.pi ?? false, lang)) as [string, string];
    if (y === undefined) {
      const line = plain ? t('line.plain') : t('line', { from: x1, to: x2 });
      return [line, ...graphs.flatMap((graph) => this.#interval(x, graph))];
    }
    const [y1, y2] = [y.from, y.to].map((v) => axisNumber(v, y.pi ?? false, lang)) as [string, string];
    return [
      plain ? t('axes.plain') : t('axes', { x1, x2, y1, y2 }),
      ...graphs.flatMap((graph) => this.#graph({ x, y }, graph)),
    ];
  }

  /** Where a part of an axis begins and ends in words, null where the axis goes on; null for a part it does not show. */
  #part(axis: DrawingAxis, { from, to, ends }: DrawingGraph): readonly [string | null, string | null] | null {
    const [start, end] = endsOf(axis);
    const [a, b] = [from ?? -Infinity, to ?? Infinity];
    if (a > b || a > end || b < start) return null;
    return [
      a < start ? null : this.#end(this.#number(a, axis), ends?.[0]),
      b > end ? null : this.#end(this.#number(b, axis), ends?.[1]),
    ];
  }

  #interval(axis: DrawingAxis, graph: DrawingGraph): readonly string[] {
    const { t } = this;
    const part = this.#part(axis, graph);
    if (part === null) return [];
    const [from, to] = part;
    if (from === null) return [to === null ? t('interval.all') : t('interval.to', { to })];
    return [to === null ? t('interval.from', { from }) : t('interval', { from, to })];
  }

  #graph(plane: DrawingPlane, graph: DrawingGraph): readonly string[] {
    const { t } = this;
    const { latex, points, curve = false, ends, unnamed = false } = graph;
    const f = points === undefined ? functionOf(latex) : null;
    const part = this.#part(plane.x, points === undefined ? graph : { latex });
    if ((points === undefined && f === null) || part === null) return [];
    const bare = latex.trim() === '' || (f !== null && unnamed);
    const said = f !== null && !latex.includes('=') ? `y=${latex}` : latex;
    const name = bare ? '' : formulaText(readFormula(said, { notation: 'maths', decimalComma: true }));
    const what = bare ? t('graph') : t('graph.of', { name });
    const told: string[] = [];
    if (points !== undefined) {
      const at = this.#points(plane, points, ends);
      told.push(
        points.length === 1
          ? t('named', { what: t('point'), name: at })
          : t(curve ? 'through.curve' : 'through.lines', { points: at }),
      );
    }
    const [from, to] = part;
    if (from !== null || to !== null)
      told.push(
        from === null
          ? t('over.to', { to: to as string })
          : to === null
            ? t('over.from', { from })
            : t('over', { from, to }),
      );
    if (f !== null && bare) {
      const { by, points: passed } = passes(f, plane, graph);
      if (passed.length === 0) return [];
      told.push(t(by, { points: this.#points(plane, passed) }));
    }
    return [told.length === 0 ? what : this.#said(what, told.join(', '))];
  }

  // ------------------------------------------------------------------------------------------------- shapes and words

  #shapes(): readonly string[] {
    const count = new Map<string, number>();
    for (const item of this.items) {
      const round = item.type === 'ellipse' && Math.abs(item.size[0] - item.size[1]) <= 1;
      if (['line', 'arrow', 'rect', 'ellipse', 'pen'].includes(item.type)) {
        const word = round ? 'circle' : item.type;
        count.set(word, (count.get(word) ?? 0) + 1);
      }
    }
    if (count.size === 0) return [];
    return [[...count].map(([word, many]) => this.t(`shape.${word}`, { count: many })).join(', ')];
  }

  #texts(): readonly string[] {
    const texts = this.items.flatMap((item) => {
      if (item.type === 'text') return [item.text.replace(/\s+/g, ' ').trim()];
      if (item.type !== 'formula') return [];
      const { latex, notation = 'maths' } = item;
      return [formulaText(readFormula(latex, { notation, decimalComma: true }))];
    });
    return texts.length === 0 ? [] : [this.#said(this.t('text'), texts.join('; '))];
  }
}

// ---------------------------------------------------------------------------------------- the points of a graph

type DrawingPlane = Pick<Required<DrawingAxes>, 'x' | 'y'>;

const unitOf = ({ pi = false }: DrawingAxis): number => (pi ? Math.PI : 1);
/** The least and the most an axis shows, in plain numbers, give or take what sums of decimals are off by. */
const endsOf = (axis: DrawingAxis): readonly [number, number] => {
  const near = 1e-6 * axis.square;
  return [(axis.from - near) * unitOf(axis), (axis.to + near) * unitOf(axis)];
};

interface Passed {
  readonly by: 'through' | 'through.about' | 'through.straight';
  readonly points: readonly DrawingPoint[];
}

/**
 * What one reads off a graph without its formula: two points of a straight line, else those where it crosses the lines
 * of the squares both ways, and where hardly any does, about where it is on some of them. None where it does not show.
 */
function passes(
  f: GraphFunction,
  { x, y }: DrawingPlane,
  { from = -Infinity, to = Infinity }: DrawingGraph,
): Passed {
  const [left, right] = endsOf(x);
  const [low, high] = endsOf(y);
  const [step, rise] = [x.square * unitOf(x), y.square * unitOf(y)];
  const first = Math.round(x.from / x.square);
  const shown = Array.from({ length: Math.round(x.to / x.square) - first + 1 }, (_, i) => {
    const at = (first + i) * step;
    return { k: first + i, at, value: f.at(at) };
  }).filter(
    ({ at, value }) =>
      at >= Math.max(left, from - 1e-9) && at <= Math.min(right, to + 1e-9) && value >= low && value <= high,
  );
  const point = (
    { at, value }: { readonly at: number; readonly value: number },
    part: number,
  ): DrawingPoint => [Number(at.toPrecision(12)), Number((Math.round(value / part) * part).toPrecision(12))];
  const crossing = shown.filter(({ value }) => Math.abs(value / rise - Math.round(value / rise)) < 1e-6);
  const [a, b] = [shown[0], shown.at(-1)];
  const straight =
    a !== undefined &&
    b !== undefined &&
    b.at > a.at &&
    shown.every(({ at, value }) => {
      const line = a.value + ((b.value - a.value) * (at - a.at)) / (b.at - a.at);
      return Math.abs(value - line) < 1e-6 * rise;
    });
  if (straight && shown.length > 2) {
    const whole = crossing.filter(({ at, value }) =>
      [at / unitOf(x), value].every((v) => Math.abs(v - Math.round(v)) < 1e-6),
    );
    const two = [whole, crossing]
      .map((some) => some.toSorted((p, q) => Math.abs(p.k) - Math.abs(q.k) || q.k - p.k).slice(0, 2))
      .find((some) => some.length === 2);
    if (two !== undefined)
      return { by: 'through.straight', points: two.sort((p, q) => p.k - q.k).map((p) => point(p, rise)) };
  }
  if (crossing.length > 2) return { by: 'through', points: fewer(crossing).map((p) => point(p, rise)) };
  return { by: 'through.about', points: fewer(shown).map((p) => point(p, rise / 5)) };
}

/** Of too many places the first, the last and, evenly, some between them. */
function fewer<T extends { readonly k: number }>(places: readonly T[]): readonly T[] {
  let kept = places;
  for (let every = 2; kept.length > MOST_POINTS; every *= 2)
    kept = places.filter(({ k }, i) => k % every === 0 || i === 0 || i === places.length - 1);
  return kept;
}

/** The items of a drawing in words of the namespace `astl.figure` (`t`), its numbers as `lang` writes them. */
export function drawingText(items: readonly DrawingItem[], lang: string, t: Translate): string {
  let text = '';
  for (const said of new Teller(items, lang, t).tell()) {
    const sentence = said.charAt(0).toLocaleUpperCase(lang) + said.slice(1);
    // After a label such as `?` a full stop would read as part of it.
    const next = text === '' ? sentence : `${text}${/[.?!]$/.test(text) ? '' : '.'} ${sentence}`;
    if (next.length > LONGEST) return `${[...(text === '' ? next : text)].slice(0, LONGEST - 1).join('')}…`;
    text = next;
  }
  return text;
}
