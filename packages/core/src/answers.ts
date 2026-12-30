/**
 * Answers on the wire. Strings only, so any backend in any language can store and grade them.
 * - A missing key or `''` means unanswered.
 * - Text and number slots: what the student typed.
 * - Choice slots: the picked value, an opaque option id or a fixed public value (`true` / `false` of a statement).
 * - Flag slots (selection): `'true'` when selected.
 * - Open slots: what the student wrote, kept for a teacher.
 * - Writing slots: what the student wrote with marks, lists, formulas and drawings, a text (`@astl/core/writing`), kept
 *   for a teacher.
 * - Drawing slots: what the student drew, a scene as JSON (`@astl/core/drawing`), kept for a teacher.
 * - File slots: the address a host gave the file the student attached (a photo, a PDF), kept for a teacher.
 */
export type SlotId = string;

export type Answers = Readonly<Record<SlotId, string>>;

/**
 * The working beside the answers, of the tasks with a scratchpad of their own: what is on it, a drawing
 * (`@astl/core/drawing`), by the place of its task among the tasks of the view (`"0"` is the first). Handed in with the
 * answers and none itself: no check has it, and it gives no points.
 */
export type Scratchpads = Readonly<Record<string, string>>;

/**
 * Longest accepted answer per slot, in Unicode code points, for every slot kind but `open`, `writing`, `drawing` and
 * `file`. Longer values count as unanswered (engine, servers, protocol 1).
 */
export const MAX_ANSWER_LENGTH = 500;

/** The built-in slot kind of open answers: stored with the attempt for a teacher, never graded. */
export const OPEN_SLOT_KIND = 'open';

/** Longest open answer, in Unicode code points (so Polish and English letters count one each); the address of a file too. */
export const MAX_OPEN_ANSWER_LENGTH = 2000;

/** The built-in slot kind of formatted answers: stored for a teacher like an open answer, never graded. */
export const WRITING_SLOT_KIND = 'writing';

/**
 * Longest text of a formatted answer, in Unicode code points: an exam's essay, or the longest solution, several times
 * over. The drawings in it have `MAX_DRAWING_LENGTH` besides, all of them together.
 */
export const MAX_WRITING_LENGTH = 20_000;

/** The built-in slot kind of drawings: stored for a teacher like an open answer, never graded. */
export const DRAWING_SLOT_KIND = 'drawing';

/** Longest drawing, in Unicode code points: a full page of handwriting. */
export const MAX_DRAWING_LENGTH = 100_000;

/**
 * The built-in slot kind of attached files: the address the host gave the student's file, stored for a teacher like an
 * open answer, never graded. It comes from the student's browser: whoever shows it to somebody checks first that it is
 * one the host gave.
 */
export const FILE_SLOT_KIND = 'file';

/** Most slots one request may carry. */
export const MAX_ANSWER_COUNT = 2000;

export const FLAG_SELECTED = 'true';

/**
 * The longest answer a slot of `kind` accepts, in code points: 2000 (open and file), 120,000 (writing: 20,000 of text and
 * 100,000 of drawings), 100,000 (drawing) or 500 (the others).
 */
export function maxAnswerLength(kind: string | undefined): number {
  if (kind === DRAWING_SLOT_KIND) return MAX_DRAWING_LENGTH;
  if (kind === WRITING_SLOT_KIND) return MAX_WRITING_LENGTH + MAX_DRAWING_LENGTH;
  return kind === OPEN_SLOT_KIND || kind === FILE_SLOT_KIND ? MAX_OPEN_ANSWER_LENGTH : MAX_ANSWER_LENGTH;
}

const DRAWN = /(?<![^\r\n])\{[ \t]*"format"[ \t]*:[ \t]*"drawing\/[^\r\n]*/g;

/**
 * The lines of a formatted answer that begin as the JSON of a drawing does: its drawings, since text that looks like one
 * has a backslash before it (`@astl/core/writing`).
 */
export const drawnLines = (value: string): readonly string[] => value.match(DRAWN) ?? [];

/** Whether `value` is within the length limits of a slot of `kind`, counted in Unicode code points. */
export function fitsAnswer(value: string, kind?: string): boolean {
  if (kind !== WRITING_SLOT_KIND) return within(value, maxAnswerLength(kind));
  return (
    within(value.replace(DRAWN, ''), MAX_WRITING_LENGTH) &&
    within(drawnLines(value).join(''), MAX_DRAWING_LENGTH)
  );
}

function within(value: string, max: number): boolean {
  // Code points never outnumber UTF-16 units, and each takes at most two: count only in between.
  if (value.length <= max) return true;
  if (value.length > 2 * max) return false;
  let count = 0;
  for (const _ of value) if (++count > max) return false;
  return true;
}

/** How many words a text has, as a teacher counts them: what has a letter or a digit in it, between spaces. */
export const countWords = (text: string): number =>
  text.split(/\s+/u).filter((word) => /[\p{L}\p{N}]/u.test(word)).length;

/** Type guard for untrusted input (request bodies, storage). */
export function isAnswers(value: unknown): value is Answers {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return false;
  const entries = Object.entries(value);
  if (entries.length > MAX_ANSWER_COUNT) return false;
  return entries.every(([k, v]) => k.length > 0 && k.length <= 200 && typeof v === 'string');
}
