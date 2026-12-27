/**
 * What a server may store. A module of its own: only what keeps answers needs it, and it reads drawings.
 */
import { DRAWING_SLOT_KIND, drawnLines, fitsAnswer, WRITING_SLOT_KIND } from '@astl/core';
import { readDrawing } from '@astl/core/drawing';

/**
 * Whether a slot of `kind` may keep `value`: it is within the kind's length limits and, in a drawing slot, a drawing.
 * Whatever else a client sends counts as unanswered, so a server does not store it. A formatted answer with a drawing it
 * cannot read, one of a later player, is a student's text all the same: it is kept.
 */
export function isStorable(value: string, kind: string | undefined): boolean {
  return (
    fitsAnswer(value, kind) && (kind !== DRAWING_SLOT_KIND || value === '' || readDrawing(value) !== null)
  );
}

/** Whether an author's model answer is one a slot of `kind` may keep, and whether every drawing in it can be read. */
export const isModelAnswer = (value: string, kind: string): boolean =>
  isStorable(value, kind) &&
  (kind !== WRITING_SLOT_KIND || drawnLines(value).every((drawing) => readDrawing(drawing) !== null));
