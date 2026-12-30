/**
 * How the signs of a line of music stand next to each other, and where a line that is wider than its place goes on in
 * the next one: after a bar, or where one bar alone is too wide between its notes. A line has columns, one for each
 * sign, as far apart as its length asks for (`space`) and never closer than what is in them, and the words over and
 * under them, have room for.
 */
import {
  isMusicNote,
  type MusicClef,
  type MusicKey,
  type MusicMetre,
  type MusicNote,
  type MusicSign,
} from '@astl/core/music';
import {
  above,
  drawBar,
  drawClef,
  drawHeads,
  drawKey,
  drawMetre,
  drawRest,
  type Ground,
  isShort,
  type Stem,
  small,
  snapped,
} from './column.js';
import { Marks } from './marks.js';
import { SIGNS } from './signs.js';

/** Between two words, and between two syllables, which have a hyphen between them: in ems. */
const [WORD_GAP, HYPHEN_GAP] = [0.3, 0.6] as const;

/** How wide words are at a size, both in units: a face may set its letters closer together the larger they are. */
export type Measure = (words: string, weight: number, size: number) => number;

/** Notes under one beam, or one alone. */
export interface Group {
  readonly notes: readonly MusicNote[];
  readonly up: boolean;
}

/** Words at a column, by the row they stand in, with the room they take on both sides of it. */
interface Words {
  readonly row: string;
  readonly left: number;
  readonly right: number;
  readonly gap: number;
}

export interface Column {
  readonly sign: Exclude<MusicSign, { readonly type: 'ending' }>;
  readonly marks: Marks;
  readonly left: number;
  readonly right: number;
  readonly stem: Stem | null;
  readonly group: Group | null;
  /** How far the next one is, in music with room enough. */
  readonly space: number;
  readonly words: readonly Words[];
  /** An ending begins here: `1.`. */
  readonly ending: string | null;
}

/** What holds at a place of the music. */
export interface State {
  readonly clef: MusicClef;
  readonly key: MusicKey | null;
  /** The note before it is held into the next one. */
  readonly tied?: boolean;
}

const isTied = ({ heads }: MusicNote): boolean => heads.some(({ tied }) => tied);

/** The widths of a syllable and of the number of a verse before it. */
export const syllableWidths = (
  { number, text }: { readonly number: string; readonly text: string },
  measure: Measure,
  em: number,
): readonly [text: number, number: number] => [
  measure(text, 400, em),
  number === '' ? 0 : measure(number, 400, em) + WORD_GAP * em,
];

/** The notes under a beam, each with the others: written together, all shorter than a quarter note. */
function groupsOf(
  signs: readonly MusicSign[],
  clef: MusicClef,
  ground: Ground,
): ReadonlyMap<MusicNote, Group> {
  const groups = new Map<MusicNote, Group>();
  let now = clef;
  let notes: MusicNote[] = [];
  for (const [i, sign] of signs.entries()) {
    if (sign.type === 'clef') now = sign.clef;
    if (!isMusicNote(sign) || sign.type === 'rest') continue;
    notes.push(sign);
    const next = signs[i + 1];
    if (
      sign.joined &&
      isShort(sign) &&
      next !== undefined &&
      isMusicNote(next) &&
      next.type === 'note' &&
      isShort(next)
    )
      continue;
    // The note farthest from the middle line says which way the stems go.
    const steps = notes.flatMap(({ heads }) => heads.map(({ step }) => step));
    const middle = now === 'treble' ? 6 : -6;
    const up = !ground.staff || middle - Math.min(...steps) > Math.max(...steps) - middle;
    const group = { notes, up };
    for (const note of notes) groups.set(note, group);
    notes = [];
  }
  return groups;
}

/** How far the next sign is from a note this long: less than twice as far for twice as long. */
const spaceOf = (length: number): number => 16 + 12 * Math.sqrt(Math.max(length, 1 / 64) * 8);

