import type { ComponentManifest } from '@astl/core';

/** A gap in running text: the student types a word or a number. */
export const gapManifest: ComponentManifest = {
  tag: 'astl-gap',
  version: 1,
  display: 'inline',
  graded: true,
  attributes: [
    /**
     * The expected answer, shown as the solution. Numbers use `.` or the content language's decimal comma. Required
     * but in an example (GAP_ANSWER_MISSING).
     */
    { name: 'answer', type: 'string', visibility: 'private' },
    /**
     * A worked example: the text the gap shows as answered already, read-only, in handwriting. It has no slot and no
     * score, so it needs no `answer` (with one, GAP_EXAMPLE_WITH_ANSWER warns and the example wins).
     */
    { name: 'example', type: 'string', visibility: 'public' },
    /** `number`: a number in the content language's notation, compared within `tolerance`. */
    { name: 'type', type: 'enum', values: ['text', 'number'], default: 'text', visibility: 'public' },
    /** `sensitive`: capital letters must match. */
    {
      name: 'case',
      type: 'enum',
      values: ['insensitive', 'sensitive'],
      default: 'insensitive',
      visibility: 'private',
    },
    /** `fold`: diacritics do not matter (ą = a, ł = l). */
    { name: 'marks', type: 'enum', values: ['strict', 'fold'], default: 'strict', visibility: 'private' },
    /** Number gaps: accepted distance from `answer`. */
    { name: 'tolerance', type: 'number', min: 0, visibility: 'private' },
    /** Author override of the input width, in characters; with `variant="boxes"`, the number of boxes. */
    { name: 'width', type: 'integer', min: 1, max: 40, visibility: 'private' },
    /** Input width in characters: `width`, else the longest answer rounded up to 4, 8, 12, 20 or 40. */
    { name: 'size', type: 'integer', min: 1, max: 40, visibility: 'derived' },
    /**
     * `variant="boxes"` only: the boxes in runs, each run's length, separated by spaces (`6 3` for "Wielki Wóz"):
     * `width` boxes in one run, else one box per character of the longest accepted answer, a run per word.
     */
    { name: 'boxes', type: 'string', visibility: 'derived' },
  ],
  children: [
    /** More accepted answers. */
    { tag: 'astl-alt', visibility: 'private', content: 'text', min: 0, max: 20, attributes: [] },
  ],
  scoring: { default: 'all', modes: { all: 'all-correct' } },
  /**
   * `inline`: grows with the answer up to 40 characters. `resizable`: grows up to the whole line, for long answers.
   * `boxes`: one box per character, a gap between the boxes of two words; the answer is still one text.
   */
  variants: { default: 'inline', values: ['inline', 'resizable', 'boxes'] },
  slotKinds: ['text', 'number'],
  issues: [
    'GAP_ANSWER_MISSING',
    'GAP_ANSWER_TOO_LONG',
    'GAP_NUMBER_INVALID',
    'GAP_ALT_EMPTY',
    'GAP_ALT_DUPLICATE',
    'GAP_TOLERANCE_TEXT',
    'GAP_BOXES_MISFIT',
    'GAP_EXAMPLE_WITH_ANSWER',
  ],
  messages: 'astl.gap',
  a11y: { pattern: 'textbox', keys: ['Tab'] },
  /** `boxes` and each `box`: `variant="boxes"` only. */
  cssParts: ['gap', 'input', 'verdict', 'solution', 'boxes', 'box', 'example'],
};
