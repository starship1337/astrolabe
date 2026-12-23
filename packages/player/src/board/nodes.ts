/** The abstract nodes of the formats (`MathNode`: a drawing's, a text's, a formula's) as elements. */
import type { MathNode } from '@astl/core/formula';
import { MATHML_NAMESPACE } from '@astl/core/mathml';

export const SVG_NAMESPACE = 'http://www.w3.org/2000/svg';
export const HTML_NAMESPACE = 'http://www.w3.org/1999/xhtml';

/** A node in `space`, and in MathML from a `math` on. It never gets a `style` attribute, so a strict CSP draws it. */
export function build(node: MathNode, space: string = SVG_NAMESPACE): Node {
  if (typeof node === 'string') return document.createTextNode(node);
  const own = node.tag === 'math' ? MATHML_NAMESPACE : space;
  const el = document.createElementNS(own, node.tag);
  for (const [name, value] of Object.entries(node.attrs)) el.setAttribute(name, value);
  el.append(...node.children.map((child) => build(child, own)));
  return el;
}
