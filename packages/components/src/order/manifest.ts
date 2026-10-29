import type { ComponentManifest } from '@astrolabe/core';

/**
 * Items to put in order: steps of a process, words of a sentence, dates. The source lists the items in the correct
 * order; the view shows them permuted, never in the source order. One `number` slot per item: the answer is the
 * 1-based position the student put the item at; an item scores when it is in its source position.
 */
export const orderManifest: ComponentManifest = {
  tag: 'astl-order',
  version: 1,
  display: 'block',
  graded: true,
  attributes: [],
  children: [
    /** The task. */
    { tag: 'astl-prompt', visibility: 'public', content: 'inline', min: 0, max: 1, attributes: [] },
    /**
     * One item, written in its correct place: the source order is the answer. `id` is local to the element. At least
     * 3 items: the view never shows the source order, so 2 would always need the same swap. Up to 20: enough for a
     * long sentence or timeline, still workable on a phone and with the keyboard.
     */
    {
      tag: 'astl-item',
      visibility: 'public',
      content: 'inline',
      min: 3,
      max: 20,
      attributes: [{ name: 'id', type: 'id', visibility: 'public', required: true }],
    },
  ],
  scoring: { default: 'all', modes: { all: 'all-correct', 'per-position': 'proportional' } },
  /** `vertical`: a list (steps, dates). `horizontal`: a row that wraps, in reading order (words of a sentence). */
  variants: { default: 'vertical', values: ['vertical', 'horizontal'] },
  slotKinds: ['number'],
  issues: ['ORDER_ITEM_EMPTY', 'ORDER_ITEM_DUPLICATE', 'ORDER_ITEM_LINK'],
  messages: 'astl.order',
  a11y: {
    pattern: 'list of buttons with a roving tab stop; pick up, move and drop (keyboard, tap tap or drag)',
    keys: [
      'Tab',
      'ArrowUp',
      'ArrowDown',
      'ArrowLeft',
      'ArrowRight',
      'Home',
      'End',
      'Space',
      'Enter',
      'Escape',
    ],
  },
  cssParts: ['order', 'prompt', 'list', 'item', 'verdict', 'solution'],
};
