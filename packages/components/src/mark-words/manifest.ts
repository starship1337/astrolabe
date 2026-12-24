import type { ComponentManifest } from '@astl/core';

/**
 * A passage of rich text in which the student selects words, or letters and parts inside words: highlights them, or
 * crosses them out (the `strike` variant, e.g. "cross out the odd word"). What can be selected are inline
 * `<astl-mark-word>` children in the text; one `flag` slot per word. With two to four `<astl-mark-category>` children
 * (nouns in blue, verbs in pink) the student picks a colour, then the words that belong to it; one `mark` slot per word.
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
     * A kind of word to mark in its own colour, after the prompt: `id` is local to the passage, the content is its
     * name. Two to four of them, or none (a word is then selected or not). `palette` (1 to 8) names its slot of the
     * group palette; the others take the next free slot in order. Each has its own style of line too (single, double,
     * dotted, wavy), so colour is never the only cue.
     */
    {
      tag: 'astl-mark-category',
      visibility: 'public',
      content: 'inline',
      min: 0,
      max: 4,
      attributes: [
        { name: 'id', type: 'id', visibility: 'public', required: true },
        { name: 'palette', type: 'integer', min: 1, max: 8, visibility: 'public' },
      ],
      place: 'lead',
    },
    /**
     * A word the student can select: `id` is local to the passage, `correct` (private) marks the words to select, or in
     * a passage with categories `category` (private) names the one the word belongs to; the others are distractors. It
     * may be a letter or a part of a word: the word around it then stays whole, without boxes. At most 100, so the
     * passage stays one exercise.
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
        { name: 'category', type: 'string', visibility: 'private' },
      ],
    },
  ],
  scoring: { default: 'all', modes: { all: 'all-correct', 'per-word': 'proportional' } },
  /** `highlight`: a selected word gets a highlighter fill. `strike`: it is crossed out and muted. */
  variants: { default: 'highlight', values: ['highlight', 'strike'] },
  slotKinds: ['flag', 'mark'],
  issues: [
    'MARK_WORDS_WORD_EMPTY',
    'MARK_WORDS_WORD_LINK',
    'MARK_WORDS_CORRECT_MISSING',
    'MARK_WORDS_ALL_CORRECT',
    'MARK_WORDS_CATEGORY_SINGLE',
    'MARK_WORDS_CATEGORY_EMPTY',
    'MARK_WORDS_CATEGORY_DUPLICATE',
    'MARK_WORDS_CATEGORY_LINK',
    'MARK_WORDS_CATEGORY_UNKNOWN',
    'MARK_WORDS_CATEGORY_MISSING',
    'MARK_WORDS_CATEGORY_NONE',
    'MARK_WORDS_CATEGORY_UNUSED',
  ],
  messages: 'astl.mark-words',
  a11y: {
    pattern:
      'a group of checkboxes, named by the hint, under the prompt, with one tab stop (roving): Tab enters at the word used last, ArrowLeft and ArrowRight move along the words in reading order, Home and End go to the first and the last, Space or Enter selects a word or undoes it; a letter or a part of a word is described by the whole word; with categories, a radio group of their colours before the text (the arrow keys choose one): Space or Enter marks a word in the chosen colour, says which, and the same colour again takes the mark off',
    keys: ['Tab', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End', 'Space', 'Enter'],
  },
  cssParts: ['prompt', 'mark-words', 'hint', 'categories', 'category', 'word', 'verdict', 'solution'],
};
