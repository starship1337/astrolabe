/**
 * `@astl/engine/writing`: a formatted answer as HTML, for whoever shows or reads one without the player: a teacher's
 * list, a report. Not in the main entry, which every page with answers in it loads.
 */
import type { MathNode } from '@astl/core/formula';
import { readWriting, writingNodes } from '@astl/core/writing';
import { drawingSvg } from './drawing.js';
import { markupOf } from './markup.js';

export interface WritingHtmlOptions {
  /** The language of the question (its view's `lang`), for the decimals on the axes of a drawing. Default `en`. */
  readonly lang?: string;
}

/**
 * The answer of a writing slot as HTML, `''` when nothing is written. It holds paragraphs, lists, `strong`, `em`, `u`,
 * MathML and its drawings (`drawingSvg`), each in a paragraph of its own, with no attribute that runs, loads or styles
 * anything, whatever the value holds.
 */
export function writingHtml(value: string, { lang = 'en' }: WritingHtmlOptions = {}): string {
  const pictures = new Map<MathNode, string>();
  const nodes = writingNodes(readWriting(value), (drawing) => {
    const svg = drawingSvg(drawing, { paper: 'squares', cropped: true, lang });
    if (svg === null) return null;
    const place: MathNode = { tag: 'p', attrs: {}, children: [] };
    pictures.set(place, `<p>${svg}</p>`);
    return place;
  });
  return nodes.map((node) => pictures.get(node) ?? markupOf(node)).join('');
}
