/**
 * What a server may store. A module of its own: only what keeps answers needs it, and it reads drawings.
 */
import { DRAWING_SLOT_KIND, fitsAnswer } from '@astl/core';
import { readDrawing } from '@astl/core/drawing';

/**
 * Whether a slot of `kind` may keep `value`: it is within the kind's length limit and, in a drawing slot, a drawing.
 * Whatever else a client sends counts as unanswered, so a server does not store it.
 */
export function isStorable(value: string, kind: string | undefined): boolean {
  return (
    fitsAnswer(value, kind) && (kind !== DRAWING_SLOT_KIND || value === '' || readDrawing(value) !== null)
  );
}
