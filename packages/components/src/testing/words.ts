/** Whether text goes to the next line between its words, for browser tests. Test-only. */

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
