/**
 * What a graph says (`@astl/core/drawing`): the function a formula is, worked out from its tree node by node, and numbers
 * as axes show them. Pure functions; nothing is compiled from text, so a strict CSP runs them.
 *
 * `@astl/core/function`, apart from `@astl/core/graph`: whoever puts a graph into words needs none of how it is drawn.
 */
import { piText } from './drawing.js';
import { type FormulaNode, readFormula } from './formula.js';
import { formatNumber } from './numbers.js';

type Fn = (x: number) => number;

/** A function of x. */
export interface GraphFunction {
  /** Its value at a number: NaN or an infinity where it has none. */
  readonly at: Fn;
  /** It has a sine, a cosine, a tangent or a cotangent of x in it: its graph reads best in units of pi. */
  readonly trig: boolean;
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

/** A number as an axis shows it: with the language's decimals and a minus sign, or as a multiple of pi (`−3π/2`). */
export const axisNumber = (value: number, pi: boolean, lang: string): string =>
  (pi ? piText(value) : formatNumber(value, lang)).replace('pi', 'π').replace('-', '−');
