/** The source of the TipTap document, as the adapter hands it to the host and the frames validate it. */
import {
  BOX_TAG,
  BOX_TITLE_TAG,
  BUBBLE_TAG,
  INSTRUCTION_TAG,
  PICTURE_TAGS,
  STEP_TAG,
  STEP_TITLE_TAG,
  STEPS_TAG,
  STYLE_TAG,
  TASK_TAG,
} from '@astl/core';
import { DOMSerializer, type Node as PMNode } from '@tiptap/pm/model';

/** A document without a window: nothing created or parsed in it is upgraded into a player element. */
export const inert: Document = document.implementation.createHTMLDocument('');

/** The class of the list the steps of `<astl-steps>` stand in on the surface, as in the player: no part of a source. */
export const STEP_LIST_CLASS = 'astl-steps-list';

/** The class of what holds the words of a speech bubble in the clipboard, as in the player: no part of a source. */
export const BUBBLE_WORDS_CLASS = 'astl-bubble-words';

/** The first of what an element holds, past white space and comments; null when it holds nothing else. */
export const firstIn = (element: Element): ChildNode | null =>
  [...element.childNodes].find(
    (node) =>
      node.nodeType === globalThis.Node.ELEMENT_NODE ||
      (node.nodeType === globalThis.Node.TEXT_NODE && /[^ \t\n\f\r]/.test(node.textContent ?? '')),
  ) ?? null;

/** The picture an element opens with, itself its first content: in a speech bubble, the speaker's own. */
export function pictureFirstIn(element: Element): Element | null {
  const first = firstIn(element) as Element | null;
  return first !== null && PICTURE_TAGS.has(first.localName) ? first : null;
}

/** The HTML of nodes made in `inert`. */
export function toHtml(nodes: DocumentFragment | globalThis.Node): string {
  const box = inert.createElement('div');
  box.append(nodes);
  return box.innerHTML;
}

/**
 * The source of a document: `<astl-doc>` with its own attributes, around its rules and then its content. A frame's or a
 * step's empty title and a task's empty instruction are not written, nor the empty line of a step that is a title alone:
 * the editor keeps them for the author to write in. Nor is the list steps stand in, or what holds a bubble's words: a
 * picture they open with goes in a span where the speaker has none, or it would be read as the speaker's.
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
  for (const head of content.querySelectorAll(
    `${BOX_TAG} > ${BOX_TITLE_TAG}, ${STEP_TAG} > ${STEP_TITLE_TAG}, ${TASK_TAG} > ${INSTRUCTION_TAG}`,
  ))
    if (!head.hasChildNodes()) head.remove();
  for (const line of content.querySelectorAll(`${STEP_TAG} > ${STEP_TITLE_TAG} + p:last-child:empty`))
    line.remove();
  for (const list of content.querySelectorAll(`${STEPS_TAG} > .${STEP_LIST_CLASS}`))
    list.replaceWith(...list.childNodes);
  for (const words of content.querySelectorAll(`${BUBBLE_TAG} > .${BUBBLE_WORDS_CLASS}`)) {
    const picture = words.previousSibling === null ? pictureFirstIn(words) : null;
    if (picture !== null) {
      const span = inert.createElement('span');
      picture.replaceWith(span);
      span.append(picture);
    }
    words.replaceWith(...words.childNodes);
  }
  return `<astl-doc${attributes(doc.attrs.attributes)}>${rules}${toHtml(content)}</astl-doc>`;
}