/** The columns of a line, and what holds after it. */
export function columnsOf(
  signs: readonly MusicSign[],
  state: State,
  measure: Measure,
  ground: Ground,
): { readonly columns: readonly Column[]; readonly after: State } {
  const groups = groupsOf(signs, state.clef, ground);
  const columns: Column[] = [];
  let { clef, key, tied = false } = state;
  let ending: string | null = null;
  const add = (column: Omit<Column, 'ending' | 'left' | 'right'>): void => {
    const { marks } = column;
    const bar = column.sign.type === 'bar';
    // The number of an ending stands in its bracket, which the next bar line may end.
    const label = ending === null ? 0 : 5 + measure(ending, 600, small(ground));
    const words =
      bar || label > 0
        ? [...column.words, { row: 'ending', left: bar ? label : 0, right: bar ? 0 : label, gap: 5 }]
        : column.words;
    const [left, right] = [Math.max(0, -marks.left, bar ? label : 0), Math.max(0, marks.right)];
    columns.push({ ...column, words, ending, left, right });
    ending = null;
  };
  const plain = { stem: null, group: null, space: 0, words: [] };
  for (const sign of signs) {
    const marks = new Marks();
    if (sign.type === 'ending') ending = sign.label;
    else if (sign.type === 'bar') {
      drawBar(marks, sign, ground);
      add({ ...plain, sign, marks });
    } else if (sign.type === 'metre') {
      drawMetre(marks, sign, ground);
      add({ ...plain, sign, marks });
    } else if (sign.type === 'clef') {
      clef = sign.clef;
      if (!ground.staff) continue;
      drawClef(marks, clef);
      add({ ...plain, sign, marks });
    } else if (sign.type === 'key') {
      if (ground.staff) drawKey(marks, sign.fifths, key?.fifths ?? 0, clef);
      key = sign;
      // C major after C major has nothing to show.
      if (marks.right > 0) add({ ...plain, sign, marks });
    } else {
      tied = isTied(sign);
      const group = groups.get(sign) ?? null;
      const flag = group !== null && group.notes.length === 1 && isShort(sign);
      const up = group?.up ?? true;
      let stem: Stem | null = null;
      if (sign.type === 'note') stem = drawHeads(marks, sign, { up, flag, clef }, ground);
      else if (sign.rest !== 'hidden') drawRest(marks, sign, ground);
      // Its flags hang from its stem, which is drawn once the line has its place.
      const right = flag && up && stem !== null ? stem.x + SIGNS.flag[3] : 0;
      add({ sign, marks, stem, group, space: spaceOf(sign.length), words: wordsOf(sign, measure, ground) });
      const column = columns.at(-1);
      if (column !== undefined && right > column.right) columns[columns.length - 1] = { ...column, right };
    }
  }
  return { columns, after: { clef, key, tied } };
}

function wordsOf(note: MusicNote, measure: Measure, ground: Ground): readonly Words[] {
  const { em } = ground;
  return [
    // The lowest one over the notes is the last one written.
    ...note.above.map(({ text, chord }, i) => ({
      row: `above ${note.above.length - i}`,
      left: 6,
      right: measure(text, chord ? 700 : 400, above(ground)) - 6,
      gap: WORD_GAP * em,
    })),
    ...note.words.flatMap((syllable, verse) => {
      if (syllable === null || syllable.text === '') return [];
      const [text, number] = syllableWidths(syllable, measure, em);
      return {
        row: `verse ${verse}`,
        left: text / 2 + number,
        right: text / 2,
        gap: (syllable.hyphen ? HYPHEN_GAP : WORD_GAP) * em,
      };
    }),
  ];
}

/** The least room between two signs. */
function gapOf(before: Column, column: Column): number {
  const [a, b] = [isMusicNote(before.sign), isMusicNote(column.sign)];
  return a && b ? 3 : a ? 7 : b ? 11 : 8;
}

/** After the last note of a line that no bar line ends, a staff goes on a little. */
const TAIL = 9;

/** Columns put next to each other after the beginning of a line, notes `stretch` times as far apart as with room enough. */
export class Row {
  readonly xs: number[] = [];
  /** Where the words in a row over or under the notes end. */
  readonly #words = new Map<string, number>();
  #before: Column | null = null;
  #x: number;
  #end: number;

  constructor(
    head: Head,
    readonly stretch: number,
    readonly ground: Ground,
  ) {
    this.#x = head.width;
    this.#end = head.end;
  }

