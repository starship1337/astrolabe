/**
 * Cells, straight lines and the answer format of `<astl-word-search>`: one module for the definition (keys) and the
 * element (answers), so both write a span the same way. A span is its first and last cell, rows and columns counted
 * from 1: `r2c3-r2c5`. A line of letters is a grid of one row: `r1c12-r1c17`.
 */

/** A cell of the grid: row and column, counted from 0. */
export type Cell = readonly [row: number, column: number];

/** The answer of a line from `from` to `to`. */
export function formatSpan(from: Cell, to: Cell): string {
  return `r${from[0] + 1}c${from[1] + 1}-r${to[0] + 1}c${to[1] + 1}`;
}

const SPAN = /^r([1-9]\d?)c([1-9]\d{0,2})-r([1-9]\d?)c([1-9]\d{0,2})$/;

/** The first and last cell of a span written as `formatSpan` writes it; null for anything else. */
export function parseSpan(span: string): readonly [Cell, Cell] | null {
  const m = SPAN.exec(span);
  if (m === null) return null;
  const [r1, c1, r2, c2] = m.slice(1).map((n) => Number(n) - 1) as [number, number, number, number];
  return [
    [r1, c1],
    [r2, c2],
  ];
}

/**
 * The cells from `from` to `to` in a grid of `rows` by `columns` (a square by default) when they make a row, a column
 * or a 45 degree diagonal of at least two cells, in either direction; null for any other pair.
 */
export function lineCells(from: Cell, to: Cell, rows: number, columns: number = rows): Cell[] | null {
  const dr = to[0] - from[0];
  const dc = to[1] - from[1];
  const steps = Math.max(Math.abs(dr), Math.abs(dc));
  const inside = [from, to].every(([r, c]) => r >= 0 && r < rows && c >= 0 && c < columns);
  if (!inside || steps === 0 || (dr !== 0 && dc !== 0 && Math.abs(dr) !== Math.abs(dc))) return null;
  return Array.from(
    { length: steps + 1 },
    (_, i): Cell => [from[0] + (dr / steps) * i, from[1] + (dc / steps) * i],
  );
}
