import type { ComponentManifest } from '@astrolabe/core';

/**
 * Cards to learn from, one at a time: the student turns a card over to see its back and moves between cards. Nothing
 * is graded and nothing is stored: no slots, nothing added to the maximum score.
 */
export const flashCardsManifest: ComponentManifest = {
  tag: 'astl-flash-cards',
  version: 1,
  display: 'block',
  graded: false,
  attributes: [],
  children: [
    /** The front of a card: text, a picture, or both. The n-th front and the n-th back make card n. */
    { tag: 'astl-front', visibility: 'public', content: 'inline', min: 1, max: 50, attributes: [] },
    /** The back of a card: text. Usually written right after its front. */
    { tag: 'astl-back', visibility: 'public', content: 'text', min: 1, max: 50, attributes: [] },
  ],
  scoring: null,
  variants: null,
  slotKinds: [],
  issues: [
    'FLASH_CARDS_UNPAIRED',
    'FLASH_CARDS_FRONT_EMPTY',
    'FLASH_CARDS_FRONT_LINK',
    'FLASH_CARDS_BACK_EMPTY',
  ],
  messages: 'astl.flash-cards',
  a11y: {
    pattern:
      'one card at a time: a button named by its position, side and text turns it over; previous and next buttons, or the arrow keys, move between cards',
    keys: ['Tab', 'Enter', 'Space', 'ArrowLeft', 'ArrowRight'],
  },
  cssParts: ['flash-cards', 'card', 'side', 'nav', 'previous', 'next'],
};
