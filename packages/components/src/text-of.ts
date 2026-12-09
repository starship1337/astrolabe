/**
 * What an item, an option or a card says, for the names and announcements an element writes itself: its text, each
 * formula by its line of text (the `aria-label` the player gives every formula: a formula's own text reads 14 for one
 * quarter) and, with `pictures`, each picture by its alt text, as a screen reader reads it. White space collapsed.
 */
export function textOf(el: Element | null | undefined, pictures = false): string {
  if (el === null || el === undefined) return '';
  const plain = el.querySelector(pictures ? 'math, img' : 'math') === null;
  const copy = plain ? el : (el.cloneNode(true) as Element);
  if (!plain) {
    for (const formula of copy.querySelectorAll('math'))
      formula.replaceWith(` ${formula.getAttribute('aria-label') ?? formula.textContent ?? ''} `);
    if (pictures) for (const img of copy.querySelectorAll('img')) img.replaceWith(` ${img.alt} `);
  }
  return (copy.textContent ?? '').replace(/\s+/gu, ' ').trim();
}
