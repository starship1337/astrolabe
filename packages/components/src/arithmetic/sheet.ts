/**
 * Where the squares of a written calculation are, for the definition, the element and the tests: numbers set out in
 * columns by place, the ones at the right. A place is a power of ten: 0 the ones, 1 the tens. No arithmetic here: what
 * the rows add up to is the definition's, so an element's code never holds it.
 */

export type Operation = '+' | '-' | '*';

/** A row of boxes to fill: the place of its last digit and how many digits it has. */
export interface Row {
  readonly place: number;
  readonly digits: number;
}

/** The rows as a view has them (`rows`): `<place of the last digit>:<digits>`, top to bottom, space separated. */
export function formatRows(rows: readonly Row[]): string {
  return rows.map(({ place, digits }) => `${place}:${digits}`).join(' ');
}

export function parseRows(value: string | null): Row[] {
  return (value ?? '').split(' ').flatMap((row) => {
    const match = /^(\d+):(\d+)$/u.exec(row);
    return match === null ? [] : [{ place: Number(match[1]), digits: Number(match[2]) }];
  });
}

/** The places of a row's boxes, left to right. */
export function placesOf({ place, digits }: Row): number[] {
  return Array.from({ length: digits }, (_, i) => place + digits - 1 - i);
}

export interface Sheet {
  readonly columns: number;
  /** The digits of the two numbers, left to right: the last one stands at place 0. */
  readonly a: readonly string[];
  readonly b: readonly string[];
  /** The place the sign stands at, in the row of the second number: left of the longer one. */
  readonly sign: number;
  /** The place of the `+` before the last partial product, or null without partial products. */
  readonly plus: number | null;
  /** The places of the small boxes above the first number, left to right. */
  readonly carries: readonly number[];
}

/**
 * How the two numbers and `rows` stand on the paper. The small boxes for carried digits: over the tens and up of an
 * addition (as far as the longer number reaches; one place more would say how long the result is) and of the number
 * multiplied, and over every digit a subtraction takes from.
 */
export function sheetOf(op: Operation, a: string, b: string, rows: readonly Row[], carries: boolean): Sheet {
  const longest = Math.max(a.length, b.length);
  const top = (row: Row) => row.place + row.digits;
  const partial = rows.slice(0, -1);
  const plus = partial.length === 0 ? null : Math.max(...partial.map(top));
  const over = op === '+' ? longest : a.length;
  const from = op === '-' ? 0 : 1;
  return {
    columns: Math.max(longest + 1, (plus ?? 0) + 1, ...rows.map(top)),
    a: [...a],
    b: [...b],
    sign: longest,
    plus,
    carries: carries ? Array.from({ length: Math.max(0, over - from) }, (_, i) => over - 1 - i) : [],
  };
}
