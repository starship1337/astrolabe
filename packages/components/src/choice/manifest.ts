import type { ComponentManifest } from '@astl/core';

/**
 * A closed question: one answer (radio buttons) or several (`multiple`, checkboxes).
 * Single choice grades one `choice` slot; multiple choice grades one `flag` slot per option. With `opinion` no option
 * is correct: the student's choice is kept as open slots (one, or one per option with `multiple`), with no verdict and
 * no points.
 */
export const choiceManifest: ComponentManifest = {
  tag: 'astl-choice',
  version: 1,
  display: 'block',
  graded: true,
  attributes: [
    /** Several options may be correct: checkboxes instead of radio buttons, one flag slot per option. */
    { name: 'multiple', type: 'boolean', default: false, visibility: 'public' },
    /** Options are permuted at compile time (keyed) and, with a policy seed, again per attempt. */
    { name: 'shuffle', type: 'boolean', default: false, visibility: 'public' },
    /**
     * A question with no correct answer (how a picture makes you feel, how you rate your own work): no option may be
     * `correct` (CHOICE_OPINION_CORRECT). The choice is kept with the answers and gets no verdict, no points, no Check of
     * its own and no help.
     */
    { name: 'opinion', type: 'boolean', default: false, visibility: 'public', ungraded: true },
  ],
  children: [
    /** The question. */
    { tag: 'astl-prompt', visibility: 'public', content: 'inline', min: 0, max: 1, attributes: [] },
    /** One answer: `id` is local to the question, `correct` (private) marks the right ones. */
    {
      tag: 'astl-option',
      visibility: 'public',
      content: 'inline',
      min: 2,
      max: 12,
      attributes: [
        { name: 'id', type: 'id', visibility: 'public', required: true },
        { name: 'correct', type: 'boolean', default: false, visibility: 'private' },
      ],
    },
  ],
  scoring: { default: 'all', modes: { all: 'all-correct', 'per-option': 'proportional' } },
  /**
   * `list`: one option per row. `cards`: the options as a grid of cards, as many columns as fit. `row`: the options side
   * by side in one row, each after its letter (A, B, C...), wrapping on a narrow screen. `grid`: the options lettered in
   * two columns, A and B on the left, C and D on the right, in one column on a narrow screen. Letters are round for one
   * answer and square for several, filled when picked.
   */
  variants: { default: 'list', values: ['list', 'cards', 'row', 'grid'] },
  slotKinds: ['choice', 'flag', 'open'],
  issues: [
    'CHOICE_CORRECT_MISSING',
    'CHOICE_SINGLE_MANY_CORRECT',
    'CHOICE_ALL_CORRECT',
    'CHOICE_OPINION_CORRECT',
    'CHOICE_OPTION_EMPTY',
    'CHOICE_OPTION_ALT_EMPTY',
    'CHOICE_OPTION_DUPLICATE',
    'CHOICE_PROMPT_EMPTY',
  ],
  messages: 'astl.choice',
  a11y: { pattern: 'radiogroup | group of checkboxes', keys: ['Tab', 'ArrowUp', 'ArrowDown', 'Space'] },
  cssParts: ['choice', 'prompt', 'option', 'control', 'letter', 'verdict', 'solution'],
};
