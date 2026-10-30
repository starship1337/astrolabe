/** Where a word lies, shared by the definition (from the source) and the element (from the view). No letters here. */

export type Direction = 'across' | 'down';

export interface Placed {
  readonly row: number;
  readonly column: number;
  readonly direction: Direction;
  readonly length: number;
}

/** The squares of a word, first to last, as [row, column] from 0. */
export function squaresOf(word: Placed): (readonly [number, number])[] {
  return Array.from({ length: word.length }, (_, k) =>
    word.direction === 'across' ? [word.row, word.column + k] : [word.row + k, word.column],
  );
}

/** A square's local id, `<row>-<column>`: it starts with a digit, so it never meets a source id. */
export const squareId = (row: number, column: number): string => `${row}-${column}`;
