import type { ComponentManifest } from '@astl/core';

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
     * One item, written in its correct place: the source order is the answer. `id` is local to the element. Text,
     * pictures or both; a picture alone is named by its alt text. At least 3 items: the view never shows the source
     * order, so 2 would always need the same swap. Up to 20: enough for a long sentence or timeline, still workable on
     * a phone and with the keyboard.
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
  /**
   * How the student orders the items; the answer and its grading are the same in every variant. `vertical`: a list
   * whose items they move (steps, dates). `horizontal`: a row that wraps, in reading order (words of a sentence).
   * `numbers`: the items stay where they are and the student types a number in the box beside each (paragraphs of a
   * text, pictures). `chain`: a row of boxes joined by arrows, filled from the items under it (a food chain, the
   * letters of a word).
   */
  variants: { default: 'vertical', values: ['vertical', 'horizontal', 'numbers', 'chain'] },
  slotKinds: ['number'],
  issues: ['ORDER_ITEM_EMPTY', 'ORDER_ITEM_ALT_EMPTY', 'ORDER_ITEM_DUPLICATE', 'ORDER_ITEM_LINK'],
  messages: 'astl.order',
  a11y: {
    pattern:
      'list and row: buttons with a roving tab stop; pick up, move and drop (keyboard, tap tap or drag) | numbers: a text field per item, named by the item | chain: a button per box and per item: Space or Enter picks an item, the arrow keys choose a box and Enter puts it there; Enter on a filled box sends its item back, on an empty one waits for an item the arrow keys choose; Escape cancels; or a drag, or a tap on an item and then on a box',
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
  cssParts: ['order', 'prompt', 'list', 'item', 'box', 'arrow', 'bank', 'note', 'verdict', 'solution'],
};
