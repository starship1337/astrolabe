import {
  type CompileContext,
  type ComponentDefinition,
  type ElementNode,
  isElement,
  type SlotSpec,
  type ValidateContext,
} from '@astrolabe/core';
import { kit, normalise } from '@astrolabe/engine';
import { categoriseManifest } from './manifest.js';
import { categoriseMessages } from './messages.js';

/** Permutation salt of the cards: `slots` and `toView` must use the same one to agree on the order. */
const SHUFFLE = 'cards';

const localId = (child: ElementNode): string => kit.stringAttr(child, 'id') ?? '';
const categoryOf = (card: ElementNode): string => kit.stringAttr(card, 'category') ?? '';
const hasLink = (node: ElementNode): boolean =>
  node.children.some((n) => isElement(n) && (n.tag === 'a' || hasLink(n)));

/**
 * Cards in the order the view shows them: keyed and never the source order, which is often grouped by category and
 * would hint at the answer.
 */
function viewOrder<T>(cards: readonly T[], ctx: CompileContext): T[] {
  return ctx.permute(cards, { salt: SHUFFLE, avoidOriginal: true });
}

function validate(el: ElementNode, ctx: ValidateContext): void {
  const id = kit.stringAttr(el, 'id') ?? '';
  const categories = kit.children(el, 'astl-category');
  const known = new Set(categories.map(localId));
  const comparable = (text: string) => normalise(text, ctx.profile, ctx.lang);

  const names = new Set<string>();
  for (const category of categories) {
    const name = kit.label(category);
    if (name === '') {
      ctx.report('CATEGORISE_CATEGORY_EMPTY', { id, category: localId(category) }, { child: category });
      continue;
    }
    if (names.has(comparable(name))) {
      ctx.report('CATEGORISE_CATEGORY_DUPLICATE', { id, text: name }, { child: category });
    }
    names.add(comparable(name));
  }

  const used = new Set<string>();
  /** Card texts seen so far, to the category of the first card with that text. */
  const texts = new Map<string, string>();
  for (const card of kit.children(el, 'astl-card')) {
    const text = kit.label(card);
    const category = categoryOf(card);
    if (known.has(category)) used.add(category);
    else {
      const params = { id, card: text === '' ? localId(card) : text, category };
      ctx.report('CATEGORISE_CARD_CATEGORY_UNKNOWN', params, { child: card });
    }
    // A card is a button: a link inside it is nested interactive content and a click would both follow and pick.
    if (hasLink(card))
      ctx.report('CATEGORISE_CARD_LINK', { id, card: text || localId(card) }, { child: card });
    if (text === '') {
      // A card that shows only a picture is named by its alt text: it needs one. Literal codes, for the docs' severity.
      if (kit.hasPicture(card))
        ctx.report('CATEGORISE_CARD_ALT_EMPTY', { id, card: localId(card) }, { child: card });
      else ctx.report('CATEGORISE_CARD_EMPTY', { id, card: localId(card) }, { child: card });
      continue;
    }
    const first = texts.get(comparable(text));
    if (first === undefined) texts.set(comparable(text), category);
    else if (first === category) {
      ctx.report('CATEGORISE_CARD_DUPLICATE', { id, text }, { severity: 'warning', child: card });
    } else {
      // Students cannot tell the cards apart, so no placement of them can be graded fairly.
      ctx.report('CATEGORISE_CARD_AMBIGUOUS', { id, text }, { child: card });
    }
  }

  // A group without cards is allowed (a distractor), but it is often a typo in a card's category.
  for (const category of categories) {
    if (used.has(localId(category))) continue;
    const name = kit.label(category) || localId(category);
    ctx.report(
      'CATEGORISE_CATEGORY_UNUSED',
      { id, category: name },
      { severity: 'warning', child: category },
    );
  }

  for (const prompt of kit.children(el, 'astl-prompt')) {
    if (kit.text(prompt).trim() === '') {
      ctx.report('CATEGORISE_PROMPT_EMPTY', { id }, { severity: 'warning', child: prompt });
    }
  }
}

/** One `choice` slot per card, in view order; the answer is the opaque id of the card's category. */
function slots(el: ElementNode, ctx: CompileContext): readonly SlotSpec[] {
  return viewOrder(kit.children(el, 'astl-card'), ctx).map((card) => ({
    id: ctx.opaque(localId(card)),
    kind: 'choice',
    key: { correct: ctx.opaque(categoryOf(card)) },
  }));
}

/**
 * The public view: the prompt, the categories in source order, then the cards in view order. The fixed layout keeps
 * the source's grouping out of the view (cards written under their category would show the group sizes).
 */
function toView(el: ElementNode, ctx: CompileContext): ElementNode {
  const view = kit.publicView(el, categoriseManifest, ctx);
  const of = (tag: string) => view.children.filter((n): n is ElementNode => isElement(n, tag));
  return {
    ...view,
    children: [...of('astl-prompt'), ...of('astl-category'), ...viewOrder(of('astl-card'), ctx)],
  };
}

export const categoriseDefinition: ComponentDefinition = {
  manifest: categoriseManifest,
  messages: categoriseMessages,
  validate,
  slots,
  toView,
};
