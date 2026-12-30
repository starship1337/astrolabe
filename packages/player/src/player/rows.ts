/**
 * How the player reads what a checker sends to show under a question (its help, what to compare an open answer with): a
 * response is read as hostile, like a view. Where it goes is `place.ts`'s.
 */
import { inertStyles, PICTURE_TAGS, type UrlPolicy } from '@astl/core';
import { cleanMath } from './math.js';
import { cleanContent, loadPictures } from './view.js';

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
