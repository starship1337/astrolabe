import type {
  CompileContext,
  ComponentDefinition,
  ElementNode,
  SlotSpec,
  ValidateContext,
} from '@astrolabe/core';
import { kit } from '@astrolabe/engine';
import { dropManifest } from './manifest.js';
import { dropMessages } from './messages.js';

/** The word bank a drop takes words from, and its words (by tag: the two folders never import each other). */
const BANK = 'astl-word-bank';
const WORD = 'astl-word';

const attr = (el: ElementNode, name: string): string => kit.stringAttr(el, name) ?? '';

function validate(el: ElementNode, ctx: ValidateContext): void {
  const id = attr(el, 'id');
  const bank = attr(el, 'bank');
  const answer = attr(el, 'answer');
  const found = ctx.find(bank);
  if (found?.tag !== BANK) {
    ctx.report('DROP_BANK_UNKNOWN', { id, bank });
    return;
  }
  const word = kit.children(found, WORD).find((w) => attr(w, 'id') === answer);
  if (word === undefined) ctx.report('DROP_ANSWER_UNKNOWN', { id, bank, answer });
  else if (kit.boolAttr(word, 'distractor')) {
    const text = kit.text(word).replace(/\s+/gu, ' ').trim() || answer;
    ctx.report('DROP_ANSWER_DISTRACTOR', { id, bank, word: text }, { severity: 'warning' });
  }
}

/** One choice slot (the element id), keyed by the opaque id the bank's view gives the correct word. */
function slots(el: ElementNode, ctx: CompileContext): readonly SlotSpec[] {
  return [
    {
      id: ctx.opaque(),
      kind: 'choice',
      key: { correct: ctx.opaqueOf(attr(el, 'bank'), attr(el, 'answer')) },
    },
  ];
}

/** The generic public view, with the bank's opaque id: the player finds the bank by it. */
function toView(el: ElementNode, ctx: CompileContext): ElementNode {
  const view = kit.publicView(el, dropManifest, ctx);
  return { ...view, attrs: { ...view.attrs, bank: ctx.opaqueOf(attr(el, 'bank')) } };
}

export const dropDefinition: ComponentDefinition = {
  manifest: dropManifest,
  messages: dropMessages,
  validate,
  slots,
  toView,
};
