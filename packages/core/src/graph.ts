/**
 * The axes of a drawing and the graphs on them (`@astl/core/drawing`): the function a student's formula says, its line on
 * the axes, a line through points, the axes that show what they are about, the numbers on them, a number line with its
 * intervals, and what all of it looks like.
 * Pure functions. A formula is read as a tree and worked out node by node: nothing is compiled from text, so a strict
 * CSP runs it.
 *
 * `@astl/core/graph`, not in the main entry: a board loads it with its first axes, and the engine draws with it.
 */
import {
  AXIS_BREAK,
  axisSides,
  axisSquares,
  DRAWING_SQUARE,
  type DrawingAxes,
  type DrawingAxis,
  type DrawingBox,
  type DrawingColor,
  type DrawingEnd,
  type DrawingFormula,
  type DrawingPoint,
  drawingBox,
  intervalRise,
  isAxis,
  MAX_AXIS_SQUARES,
  piText,
} from './drawing.js';
import { type FormulaNode, type MathNode, readFormula } from './formula.js';
import { between, inBox, overlap } from './geometry.js';
import { formatNumber } from './numbers.js';

const G = DRAWING_SQUARE;

// --------------------------------------------------------------------------------------------- the function of a formula

type Fn = (x: number) => number;

/** A function of x. */
export interface GraphFunction {
  /** Its value at a number: NaN or an infinity where it has none. */
  readonly at: Fn;
  /** It has a sine, a cosine, a tangent or a cotangent of x in it: its graph reads best in units of pi. */
  readonly trig: boolean;
}

/** The numbers of x a graph goes from and to; left out where it goes on with the axis. */
export interface GraphPart {
  readonly from?: number;
  readonly to?: number;
}

const cot: Fn = (v) => 1 / Math.tan(v);
const TRIG: Readonly<Record<string, Fn>> = {
  sin: Math.sin,
  cos: Math.cos,
  tan: Math.tan,
  tg: Math.tan,
  cot,
  ctg: cot,
};
const NAMED: Readonly<Record<string, Fn>> = { ...TRIG, log: Math.log10, ln: Math.log, exp: Math.exp };

const itemsOf = (node: FormulaNode): readonly FormulaNode[] => (node.type === 'row' ? node.items : [node]);
const isNamed = (node: FormulaNode): node is FormulaNode & { readonly type: 'name' } =>
  node.type === 'name' && Object.hasOwn(NAMED, node.text);
const isWhole = (node: FormulaNode): node is FormulaNode & { readonly type: 'number' } =>
  node.type === 'number' && !node.digits.includes('.');

/** Thrown where a formula is no function of x, and caught by `functionOf`. */
const NONE = new Error('not a function of x');
const none = (): never => {
  throw NONE;
};

/** What a formula was found to hold. */
interface Seen {
  x: boolean;
  trig: boolean;
}

/** Parts side by side, as a function: a sum of products of what stands beside each other. */
function compile(nodes: readonly FormulaNode[], seen: Seen): Fn {
  let i = 0;
  const read = (node: FormulaNode): Fn => compile(itemsOf(node), seen);

  /** The next part, if it is one of these signs. */
  const sign = (signs: string): string | null => {
    const node = nodes[i];
    if (node?.type !== 'op' || !signs.includes(node.text)) return null;
    i++;
    return node.text;
  };

  /** A number without x in it: a power, the index of a root, the base of a logarithm. */
  const constant = (node: FormulaNode): number => {
    const own: Seen = { x: false, trig: false };
    const f = compile(itemsOf(node), own);
    return own.x ? none() : f(0);
  };

  const sum = (): Fn => {
    let f = product();
    for (let op = sign('+−'); op !== null; op = sign('+−')) {
      const [left, right] = [f, product()];
      f = op === '+' ? (x) => left(x) + right(x) : (x) => left(x) - right(x);
    }
    return f;
  };

  const product = (): Fn => {
    let f = signed();
    for (let op = sign('·×:÷'); op !== null; op = sign('·×:÷')) {
      const [left, right] = [f, signed()];
      f = op === '·' || op === '×' ? (x) => left(x) * right(x) : (x) => left(x) / right(x);
    }
    return f;
  };

  const signed = (): Fn => {
    const op = sign('+−');
    if (op === null) return beside(false);
    const f = signed();
    return op === '−' ? (x) => -f(x) : f;
  };

  /** Parts with no sign between them, multiplied: `2x`, `x(x-1)`. What a function is of ends at the next function. */
  const beside = (argument: boolean): Fn => {
    const factors: Fn[] = [];
    for (let node = nodes[i]; node !== undefined && node.type !== 'op'; node = nodes[i]) {
      if (argument && factors.length > 0 && isNamed(node.type === 'scripts' ? node.base : node)) break;
      factors.push(part(node));
    }
    return factors.length === 0 ? none() : (x) => factors.reduce((product, f) => product * f(x), 1);
  };

  const part = (node: FormulaNode): Fn => {
    i++;
    switch (node.type) {
      case 'number':
        return number(node.digits);
      case 'name':
        if (node.text === 'x') {
          seen.x = true;
          return (x) => x;
        }
        if (node.text === 'π') return () => Math.PI;
        if (node.text === 'e') return () => Math.E;
        return named(node.text, null, null);
      case 'fence': {
        const f = read(node.body);
        return node.open === '|' ? (x) => Math.abs(f(x)) : f;
      }
      case 'frac': {
        const [top, under] = [read(node.num), read(node.den)];
        return (x) => top(x) / under(x);
      }
      case 'root': {
        const f = read(node.body);
        const n = node.index === null ? 2 : constant(node.index);
        return (x) => {
          const v = f(x);
          // An odd root has a value below 0 too: the third root of -8 is -2.
          return n === 2 ? Math.sqrt(v) : n % 2 === 1 && v < 0 ? -((-v) ** (1 / n)) : v ** (1 / n);
        };
      }
      case 'scripts': {
        const { base, sub, sup } = node;
        if (isNamed(base)) return named(base.text, sub, sup);
        if (sub !== null || sup === null) return none();
        const [f, power] = [read(base), read(sup)];
        return (x) => f(x) ** power(x);
      }
      case 'row':
        return read(node);
      default:
        return none();
    }
  };

  /** A number with what belongs to it: thousands after a space (`10 000`), the fraction of a mixed number (`1½`). */
  const number = (digits: string): Fn => {
    let whole = digits;
    for (let next = nodes[i]; next?.type === 'number'; next = nodes[i]) {
      if (whole.includes('.') || !/^\d{3}(?:\.|$)/.test(next.digits)) return none();
      whole += next.digits;
      i++;
    }
    let value = Number(whole);
    const next = nodes[i];
    if (next?.type === 'frac' && !whole.includes('.') && isWhole(next.num) && isWhole(next.den)) {
      value += Number(next.num.digits) / Number(next.den.digits);
      i++;
    }
    return () => value;
  };

  /** A function by its name: of the bracket after it (`sin(2x)`), else of all that stands beside it (`sin 2x`). */
  const named = (name: string, base: FormulaNode | null, power: FormulaNode | null): Fn => {
    const plain = Object.hasOwn(NAMED, name) ? (NAMED[name] as Fn) : none();
    if (base !== null && name !== 'log') return none();
    const by = base === null ? 1 : Math.log10(constant(base));
    // The -1 of an inverse function (`sin^{-1}`) is no power.
    const n = power === null ? 1 : constant(power);
    if (n < 0) return none();

    const before = seen.x;
    seen.x = false;
    const next = nodes[i];
    let of: Fn;
    let after: Fn | null = null;
    if (next?.type === 'fence') of = part(next);
    else if (
      next?.type === 'scripts' &&
      next.base.type === 'fence' &&
      next.sub === null &&
      next.sup !== null
    ) {
      // `sin(x)^2` is the square of the sine, as `sin^2 x` is.
      i++;
      [of, after] = [compile([next.base], seen), read(next.sup)];
    } else of = beside(true);
    if (seen.x && Object.hasOwn(TRIG, name)) seen.trig = true;
    seen.x ||= before;

    const f: Fn = (x) => (plain(of(x)) / by) ** n;
    return after === null ? f : (x) => f(x) ** (after as Fn)(x);
  };

  const f = sum();
  return i < nodes.length ? none() : f;
}

