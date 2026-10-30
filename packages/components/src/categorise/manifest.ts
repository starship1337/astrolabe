import type { ComponentManifest } from '@astrolabe/core';

/**
 * A sorting task: the student puts every card into one of the groups (animals into birds, fish and mammals).
 * Each card belongs to exactly one group and grades one `choice` slot whose answer is the group's opaque id. Cards
 * are shown in a keyed shuffled order; students move them with the keyboard, by dragging, or by tapping a card and
 * then a group.
 */
export const categoriseManifest: ComponentManifest = {
  tag: 'astl-categorise',
  version: 1,
  display: 'block',
  graded: true,
  attributes: [],
  children: [
    /** The task. */
    { tag: 'astl-prompt', visibility: 'public', content: 'inline', min: 0, max: 1, attributes: [] },
    /**
     * A group cards are sorted into: `id` is local to the task, the content is its name. `palette` (1 to 8) names its
     * slot of the group palette; the others take the next free slot in order. A card takes its group's colour only
     * once it is placed there.
     */
    {
      tag: 'astl-category',
      visibility: 'public',
      content: 'inline',
      min: 2,
      max: 6,
      attributes: [
        { name: 'id', type: 'id', visibility: 'public', required: true },
        { name: 'palette', type: 'integer', min: 1, max: 8, visibility: 'public' },
      ],
    },
    /** A card to sort: `category` (private) is the id of the one group it belongs to. It may show a picture. */
    {
      tag: 'astl-card',
      visibility: 'public',
      content: 'inline',
      min: 2,
      max: 24,
      attributes: [
        { name: 'id', type: 'id', visibility: 'public', required: true },
        { name: 'category', type: 'string', visibility: 'private', required: true },
      ],
    },
  ],
  scoring: { default: 'per-card', modes: { all: 'all-correct', 'per-card': 'proportional' } },
  variants: null,
  slotKinds: ['choice'],
  issues: [
    'CATEGORISE_CATEGORY_EMPTY',
    'CATEGORISE_CATEGORY_DUPLICATE',
    'CATEGORISE_CATEGORY_UNUSED',
    'CATEGORISE_CARD_CATEGORY_UNKNOWN',
    'CATEGORISE_CARD_EMPTY',
    'CATEGORISE_CARD_ALT_EMPTY',
    'CATEGORISE_CARD_DUPLICATE',
    'CATEGORISE_CARD_AMBIGUOUS',
    'CATEGORISE_CARD_LINK',
    'CATEGORISE_PROMPT_EMPTY',
  ],
  messages: 'astl.categorise',
  a11y: {
    pattern:
      'group of toggle buttons with keyboard pick and place: Space or Enter picks a card, the arrow keys choose a group, Enter puts the card there, Escape cancels; or drag (with touch after a long press), or tap a card and then "Put here" in a group',
    keys: ['Tab', 'Space', 'Enter', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Escape'],
  },
  cssParts: ['categorise', 'prompt', 'unsorted', 'group', 'label', 'card', 'drop', 'verdict', 'solution'],
};
