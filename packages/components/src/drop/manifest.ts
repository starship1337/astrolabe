import type { ComponentManifest } from '@astrolabe/core';

/**
 * A gap in running text that takes a word from a word bank (`<astl-word-bank>`) on the same page: `answer` (private)
 * is the id of the correct word, `bank` the id of the bank (opaque in the view). One `choice` slot, answered with the
 * opaque id of the word the student put there. Gaps of every kind share one reading-order numbering.
 */
export const dropManifest: ComponentManifest = {
  tag: 'astl-drop',
  version: 1,
  display: 'inline',
  graded: true,
  attributes: [
    /** The id of the correct word in the bank. */
    { name: 'answer', type: 'string', visibility: 'private', required: true },
    /** The id of the word bank, on the same page, the gap takes its words from; the view carries its opaque id. */
    { name: 'bank', type: 'string', visibility: 'public', required: true },
  ],
  children: [],
  scoring: { default: 'all', modes: { all: 'all-correct' } },
  variants: null,
  slotKinds: ['choice'],
  issues: ['DROP_BANK_UNKNOWN', 'DROP_ANSWER_UNKNOWN', 'DROP_ANSWER_DISTRACTOR'],
  messages: 'astl.drop',
  a11y: {
    pattern:
      'button: Enter or Space puts the picked word here; with no word picked it takes its word out (back in the bank, picked to move it), or, empty, waits for a word: the arrow keys choose one and Enter puts it here; Escape cancels',
    keys: [
      'Tab',
      'Enter',
      'Space',
      'ArrowUp',
      'ArrowDown',
      'ArrowLeft',
      'ArrowRight',
      'Home',
      'End',
      'Escape',
    ],
  },
  cssParts: ['drop', 'word', 'verdict', 'solution'],
};
