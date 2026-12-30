/** The source of the TipTap document, as the adapter hands it to the host and the frames validate it. */
import {
  BLOCK_TAGS,
  BOX_LABEL_TAG,
  BOX_TAG,
  BOX_TITLE_TAG,
  BUBBLE_TAG,
  CAPTION_TAG,
  COLUMN_TAG,
  COLUMNS_TAG,
  DRAWN_FIGURE_TAG,
  FIGURE_TAG,
  INLINE_TAGS,
  INSTRUCTION_TAG,
  MATERIALS_TAG,
  MUSIC_TAG,
  NOTE_FOR_ATTRIBUTE,
  NOTE_TAG,
  ROUND_PICTURE_TAGS,
  STEP_TAG,
  STEP_TITLE_TAG,
  STEPS_TAG,
  STYLE_TAG,
  SUBTASK_TAG,
  TABLE_TAGS,
  TASK_LABEL_TAG,
  TASK_TAG,
} from '@astl/core';
import { DOMSerializer, type Node as PMNode } from '@tiptap/pm/model';

/** A document without a window: nothing created or parsed in it is upgraded into a player element. */
export const inert: Document = document.implementation.createHTMLDocument('');

/** The class of the list the steps of `<astl-steps>` stand in on the surface, as in the player: no part of a source. */
export const STEP_LIST_CLASS = 'astl-steps-list';

/** The class of what holds the words of a speech bubble in the clipboard, as in the player: no part of a source. */
export const BUBBLE_WORDS_CLASS = 'astl-bubble-words';

/** The elements that have an id only for a margin note to point at them: all but those with an id of their own. */
const BORROWERS: ReadonlySet<string> = new Set([
  ...BLOCK_TAGS,
  ...[...INLINE_TAGS].filter((tag) => tag !== DRAWN_FIGURE_TAG && tag !== MUSIC_TAG),
  FIGURE_TAG,
  CAPTION_TAG,
  ...TABLE_TAGS,
  COLUMNS_TAG,
  COLUMN_TAG,
  BOX_TAG,
  BOX_TITLE_TAG,
  BOX_LABEL_TAG,
  SUBTASK_TAG,
  INSTRUCTION_TAG,
  TASK_LABEL_TAG,
  STEPS_TAG,
  MATERIALS_TAG,
  STEP_TAG,
  STEP_TITLE_TAG,
  BUBBLE_TAG,
  NOTE_TAG,
]);

/**
 * Whether an element of the tag `tag` in one of `parent` has an id only for a margin note: a column of a layout does, one
 * of a matching question's table has its own.
 */
export const borrowsId = (tag: string, parent: string | undefined): boolean =>
  BORROWERS.has(tag) && (tag !== COLUMN_TAG || parent === COLUMNS_TAG);

/**
 * The attribute the surface has such an id in, on the elements it draws from the document's text (a paragraph, words):
 * an id of a source is no id of the host's page.
 */
export const BORROWED_ID = 'data-astl-id';

/** The id a note may name `el` by, in a source or in the surface's own HTML; `''` without one. */
export const borrowedId = (el: Element): string =>
  el.getAttribute(BORROWED_ID) ?? el.getAttribute('id') ?? '';

/**
 * Writes the ids in what the surface serialised as a source has them: those a note names (`named`), each on the one
 * element that has it (`notesExtension`); no other. A span that was there for its id alone goes with it.
 */
function writeIds(content: ParentNode, named: ReadonlySet<string>): void {
  for (const el of content.querySelectorAll(`[id], [${BORROWED_ID}]`)) {
    if (!borrowsId(el.localName, el.parentElement?.localName)) continue;
    const id = borrowedId(el);
    el.removeAttribute(BORROWED_ID);
    if (named.has(id)) el.setAttribute('id', id);
    else {
      el.removeAttribute('id');
      if (el.localName === 'span' && el.attributes.length === 0) el.replaceWith(...el.childNodes);
    }
  }
}

/** The first of what an element holds, past white space and comments; null when it holds nothing else. */
export const firstIn = (element: Element): ChildNode | null =>
  [...element.childNodes].find(
    (node) =>
      node.nodeType === globalThis.Node.ELEMENT_NODE ||
      (node.nodeType === globalThis.Node.TEXT_NODE && /[^ \t\n\f\r]/.test(node.textContent ?? '')),
  ) ?? null;

/** The speaker's own picture in a speech bubble: the one it opens with, itself its first content. */
export function faceFirstIn(bubble: Element): Element | null {
  const first = firstIn(bubble) as Element | null;
  return first !== null && ROUND_PICTURE_TAGS.has(first.localName) ? first : null;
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
 * picture they open with goes in a span where the speaker has none, or it would be read as the speaker's. Nor an id no
 * margin note names, but for those the format wants.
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
    const picture = words.previousSibling === null ? faceFirstIn(words) : null;
    if (picture !== null) {
      const span = inert.createElement('span');
      picture.replaceWith(span);
      span.append(picture);
    }
    words.replaceWith(...words.childNodes);
  }
  const notes = content.querySelectorAll(`${NOTE_TAG}[${NOTE_FOR_ATTRIBUTE}]`);
  writeIds(content, new Set([...notes].map((note) => note.getAttribute(NOTE_FOR_ATTRIBUTE) ?? '')));
  return `<astl-doc${attributes(doc.attrs.attributes)}>${rules}${toHtml(content)}</astl-doc>`;
}
