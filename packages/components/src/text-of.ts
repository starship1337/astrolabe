import { PICTURE_TAGS, PICTURES } from '@astl/core';

/** What a picture or a figure shows, in words; null for anything else. */
export const altOf = (node: Node): string | null =>
  node instanceof Element && PICTURE_TAGS.has(node.localName) ? (node.getAttribute('alt') ?? '') : null;

/** What the pictures and figures in an element show, in words. */
export const picturesOf = (el: Element): string =>
  [...el.querySelectorAll(PICTURES)].map(altOf).join(' ').trim();

/**
 * What an item, an option or a card says, for the names and announcements an element writes itself: its text, each
 * formula by its line of text (the `aria-label` the player gives every formula: a formula's own text reads 14 for one
 * quarter) and, with `pictures`, each picture by its alt text, as a screen reader reads it. White space collapsed.
 */
export function textOf(el: Element | null | undefined, pictures = false): string {
  if (el === null || el === undefined) return '';
  const plain = el.querySelector(pictures ? `math, ${PICTURES}` : 'math') === null;
  const copy = plain ? el : (el.cloneNode(true) as Element);
  if (!plain) {
    for (const formula of copy.querySelectorAll('math'))
      formula.replaceWith(` ${formula.getAttribute('aria-label') ?? formula.textContent ?? ''} `);
    if (pictures)
      for (const picture of copy.querySelectorAll(PICTURES)) picture.replaceWith(` ${altOf(picture)} `);
  }
  return (copy.textContent ?? '').replace(/\s+/gu, ' ').trim();
}
