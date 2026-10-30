import type { ComponentDefinition, ElementNode, Node, SlotSpec } from '@astrolabe/core';
import { kit } from '@astrolabe/engine';
import { markWordsManifest } from './manifest.js';
import { markWordsMessages } from './messages.js';

const WORD = 'astl-mark-word';

const wordsOf = (el: ElementNode): ElementNode[] => kit.descendants(el, WORD);
const hasLink = (nodes: readonly Node[]): boolean =>
  nodes.some((n) => n.type === 'element' && (n.tag === 'a' || hasLink(n.children)));

export const markWordsDefinition: ComponentDefinition = {
  manifest: markWordsManifest,
  messages: markWordsMessages,
  validate(el, ctx) {
    const id = kit.stringAttr(el, 'id') ?? '';
    const words = wordsOf(el);
    for (const word of words) {
      const params = { id, word: kit.stringAttr(word, 'id') ?? '' };
      if (kit.text(word).trim() === '') ctx.report('MARK_WORDS_WORD_EMPTY', params, { child: word });
      // A word is a control: a link inside it would be a second one.
      if (hasLink(word.children)) ctx.report('MARK_WORDS_WORD_LINK', params, { child: word });
    }
    const correct = words.filter((w) => kit.boolAttr(w, 'correct')).length;
    if (correct === 0) ctx.report('MARK_WORDS_CORRECT_MISSING', { id });
    else if (correct === words.length) ctx.report('MARK_WORDS_ALL_CORRECT', { id }, { severity: 'warning' });
  },
  slots: (el, ctx): SlotSpec[] =>
    wordsOf(el).map((word) => ({
      id: ctx.opaque(kit.stringAttr(word, 'id') ?? ''),
      kind: 'flag',
      key: { correct: kit.boolAttr(word, 'correct') },
    })),
  toView: (el, ctx) => kit.publicView(el, markWordsManifest, ctx),
};
