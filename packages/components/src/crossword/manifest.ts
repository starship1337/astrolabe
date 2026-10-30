import type { ComponentManifest } from '@astrolabe/core';

/**
 * Crossword: the author places every word (its first square and its direction); the open squares are the squares of
 * the words, numbered where words start, in reading order. Each open square grades one `letter` slot (local id
 * `<row>-<column>`). Scoring `word` makes each word a group of its own (right when all its letters are), `letter`
 * grades each letter, `whole` the grid at once. The view says where the words are, never their letters.
 */
export const crosswordManifest: ComponentManifest = {
  tag: 'astl-crossword',
  version: 1,
  display: 'block',
  graded: true,
  attributes: [
    { name: 'rows', type: 'integer', visibility: 'public', required: true, min: 2, max: 30 },
    { name: 'columns', type: 'integer', visibility: 'public', required: true, min: 2, max: 30 },
    /** The slot ids of the open squares in reading order, space separated. */
    { name: 'cells', type: 'string', visibility: 'derived' },
  ],
  children: [
    /** The task. */
    { tag: 'astl-prompt', visibility: 'public', content: 'inline', min: 0, max: 1, attributes: [] },
    /**
     * A word, its content the clue: `answer` (private) its letters, spaces dropped, in capitals of the content
     * language; `row` and `column` (from 0) its first square; `direction` across or down. The view gives each word its
     * clue `number` and `length` and lists the words across, then down, by number.
     */
    {
      tag: 'astl-crossword-word',
      visibility: 'public',
      content: 'inline',
      min: 1,
      max: null,
      attributes: [
        { name: 'id', type: 'id', visibility: 'public', required: true },
        { name: 'answer', type: 'string', visibility: 'private', required: true },
        { name: 'row', type: 'integer', visibility: 'public', required: true, min: 0, max: 29 },
        { name: 'column', type: 'integer', visibility: 'public', required: true, min: 0, max: 29 },
        { name: 'direction', type: 'enum', visibility: 'public', required: true, values: ['across', 'down'] },
        { name: 'number', type: 'integer', visibility: 'derived' },
        { name: 'length', type: 'integer', visibility: 'derived' },
      ],
    },
  ],
  scoring: { default: 'word', modes: { word: 'all-correct', letter: 'per-slot', whole: 'all-correct' } },
  variants: null,
  slotKinds: ['letter'],
  issues: [
    'CROSSWORD_ANSWER_LETTERS',
    'CROSSWORD_ANSWER_SHORT',
    'CROSSWORD_OUTSIDE',
    'CROSSWORD_OVERLAP',
    'CROSSWORD_CROSSING',
    'CROSSWORD_CLUE_EMPTY',
    'CROSSWORD_CLUE_LINK',
    'CROSSWORD_PROMPT_EMPTY',
  ],
  messages: 'astl.crossword',
  a11y: {
    pattern:
      'a group of text fields, one per square: a letter fills the square and moves along the word; the arrow keys move to the nearest square, the first press turning to the other direction where two words cross; Space turns; Tab or Enter goes to the next clue, Shift back, and Tab leaves the grid after the last clue; Backspace clears the square or the one before; the clue list is one more tab stop: the arrow keys move, Enter goes to the word',
    keys: [
      'Tab',
      'Enter',
      'Space',
      'Backspace',
      'ArrowUp',
      'ArrowDown',
      'ArrowLeft',
      'ArrowRight',
      'Home',
      'End',
    ],
  },
  cssParts: [
    'crossword',
    'prompt',
    'current',
    'grid',
    'cell',
    'number',
    'clues',
    'clue',
    'verdict',
    'solution',
  ],
};
