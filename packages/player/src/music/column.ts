/** Each sign of music as it is drawn at its own place, x 0; how those of a line stand together is layout.ts. */
import type { MusicBarLine, MusicClef, MusicHead, MusicMetre, MusicNote, MusicValue } from '@astl/core/music';
import type { Marks } from './marks.js';
import { DIGITS, type Outline, SIGNS } from './signs.js';

/** What the signs stand on: a staff, whose middle line is y 0, or nothing, where all notes are at one height. */
export interface Ground {
  readonly staff: boolean;
  /** The middle of the bar lines, of rests and of a metre. */
  readonly middle: number;
  /** Where whole pixels are, in units: straight strokes stand on them and are as sharp as a screen can draw them. */
  readonly pixel: number;
  /** How wide a stem is. */
  readonly stem: number;
  /** The size of the words, in units: an em of the text around. */
  readonly em: number;
}

/** The size of what is written over the notes, and of small numbers. */
export const above = ({ em }: Ground): number => 0.9 * em;
export const small = ({ em }: Ground): number => 0.8 * em;
/** From one line of words to the next, in their size. */
export const ROW = 1.3;

/** Half of the height of a staff and of a bar line. */
export const HALF_STAFF = 20;
/** How long a stem is, from the middle of its head. */
export const STEM = 35;
/** From one beam to the next. */
export const BEAM = 5;
export const BEAMS = 7.5;

export const snapped = (value: number, { pixel }: Ground): number => Math.round(value / pixel) * pixel;
/** A width of whole pixels, one at least. */
const whole = (width: number, ground: Ground): number => Math.max(ground.pixel, snapped(width, ground));

/** A line of the staff, or a part of one, at `y`. */
export function rule(marks: Marks, left: number, right: number, y: number, ground: Ground): void {
  const thick = whole(1, ground);
  const top = snapped(y - thick / 2, ground);
  marks.box(left, top, right, top + thick);
}

/** A line from the top down, with its left edge near `left`. Returns its right edge. */
export function upright(
  marks: Marks,
  left: number,
  width: number,
  top: number,
  bottom: number,
  ground: Ground,
): number {
  const from = snapped(left, ground);
  const right = from + whole(width, ground);
  marks.box(from, top, right, bottom);
  return right;
}

/** The heights of the staff a step has in a clef: the middle line is B in one and D in the other. */
export const heightOf = (step: number, clef: MusicClef): number => ((clef === 'treble' ? 6 : -6) - step) * 5;

export interface Stem {
  readonly up: boolean;
  /** Its left edge. */
  readonly x: number;
  /** Where it begins, at the head farthest from its end, and the middle of the one nearest to that. */
  readonly from: number;
  readonly near: number;
}

/** Whether a note has a flag, or shares a beam. */
export const isShort = ({ value }: MusicValue): boolean => value >= 8;
/** Flags of a note, or beams. */
export const flagsOf = ({ value }: MusicValue): number => Math.log2(value) - 2;
const FLAG_STEP = 8;

/** The outlines of an accidental, from the left. */
const accidental = (sharps: number): readonly Outline[] =>
  sharps === 0
    ? [SIGNS.natural]
    : sharps === 2
      ? [SIGNS.double]
      : sharps > 0
        ? [SIGNS.sharp]
        : Array.from({ length: -sharps }, () => SIGNS.flat);

/** Signs next to each other, the first at `x`. Returns where they end. */
function inRow(marks: Marks, signs: readonly Outline[], x: number, y: number, between: number): number {
  let left = x;
  for (const sign of signs) {
    marks.sign(sign, left - sign[1], y);
    left += sign[3] - sign[1] + between;
  }
  return left - between;
}

function drawDots(marks: Marks, dots: number, x: number, y: number): void {
  for (let i = 0; i < dots; i++) marks.dot(x + 2 + i * 6, y);
}

