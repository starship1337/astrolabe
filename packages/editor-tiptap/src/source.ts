/** The source of the TipTap document, as the adapter hands it to the host and the block cards validate it. */
import { DOMSerializer, type Node as PMNode } from '@tiptap/pm/model';

/** A document without a window: nothing created or parsed in it is upgraded into a player element. */
export const inert: Document = document.implementation.createHTMLDocument('');

/** The HTML of nodes made in `inert`. */
export function toHtml(nodes: DocumentFragment | globalThis.Node): string {
  const box = inert.createElement('div');
  box.append(nodes);
  return box.innerHTML;
}

/** The source of a document: `<astl-doc>` with its own attributes, around its content. */
export function sourceOf(doc: PMNode): string {
  const quote = (value: string) => value.replaceAll('&', '&amp;').replaceAll('"', '&quot;');
  const attributes = Object.entries(doc.attrs.attributes as Record<string, string>)
    .map(([name, value]) => ` ${name}="${quote(value)}"`)
    .join('');
  const serializer = DOMSerializer.fromSchema(doc.type.schema);
  return `<astl-doc${attributes}>${toHtml(serializer.serializeFragment(doc.content, { document: inert }))}</astl-doc>`;
}