/** Whether what stands before the `=` names a function's value: `y`, `f(x)`. */
function isValue(nodes: readonly FormulaNode[]): boolean {
  const [name, of, ...more] = nodes;
  if (name?.type !== 'name' || name.upright || more.length > 0) return false;
  if (of === undefined) return name.text === 'y';
  return of.type === 'fence' && of.body.type === 'name' && of.body.text === 'x' && name.text !== 'x';
}

/** A formula read as a function, and what it holds; null where it is none. */
function understood(latex: string): { readonly at: Fn; readonly seen: Readonly<Seen> } | null {
  const { tree, problems } = readFormula(latex, { notation: 'maths', decimalComma: true });
  const nodes = itemsOf(tree);
  const equals = nodes.findIndex((node) => node.type === 'op' && node.text === '=');
  if (problems.length > 0 || (equals >= 0 && !isValue(nodes.slice(0, equals)))) return null;
  const seen: Seen = { x: false, trig: false };
  try {
    return { at: compile(nodes.slice(equals + 1), seen), seen };
  } catch (error) {
    if (error !== NONE) throw error;
    return null;
  }
}

/** The function a formula says (`y=2x+1`, `f(x)=x^{2}`, `\sin 2x`), or null where it says none. */
export function functionOf(latex: string): GraphFunction | null {
  const read = understood(latex);
  return read === null ? null : { at: read.at, trig: read.seen.trig };
}

/** The number a formula without x says (`\frac{3\pi}{2}`, `-0{,}5`), or null. */
export function numberOf(latex: string): number | null {
  const read = understood(latex);
  const value = read === null || read.seen.x ? Number.NaN : read.at(0);
  return Number.isFinite(value) ? value : null;
}

// ------------------------------------------------------------------------------------------------------------- an axis

/** What sums of decimals are off by. */
const TIDY = 1e-9;
/** The least and the most a square is worth, where it is not a part of pi. */
const [LEAST, MOST] = [0.001, 1e6] as const;
/** What a square is worth in units of pi, up to pi. */
const PARTS_OF_PI = [1 / 12, 1 / 6, 1 / 4, 1 / 3, 1 / 2, 1] as const;
/** An axis typed as two numbers takes at most so many squares: with its letters it fits a sheet on a page. */
const TYPED_SQUARES = 16;

const tidy = (value: number): number => Number(value.toPrecision(12));

/** The number so many squares from 0. */
const numberAt = (squares: number, square: number, pi: boolean): number =>
  pi ? Math.round(squares * square * 12) / 12 || 0 : tidy(squares * square);

/** The axis between two lines of the squares, counted from 0. */
const axisOf = (from: number, to: number, square: number, pi: boolean): DrawingAxis => ({
  from: numberAt(from, square, pi),
  to: numberAt(to, square, pi),
  square,
  ...(pi ? { pi } : {}),
});

/** Close to 0 an axis goes through it: a break is for what is far. */
const across = (from: number, to: number): readonly [number, number] => [
  from > 0 && from <= AXIS_BREAK ? 0 : from,
  to < 0 && to >= -AXIS_BREAK ? 0 : to,
];

/** The next scale, up or down: 1, 2 or 5 times a power of ten, or a part of pi. */
function next(square: number, pi: boolean, by: 1 | -1): number {
  if (pi && by > 0 && square < 1 - TIDY) return PARTS_OF_PI.find((part) => part > square + TIDY) ?? 1;
  if (pi && by < 0 && square < 1 + TIDY)
    return PARTS_OF_PI.findLast((part) => part < square - TIDY) ?? PARTS_OF_PI[0];
  const power = 10 ** Math.floor(Math.log10(square) + TIDY);
  const digit = Math.round(square / power);
  const up = digit < 2 ? 2 : digit < 5 ? 5 : 10;
  const down = digit > 5 ? 5 : digit > 2 ? 2 : digit > 1 ? 1 : 0.5;
  return tidy(Math.max(LEAST, Math.min(MOST, (by > 0 ? up : down) * power)));
}

/** The axis with a square worth the next more or less, and as many squares on each side; itself, where there is none. */
export function rescaledAxis(axis: DrawingAxis, by: 1 | -1): DrawingAxis {
  const { pi = false } = axis;
  const square = next(axis.square, pi, by);
  const [before, after] = axisSides(axis);
  let [from, to] = [-before, after];
  // Past a break it goes on from the same number.
  if (axis.from > 0) {
    [from] = across(Math.floor(axis.from / square + TIDY), Infinity);
    if (from > 0) to = from + after - AXIS_BREAK;
  } else if (axis.to < 0) {
    [, to] = across(-Infinity, Math.ceil(axis.to / square - TIDY));
    if (to < 0) from = to - before + AXIS_BREAK;
  }
  const scaled = axisOf(from, to, square, pi);
  return isAxis(scaled) ? scaled : axis;
}