/** Heads with what belongs to them: accidentals, dots, short lines beyond the staff. Null for a note without a stem. */
export function drawHeads(
  marks: Marks,
  note: Pick<MusicNote, 'heads' | 'value' | 'dots'>,
  { up, flag, clef }: { readonly up: boolean; readonly flag: boolean; readonly clef: MusicClef },
  ground: Ground,
): Stem | null {
  const sign = note.value === 1 ? SIGNS.whole : note.value === 2 ? SIGNS.half : SIGNS.head;
  const wide = sign[3];
  // From the top; a rhythm has one head, whatever is written.
  const heads: (MusicHead & { y: number; x: number })[] = ground.staff
    ? note.heads.map((head) => ({ ...head, y: heightOf(head.step, clef), x: 0 })).reverse()
    : note.heads.slice(0, 1).map((head) => ({ ...head, accidental: null, y: 0, x: 0 }));
  // Two next to each other stand on both sides of the stem, the lower one on its left; one more beside them.
  const rows: number[] = [];
  for (const head of up ? [...heads].reverse() : heads) {
    let row = rows.findIndex((y) => Math.abs(y - head.y) >= 10);
    if (row < 0) row = rows.length;
    rows[row] = head.y;
    head.x = (up ? 1 : -1) * row * (2 * wide - ground.stem);
  }
  const ledger = new Set<string>();
  for (const { x, y } of heads) {
    marks.sign(sign, x, y);
    for (let line = 30; line <= Math.abs(y); line += 10) {
      const at = Math.sign(y) * line;
      if (ledger.has(`${at} ${x}`)) continue;
      ledger.add(`${at} ${x}`);
      rule(marks, x - wide - 3.5, x + wide + 3.5, at, ground);
    }
  }
  const [left, right] = [
    Math.min(...heads.map(({ x }) => x)) - wide,
    Math.max(...heads.map(({ x }) => x)) + wide,
  ];
  const [first, last] = [heads[0]?.y ?? 0, heads.at(-1)?.y ?? 0];
  const x = up ? wide - ground.stem : -wide;
  // The dots of a line's note stand in the space over it, or under it where another's do. A flag hangs over them.
  const taken = new Set<number>();
  for (const { y } of note.dots > 0 ? heads : []) {
    const over = ground.staff && y % 10 === 0 ? y - 5 : y;
    const at = taken.has(over) ? over + 10 : over;
    taken.add(at);
    drawDots(marks, note.dots, Math.max(right + 3, flag && up ? x + SIGNS.flag[3] + 1 : 0), at);
  }
  // From the top, each as near to the heads as the ones over it leave room.
  const placed: { readonly left: number; readonly right: number; readonly bottom: number }[] = [];
  for (const { y, accidental: sharps } of heads) {
    if (sharps === null) continue;
    const signs = accidental(sharps);
    const [, , top, , bottom] = signs[0] as Outline;
    const width = signs.reduce((sum, one) => sum + one[3] - one[1] - 0.5, 0.5);
    const near = placed.filter((one) => one.bottom > y + top - 1);
    const end = Math.max(
      ...[left - 3, ...near.map((one) => one.left - 1)].filter((at) =>
        near.every((one) => at < one.left || at - width > one.right),
      ),
    );
    placed.push({ left: end - width, right: end, bottom: y + bottom });
    inRow(marks, signs, end - width, y, -0.5);
  }
  if (note.value === 1) return null;
  return { up, x, from: up ? last - 1.5 : first + 1.5, near: up ? first : last };
}

/** A stem of a note alone, as long as it has to be, with its flags. Returns where it ends. */
export function drawStem(marks: Marks, stem: Stem, x: number, flags: number, ground: Ground): number {
  const { up, near } = stem;
  const way = up ? -1 : 1;
  const long = near + way * (STEM + Math.max(0, flags - 1) * FLAG_STEP);
  // That of a note far off the staff reaches its middle line.
  const end = !ground.staff ? long : up ? Math.min(long, 0) : Math.max(long, 0);
  strokeStem(marks, stem, x, end, ground);
  for (let i = 0; i < flags; i++) {
    const sign = i < flags - 1 ? SIGNS.shortFlag : SIGNS.flag;
    marks.sign(sign, snapped(x + stem.x, ground), end - way * i * FLAG_STEP, !up);
  }
  return end;
}

/** The line of a stem down or up to `end`. Returns its edges. */
export function strokeStem(
  marks: Marks,
  { up, x: at, from }: Stem,
  x: number,
  end: number,
  ground: Ground,
): readonly [left: number, right: number] {
  const [top, bottom] = up ? [end, from] : [from, end];
  const left = snapped(x + at, ground);
  return [left, upright(marks, left, ground.stem, top, bottom, ground)];
}

