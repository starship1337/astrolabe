/**
 * What the player puts under a question (its help, what to compare an open answer with): where it goes, and how it reads
 * what a checker sends to show there. A checker's response is read as hostile, like a view.
 */
import { inertStyles, PICTURE_TAGS, type UrlPolicy } from '@astl/core';
import { cleanMath } from './math.js';
import { cleanContent, loadPictures } from './view.js';

/**
 * What holds blocks: a page, a column, a frame, a task, a sub-task, a step, what to get ready for steps or a margin
 * note, and the body the player puts a sub-task's content in beside its letter (`markTasks`), where its rows go too, not
 * beside it.
 */
export const holds = (el: Element): boolean =>
  /^astl-(page|column|doc|box|task|subtask|step|materials|note)$/.test(el.localName) ||
  el.classList.contains('astl-subtask-body');

/** Where an element's row goes: after the block of the page (or column, frame, task, step or note) that holds it. */
export function anchorOf(element: Element): Element {
  let anchor = element;
  while (anchor.parentElement !== null && !holds(anchor.parentElement)) anchor = anchor.parentElement;
  return anchor;
}

/**
 * What a floated or placed block writes of its place: its row takes the same, and clears the float. `margin` brings a
 * centring an author wrote as `margin: 0 auto`, which the style keeps as the four sides.
 */
const PLACING = [
  'float',
  'width',
  'inline-size',
  'max-width',
  'max-inline-size',
  'margin',
  'margin-inline',
  'margin-inline-start',
  'margin-inline-end',
];

/** Whether a block floats or is placed (`PLACING`): what goes beside it then stays in its row. */
export function placed(anchor: Element): boolean {
  return anchor instanceof HTMLElement && PLACING.some((name) => anchor.style.getPropertyValue(name) !== '');
}

/** Gives a row the place of the block it follows. */
export function place(box: HTMLElement, anchor: Element): void {
  if (!(anchor instanceof HTMLElement)) return;
  for (const name of PLACING) {
    const value = anchor.style.getPropertyValue(name);
    if (value !== '') box.style.setProperty(name, value);
  }
  const float = anchor.style.getPropertyValue('float');
  if (float !== '' && float !== 'none') box.style.setProperty('clear', float);
}

/** Takes its place from a copy of a block: the copy goes into a row, which has it. */
export function unplace(copy: HTMLElement): void {
  for (const name of PLACING) copy.style.removeProperty(name);
}

/** The entry of a view element or page in what a checker sent by id; undefined for none. */
export const own = <T>(record: Readonly<Record<string, T>> | undefined, id: string): T | undefined =>
  typeof record === 'object' && record !== null && Object.hasOwn(record, id) ? record[id] : undefined;

/**
 * Content from a checker (rich text of format 1) as clean live DOM in a `div`, or in the element `tag` names: cleaned
 * in an inert document like a view's content, without components or other custom elements but pictures, and without
 * styles (the engine writes none into help; a `style` from elsewhere is parsed under its inert name, so a strict CSP
 * reports nothing, and goes).
 */
export function readContent(content: string, urlPolicy: UrlPolicy, tag: 'div' | 'span' = 'div'): HTMLElement {
  const template = document.createElement('template');
  template.innerHTML = inertStyles(content);
  const holder = template.content.ownerDocument.createElement(tag);
  holder.append(template.content);
  cleanContent(holder, { manifests: new Map(), urlPolicy, math: cleanMath }, tag === 'span', false);
  for (const el of Array.from(holder.querySelectorAll('*')))
    if (el.localName.includes('-') && !PICTURE_TAGS.has(el.localName)) el.remove();
  const live = document.importNode(holder, true);
  live.className = 'help-content';
  // A view may have no figure and no music while its help has some.
  void loadPictures(live);
  return live;
}
