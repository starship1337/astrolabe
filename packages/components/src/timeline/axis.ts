/**
 * The axis of a timeline, shared by the definition (from the source) and the element (from the view): values written
 * as integers, decimals or fractions (`-800`, `2.5`, `3/4`, `-1/2`, `1 1/2`) and kept as exact fractions, so a place
 * on the axis is a tick or not with no rounding. No letters, no answers here.
 */

/** A fraction in lowest terms, its denominator positive. */
export interface Fraction {
  readonly n: number;
  readonly d: number;
}

const gcd = (a: number, b: number): number => (b === 0 ? Math.abs(a) : gcd(b, a % b));

/** `n / d` in lowest terms, or null for a zero or non-integer denominator. */
export function fraction(n: number, d = 1): Fraction | null {
  if (!Number.isSafeInteger(n) || !Number.isSafeInteger(d) || d === 0) return null;
  const g = gcd(n, d) || 1;
  const sign = d < 0 ? -1 : 1;
  return { n: (sign * n) / g, d: (sign * d) / g };
}

const INTEGER = /^[+-]?\d{1,9}$/;
const DECIMAL = /^([+-]?)(\d{1,9})\.(\d{1,6})$/;
const FRACTION = /^([+-]?)(?:(\d{1,9})\s+)?(\d{1,9})\/(\d{1,9})$/;

/**
 * A value as written in a source or a view: an integer (`-800`), a decimal with a point (`2.5`), a fraction (`3/4`,
 * `-1/2`) or a whole number and a fraction (`1 1/2`); anything else is null.
 */
export function parseValue(text: string | null | undefined): Fraction | null {
  const value = (text ?? '').trim();
  if (INTEGER.test(value)) return fraction(Number(value));
  const decimal = DECIMAL.exec(value);
  if (decimal !== null) {
    const [, sign, whole, digits] = decimal as unknown as [string, string, string, string];
    const d = 10 ** digits.length;
    return fraction((sign === '-' ? -1 : 1) * (Number(whole) * d + Number(digits)), d);
  }
  const parts = FRACTION.exec(value);
  if (parts === null) return null;
  const [, sign, whole, top, bottom] = parts as unknown as [
    string,
    string,
    string | undefined,
    string,
    string,
  ];
  const d = Number(bottom);
  return fraction((sign === '-' ? -1 : 1) * (Number(whole ?? 0) * d + Number(top)), d);
}

export const add = (a: Fraction, b: Fraction): Fraction =>
  fraction(a.n * b.d + b.n * a.d, a.d * b.d) as Fraction;
export const subtract = (a: Fraction, b: Fraction): Fraction => add(a, { n: -b.n, d: b.d });
export const compare = (a: Fraction, b: Fraction): number => a.n * b.d - b.n * a.d;
export const toNumber = (a: Fraction): number => a.n / a.d;

/** How many steps of `step` from `min` to `value`, when that is a whole number, else null. */
export function stepsTo(min: Fraction, step: Fraction, value: Fraction): number | null {
  const span = subtract(value, min);
  // span / step = (span.n * step.d) / (span.d * step.n)
  const top = span.n * step.d;
  const bottom = span.d * step.n;
  return bottom !== 0 && top % bottom === 0 ? top / bottom : null;
}

/** The axis: its first and last tick and its step, and the number of ticks, or null when it is no axis. */
export interface Axis {
  readonly min: Fraction;
  readonly max: Fraction;
  readonly step: Fraction;
  readonly ticks: number;
}

/** At most this many ticks: a longer axis is unreadable, even scrolling. */
export const MAX_TICKS = 101;

/** The axis of `min`, `max` and `step` as written, or a reason it is none. */
export function axisOf(
  min: string | null,
  max: string | null,
  step: string | null,
): Axis | 'range' | 'step' | 'ticks' {
  const from = parseValue(min);
  const to = parseValue(max);
  const by = parseValue(step);
  if (from === null || to === null || compare(from, to) >= 0) return 'range';
  if (by === null || by.n <= 0) return 'step';
  const count = stepsTo(from, by, to);
  if (count === null) return 'step';
  if (count + 1 > MAX_TICKS) return 'ticks';
  return { min: from, max: to, step: by, ticks: count + 1 };
}

/** The value of tick `k`, from 0. */
export const tickValue = (axis: Axis, k: number): Fraction =>
  add(axis.min, fraction(axis.step.n * k, axis.step.d) as Fraction);

/** Where `value` stands on the axis, from 0 (its first tick) to 1 (its last). */
export const share = (axis: Axis, value: Fraction): number =>
  toNumber(subtract(value, axis.min)) / toNumber(subtract(axis.max, axis.min));