/** The axis pulled at one of its ends, to so many squares from the crossing; itself, where it cannot go there. */
export function pulledAxis(axis: DrawingAxis, end: 'from' | 'to', squares: number): DrawingAxis {
  const { square, pi = false } = axis;
  const [before, after] = axisSides(axis);
  const gap = axis.from > 0 || axis.to < 0 ? AXIS_BREAK : 0;
  // An end at the crossing stays there.
  if ((end === 'from' ? before : after) === 0) return axis;
  const most = MAX_AXIS_SQUARES - (end === 'from' ? after : before);
  const count = Math.max(gap + 1, Math.min(most, Math.round(squares)));
  // Past a break it is counted from the end beside it.
  const start = axis.from > 0 ? axis.from : axis.to < 0 ? axis.to : 0;
  const crossing = Math.round(start / square);
  const pulled =
    end === 'from'
      ? axisOf(crossing - count + gap, Math.round(axis.to / square), square, pi)
      : axisOf(Math.round(axis.from / square), crossing + count - gap, square, pi);
  return isAxis(pulled) ? pulled : axis;
}

/** The axis in units of pi, or in plain numbers again: as many squares on each side, about one wave to be seen on it. */
export function axisInPi(axis: DrawingAxis, pi: boolean): DrawingAxis {
  const [before, after] = axisSides(axis);
  const most = Math.max(before, after);
  const plain = before + after > 12 ? 0.5 : 1;
  const square = pi ? (PARTS_OF_PI.slice(1).find((part) => most * part >= 1 - TIDY) ?? 1) : plain;
  return axisOf(-before, after, square, pi);
}

/** The axis from one number to another, by whole squares at the roundest scale that keeps it short; null where there is none. */
export function typedAxis(from: number, to: number, pi = false): DrawingAxis | null {
  if (!(to > from)) return null;
  let square: number = pi ? PARTS_OF_PI[0] : LEAST;
  const ends = (): [number, number] => [Math.floor(from / square + TIDY), Math.ceil(to / square - TIDY)];
  let [a, b] = ends();
  while (square < MOST && (b - a > TYPED_SQUARES || Math.max(-a, b) > MOST)) {
    square = next(square, pi, 1);
    [a, b] = ends();
  }
  const axis = axisOf(...across(a, b), square, pi);
  return isAxis(axis) ? axis : null;
}

/** A number as an axis shows it: with the language's decimals and a minus sign, or as a multiple of pi (`−3π/2`). */
export const axisNumber = (value: number, pi: boolean, lang: string): string =>
  (pi ? piText(value) : formatNumber(value, lang)).replace('pi', 'π').replace('-', '−');

/** About how wide a number is on an axis, in units. */
const widthOf = (text: string): number =>
  [...text].reduce((width, char) => width + ('.,/'.includes(char) ? 4.2 : 8), 0);

const isRound = (value: number): boolean =>
  [1, 2, 5].includes(tidy(value / 10 ** Math.floor(Math.log10(value) + TIDY)));

/**
 * The numbers written on an axis: round, on the lines of the squares, and never in one another's way; fewer of them where
 * they are written `grow` times as large.
 */
export function axisNumbers(
  { from, to, square, pi = false }: DrawingAxis,
  upright: boolean,
  lang: string,
  grow = 1,
): readonly { readonly value: number; readonly text: string }[] {
  const every = (squares: number): readonly { value: number; text: string }[] | null => {
    const step = squares * square;
    // Where two squares are 1, as in a notebook, only whole numbers.
    if (square === 0.5 && !pi && !Number.isInteger(step)) return null;
    const first = Math.ceil(from / step - TIDY);
    const found = Array.from({ length: Math.floor(to / step + TIDY) - first + 1 }, (_, k) => {
      const value = numberAt((first + k) * squares, square, pi);
      return { value, text: axisNumber(value, pi, lang) };
    }).filter(({ value }) => value !== 0);
    const widths = found.map(({ text }) => widthOf(text));
    const room = (squares * G) / grow;
    const clear = upright
      ? room >= (found.length > 10 || widths.some((width) => width > 16.5) ? 34 : 19)
      : widths.every((width, k) => k === 0 || (width + (widths[k - 1] as number)) / 2 + 8 <= room);
    return clear ? found : null;
  };
  const steps = pi ? [1, 2, 3, 4, 6, 12] : [1, 2, 4, 5, 10, 20];
  // The roundest first; where that leaves next to nothing, whatever fits.
  const round = steps.filter((squares) => isRound(squares * square)).map(every);
  const best = round.find((found) => found !== null);
  if (best != null && best.length > 2) return best;
  const fits = steps.map(every).find((found) => found != null && found.length > 0);
  if (fits != null) return fits;
  // Next to no axis: with the 0, its longer end says what it is worth.
  const value = -from > to ? from : to;
  return [{ value, text: axisNumber(value, pi, lang) }];
}

// --------------------------------------------------------------------------------------------- axes for what is on them

/** Where a function is looked at for what it is about: close together near 0, further apart far from it. */
const PROBES: readonly number[] = (() => {
  const right = [0.05, 0.1, 0.2, 0.35, 0.5, 0.75, 1, 1.5, 2, 2.5, 3, 3.5, 4, 5, 6, 7, 8, 9, 10];
  for (let power = 10; power < 1e7; power *= 10)
    right.push(...[1.5, 2, 3, 4, 5, 6, 8, 10].map((k) => k * power));
  return [...right.map((x) => -x).reverse(), 0, ...right];
})();

/** Where a function is 0 or goes through it, the places nearest to 0 first; not where it jumps from side to side. */
function zeros(f: Fn, most: number): readonly number[] {
  const values = PROBES.map(f);
  const found: number[] = [];
  PROBES.forEach((a, i) => {
    const [b, fa, fb] = [PROBES[i + 1], values[i] as number, values[i + 1]];
    // On its own: a function flat at 0 has no place to speak of.
    if (fa === 0 && values[i - 1] !== 0 && fb !== 0) found.push(a);
    if (b === undefined || fb === undefined || !(fa * fb < 0) || !Number.isFinite(fa * fb)) return;
    let [low, high] = [a, b];
    for (let k = 0; k < 60; k++) {
      const middle = (low + high) / 2;
      if (f(middle) * fa > 0) low = middle;
      else high = middle;
    }
    // 1 : x goes from one side of 0 to the other and is never close to it.
    if (Math.abs(f(low)) <= 1e-6 * Math.max(1, Math.abs(fa), Math.abs(fb)))
      found.push(tidy((low + high) / 2));
  });
  return found.sort((a, b) => Math.abs(a) - Math.abs(b)).slice(0, most);
}

/** What one looks for on a graph; `past`: with a square to spare past it. */
interface KeyPoint {
  readonly x: number;
  readonly y: number;
  readonly past: boolean;
}

