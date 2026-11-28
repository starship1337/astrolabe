import type { ComponentManifest } from '@astl/core';

/**
 * A passage of rich text in which the student selects words: highlights them, or crosses them out (the `strike`
 * variant, e.g. "cross out the odd word"). The words to select are inline `<astl-mark-word>` children in the text; one
 * `flag` slot per word.
 */
export const markWordsManifest: ComponentManifest = {
  tag: 'astl-mark-words',
  version: 1,
  display: 'block',
  graded: true,
  attributes: [],
  content: 'flow',
  children: [
    /** The question, before the passage (optional: a passage may follow an instruction on the page). */
    {
      tag: 'astl-prompt',
      visibility: 'public',
      content: 'inline',
      min: 0,
      max: 1,
      attributes: [],
      place: 'lead',
    },
    /**
     * A word the student can select: `id` is local to the passage, `correct` (private) marks the words to select;
     * the others are distractors. At most 100, so the passage stays one exercise.
     */
    {
      tag: 'astl-mark-word',
      visibility: 'public',
      content: 'inline',
      min: 1,
      max: 100,
      attributes: [
        { name: 'id', type: 'id', visibility: 'public', required: true },
        { name: 'correct', type: 'boolean', default: false, visibility: 'private' },
      ],
    },
  ],
  scoring: { default: 'all', modes: { all: 'all-correct', 'per-word': 'proportional' } },
  /** `highlight`: a selected word gets a highlighter fill. `strike`: it is crossed out and muted. */
  variants: { default: 'highlight', values: ['highlight', 'strike'] },
  slotKinds: ['flag'],
  issues: [
    'MARK_WORDS_WORD_EMPTY',
    'MARK_WORDS_WORD_LINK',
    'MARK_WORDS_CORRECT_MISSING',
    'MARK_WORDS_ALL_CORRECT',
  ],
  messages: 'astl.mark-words',
  a11y: {
    pattern:
      'a group of checkboxes, named by the hint, under the prompt, with one tab stop (roving): Tab enters at the word used last, ArrowLeft and ArrowRight move along the words in reading order, Home and End go to the first and the last, Space or Enter selects a word or undoes it',
    keys: ['Tab', 'ArrowLeft', 'ArrowRight', 'Home', 'End', 'Space', 'Enter'],
  },
  cssParts: ['prompt', 'mark-words', 'hint', 'word', 'verdict', 'solution'],
};
