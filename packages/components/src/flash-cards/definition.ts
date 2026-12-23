import type { ComponentDefinition, ElementNode, Node, ValidateContext } from '@astl/core';
import { kit } from '@astl/engine';
import { says } from '../says.js';
import { flashCardsManifest } from './manifest.js';
import { flashCardsMessages } from './messages.js';

const hasLink = (nodes: readonly Node[]): boolean =>
  nodes.some((n) => n.type === 'element' && (n.tag === 'a' || hasLink(n.children)));

function validate(el: ElementNode, ctx: ValidateContext): void {
  const id = kit.stringAttr(el, 'id') ?? '';
  const fronts = kit.children(el, 'astl-front');
  const backs = kit.children(el, 'astl-back');
  if (fronts.length !== backs.length) {
    ctx.report('FLASH_CARDS_UNPAIRED', { id, fronts: fronts.length, backs: backs.length });
  }
  fronts.forEach((front, i) => {
    if (!says(front.children)) ctx.report('FLASH_CARDS_FRONT_EMPTY', { id, card: i + 1 }, { child: front });
    // A card is a button: a link inside it is nested interactive content, and a click would follow it and turn the card.
    if (hasLink(front.children)) ctx.report('FLASH_CARDS_FRONT_LINK', { id, card: i + 1 }, { child: front });
  });
  backs.forEach((back, i) => {
    if (kit.text(back).trim() === '')
      ctx.report('FLASH_CARDS_BACK_EMPTY', { id, card: i + 1 }, { child: back });
  });
}

/** Ungraded and without slots: nothing to answer, nothing secret. The view keeps every card. */
export const flashCardsDefinition: ComponentDefinition = {
  manifest: flashCardsManifest,
  messages: flashCardsMessages,
  validate,
  slots: () => [],
  toView: (el, ctx) => kit.publicView(el, flashCardsManifest, ctx),
};