/** Where a graph meets the axes, its turning points, its ends, where two graphs meet: what of these it goes over. */
function keyPoints(functions: readonly (GraphFunction & GraphPart)[]): readonly KeyPoint[] {
  const points: KeyPoint[] = [];
  functions.forEach(({ at: f, from = -Infinity, to = Infinity }, i) => {
    const slope: Fn = (x) => {
      const h = 1e-4 * Math.sqrt(Math.max(1, Math.abs(x)));
      const rise = f(x + h) - f(x - h);
      return Math.abs(rise) < 1e-9 * Math.max(1, Math.abs(f(x))) ? 0 : rise;
    };
    const meetings = functions.slice(i + 1).flatMap(({ at: g }) => zeros((x) => f(x) - g(x), 2));
    const add = (x: number, past: boolean): void => {
      if (!(x >= from && x <= to)) return;
      const y = f(x);
      // What grows past any axis (e^{100x} at 1) says nothing about its scale.
      if (Math.abs(y) <= MOST * 10)
        points.push({ x, y: Math.abs(y) < 1e-6 * Math.max(1, Math.abs(x)) ? 0 : y, past });
    };
    const ends = [from, to].filter(Number.isFinite);
    for (const x of [0, ...zeros(f, 3), ...zeros(slope, 2), ...meetings, ...ends]) add(x, true);
    // At 1 too: a steep line through 0 would stand on the axis.
    add(1, false);
  });
  return points;
}

/** The axis at the roundest scale that holds these numbers, 0 and a square of room on each side; no longer than it was. */
function axisFor(values: readonly number[], squares: number, pi: boolean, least: number): DrawingAxis {
  const [low, high] = [Math.min(0, ...values), Math.max(0, ...values)];
  let square = Math.max(least, pi ? PARTS_OF_PI[1] : 0.5);
  // Where two squares are 1, both ends stand on a whole number.
  const whole = (count: number): number => (square === 0.5 && !pi ? 2 * Math.ceil(count / 2) : count);
  const sides = (): [number, number] => [
    whole(Math.ceil(-low / square - TIDY) + 1),
    whole(Math.ceil(high / square - TIDY) + 1),
  ];
  let [before, after] = sides();
  while (square < MOST && before + after > squares) {
    square = next(square, pi, 1);
    [before, after] = sides();
  }
  before = whole(before + Math.floor((squares - before - after) / 2));
  return axisOf(-before, squares - before, square, pi);
}

/**
 * The axes that show what these functions are about, and these points, with a square to spare past it; one that does
 * already, through 0 and closely enough, stays.
 */
export function fittedAxes(
  x: DrawingAxis,
  y: DrawingAxis,
  functions: readonly (GraphFunction & GraphPart)[],
  through: readonly DrawingPoint[] = [],
): { readonly x: DrawingAxis; readonly y: DrawingAxis } {
  const waves = functions.some(({ trig }) => trig);
  const points = [
    ...keyPoints(functions),
    ...through.map(([a, b]): KeyPoint => ({ x: a, y: b, past: true })),
  ];
  if (points.length === 0) return { x, y };
  type Shown = readonly [value: number, past: boolean];
  // A wave as far to the left as to the right, in units of pi.
  const xs = points.flatMap(({ x: a, past }) =>
    (waves ? [a / Math.PI, -a / Math.PI] : [a]).map((v): Shown => [v, past]),
  );
  const ys = points.map(({ y: b, past }): Shown => [b, past]);
  const fit = (axis: DrawingAxis, values: readonly Shown[], pi: boolean, least = 0): DrawingAxis => {
    const { from, to, square } = axis;
    const close = from <= 0 && to >= 0 && square <= (pi ? 0.5 : 1) && square >= least && !axis.pi === !pi;
    // At 0 an axis may end: the other one is there.
    const shows = ([v, past]: Shown): boolean => {
      const room = past && Math.abs(v) > TIDY ? square : 0;
      return v >= from + room - TIDY && v <= to - room + TIDY;
    };
    if (close && values.every(shows)) return axis;
    const [before, after] = axisSides(axis);
    return axisFor(
      values.map(([v]) => v),
      Math.max(8, before + after),
      pi,
      least,
    );
  };
  const fitted = { x: fit(x, xs, waves), y: fit(y, ys, false) };
  const [low, high] = [fitted.x.square, fitted.y.square].sort((a, b) => a - b) as [number, number];
  // One scale for both where it costs little: a slope of 1 stays at 45 degrees.
  if (waves || low === high || high / low > 2.5) return fitted;
  return { x: fit(x, xs, false, high), y: fit(y, ys, false, high) };
}

// ----------------------------------------------------------------------------------------------------------- the graph

/** How often a function is looked at along a square: every 2 units, and closer where its line bends. */
const SAMPLES = 10;
/** How far a straight line may pass its line, in units. */
const FINE = 0.25;
/** Halvings of a sample where it bends, and of one graph altogether: a line that swings a thousand times is a band. */
const [DEPTH, SPARE] = [5, 600] as const;
/**
 * Halvings that bring two numbers as close together as there is a number between them: a root begins that steeply. An
 * edge is found once its two sides, a sample apart at first, are ENOUGH halvings closer and CLOSE to each other.
 */
const HALVINGS = 50;
const [ENOUGH, CLOSE] = [8, 0.01] as const;

type Run = readonly DrawingPoint[];

/** Two axes: what is no number line. */
export type DrawingPlane = DrawingAxes & { readonly y: DrawingAxis };
export const isPlane = (axes: DrawingAxes): axes is DrawingPlane => axes.y !== undefined;

const unitOf = ({ pi }: DrawingAxis): number => (pi ? Math.PI : 1);

/** Where a point stands on the sheet, given in the numbers of the axes. */
export const placeOn = ({ at: [ox, oy], x, y }: DrawingPlane, [a, b]: DrawingPoint): DrawingPoint => [
  ox + axisSquares(x, a / unitOf(x)) * G,
  oy - axisSquares(y, b / unitOf(y)) * G,
];

/** The numbers of the axes at a point of the sheet, on the nearest lines of the squares; null off the axes. */
export function numbersAt({ at: [ox, oy], x, y }: DrawingPlane, [px, py]: DrawingPoint): DrawingPoint | null {
  const number = (axis: DrawingAxis, units: number): number | null => {
    const { from, to, square, pi = false } = axis;
    const start = from > 0 ? from : to < 0 ? to : 0;
    const gap = from > 0 ? AXIS_BREAK : to < 0 ? -AXIS_BREAK : 0;
    const value = numberAt(Math.round(start / square) + Math.round(units / G) - gap, square, pi);
    return value >= from - TIDY * square && value <= to + TIDY * square ? value * unitOf(axis) : null;
  };
  const [a, b] = [number(x, px - ox), number(y, oy - py)];
  return a === null || b === null ? null : [a, b];
}

/** The part of the sheet between the ends of two axes. */
function planeBox({ x, y, ...axes }: DrawingPlane): DrawingBox {
  const corner = (end: 'from' | 'to'): DrawingPoint =>
    placeOn({ ...axes, x, y }, [x[end] * unitOf(x), y[end] * unitOf(y)]);
  const [[left, bottom], [right, top]] = [corner('from'), corner('to')];
  return { x: left, y: top, width: right - left, height: bottom - top };
}

