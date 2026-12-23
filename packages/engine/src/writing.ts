/**
 * `@astl/engine/writing`: a formatted answer as HTML, for whoever shows or reads one without the player: a teacher's
 * list, a report. Not in the main entry, which every page with answers in it loads.
 */
import { readWriting, writingNodes } from '@astl/core/writing';
import { markupOf } from './markup.js';

/**
 * The answer of a writing slot as HTML, `''` when nothing is written. It holds paragraphs, lists, `strong`, `em`, `u` and
 * MathML only, with no attribute that runs, loads or styles anything, whatever the value holds.
 */
export function writingHtml(value: string): string {
  return writingNodes(readWriting(value)).map(markupOf).join('');
}
