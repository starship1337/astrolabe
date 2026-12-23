/**
 * Abstract elements (`MathNode`: shapes, MathML, the parts of a text) as markup, for the pictures and pages of answers.
 */
import type { MathNode } from '@astl/core/formula';

const ESCAPES: Readonly<Record<string, string>> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' };

/** A text as markup shows it, in an attribute too. */
export const escaped = (text: string): string => text.replace(/[&<>"]/g, (ch) => ESCAPES[ch] as string);

export function markupOf(node: MathNode): string {
  if (typeof node === 'string') return escaped(node);
  const attrs = Object.entries(node.attrs).map(([name, value]) => ` ${name}="${escaped(value)}"`);
  return `<${node.tag}${attrs.join('')}>${node.children.map(markupOf).join('')}</${node.tag}>`;
}