/** What of a line through points lies in a box, as runs: a part for every time it goes through. */
function cutTo(points: Run, { x, y, width, height }: DrawingBox): readonly Run[] {
  // The last digits decide nothing: a line along the very edge is whole.
  const near = 1e-6;
  const box = { x: x - near, y: y - near, width: width + 2 * near, height: height + 2 * near };
  const [first] = points;
  if (points.length === 1 && first !== undefined) return inBox(first, first, box) === null ? [] : [points];
  const runs: DrawingPoint[][] = [];
  points.slice(1).forEach((b, i) => {
    const a = points[i] as DrawingPoint;
    const part = inBox(a, b, box);
    if (part === null) return;
    const end = part[1] === 1 ? b : between(a, b, part[1]);
    const last = runs.at(-1);
    if (part[0] === 0 && last?.at(-1) === a) last.push(end);
    else runs.push([part[0] === 0 ? a : between(a, b, part[0]), end]);
  });
  return runs;
}

/** A cubic from one value to another, `t` of the way: it begins and ends as steep as it is told. */
function bent(a: number, b: number, from: number, to: number, t: number): number {
  const s = 1 - t;
  return s * s * (1 + 2 * t) * a + t * t * (3 - 2 * t) * b + s * t * (s * from - t * to);
}

/** How steep a function's curve is at each of its points: level at a turn, and between them never past the next one. */
function slopesOf(points: Run): readonly number[] {
  const sides = points.slice(1).map((b, i) => {
    const a = points[i] as DrawingPoint;
    return (b[1] - a[1]) / (b[0] - a[0]);
  });
  // The harmonic mean of both sides (Fritsch and Butland); an end goes on as the curve beside it bends.
  const inner = sides.slice(1).map((after, i) => {
    const before = sides[i] as number;
    return before * after <= 0 ? 0 : (2 * before * after) / (before + after);
  });
  const end = (side: number | undefined, next: number | undefined): number =>
    (3 * (side as number) - (next as number)) / 2;
  return [end(sides[0], inner[0]), ...inner, end(sides.at(-1), inner.at(-1))];
}

/**
 * A curve through three points or more, close enough to be drawn as a line of points. Through points from left to right
 * it is a function's: it turns at them alone, so the highest of them is the highest of the curve.
 */
function curveOf(points: Run): Run {
  const at = (i: number): DrawingPoint => points[Math.max(0, Math.min(points.length - 1, i))] as DrawingPoint;
  const onwards = points.every((point, i) => i === 0 || point[0] > at(i - 1)[0]);
  const slopes = onwards ? slopesOf(points) : [];
  return points
    .slice(0, -1)
    .flatMap((a, i): Run => {
      const b = at(i + 1);
      const steps = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 3));
      // Any other curve goes, at a point, the way from the one before it to the one after it.
      const way = (k: number, side: 0 | 1): number =>
        onwards ? (slopes[k] as number) * (b[0] - a[0]) : (at(k + 1)[side] - at(k - 1)[side]) / 2;
      return Array.from({ length: steps }, (_, k): DrawingPoint => {
        const t = k / steps;
        const x = onwards ? a[0] + (b[0] - a[0]) * t : bent(a[0], b[0], way(i, 0), way(i + 1, 0), t);
        return [x, bent(a[1], b[1], way(i, 1), way(i + 1, 1), t)];
      });
    })
    .concat([at(points.length - 1)]);
}

/** The line of a graph through points, as runs of points on the sheet: what the axes show of it. */
export function plotThrough(
  points: readonly DrawingPoint[],
  curve: boolean,
  axes: DrawingPlane,
): readonly Run[] {
  const placed = points.map((point) => placeOn(axes, point));
  return cutTo(curve && placed.length > 2 ? curveOf(placed) : placed, planeBox(axes));
}

/**
 * The line of a function on the axes, or on a part of them, as runs of points: one for every part of it that they show,
 * to the very edge where it leaves them, and none where all of it lies outside. The two sides of a pole or of a jump are
 * never joined.
 */
export function plot(
  { at: f }: GraphFunction,
  { at: [ox, oy], x, y }: DrawingPlane,
  part: GraphPart = {},
): readonly Run[] {
  const [across, up] = [unitOf(x), unitOf(y)];
  const value = (a: number): number => f(a * across) / up;
  const slack = TIDY * y.square;
  const shows = (v: number): boolean => v >= y.from - slack && v <= y.to + slack;
  const units = (v: number, w: number): number => (Math.abs(v - w) / y.square) * G;

  const runs: DrawingPoint[][] = [];
  const add = (a: number): void => {
    runs.at(-1)?.push([ox + axisSquares(x, a) * G, oy - axisSquares(y, value(a)) * G]);
  };
  const begin = (a: number): void => {
    runs.push([]);
    add(a);
  };

  /** The last number that shows, from one that does towards one that does not. */
  const edge = (inside: number, outside: number): number => {
    let [low, high] = [inside, outside];
    let [shown, hidden] = [value(low), value(high)];
    // Where there is no value on the other side, nothing is ever close to it.
    for (let k = 0; k < HALVINGS && !(k >= ENOUGH && units(shown, hidden) <= CLOSE); k++) {
      const middle = (low + high) / 2;
      const there = value(middle);
      if (shows(there)) [low, shown] = [middle, there];
      else [high, hidden] = [middle, there];
    }
    return low;
  };

  /** Where the function jumps between two numbers that show: the last on either side; null where its line holds together. */
  const jump = (a: number, b: number): readonly [number, number] | null => {
    let [low, high] = [a, b];
    let [before, after] = [value(low), value(high)];
    for (let k = 0; k < HALVINGS; k++) {
      const middle = (low + high) / 2;
      const there = value(middle);
      // Before how far apart the two are: a wave may be as high on either side of a pole.
      if (!shows(there)) return [edge(low, middle), edge(high, middle)];
      if (units(before, after) <= 1) return null;
      // On to the half that changes more.
      if (units(before, there) > units(there, after)) [high, after] = [middle, there];
      else [low, before] = [middle, there];
    }
    return [low, high];
  };

  /** Somewhere between two numbers on either side of the axes that shows: a steep line has one, a pole has none. */
  const crossing = (a: number, b: number): number | null => {
    let [low, high] = [a, b];
    const above = value(a) > y.to;
    for (let k = 0; k < HALVINGS; k++) {
      const middle = (low + high) / 2;
      const there = value(middle);
      if (shows(there)) return middle;
      if (there > y.to === above) low = middle;
      else high = middle;
    }
    return null;
  };

  let spare: number = SPARE;
  /** From one number to the next; where the first one shows, its run is open. */
  const span = (a: number, b: number, depth: number): void => {
    const [fa, fb] = [value(a), value(b)];
    if (shows(fa) && shows(fb)) {
      const straight = [0.3, 0.5].every(
        (part) => units(value(a + (b - a) * part), fa + (fb - fa) * part) <= FINE,
      );
      if (!straight && depth > 0 && spare > 0) {
        spare--;
        span(a, (a + b) / 2, depth - 1);
        span((a + b) / 2, b, depth - 1);
        return;
      }
      const gap = straight ? null : jump(a, b);
      if (gap !== null) {
        add(gap[0]);
        begin(gap[1]);
      }
      add(b);
    } else if (shows(fa)) span(a, edge(a, b), depth);
    else if (shows(fb)) {
      const start = edge(b, a);
      begin(start);
      span(start, b, depth);
    } else {
      const opposite = (fa > y.to && fb < y.from) || (fa < y.from && fb > y.to);
      const middle = opposite ? crossing(a, b) : (a + b) / 2;
      if (middle === null || !shows(value(middle))) return;
      span(a, middle, depth);
      span(middle, b, depth);
    }
  };

  // In whole samples from 0, so that 0 itself is one of them; from and to where the graph ends.
  const sample = (k: number): number => (k * x.square) / SAMPLES;
  const first = Math.round(x.from / x.square) * SAMPLES;
  const last = Math.round(x.to / x.square) * SAMPLES;
  const [start, end] = [part.from ?? -Infinity, part.to ?? Infinity].map((v) => v / across) as [
    number,
    number,
  ];
  const near = TIDY * x.square;
  const on = (a: number): boolean => a >= x.from - near && a <= x.to + near;
  const samples = Array.from({ length: last - first + 1 }, (_, i) => sample(first + i)).filter(
    (a) => a > start + near && a < end - near,
  );
  if (start > end) return [];
  if (on(start)) samples.unshift(start);
  if (on(end) && end > start) samples.push(end);
  samples.forEach((a, i) => {
    const before = samples[i - 1];
    if (before !== undefined) span(before, a, DEPTH);
    else if (shows(value(a))) begin(a);
  });
  return runs;
}

