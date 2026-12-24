/** The source of the TipTap document, as the adapter hands it to the host and the frames validate it. */
import {
  BOX_TAG,
  BOX_TITLE_TAG,
  INSTRUCTION_TAG,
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

/** The HTML of nodes made in `inert`. */
export function toHtml(nodes: DocumentFragment | globalThis.Node): string {
  const box = inert.createElement('div');
  box.append(nodes);
  return box.innerHTML;
}

/**
 * The source of a document: `<astl-doc>` with its own attributes, around its rules and then its content. A frame's or a
 * step's empty title and a task's empty instruction are not written, nor the empty line of a step that is a title alone:
 * the editor keeps them for the author to write in. Nor is the list steps stand in.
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
  return `<astl-doc${attributes(doc.attrs.attributes)}>${rules}${toHtml(content)}</astl-doc>`;
}
