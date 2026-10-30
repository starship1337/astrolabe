import {
  type CompileContext,
  type ComponentDefinition,
  type ElementNode,
  isElement,
  type ValidateContext,
} from '@astrolabe/core';
import { kit, normalise } from '@astrolabe/engine';
import { wordBankManifest } from './manifest.js';
import { wordBankMessages } from './messages.js';

/** Permutation salt of the words. */
const SHUFFLE = 'words';

const localId = (word: ElementNode): string => kit.stringAttr(word, 'id') ?? '';
const label = (word: ElementNode): string => kit.text(word).replace(/\s+/gu, ' ').trim();
const hasLink = (node: ElementNode): boolean =>
  node.children.some((n) => isElement(n) && (n.tag === 'a' || hasLink(n)));

function validate(el: ElementNode, ctx: ValidateContext): void {
  const id = kit.stringAttr(el, 'id') ?? '';
  const seen = new Set<string>();
  for (const word of kit.children(el, 'astl-word')) {
    const text = label(word);
    // A word is a button: a link inside it is nested interactive content, and a click would both follow and pick.
    if (hasLink(word))
      ctx.report('WORD_BANK_WORD_LINK', { id, word: text || localId(word) }, { child: word });
    if (text === '') {
      ctx.report('WORD_BANK_WORD_EMPTY', { id, word: localId(word) }, { child: word });
      continue;
    }
    // Students cannot tell such words apart, so a gap expecting one of them could not be graded fairly.
    const normal = normalise(text, ctx.profile, ctx.lang);
    if (seen.has(normal)) ctx.report('WORD_BANK_WORD_DUPLICATE', { id, text }, { child: word });
    seen.add(normal);
  }
}

/** The public view: the words in a keyed order that is never the source order, often the order of the gaps. */
function toView(el: ElementNode, ctx: CompileContext): ElementNode {
  const view = kit.publicView(el, wordBankManifest, ctx);
  return { ...view, children: ctx.permute(view.children, { salt: SHUFFLE, avoidOriginal: true }) };
}

export const wordBankDefinition: ComponentDefinition = {
  manifest: wordBankManifest,
  messages: wordBankMessages,
  validate,
  slots: () => [],
  toView,
};
