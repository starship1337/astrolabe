import type { ComponentManifest } from '@astl/core';

/**
 * Word search: the student finds hidden words in a grid of letters, or in one line of them (`layout="line"`), by
 * marking each word's first and last letter. Each word grades one `text` slot whose answer is that span (`r2c3-r2c5`,
 * rows and columns from 1; a line is one row: `r1c12-r1c17`); the reversed span counts too. The compiler generates
 * the letters from the source alone, so the view holds them but never where the words are.
 */
export const wordSearchManifest: ComponentManifest = {
  tag: 'astl-word-search',
  version: 1,
  display: 'block',
  graded: true,
  attributes: [
    /**
     * `grid`: a square of letters. `line`: one line of letters, which wraps to the width it has and
     * reads on in the next row; a word may cross the wrap. No variant: where a word is, its answer, differs.
     */
    { name: 'layout', type: 'enum', visibility: 'public', values: ['grid', 'line'], default: 'grid' },
    /**
     * Rows and columns of the grid; absent = automatic (room for the longest word and twice the letters). A line has
     * `length` instead.
     */
    { name: 'size', type: 'integer', visibility: 'private', min: 5, max: 20 },
    /**
     * Letters of a line (`layout="line"`); absent = automatic (twice the letters of the words). The words fit in it
     * when it has at least their letters.
     */
    { name: 'length', type: 'integer', visibility: 'private', min: 10, max: 200 },
    /**
     * The directions words may run in, one boolean each. None written = `right`, `down` and `down-right`; written
     * ones replace that default. In a line only `right` (alone, the default) and `left` count.
     */
    { name: 'right', type: 'boolean', visibility: 'private' },
    { name: 'down', type: 'boolean', visibility: 'private' },
    { name: 'down-right', type: 'boolean', visibility: 'private' },
    { name: 'left', type: 'boolean', visibility: 'private' },
    { name: 'up', type: 'boolean', visibility: 'private' },
    { name: 'up-left', type: 'boolean', visibility: 'private' },
    { name: 'down-left', type: 'boolean', visibility: 'private' },
    { name: 'up-right', type: 'boolean', visibility: 'private' },
    /** The letters, row by row, rows separated by a space; a line is one row. */
    { name: 'grid', type: 'string', visibility: 'derived' },
  ],
  children: [
    /** The task. */
    { tag: 'astl-prompt', visibility: 'public', content: 'inline', min: 0, max: 1, attributes: [] },
    /**
     * A word to find, in the list's order. Its content is what the list shows: the word itself, or a clue when the
     * private `word` holds the hidden word (then the view marks the entry `clue`). 2 to 20 letters, letters only; the
     * view shows a listed word in capitals, as the grid writes it.
     */
    {
      tag: 'astl-search-word',
      visibility: 'public',
      content: 'inline',
      min: 1,
      max: 20,
      attributes: [
        { name: 'id', type: 'id', visibility: 'public', required: true },
        { name: 'word', type: 'string', visibility: 'private' },
        { name: 'clue', type: 'boolean', visibility: 'derived' },
      ],
    },
  ],
  scoring: { default: 'per-word', modes: { 'per-word': 'proportional', all: 'all-correct' } },
  variants: null,
  slotKinds: ['text'],
  issues: [
    'WORD_SEARCH_WORD_EMPTY',
    'WORD_SEARCH_WORD_LETTERS',
    'WORD_SEARCH_WORD_LENGTH',
    'WORD_SEARCH_WORD_DUPLICATE',
    'WORD_SEARCH_WORD_INSIDE',
    'WORD_SEARCH_CLUE_EMPTY',
    'WORD_SEARCH_LINK',
    'WORD_SEARCH_NO_FIT',
    'WORD_SEARCH_LINE_NO_FIT',
    'WORD_SEARCH_PROMPT_EMPTY',
  ],
  messages: 'astl.word-search',
  a11y: {
    pattern:
      'grid with one tab stop: Enter or Space on the first and the last letter (or a drag, or two taps), Escape cancels; a list of buttons, clues as toggle buttons',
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
      'Enter',
      'Space',
      'Escape',
    ],
  },
  cssParts: [
    'word-search',
    'prompt',
    'grid',
    'cell',
    'line',
    'words',
    'word',
    'status',
    'verdict',
    'solution',
  ],
};