// ------------------------------------------------------------------------------------------------------------ the look

/** What axes look like: their lines and numbers with the graphs on them, and over these the names of the graphs. */
export interface DrawnAxes {
  readonly node: MathNode;
  /** Formulas of `GRAPH_NAME_FONT`, for `drawFormula`. */
  readonly names: readonly DrawingFormula[];
}

/** The size of a graph's name: smaller than what a student writes on the sheet. */
export const GRAPH_NAME_FONT = 18;

const element = (
  tag: string,
  attrs: Readonly<Record<string, string>>,
  children: readonly MathNode[] = [],
): MathNode => ({ tag, attrs, children });
const n = (v: number): string => String(Math.round(v * 10) / 10);

/** A run as a path: what lies in the middle of a straight part is left out, so a line is two points. */
function pathOf(run: Run): string {
  const bends = run.filter((p, i) => {
    const [a, b] = [run[i - 1], run[i + 1]];
    if (a === undefined || b === undefined) return true;
    return Math.abs((p[0] - a[0]) * (b[1] - a[1]) - (p[1] - a[1]) * (b[0] - a[0])) > 1e-6;
  });
  // A place on its own is a dot.
  return (
    bends.map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${n(x)} ${n(y)}`).join('') +
    (run.length < 2 ? 'h.01' : '')
  );
}

type Size = readonly [width: number, height: number];
/** About how wide and how high a formula is, in heights of its letters: nobody measures the names of graphs. */
function sizeInEms(node: FormulaNode | null): Size {
  const around = (body: FormulaNode | null, more: number, higher = 0): Size => {
    const [width, height] = sizeInEms(body);
    return [width + more, height + higher];
  };
  if (node === null) return [0, 0];
  switch (node.type) {
    case 'row':
      return node.items
        .map(sizeInEms)
        .reduce(([width, height], [more, high]): Size => [width + more, Math.max(height, high)], [0, 1]);
    case 'number':
      return [0.58 * node.digits.length, 1];
    case 'op':
      return [1.1, 1];
    case 'fence':
      return around(node.body, 0.75);
    case 'root':
      return around(node.body, 1.2, 0.3);
    case 'scripts':
      return around(node.base, 0.75 * Math.max(sizeInEms(node.sub)[0], sizeInEms(node.sup)[0]), 0.3);
    case 'frac': {
      const [[over, high], [under, low]] = [sizeInEms(node.num), sizeInEms(node.den)];
      return [Math.max(over, under) + 0.2, high + low];
    }
    default:
      return [0.58 * ('text' in node ? node.text.length : 1), 1];
  }
}

/** Where a name of this size stands within the axes' box, as close to its place as that lets it. */
const within = (place: number, size: number, start: number, room: number): number =>
  Math.max(start, Math.min(start + room - size, place));
/** How high the line is that a browser stands a name on: over a lower one there is nothing. */
const NAME_LINE = 1.3;

/** A graph as it is drawn: its line, points close together all along it, and what stands at the ends of it. */
interface Drawn {
  readonly name: string;
  readonly color: DrawingColor;
  readonly runs: readonly Run[];
  readonly along: readonly DrawingPoint[];
  readonly tips: readonly { readonly at: DrawingPoint; readonly end: DrawingEnd }[];
}

/** The circle at an end of a graph: a full one, or an empty one with the paper in it. */
const [TIP, TIP_LINE] = [4.5, 2.4] as const;

/** A line of points with more of them, so that none is further than a few units from the next. */
const walked = (run: Run): Run =>
  run.flatMap((a, i) => {
    const b = run[i + 1];
    if (b === undefined) return [a];
    const steps = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 3));
    return Array.from({ length: steps }, (_, k) => between(a, b, k / steps));
  });

/** The graphs on two axes that say one; what stands at an end is only drawn where the axes show that end. */
function drawnOn(axes: DrawingPlane): readonly Drawn[] {
  const box = planeBox(axes);
  return (axes.graphs ?? []).flatMap(({ latex, points, curve, from, to, ends, unnamed, color = 'ink' }) => {
    let places: readonly (DrawingPoint | null)[];
    let runs: readonly Run[];
    if (points === undefined) {
      const f = functionOf(latex);
      // From 3 to 1 there is nothing of it, no circle either.
      if (f === null || (from ?? -Infinity) > (to ?? Infinity)) return [];
      runs = plot(f, axes, { ...(from === undefined ? {} : { from }), ...(to === undefined ? {} : { to }) });
      places = [from, to].map((x) => (x === undefined ? null : [x, f.at(x)]));
    } else {
      runs = plotThrough(points, curve ?? false, axes);
      places = [points[0] ?? null, points.at(-1) ?? null];
    }
    const tips = places.flatMap((place, i) => {
      const end = ends?.[i] ?? 'none';
      if (place === null || end === 'none' || !Number.isFinite(place[1])) return [];
      const at = placeOn(axes, place);
      return inBox(at, at, box) === null ? [] : [{ at, end }];
    });
    const bare = latex.trim() === '' || (points === undefined && unnamed);
    return [
      {
        name: bare ? '' : points === undefined && !latex.includes('=') ? `y=${latex}` : latex,
        color,
        runs,
        // A function is as close already.
        along: points === undefined ? runs.flat() : runs.flatMap(walked),
        tips,
      },
    ];
  });
}

/**
 * A name for every graph that shows and has one: by its line, best at the line's right end, where the least is in the
 * way. `plate`: what it covers, with a little room around it.
 */
function namesOf(
  item: DrawingAxes,
  lines: readonly Drawn[],
  taken: readonly DrawingBox[],
  font: number,
): readonly { readonly plate: DrawingBox; readonly formula: DrawingFormula }[] {
  const room = drawingBox(item);
  const [ox, oy] = item.at;
  const drawn = lines.flatMap(({ along }) => along);
  const boxes = [...taken];
  return lines.flatMap(({ name: latex, color, along }) => {
    if (latex === '') return [];
    const { tree } = readFormula(latex, { notation: 'maths', decimalComma: true });
    const [width, height] = sizeInEms(tree).map((ems) => ems * font) as [number, number];
    let best: DrawingBox | null = null;
    let least = Infinity;
    // From the right end on, a place in every square.
    const places = [...along].reverse();
    const end = places[0]?.[0] ?? 0;
    let last = Infinity;
    for (const [px, py] of places) {
      if (last - px < G) continue;
      last = px;
      for (const beside of [px + 8, px - 8 - width])
        for (const over of [py - height / 2, py - height - 4, py + 4]) {
          const x = within(beside, width, room.x, room.width);
          const y = within(over, height, room.y, room.height);
          const plate = { x: x - 3, y: y - 1, width: width + 6, height: height + 2 };
          const cost =
            (end - px) / G / 2 +
            2 * drawn.filter((p) => overlap(plate, { x: p[0], y: p[1], width: 0, height: 0 })).length +
            20 * boxes.filter((other) => overlap(plate, other)).length +
            (x < ox && ox < x + width ? 6 : 0) +
            (y < oy && oy < y + height ? 6 : 0);
          if (cost < least) [best, least] = [plate, cost];
        }
    }
    if (best === null) return [];
    boxes.push(best);
    const above = Math.max(0, NAME_LINE * font - height);
    const at = [best.x + 3, best.y + 1 - above] as const;
    return [{ plate: best, formula: { type: 'formula', at, latex, color, size: [width, height + above] } }];
  });
}

type Inks = Readonly<Record<DrawingColor | 'paper', string>>;

/** What every part of axes is drawn with: a thin line with round ends. */
const strokes = (inks: Inks): Readonly<Record<string, string>> => ({
  fill: 'none',
  stroke: inks.ink,
  'stroke-width': '1.6',
  'stroke-linecap': 'round',
  'stroke-linejoin': 'round',
});

interface Digits {
  readonly text: string;
  readonly at: DrawingPoint;
  readonly anchor: string;
}

/** The numbers and the letters of axes, clear of the lines behind them. */
const writing = (digits: readonly Digits[], letters: readonly Digits[], inks: Inks, grow: number): MathNode =>
  element(
    'g',
    {
      'font-size': n(14 * grow),
      'font-weight': '500',
      fill: inks.ink,
      stroke: inks.paper,
      'stroke-width': '4',
      'paint-order': 'stroke',
    },
    [
      ...digits.map(({ text, at, anchor }) =>
        element('text', { x: n(at[0]), y: n(at[1]), 'text-anchor': anchor }, [text]),
      ),
      ...letters.map(({ text, at }) =>
        element(
          'text',
          {
            x: n(at[0]),
            y: n(at[1]),
            'font-size': n(17 * grow),
            'font-weight': '600',
            'font-style': 'italic',
          },
          [text],
        ),
      ),
    ],
  );

/** The circles at the ends of graphs, over everything else. */
const circles = (lines: readonly Drawn[], inks: Inks): readonly MathNode[] =>
  lines.flatMap(({ color, tips }) =>
    tips.map(({ at, end }) =>
      element('circle', {
        cx: n(at[0]),
        cy: n(at[1]),
        r: String(TIP),
        fill: end === 'full' ? inks[color] : inks.paper,
        stroke: inks[color],
        'stroke-width': String(TIP_LINE),
      }),
    ),
  );

/** The axis from left to right with its head. Where it does not go through 0 it says so: a zigzag, as in a notebook. */
function lying(x: DrawingAxis, [ox, oy]: DrawingPoint): string {
  const [left, right] = axisSides(x);
  const [x1, x2] = [ox - left * G - 6, ox + right * G + 14];
  const line =
    x.from > 0
      ? `M${n(ox)} ${n(oy)}h10l5-7l10 14l5-7H${n(x2)}`
      : x.to < 0
        ? `M${n(x1)} ${n(oy)}H${n(ox - 30)}l5-7l10 14l5-7H${n(ox)}h14`
        : `M${n(x1)} ${n(oy)}H${n(x2)}`;
  return `${line}m-7-4.5l7 4.5l-7 4.5`;
}

/** A number line: its numbers under it, its intervals over it, one over the other. */
function drawLine(item: DrawingAxes, inks: Inks, lang: string, grow: number): DrawnAxes {
  const { x, plain = false, graphs = [] } = item;
  const [ox, oy] = item.at;
  const [left, right] = axisSides(x);
  const under = 4 + 14 * grow;
  const ticks: string[] = [];
  const digits: Digits[] = [];
  for (const { value, text } of plain ? [] : axisNumbers(x, false, lang, grow)) {
    const at = ox + axisSquares(x, value) * G;
    ticks.push(`M${n(at)} ${n(oy - 4)}v8`);
    digits.push({ text, at: [at - (value < 0 ? 3 : 0), oy + under], anchor: 'middle' });
  }
  if (x.from <= 0 && x.to >= 0) {
    ticks.push(`M${n(ox)} ${n(oy - 4)}v8`);
    digits.push({ text: '0', at: [ox, oy + under], anchor: 'middle' });
  }
  const [start, end] = [x.from > 0 ? AXIS_BREAK : -left, x.to < 0 ? -AXIS_BREAK : right].map(
    (s) => ox + s * G,
  ) as [number, number];
  const intervals = graphs.flatMap(({ from, to, ends, color = 'ink' }, i): readonly Drawn[] => {
    const [a, b] = [from, to].map((v) =>
      v === undefined ? null : ox + axisSquares(x, v / unitOf(x)) * G,
    ) as [number | null, number | null];
    if ((a ?? start) > end || (b ?? end) < start || (a !== null && b !== null && a > b)) return [];
    const rise = oy - intervalRise(i);
    const foot = (at: number | null): Run => (at === null || at < start || at > end ? [] : [[at, oy]]);
    // Without an end it goes on past the last number, as the line itself does.
    const run: Run = [
      ...foot(a),
      [a === null || a < start ? start - 6 : a, rise],
      [b === null || b > end ? end + 12 : b, rise],
      ...foot(b),
    ];
    const tips = [foot(a), foot(b)].flatMap(([at], k) => {
      const tip = ends?.[k] ?? 'none';
      return at === undefined || tip === 'none' ? [] : [{ at, end: tip }];
    });
    return [{ name: '', color, runs: [run], along: run, tips }];
  });
  const node = element('g', strokes(inks), [
    element('path', { d: `${lying(x, item.at)}${ticks.join('')}` }),
    ...intervals.map(({ color, runs }) =>
      element('path', { d: runs.map(pathOf).join(''), stroke: inks[color], 'stroke-width': '2.75' }),
    ),
    writing(digits, [{ text: 'x', at: [ox + right * G + 18, oy + 5 * grow], anchor: '' }], inks, grow),
    ...circles(intervals, inks),
  ]);
  return { node, names: [] };
}

/**
 * Axes with their numbers and graphs as abstract SVG, everything an attribute. `inks` says what each colour is, `paper`
 * the one behind the numbers, which keeps them clear of the lines; `lang` how decimals are written. A picture that shows
 * smaller than it is drawn has its numbers, letters and names `grow` times as large.
 */
export function drawAxes(item: DrawingAxes, inks: Inks, lang: string, grow = 1): DrawnAxes {
  if (!isPlane(item)) return drawLine(item, inks, lang, grow);
  const { x, y, plain = false } = item;
  const [ox, oy] = item.at;
  const [, right] = axisSides(x);
  const [below, above] = axisSides(y);
  const x2 = ox + right * G + 14;
  const [y1, y2] = [oy - above * G - 14, oy + below * G + 6];
  const upright =
    y.from > 0
      ? `M${n(ox)} ${n(oy)}v-10l-7-5l14-10l-7-5V${n(y1)}`
      : y.to < 0
        ? `M${n(ox)} ${n(y2)}V${n(oy + 30)}l-7-5l14-10l-7-5V${n(oy)}v-14`
        : `M${n(ox)} ${n(y2)}V${n(y1)}`;
  const head = 'm-4.5 7l4.5-7l4.5 7';

  // The numbers of x stand under it, over it where all of y lies below; those of y on its left, unless all of x does.
  const under = y.to < 0 ? -9 : 4 + 14 * grow;
  const side = x.to < 0 ? 8 : -8;
  const beside = side < 0 ? 'end' : 'start';
  let ticks = '';
  const digits: Digits[] = [];
  // The 0 stands where a number one square before the crossing would: of that one the tick is enough.
  const by0 = (squares: number): boolean => Math.round(squares) === -1;
  for (const { value, text } of plain ? [] : axisNumbers(x, false, lang, grow)) {
    const squares = axisSquares(x, value);
    const at = ox + squares * G;
    ticks += `M${n(at)} ${n(oy - 4)}v8`;
    // A minus sign in front moves the digits off their line: back under it by half of that.
    if (!by0(squares)) digits.push({ text, at: [at - (value < 0 ? 3 : 0), oy + under], anchor: 'middle' });
  }
  for (const { value, text } of plain ? [] : axisNumbers(y, true, lang, grow)) {
    const squares = axisSquares(y, value);
    const at = oy - squares * G;
    ticks += `M${n(ox - 4)} ${n(at)}h8`;
    if (!by0(squares) || side > 0) digits.push({ text, at: [ox + side, at + 5 * grow], anchor: beside });
  }
  const lines = drawnOn(item);
  // Without numbers beside it, the 0 stands in whichever corner of the crossing the graphs leave free.
  const corners = [
    [-1, oy + under],
    [1, oy + under],
    [-1, oy - 7],
    [1, oy - 7],
  ].map(([side = -1, level = 0]) => {
    const [width, height] = [widthOf('0') * grow, 12 * grow];
    const box = {
      x: ox + (side < 0 ? -9 - width : 5),
      y: level - height,
      width: width + 4,
      height: height + 2,
    };
    const met = lines.flatMap(({ along }) => along).filter((p) => inBox(p, p, box) !== null).length;
    return { side, level, met };
  });
  const free = (plain ? corners.find(({ met }) => met === 0) : undefined) ?? { side: -1, level: oy + under };
  digits.push({ text: '0', at: [ox + 7 * free.side, free.level], anchor: free.side < 0 ? 'end' : 'start' });

  // A name stands clear of every number, and well clear of the upright axis' own: on their line, on whichever side of
  // the axis, it would read as one of them.
  const boxes = digits.map(({ text, at, anchor }): DrawingBox => {
    const width = widthOf(text) * grow;
    const start = anchor === 'middle' ? width / 2 : anchor === 'end' ? width : 0;
    const box = { x: at[0] - start, y: at[1] - 12 * grow, width, height: 14 * grow };
    if (anchor !== beside || text === '0') return box;
    const past = (3 * G) / 2;
    return { ...box, x: box.x - (side < 0 ? 12 : past), width: width + 12 + past };
  });
  const letters: readonly DrawingBox[] = [
    { x: x2, y: oy - 9, width: 16, height: 18 },
    { x: ox + 6, y: y1 - 6, width: 16, height: 18 },
  ];
  const tips = lines.flatMap((line) =>
    line.tips.map(({ at }) => ({ x: at[0] - TIP, y: at[1] - TIP, width: 2 * TIP, height: 2 * TIP })),
  );
  const names = namesOf(item, lines, [...boxes, ...letters, ...tips], GRAPH_NAME_FONT * grow);

  const node = element('g', strokes(inks), [
    element('path', { d: `${lying(x, item.at)}${upright}${head}${ticks}` }),
    ...lines.map(({ color, runs }) =>
      element('path', { d: runs.map(pathOf).join(''), stroke: inks[color], 'stroke-width': '2.75' }),
    ),
    // What goes on behind a name fades there: with several graphs one of them often has to.
    ...names.map(({ plate: { x, y, width, height } }) =>
      element('rect', {
        x: n(x),
        y: n(y),
        width: n(width),
        height: n(height),
        rx: '4',
        stroke: 'none',
        fill: inks.paper,
        'fill-opacity': '0.85',
      }),
    ),
    writing(
      digits,
      [
        { text: 'x', at: [x2 + 4, oy + 5 * grow], anchor: '' },
        { text: 'y', at: [ox + 10, y1 + 8], anchor: '' },
      ],
      inks,
      grow,
    ),
    ...circles(lines, inks),
  ]);
  return { node, names: names.map(({ formula }) => formula) };
}