export function drawRest(marks: Marks, { value, dots }: MusicValue, ground: Ground): void {
  const { middle, staff } = ground;
  if (value <= 2) {
    // One hangs from a line, the other stands on one: without a staff each has it with it.
    const top = middle - (value === 1 ? 10 : 5);
    marks.box(-6.5, top, 6.5, top + 5);
    if (!staff) rule(marks, -11, 11, value === 1 ? top : top + 5, ground);
  } else if (value === 4) marks.sign(SIGNS.rest4, 0, middle);
  else {
    const hooks = flagsOf({ value, dots });
    const top = middle - 4.6 - 10 * Math.floor((hooks - 1) / 2);
    const lean = (y: number): number => 4.4 - (y - top) * 0.27;
    for (let i = 0; i < hooks; i++) marks.sign(SIGNS.hook, lean(top + 10 * i), top + 10 * i);
    const [from, end] = [top - 2, top + 10 * hooks + 5];
    marks.polygon([
      [lean(from) - 0.8, from],
      [lean(from) + 0.6, from],
      [lean(end) + 1.1, end],
      [lean(end) - 1.1, end],
    ]);
  }
  drawDots(marks, dots, marks.right + 3, middle - 5);
}

const THIN = 1.5;
const THICK = 5;

/** A bar line with what it says, its left edge at 0. */
export function drawBar(
  marks: Marks,
  { look, ends, starts }: Omit<MusicBarLine, 'type'>,
  ground: Ground,
): void {
  const { middle } = ground;
  let x = 0;
  const dots = (): void => {
    for (const y of [middle - 5, middle + 5]) marks.dot(x + 2, y);
    x += 4 + 3;
  };
  if (ends) dots();
  const lines =
    ends && starts
      ? [THIN, THICK, THIN]
      : ends || look === 'final'
        ? [THIN, THICK]
        : starts || look === 'heavy'
          ? [THICK, THIN]
          : look === 'double'
            ? [THIN, THIN]
            : [THIN];
  for (const width of lines)
    x = upright(marks, x, width, middle - HALF_STAFF, middle + HALF_STAFF, ground) + 3.2;
  if (starts) dots();
}

const digits = (n: number): readonly Outline[] =>
  [...String(n)].map((digit) => DIGITS[Number(digit)] ?? SIGNS.common);
const widthOf = (signs: readonly Outline[]): number =>
  signs.reduce((sum, [, left, , right]) => sum + right - left + 1, -1);

/** A metre, its left edge at 0: a number over a number, or C. */
export function drawMetre(marks: Marks, { beats, unit, look }: MusicMetre, ground: Ground): void {
  const { middle, staff } = ground;
  if (look !== 'numbers') {
    const [, left, , right] = SIGNS.common;
    marks.sign(SIGNS.common, -left, middle);
    if (look === 'cut') upright(marks, (right - left) / 2 - 0.6, 1.4, middle - 14, middle + 14, ground);
    return;
  }
  const rows = [digits(beats), digits(unit)];
  const width = Math.max(...rows.map(widthOf));
  // A line of the staff keeps the two apart; without one there is room between them.
  for (const [i, row] of rows.entries())
    inRow(marks, row, (width - widthOf(row)) / 2, middle + (i === 0 ? -1 : 1) * (staff ? 10 : 11.5), 1);
}

/** The heights of the sharps and the flats of a key over the middle line of a treble clef, in steps. */
const SHARPS: readonly number[] = [4, 1, 5, 2, -1, 3, 0];
const FLATS: readonly number[] = [0, 3, -1, 2, -2, 1, -3];

/** The sharps or flats of a key, or the naturals that end `before`, its left edge at 0. */
export function drawKey(marks: Marks, fifths: number, before: number, clef: MusicClef): void {
  const shown = fifths === 0 ? before : fifths;
  const sign = fifths === 0 ? SIGNS.natural : shown > 0 ? SIGNS.sharp : SIGNS.flat;
  const steps = (shown > 0 ? SHARPS : FLATS).slice(0, Math.abs(shown));
  let x = 0;
  for (const step of steps) {
    marks.sign(sign, x - sign[1], (step - (clef === 'bass' ? 2 : 0)) * -5);
    x += sign[3] - sign[1] + 0.6;
  }
}

/** A clef, its left edge at 0. */
export function drawClef(marks: Marks, clef: MusicClef): void {
  const sign = SIGNS[clef];
  marks.sign(sign, -sign[1], clef === 'treble' ? 10 : -10);
}
