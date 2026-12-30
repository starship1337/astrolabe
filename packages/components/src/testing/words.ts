/** Whether text goes to the next line between its words, and has the room it needs, for browser tests. Test-only. */

/** The words that take two lines, though nothing in them allows it, as a hyphen does. */
export function brokenWords(root: ParentNode & Node): string[] {
  const broken: string[] = [];
  const range = document.createRange();
  const texts = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  while (texts.nextNode()) {
    const node = texts.currentNode as Text;
    for (const word of node.data.matchAll(/[^\s-]+/g)) {
      range.setStart(node, word.index);
      range.setEnd(node, word.index + word[0].length);
      const lines = [...range.getClientRects()].filter((r) => r.width > 0).map((r) => Math.round(r.top));
      if (new Set(lines).size > 1) broken.push(word[0]);
    }
  }
  return broken;
}

/**
 * How far `el` reaches out of the room that the element around it at `selector` has inside its padding, in pixels: on a
 * phone with other letters, which are wider, it reaches out of that element too.
 */
export function outOf(el: Element, selector: string): number {
  const place = el.closest(selector) as Element;
  const style = getComputedStyle(place);
  const [at, box] = [place.getBoundingClientRect(), el.getBoundingClientRect()];
  const room = {
    left: at.left + Number.parseFloat(style.borderLeftWidth) + Number.parseFloat(style.paddingLeft),
    right: at.right - Number.parseFloat(style.borderRightWidth) - Number.parseFloat(style.paddingRight),
  };
  return Math.round(Math.max(room.left - box.left, box.right - room.right));
}
