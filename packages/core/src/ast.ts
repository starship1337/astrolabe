/**
 * The document tree the engine and interaction definitions work on. Produced by the engine's HTML parser
 * (sources) and serialised back to HTML (views). Plain data: no DOM, no parent pointers.
 */

export interface ElementNode {
  readonly type: 'element';
  /** Lowercase tag name, e.g. `p`, `astl-gap`. */
  readonly tag: string;
  /** Attributes in source order. Values are already entity-decoded. */
  readonly attrs: Readonly<Record<string, string>>;
  readonly children: readonly Node[];
}

export interface TextNode {
  readonly type: 'text';
  readonly value: string;
}

export type Node = ElementNode | TextNode;

export function element(
  tag: string,
  attrs: Readonly<Record<string, string>> = {},
  children: readonly Node[] = [],
): ElementNode {
  return { type: 'element', tag, attrs, children };
}

export function text(value: string): TextNode {
  return { type: 'text', value };
}

export function isElement(node: Node | undefined, tag?: string): node is ElementNode {
  return node !== undefined && node.type === 'element' && (tag === undefined || node.tag === tag);
}

/** Concatenated text of a subtree, like DOM `textContent`. */
export function textContent(node: Node): string {
  if (node.type === 'text') return node.value;
  let out = '';
  for (const child of node.children) out += textContent(child);
  return out;
}

/** Element children with the given tag, in order. */
export function childElements(node: ElementNode, tag?: string): ElementNode[] {
  return node.children.filter((c): c is ElementNode => isElement(c, tag));
}
