/** The source of the TipTap document, as the adapter hands it to the host and the frames validate it. */
import { BOX_TAG, BOX_TITLE_TAG, STYLE_TAG } from '@astl/core';
import { DOMSerializer, type Node as PMNode } from '@tiptap/pm/model';

/** A document without a window: nothing created or parsed in it is upgraded into a player element. */
export const inert: Document = document.implementation.createHTMLDocument('');

/** The HTML of nodes made in `inert`. */
export function toHtml(nodes: DocumentFragment | globalThis.Node): string {
  const box = inert.createElement('div');
  box.append(nodes);
  return box.innerHTML;
}

/**
 * The source of a document: `<astl-doc>` with its own attributes, around its rules and then its content. A frame's empty
 * title is not written: the editor keeps one in every frame for the author to write in.
 */
export function sourceOf(doc: PMNode): string {
  const quote = (value: string) => value.replaceAll('&', '&amp;').replaceAll('"', '&quot;');
  const attributes = (record: Record<string, string>) =>
    Object.entries(record)
      .map(([name, value]) => ` ${name}="${quote(value)}"`)
      .join('');
  const rules = (doc.attrs.rules as readonly Record<string, string>[])
    .map((rule) => `<${STYLE_TAG}${attributes(rule)}></${STYLE_TAG}>`)
    .join('');
  const content = DOMSerializer.fromSchema(doc.type.schema).serializeFragment(doc.content, {
    document: inert,
  });
  for (const title of content.querySelectorAll(`${BOX_TAG} > ${BOX_TITLE_TAG}`))
    if (!title.hasChildNodes()) title.remove();
  return `<astl-doc${attributes(doc.attrs.attributes)}>${rules}${toHtml(content)}</astl-doc>`;
}
