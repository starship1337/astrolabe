/**
 * The model of a gap with `variant="boxes"`: one box per character, in runs (a run per word). The answer stays one
 * text: the runs' characters joined by single spaces, an empty box a space, nothing after the last filled box. The
 * element keeps a caret, the index of the box the next character goes into, and edits through these pure functions:
 * typing fills the box at the caret and moves on, Backspace clears, the arrows move. The caret never leaves the boxes:
 * typing into the last box keeps it there (another character replaces that one, as in a crossword's last square), so
 * the field's focus ring always marks a box and a focused gap is never wider than an idle one.
 */

/** Boxes and caret after an edit. */
export interface BoxEdit {
  readonly cells: readonly string[];
  readonly caret: number;
}

/** The runs written in the view's `boxes` attribute (`6 3`); null when it holds none. */
export function parseRuns(attribute: string | null): number[] | null {
  const runs = (attribute ?? '')
    .split(' ')
    .filter((part) => part !== '')
    .map(Number);
  return runs.length > 0 && runs.every((n) => Number.isInteger(n) && n > 0) ? runs : null;
}

/** The number of boxes. */
export function boxCount(runs: readonly number[]): number {
  return runs.reduce((sum, n) => sum + n, 0);
}

/** The first box of each run. */
export function runStarts(runs: readonly number[]): number[] {
  const starts: number[] = [];
  let at = 0;
  for (const n of runs) {
    starts.push(at);
    at += n;
  }
  return starts;
}

/**
 * An answer's boxes. An answer these boxes wrote (each run's characters, a space between runs, an empty box a space)
 * goes back box by box; any other text (set from outside, or longer than the boxes) is typed in, so its words still
 * take a run each.
 */
export function cellsOf(value: string, runs: readonly number[]): string[] {
  const chars = [...value.normalize('NFC')];
  const count = boxCount(runs);
  const space = (ch: string | undefined) => ch !== undefined && /^\s$/u.test(ch);
  const written =
    chars.length <= count + runs.length - 1 &&
    runStarts(runs)
      .slice(1)
      .every((start, k) => start + k >= chars.length || space(chars[start + k]));
  const empty: BoxEdit = { cells: Array<string>(count).fill(''), caret: 0 };
  if (!written) return [...typeInto(empty, value, runs).cells];
  const cells: string[] = [];
  let i = 0;
  runs.forEach((n, run) => {
    for (let k = 0; k < n; k++) {
      const ch = chars[i++];
      cells.push(ch === undefined || space(ch) ? '' : ch);
    }
    if (run < runs.length - 1) i++;
  });
  return cells;
}

/** The answer of these boxes: each run's characters, an empty box a space, runs joined by a space, trimmed at the end. */
export function answerOf(cells: readonly string[], runs: readonly number[]): string {
  return fieldText(cells, runs).trimEnd();
}

/** The boxes as one text of fixed length, for the field screen readers read: an empty box and a run's end a space. */
export function fieldText(cells: readonly string[], runs: readonly number[]): string {
  let at = 0;
  return runs
    .map((n) => {
      const run = cells.slice(at, at + n);
      at += n;
      return Array.from({ length: n }, (_, k) => run[k] || ' ').join('');
    })
    .join(' ');
}

/** Where box `index` (or the end, at the number of boxes) is in `text`: one more for each run before it. */
export function offsetOf(index: number, runs: readonly number[]): number {
  const before = runStarts(runs).filter((start) => start > 0 && start <= index).length;
  return index + before;
}

/** The box at an offset of `text` (a run's space counts as the next run's first box), at most the number of boxes. */
export function indexAt(offset: number, runs: readonly number[]): number {
  const count = boxCount(runs);
  for (let index = 0; index <= count; index++) if (offsetOf(index, runs) >= offset) return index;
  return count;
}

/** Characters a box takes: any but spaces, and for numbers digits, a minus sign and the decimal separator. */
export function accepts(ch: string, number: boolean, decimal: string): boolean {
  if (/^\s$/u.test(ch)) return false;
  return !number || /^[0-9]$/u.test(ch) || ch === '-' || ch === '−' || ch === decimal;
}

/**
 * Typing (or pasting) `input` at the caret. Each character fills the box at the caret and moves on; the last box keeps
 * the caret, and what is left of the input is dropped. A space goes to the next run's first box, unless the caret is
 * already at a run's start (the last letter of a word took it there) or in the last run, where it is an empty box of
 * its own if there is one run, but at the last box, where it does nothing (a space after a full word empties nothing).
 */
export function typeInto(
  edit: BoxEdit,
  input: string,
  runs: readonly number[],
  number = false,
  decimal = '.',
): BoxEdit {
  const cells = [...edit.cells];
  const count = boxCount(runs);
  const starts = runStarts(runs);
  let caret = edit.caret;
  for (const ch of input.normalize('NFC')) {
    if (/^\s$/u.test(ch)) {
      if (runs.length === 1) {
        if (caret < count - 1) cells[caret++] = '';
        continue;
      }
      const next = starts.find((start) => start > caret);
      if (!starts.includes(caret) && next !== undefined) caret = next;
      continue;
    }
    if (caret >= count) break;
    if (!accepts(ch, number, decimal)) continue;
    cells[caret++] = ch;
  }
  return { cells, caret: Math.max(0, Math.min(caret, count - 1)) };
}

/** Clears the boxes from `start` up to `end` (not included), the caret at `start`. */
export function clear(edit: BoxEdit, start: number, end: number): BoxEdit {
  const cells = edit.cells.map((c, i) => (i >= start && i < end ? '' : c));
  return { cells, caret: start };
}

/** Backspace: clears the box at the caret if it holds a character, else moves back one box and clears that. */
export function backspace(edit: BoxEdit): BoxEdit {
  const { cells, caret } = edit;
  if ((cells[caret] ?? '') !== '') return clear(edit, caret, caret + 1);
  return caret > 0 ? clear(edit, caret - 1, caret) : edit;
}

/** Delete: clears the box at the caret, which stays. */
export function deleteForward(edit: BoxEdit): BoxEdit {
  return { cells: clear(edit, edit.caret, edit.caret + 1).cells, caret: edit.caret };
}

/** End: the box after the last that holds a character (the last box when all do), or the first box when none does. */
export function endOf(cells: readonly string[]): number {
  const last = cells.findLastIndex((c) => c !== '');
  return Math.max(0, Math.min(last + 1, cells.length - 1));
}
