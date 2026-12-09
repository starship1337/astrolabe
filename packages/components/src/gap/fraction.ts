/**
 * A fraction gap's answer and its boxes. The answer is the format the engine's `fraction` slot reads: `n/d`, a mixed
 * number `w n/d`, a whole number `w`, a minus first for a negative one. The boxes hold what the student typed as it
 * is, so a fraction half typed (`3/`) is sent as it is and graded wrong, never dropped.
 */

/** What the boxes of a fraction gap hold: the whole part (with `mixed`), the numerator and the denominator. */
export interface FractionBoxes {
  readonly whole: string;
  readonly numerator: string;
  readonly denominator: string;
}

export const NO_FRACTION: FractionBoxes = { whole: '', numerator: '', denominator: '' };

/** The answer the boxes make; `''` when they are empty. */
export function joinFraction({ whole, numerator, denominator }: FractionBoxes): string {
  const top = numerator.trim();
  const bottom = denominator.trim();
  const units = whole.trim();
  if (top === '' && bottom === '') return units;
  // A stored answer that is no fraction (restored into the numerator as it is) stays as it was.
  if (units === '' && bottom === '' && !/^-?\d*$/u.test(top)) return top;
  const fraction = `${top}/${bottom}`;
  return units === '' ? fraction : `${units} ${fraction}`;
}

/** The boxes for an answer (a stored one, restored): an answer that is no fraction goes whole into the numerator. */
export function splitFraction(value: string): FractionBoxes {
  const text = value.trim();
  const match = /^(-?\d*)(?:\s+(-?\d*)\s*\/\s*(\d*)|\s*\/\s*(\d*))?$/u.exec(text);
  if (match === null) return { ...NO_FRACTION, numerator: text };
  const [, first = '', top, bottom, under] = match;
  if (top !== undefined) return { whole: first, numerator: top, denominator: bottom ?? '' };
  if (under !== undefined) return { whole: '', numerator: first, denominator: under };
  return { whole: first, numerator: '', denominator: '' };
}

/** What a box takes: digits, and in the first box a minus first. */
export function cleanBox(text: string, first: boolean): string {
  const digits = text.replace(/[^\d]/gu, '');
  return first && /^\s*[-−]/u.test(text) ? `-${digits}` : digits;
}
