import {
  type CompileContext,
  type ComponentDefinition,
  type ElementNode,
  isElement,
  type Node,
  type SlotSpec,
  type ValidateContext,
} from '@astl/core';
import { kit, normalise } from '@astl/engine';
import { orderManifest } from './manifest.js';
import { orderMessages } from './messages.js';

/** Permutation salt: `slots` and `toView` must use the same one to agree on the order the view shows. */
const SHUFFLE = 'items';

function itemId(item: ElementNode): string {
  return kit.stringAttr(item, 'id') ?? '';
}

function hasLink(nodes: readonly Node[]): boolean {
  return nodes.some(
    (n) => isElement(n) && ((n.tag === 'a' && kit.stringAttr(n, 'href') !== null) || hasLink(n.children)),
  );
}

function validate(el: ElementNode, ctx: ValidateContext): void {
  const id = kit.stringAttr(el, 'id') ?? '';
  const seen = new Set<string>();
  for (const item of kit.children(el, 'astl-item')) {
    const text = kit.label(item);
    if (text === '') {
      // A picture alone is named by its alt text: it needs one. Literal codes, for the docs' severity.
      if (kit.hasPicture(item))
        ctx.report('ORDER_ITEM_ALT_EMPTY', { id, item: itemId(item) }, { child: item });
      else ctx.report('ORDER_ITEM_EMPTY', { id, item: itemId(item) }, { child: item });
      continue;
    }
    // Items are pressed (to move them, or to number them): a link inside one would open instead, and nest a control in
    // a control.
    if (hasLink(item.children)) ctx.report('ORDER_ITEM_LINK', { id, item: itemId(item) }, { child: item });
    // Compared like typed answers (case, edge punctuation, quotes): items that differ only there look or sound the
    // same to some students, so a swap of the two could not be graded fairly.
    const normal = normalise(text, ctx.profile, ctx.lang);
    if (seen.has(normal)) ctx.report('ORDER_ITEM_DUPLICATE', { id, text }, { child: item });
    seen.add(normal);
  }
}

/** Items in the order the view shows them: never the source order. */
function viewOrder<T>(items: readonly T[], ctx: CompileContext): T[] {
  return ctx.permute(items, { avoidOriginal: true, salt: SHUFFLE });
}

/**
 * One number slot per item, in reading order (the view order): the answer is the 1-based position the student put
 * the item at, the key its place in the source. A slot means "where is this item" whatever the permutation, so
 * answers and grading cases mean the same for every secret and salt.
 */
function slots(el: ElementNode, ctx: CompileContext): readonly SlotSpec[] {
  const items = kit.children(el, 'astl-item');
  return viewOrder(items, ctx).map((item) => ({
    id: ctx.opaque(itemId(item)),
    kind: 'number',
    key: { values: [items.indexOf(item) + 1], tolerance: 0, lang: ctx.lang },
  }));
}

function toView(el: ElementNode, ctx: CompileContext): ElementNode {
  const view = kit.publicView(el, orderManifest, ctx);
  const isItem = (n: Node): boolean => isElement(n, 'astl-item');
  const shown = viewOrder(view.children.filter(isItem), ctx);
  let next = 0;
  return { ...view, children: view.children.map((n) => (isItem(n) ? (shown[next++] ?? n) : n)) };
}

export const orderDefinition: ComponentDefinition = {
  manifest: orderManifest,
  messages: orderMessages,
  validate,
  slots,
  toView,
};