  add(column: Column): void {
    this.#x = this.#next(column);
    this.#end = Math.max(this.#end, this.#x + column.right);
    this.xs.push(this.#x);
    for (const { row, right, gap } of column.words) {
      this.#words.set(row, this.#x + right + gap);
      this.#end = Math.max(this.#end, this.#x + right);
    }
    this.#before = column;
  }

  /** How wide the line is that ends here, or with one more bar line. */
  width(bar: Column | null = null): number {
    if (bar !== null) return Math.max(this.#end, this.#next(bar) + bar.right);
    return this.#end + (this.ground.staff && this.#before?.sign.type !== 'bar' ? TAIL : 0);
  }

  #next(column: Column): number {
    const before = this.#before;
    // The words of the first one may begin left of its line, not of the picture.
    const from =
      before === null
        ? column.left
        : Math.max(before.right + gapOf(before, column) + column.left, before.space * this.stretch);
    return Math.max(
      this.#x + from,
      ...column.words.map(({ row, left }) => (this.#words.get(row) ?? 0) + left),
    );
  }
}

/** Some columns as a line of their own. */
export function rowOf({ head, columns }: Cut, stretch: number, ground: Ground): Row {
  const row = new Row(head, stretch, ground);
  for (const column of columns) row.add(column);
  return row;
}

/** How close together notes may come, and how far apart, where a line is narrower or wider than its music asks for. */
export const CLOSEST = 0.7;
const WIDEST = 4;

/** A line that ends at `width`, as near to it as it can. */
export function rowTo(cut: Cut, width: number, ground: Ground): Row {
  let [low, high] = [CLOSEST, WIDEST] as [number, number];
  if (rowOf(cut, low, ground).width() >= width) return rowOf(cut, low, ground);
  for (let i = 0; i < 24; i++) {
    const middle = (low + high) / 2;
    if (rowOf(cut, middle, ground).width() > width) high = middle;
    else low = middle;
  }
  return rowOf(cut, low, ground);
}

/** What a line of music begins with, and the first of its own columns after that. */
export interface Head {
  readonly marks: Marks;
  /** Where the columns begin, and where it ends itself. */
  readonly width: number;
  readonly end: number;
  readonly from: number;
}

/** The two halves of the sign between two repeats, for a line that ends there and the one that goes on. */
const ENDS = { type: 'bar', look: 'single', ends: true, starts: false } as const;
const STARTS = { type: 'bar', look: 'single', ends: false, starts: true } as const;
const PLAIN = { type: 'bar', look: 'single', ends: false, starts: false } as const;

/** The sign that begins a repeat never ends a line, but for the very last one: the next line begins with it. */
export const carried = (lines: readonly (readonly MusicSign[])[]): readonly (readonly MusicSign[])[] =>
  lines.map((signs, i) => {
    const [before, last] = [lines[i - 1]?.at(-1), signs.at(-1)];
    const own =
      last?.type === 'bar' && last.starts && i < lines.length - 1
        ? [...signs.slice(0, -1), { ...last, starts: false }]
        : signs;
    return before?.type === 'bar' && before.starts ? [STARTS, ...own] : own;
  });

/** A line of the notation, which may be broken into several of the picture. */
export interface Part {
  readonly columns: readonly Column[];
  readonly breaks: readonly { readonly at: number; readonly bar: boolean }[];
  /** The beginning of a line at a column. */
  readonly head: (at: number) => Head;
  readonly ground: Ground;
}

/** A line of the picture. */
export interface Cut {
  readonly head: Head;
  readonly columns: readonly Column[];
}

/**
 * The bar line that ends a line before the column at `to`, when it is none of its own: a plain one before the sign of a
 * repeat, which begins the next line, or the first half of the sign between two.
 */
function closingOf(columns: readonly Column[], to: number, ground: Ground): Column | null {
  const [last, next] = [columns[to - 1]?.sign, columns[to]?.sign];
  const sign =
    last?.type === 'bar'
      ? next !== undefined && last.starts
        ? ENDS
        : null
      : next?.type === 'bar' && next.starts
        ? PLAIN
        : null;
  if (sign === null) return null;
  const marks = new Marks();
  drawBar(marks, sign, ground);
  const { right } = marks;
  return { sign, marks, left: 0, right, stem: null, group: null, space: 0, words: [], ending: null };
}

/** Where the columns end that a line up to `to` has of its own. */
const until = (columns: readonly Column[], to: number, closing: Column | null): number =>
  closing !== null && columns[to - 1]?.sign.type === 'bar' ? to - 1 : to;

/** The line from one of the breaks to another one, or to the end. */
export function cutOf({ columns, head: headAt, ground }: Part, at: number, to: number): Cut {
  const head = headAt(at);
  const closing = closingOf(columns, to, ground);
  const own = columns.slice(head.from, Math.max(head.from, until(columns, to, closing)));
  return { head, columns: closing === null ? own : [...own, closing] };
}

/**
 * The beginning of a line at a column: the clef and the key that hold there, and the metre where the music begins or a
 * new one does. Signs that change them at that very place are read, not drawn again. The sign between two repeats ends
 * the line before, and its second half begins this one.
 */
export function headOf(
  columns: readonly Column[],
  at: number,
  state: State,
  metre: MusicMetre | null,
  ground: Ground,
): Head {
  let { clef, key } = state;
  let shown = metre;
  let from = at;
  for (; ; from++) {
    const sign = columns[from]?.sign;
    if (sign?.type === 'clef') clef = sign.clef;
    else if (sign?.type === 'key') key = sign;
    else if (sign?.type === 'metre') shown = sign;
    else break;
  }
  const marks = new Marks();
  let x = 0;
  const put = (draw: (part: Marks) => void, gap: number): void => {
    const part = new Marks();
    draw(part);
    if (part.right < 0) return;
    const left = snapped(x + gap, ground);
    marks.add(part, left);
    x = left + part.right;
  };
  if (ground.staff) {
    put((part) => drawClef(part, clef), 5);
    if (key !== null) put((part) => drawKey(part, key?.fifths ?? 0, 0, clef), 7);
  }
  if (shown !== null) put((part) => drawMetre(part, shown as MusicMetre, ground), ground.staff ? 8 : 0);
  const before = columns[at - 1]?.sign;
  if (before?.type === 'bar' && before.starts) put((part) => drawBar(part, STARTS, ground), x === 0 ? 0 : 8);
  // A line of a rhythm begins with its first note, or with the end of a tie to it.
  return { marks, width: x > 0 ? x + 13 : state.tied ? 9 : 0, end: x, from };
}

/** What holds before each column, and after the last one. */
export function statesOf(columns: readonly Column[], state: State): readonly State[] {
  const states = [state];
  let now = state;
  for (const { sign } of columns) {
    if (sign.type === 'clef') now = { ...now, clef: sign.clef };
    else if (sign.type === 'key') now = { ...now, key: sign };
    else if (isMusicNote(sign)) now = { ...now, tied: isTied(sign) };
    states.push(now);
  }
  return states;
}

/**
 * The places where a line may go on in the next one, by the column that would begin it, and whether a bar ends there:
 * not within a beam or a tuplet, nor between a bar and its bar line. The sign of a repeat stands before what is
 * repeated, so it begins a line and never ends one.
 */
export function breaksIn(
  columns: readonly Column[],
): readonly { readonly at: number; readonly bar: boolean }[] {
  const breaks: { at: number; bar: boolean }[] = [];
  let left = 0;
  for (const [i, { sign, group }] of columns.entries()) {
    const next = columns[i + 1]?.sign;
    if (isMusicNote(sign)) left = Math.max(left - 1, (sign.tuplet?.count ?? 0) - 1, 0);
    if (next === undefined) continue;
    const opens = next.type === 'bar' && next.starts && !next.ends;
    if (sign.type === 'bar') {
      if (!sign.starts || sign.ends) breaks.push({ at: i + 1, bar: true });
    } else if (opens) breaks.push({ at: i + 1, bar: true });
    else if (
      isMusicNote(sign) &&
      isMusicNote(next) &&
      left === 0 &&
      (group === null || group.notes.at(-1) === sign)
    )
      breaks.push({ at: i + 1, bar: false });
  }
  return breaks;
}

/** A break within a bar is worse than any number of lines that it could spare. */
const WITHIN_BAR = 10;
/** Notes closer together than they like to be are worse than as much room left, and that is no harm in the last line. */
const [CLOSER, LAST] = [4, 0.5] as const;

/**
 * The lines of a place `width` wide: as few as it takes, all about as full. What cannot be broken is on a line of its
 * own, however wide it is.
 */
export function linesOf(part: Part, width: number): readonly Cut[] {
  const { columns, breaks, head: headAt, ground } = part;
  const starts = [{ at: 0, bar: true }, ...breaks];
  /** The least that lines up to each of the starts, and to the end, cost, and where the last of them begins. */
  const best = [{ cost: 0, from: 0 }, ...starts.map(() => ({ cost: Number.POSITIVE_INFINITY, from: 0 }))];
  for (const [i, { at }] of starts.entries()) {
    const head = headAt(at);
    const [close, wide] = [new Row(head, CLOSEST, ground), new Row(head, 1, ground)];
    let next = head.from;
    for (let end = i + 1; end < best.length; end++) {
      const to = starts[end]?.at ?? columns.length;
      const closing = closingOf(columns, to, ground);
      for (const column of columns.slice(next, Math.max(next, until(columns, to, closing)))) {
        close.add(column);
        wide.add(column);
        next++;
      }
      const fits = close.width(closing) <= width;
      if (!fits && end > i + 1) break;
      const full = fits ? wide.width(closing) / width - 1 : 0;
      const weight = full > 0 ? CLOSER : end === starts.length ? LAST : 1;
      const within = starts[end]?.bar === false ? WITHIN_BAR : 0;
      const cost = (best[i]?.cost ?? 0) + full ** 2 * weight + within;
      if (cost < (best[end]?.cost ?? 0)) best[end] = { cost, from: i };
    }
  }
  const lines: Cut[] = [];
  for (let end = starts.length; end > 0; ) {
    const from = best[end]?.from ?? 0;
    lines.unshift(cutOf(part, starts[from]?.at ?? 0, starts[end]?.at ?? columns.length));
    end = from;
  }
  return lines;
}
