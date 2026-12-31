/** The line of text a field stands in, as its element measures it: the block that gives it, and that block's changes. */

/** The nearest block around an element, across shadow roots: the box whose width its line takes. */
export function blockOf(element: Element): Element | null {
  let node: Element = element;
  for (;;) {
    const parent: Element | null = node.parentElement ?? ((node.getRootNode() as ShadowRoot).host || null);
    if (parent === null) return null;
    const display = getComputedStyle(parent).display;
    if (display !== 'inline' && display !== 'contents') return parent;
    node = parent;
  }
}

/** Whether a block is as wide as its content, unless it has a width: a box in a line of text (a speech bubble) or a float. */
export const isFitted = (block: CSSStyleDeclaration): boolean =>
  block.display === 'inline-block' || block.float !== 'none';

/**
 * Calls `fit` when the line of `element`, or one of `parts` of it, takes another size; null where nothing can tell. A
 * frame later: a fit changes the block's height, which a fit inside the observer's callback would report again.
 */
export function followLine(
  element: Element,
  parts: Iterable<Element>,
  fit: () => void,
): ResizeObserver | null {
  if (typeof ResizeObserver !== 'function') return null;
  const observer = new ResizeObserver(() => requestAnimationFrame(fit));
  // With the block around one that is as wide as its content: that one may stay as wide while its line gets wider.
  for (let block = blockOf(element); block !== null; ) {
    observer.observe(block);
    block = isFitted(getComputedStyle(block)) ? blockOf(block) : null;
  }
  for (const part of parts) observer.observe(part);
  return observer;
}
