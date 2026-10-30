import type { ComponentManifest } from '@astrolabe/core';

/**
 * Word search: the student finds hidden words in a grid of letters by marking each word's first and last letter.
 * Each word grades one `text` slot whose answer is that span (`r2c3-r2c5`, rows and columns from 1); the reversed
 * span counts too. The compiler generates the grid from the source alone, so the view holds the letters but never
 * where the words are.
 */
export const wordSearchManifest: ComponentManifest = {
  tag: 'astl-word-search',
  version: 1,
  display: 'block',
  graded: true,
  attributes: [
    /** Rows and columns of the grid; absent = automatic (room for the longest word and twice the letters). */
    { name: 'size', type: 'integer', visibility: 'private', min: 5, max: 20 },
    /**
     * The directions words may run in, one boolean each. None written = `right`, `down` and `down-right`; written
     * ones replace that default.
     */
    { name: 'right', type: 'boolean', visibility: 'private' },
    { name: 'down', type: 'boolean', visibility: 'private' },
    { name: 'down-right', type: 'boolean', visibility: 'private' },
    { name: 'left', type: 'boolean', visibility: 'private' },
    { name: 'up', type: 'boolean', visibility: 'private' },
    { name: 'up-left', type: 'boolean', visibility: 'private' },
    { name: 'down-left', type: 'boolean', visibility: 'private' },
    { name: 'up-right', type: 'boolean', visibility: 'private' },
    /** The letters, row by row, rows separated by a space. */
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
      tag: 'astl-word',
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
    'WORD_SEARCH_PROMPT_EMPTY',
  ],
  messages: 'astl.word-search',
  a11y: {
    pattern:
      'grid with one tab stop: the arrow keys move between letters, Enter or Space marks the first and then the last letter of a word, Escape cancels; or drag across a word, or tap its first and last letter. Then a list of the words: a found word is a button that releases it; a clue is a toggle button, pressed before marking its word',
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
