import type { ComponentManifest } from '@astrolabe/core';

/**
 * Memory: cards lie face down, each in set A or set B; the student turns one card of each set and pairs the two that
 * belong together (an animal and its young). Pairs are checked only with the exercise. Each set A card grades one
 * `choice` slot whose answer is the opaque id of the set B card paired with it. The view shows every card in one
 * keyed shuffle; which cards belong together is never in it.
 */
export const memoryManifest: ComponentManifest = {
  tag: 'astl-memory',
  version: 1,
  display: 'block',
  graded: true,
  attributes: [],
  children: [
    /** The task. */
    { tag: 'astl-prompt', visibility: 'public', content: 'inline', min: 0, max: 1, attributes: [] },
    /**
     * A card of set A, one per pair: its `id` (local to the task) is the pair's id. At most 15 pairs, so the 30 cards
     * still fit a phone.
     */
    {
      tag: 'astl-card-a',
      visibility: 'public',
      content: 'inline',
      min: 2,
      max: 15,
      attributes: [{ name: 'id', type: 'id', visibility: 'public', required: true }],
    },
    /** A card of set B, one per pair: `pair` (private) is the id of the set A card it belongs with. */
    {
      tag: 'astl-card-b',
      visibility: 'public',
      content: 'inline',
      min: 2,
      max: 15,
      attributes: [
        { name: 'id', type: 'id', visibility: 'public', required: true },
        { name: 'pair', type: 'string', visibility: 'private', required: true },
      ],
    },
  ],
  scoring: { default: 'per-pair', modes: { 'per-pair': 'proportional', all: 'all-correct' } },
  variants: null,
  slotKinds: ['choice'],
  issues: [
    'MEMORY_CARD_EMPTY',
    'MEMORY_CARD_DUPLICATE',
    'MEMORY_CARD_LINK',
    'MEMORY_PAIR_UNKNOWN',
    'MEMORY_PAIR_TAKEN',
    'MEMORY_PAIR_MISSING',
    'MEMORY_PROMPT_EMPTY',
  ],
  messages: 'astl.memory',
  a11y: {
    pattern:
      'toggle buttons in a grid with one tab stop: the arrow keys move between the cards (Home and End: the ends of the row, Ctrl+Home and Ctrl+End: the first and the last card, PageUp and PageDown: a few rows), Space or Enter turns a card; with one card of each set face up, "Confirm" pairs them and "Turn back" turns them back; pressing a paired card undoes the pair',
    keys: [
      'Tab',
      'ArrowUp',
      'ArrowDown',
      'ArrowLeft',
      'ArrowRight',
      'Home',
      'End',
      'PageUp',
      'PageDown',
      'Space',
      'Enter',
    ],
  },
  cssParts: ['memory', 'prompt', 'cards', 'card', 'back', 'face', 'number', 'actions', 'verdict', 'solution'],
};
