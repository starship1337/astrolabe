import {
  type CompileContext,
  type ComponentDefinition,
  type ElementNode,
  isElement,
  type Node,
  type SlotSpec,
  type ValidateContext,
} from '@astrolabe/core';
import { kit, normalise } from '@astrolabe/engine';
import { orderManifest } from './manifest.js';
import { orderMessages } from './messages.js';

/** Permutation salt: `slots` and `toView` must use the same one to agree on the order the view shows. */
const SHUFFLE = 'items';

function itemId(item: ElementNode): string {
  return kit.stringAttr(item, 'id') ?? '';
}

/** Text as a student reads it: whitespace runs collapsed. */
function label(item: ElementNode): string {
  return kit.text(item).replace(/\s+/gu, ' ').trim();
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
    const text = label(item);
    if (text === '') {
      ctx.report('ORDER_ITEM_EMPTY', { id, item: itemId(item) }, { child: item });
      continue;
    }
    // Items are moved by tapping them: a link inside one would open instead (and nest a control in a button).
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
 * One choice slot per position, in reading order. Slot ids must be opaque ids of the element, so position k takes the
 * id of the item the view shows at k (the view order is public); its key is the item that belongs there.
 */
function slots(el: ElementNode, ctx: CompileContext): readonly SlotSpec[] {
  const items = kit.children(el, 'astl-item');
  return viewOrder(items, ctx).map((shown, k) => ({
    id: ctx.opaque(itemId(shown)),
    kind: 'choice',
    key: { correct: ctx.opaque(itemId(items[k] as ElementNode)) },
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
