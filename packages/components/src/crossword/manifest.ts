import type { ComponentManifest } from '@astl/core';

/**
 * Crossword: the author places every word (its first square and its direction), or, in `layout="rows"`, writes one word
 * a row and marks a letter of each (`key`), and the engine shifts the rows so those letters stand in one column. The
 * open squares are the squares of the words, numbered where words start, in reading order. Each open square grades one
 * `letter` slot (local id `<row>-<column>`). The key letters, read top to bottom (rows) or in reading order (grid),
 * spell the crossword's keyword: `keyword="auto"` shows them in a row of their own under the grid as they are typed,
 * `keyword="type"` gives that row boxes the student fills (slots `30-<n>`, a row past the grid). Scoring `word` makes
 * each word a group of its own (right when all its letters are, not answered while a square of it is empty), and the
 * keyword one more (local id `30-keyword`); `letter` grades each letter, `whole` the grid at once. The view says where
 * the words are, never their letters.
 */
export const crosswordManifest: ComponentManifest = {
  tag: 'astl-crossword',
  version: 1,
  display: 'block',
  graded: true,
  attributes: [
    /**
     * `grid` (the default): each word has its `row`, `column` and `direction`, and the grid its `rows` and `columns`.
     * `rows`: one word a row, across, in source order, each with a `key`; the engine places them, so they need none of
     * those attributes (the view has them), and a row number stands before each row.
     */
    { name: 'layout', type: 'enum', visibility: 'public', values: ['grid', 'rows'] },
    /** The grid's size, 2 to 30 rows and columns: required in the grid layout (CROSSWORD_SIZE_MISSING). */
    { name: 'rows', type: 'integer', visibility: 'public', min: 2, max: 30 },
    { name: 'columns', type: 'integer', visibility: 'public', min: 2, max: 30 },
    /**
     * The keyword's row under the grid, spelt by the key letters (at least two, CROSSWORD_KEYWORD_KEYS): `none` (the
     * default), `auto` (it fills itself as the key squares are typed, graded with them) or `type` (the student writes
     * it in boxes of its own, a letter slot each).
     */
    { name: 'keyword', type: 'enum', visibility: 'public', values: ['none', 'auto', 'type'] },
    /**
     * The word the key letters must spell, to catch a key on the wrong letter (CROSSWORD_KEYWORD_MISMATCH): optional;
     * it never reaches the view.
     */
    { name: 'keyword-answer', type: 'string', visibility: 'private' },
    /** The slot ids of the open squares in reading order, space separated. */
    { name: 'cells', type: 'string', visibility: 'derived' },
    /** The slot ids of the keyword's boxes (`keyword="type"`), in order, space separated. */
    { name: 'keyword-cells', type: 'string', visibility: 'derived' },
    /** The id of the keyword's group (scoring `word`), for its verdict. */
    { name: 'keyword-group', type: 'string', visibility: 'derived' },
  ],
  children: [
    /** The task. */
    { tag: 'astl-prompt', visibility: 'public', content: 'inline', min: 0, max: 1, attributes: [] },
    /**
     * A word, its content the clue: `answer` (private) its letters, spaces dropped, in capitals of the content
     * language; `row` and `column` (from 0) its first square and `direction` across or down, all three required in the
     * grid layout (CROSSWORD_PLACE_MISSING) and placed by the engine in rows; `key` the position (from 1) of its letter
     * in the keyword, required in rows (CROSSWORD_KEY_MISSING), within the word (CROSSWORD_KEY_OUTSIDE). The view
     * gives each word its clue `number` and `length` and lists the words across, then down, by number.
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
        { name: 'row', type: 'integer', visibility: 'public', min: 0, max: 29 },
        { name: 'column', type: 'integer', visibility: 'public', min: 0, max: 29 },
        { name: 'direction', type: 'enum', visibility: 'public', values: ['across', 'down'] },
        { name: 'key', type: 'integer', visibility: 'public', min: 1, max: 30 },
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
    'CROSSWORD_SIZE_MISSING',
    'CROSSWORD_PLACE_MISSING',
    'CROSSWORD_KEY_MISSING',
    'CROSSWORD_KEY_OUTSIDE',
    'CROSSWORD_ROWS_WIDE',
    'CROSSWORD_KEYWORD_KEYS',
    'CROSSWORD_KEYWORD_MISMATCH',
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
    'row-number',
    'keyword',
    'keyword-box',
  ],
};
