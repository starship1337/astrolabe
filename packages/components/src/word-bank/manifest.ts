import type { ComponentManifest } from '@astl/core';

/**
 * The words that gaps in the text take (`<astl-drop bank>`), distractors included. Ungraded: no slots, locked with the
 * exercise; a bank alone is "no interactions". The view shows the words in a keyed order that is never the source
 * order (authors often write them in the order of the gaps). Without `reuse`, a word fills one gap at a time: placing
 * it again moves it. Several banks may share a document; each gap takes words from its own.
 */
export const wordBankManifest: ComponentManifest = {
  tag: 'astl-word-bank',
  version: 1,
  display: 'block',
  graded: false,
  attributes: [
    /** One word can fill several gaps. */
    { name: 'reuse', type: 'boolean', visibility: 'public', default: false },
  ],
  children: [
    /**
     * One word: `id` is local to the bank (gaps name it), `distractor` (private) tags a word no gap expects, for
     * authors only. At most 30, so the bank stays easy to scan.
     */
    {
      tag: 'astl-word',
      visibility: 'public',
      content: 'inline',
      min: 1,
      max: 30,
      attributes: [
        { name: 'id', type: 'id', visibility: 'public', required: true },
        { name: 'distractor', type: 'boolean', visibility: 'private', default: false },
      ],
    },
  ],
  scoring: null,
  variants: null,
  slotKinds: [],
  servesQuestions: true,
  issues: ['WORD_BANK_WORD_EMPTY', 'WORD_BANK_WORD_DUPLICATE', 'WORD_BANK_WORD_LINK'],
  messages: 'astl.word-bank',
  a11y: {
    pattern:
      'group of toggle buttons with pick and place: Space or Enter picks a word; then Tab to a gap and press Enter, or choose a gap with the arrow keys and press Enter; Escape cancels; or drag the word onto a gap, or tap it and then the gap',
    keys: [
      'Tab',
      'Space',
      'Enter',
      'ArrowUp',
      'ArrowDown',
      'ArrowLeft',
      'ArrowRight',
      'Home',
      'End',
      'Escape',
    ],
  },
  cssParts: ['word-bank', 'label', 'hint', 'word'],
};
