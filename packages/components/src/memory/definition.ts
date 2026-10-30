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
import { memoryManifest } from './manifest.js';
import { memoryMessages } from './messages.js';

/** Permutation salt of the cards: `slots` and `toView` must use the same one to agree on the order. */
const SHUFFLE = 'cards';
const A = 'astl-card-a';
const B = 'astl-card-b';

const localId = (card: ElementNode): string => kit.stringAttr(card, 'id') ?? '';
const pairOf = (card: ElementNode): string => kit.stringAttr(card, 'pair') ?? '';
const isCard = (node: Node): node is ElementNode => isElement(node, A) || isElement(node, B);
/** What a face says: its text and the alt text of its pictures (a screen reader reads both). */
const words = (nodes: readonly Node[]): string =>
  nodes
    .map((n) =>
      n.type === 'text' ? n.value : n.tag === 'img' ? ` ${n.attrs.alt ?? ''} ` : words(n.children),
    )
    .join('');
const label = (card: ElementNode): string => words(card.children).replace(/\s+/gu, ' ').trim();
const hasLink = (node: ElementNode): boolean =>
  node.children.some((n) => isElement(n) && (n.tag === 'a' || hasLink(n)));

/** Every card, both sets together, in one keyed order that is never the authored one (often written pair by pair). */
function viewOrder<T>(cards: readonly T[], ctx: CompileContext): T[] {
  return ctx.permute(cards, { salt: SHUFFLE, avoidOriginal: true });
}

/** The engine has checked the manifest: 2 to 15 cards in each set, each with an `id`, and a `pair` on set B cards. */
function validate(el: ElementNode, ctx: ValidateContext): void {
  const id = kit.stringAttr(el, 'id') ?? '';
  const comparable = (text: string) => normalise(text, ctx.profile, ctx.lang);
  const named = (card: ElementNode) => label(card) || localId(card);

  // Faces seen so far, per set: the same face twice in one set cannot be told apart, in both sets it is a pair.
  const faces = new Map([
    [A, new Set<string>()],
    [B, new Set<string>()],
  ]);
  for (const card of el.children.filter(isCard)) {
    const text = label(card);
    // A card is a button: a link inside one is nested interactive content.
    if (hasLink(card)) ctx.report('MEMORY_CARD_LINK', { id, card: named(card) }, { child: card });
    if (text === '') {
      ctx.report('MEMORY_CARD_EMPTY', { id, card: localId(card) }, { child: card });
      continue;
    }
    const seen = faces.get(card.tag) as Set<string>;
    if (seen.has(comparable(text))) ctx.report('MEMORY_CARD_DUPLICATE', { id, text }, { child: card });
    seen.add(comparable(text));
  }

  const lefts = new Map(kit.children(el, A).map((card) => [localId(card), card]));
  const taken = new Set<string>();
  for (const card of kit.children(el, B)) {
    const pair = pairOf(card);
    const left = lefts.get(pair);
    if (left === undefined)
      ctx.report('MEMORY_PAIR_UNKNOWN', { id, card: named(card), pair }, { child: card });
    else if (taken.has(pair)) ctx.report('MEMORY_PAIR_TAKEN', { id, card: named(left) }, { child: card });
    taken.add(pair);
  }
  for (const [pair, card] of lefts) {
    if (!taken.has(pair)) ctx.report('MEMORY_PAIR_MISSING', { id, card: named(card) }, { child: card });
  }

  for (const prompt of kit.children(el, 'astl-prompt')) {
    if (kit.text(prompt).trim() === '') {
      ctx.report('MEMORY_PROMPT_EMPTY', { id }, { severity: 'warning', child: prompt });
    }
  }
}

/** One `choice` slot per set A card, in view order; the answer is the opaque id of its set B card. */
function slots(el: ElementNode, ctx: CompileContext): readonly SlotSpec[] {
  const partner = new Map(kit.children(el, B).map((card) => [pairOf(card), localId(card)]));
  return viewOrder(el.children.filter(isCard), ctx)
    .filter((card) => card.tag === A)
    .map((card) => ({
      id: ctx.opaque(localId(card)),
      kind: 'choice',
      key: { correct: ctx.opaque(partner.get(localId(card)) as string) },
    }));
}

/** The public view: the prompt, then every card in view order, without `pair`. */
function toView(el: ElementNode, ctx: CompileContext): ElementNode {
  const view = kit.publicView(el, memoryManifest, ctx);
  return {
    ...view,
    children: [
      ...view.children.filter((n) => isElement(n, 'astl-prompt')),
      ...viewOrder(view.children.filter(isCard), ctx),
    ],
  };
}

export const memoryDefinition: ComponentDefinition = {
  manifest: memoryManifest,
  messages: memoryMessages,
  validate,
  slots,
  toView,
};
