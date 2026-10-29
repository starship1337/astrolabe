/**
 * Answers on the wire. Strings only, so any backend in any language can store and grade them.
 * - A missing key or `''` means unanswered.
 * - Text and number slots: what the student typed.
 * - Choice slots: the picked value, an opaque option id or a fixed public value (`true` / `false` of a statement).
 * - Flag slots (selection): `'true'` when selected.
 */
export type SlotId = string;

export type Answers = Readonly<Record<SlotId, string>>;

/** Longest accepted answer per slot. Longer values count as unanswered (engine, servers, protocol 1). */
export const MAX_ANSWER_LENGTH = 500;

/** Most slots one request may carry. */
export const MAX_ANSWER_COUNT = 2000;

export const FLAG_SELECTED = 'true';

/** Type guard for untrusted input (request bodies, storage). */
export function isAnswers(value: unknown): value is Answers {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return false;
  const entries = Object.entries(value);
  if (entries.length > MAX_ANSWER_COUNT) return false;
  return entries.every(([k, v]) => k.length > 0 && k.length <= 200 && typeof v === 'string');
}
