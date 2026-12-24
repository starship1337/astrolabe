import type { ComponentManifest } from '@astl/core';

/**
 * Matching: the student gives every row one partner from the columns (cities to countries, words to word classes).
 * Several rows may share a column. Each row grades one `choice` slot whose answer is the opaque id of a column.
 * Variants: `grid` (a table with one radio per row and column) and `lines` (two sides of tiles joined by lines);
 * both grade the same. With `multiple`, a grid of checkboxes: a row may match several columns, or none (which animals
 * live where, which statements are true of each planet), and each cell grades one `flag` slot.
 */
export const matchManifest: ComponentManifest = {
  tag: 'astl-match',
  version: 1,
  display: 'block',
  graded: true,
  attributes: [
    /**
     * A row may match several columns, or none: a checkbox in each cell of the grid instead of a radio. The `column` of
     * a row then lists the ids of all that fit it, with spaces between them (`""`: nothing fits). Not with
     * `variant="lines"`.
     */
    { name: 'multiple', type: 'boolean', default: false, visibility: 'public' },
  ],
  children: [
    /** The task. */
    { tag: 'astl-prompt', visibility: 'public', content: 'inline', min: 0, max: 1, attributes: [] },
    /**
     * A row to match, words or a picture (one alone is named by its `alt`): `id` is local to the task, `column`
     * (private) is the id of its one correct column, or with `multiple` the ids of all of them. The view shows the rows
     * in a keyed shuffle, never in the authored order (pairs written side by side would show the answer). At most 12,
     * so the task stays workable on a phone.
     */
    {
      tag: 'astl-row',
      visibility: 'public',
      content: 'inline',
      min: 1,
      max: 12,
      attributes: [
        { name: 'id', type: 'id', visibility: 'public', required: true },
        { name: 'column', type: 'string', visibility: 'private', required: true },
        /** With `multiple`: the slot ids of the row's cells, in the order of the columns. */
        { name: 'cells', type: 'string', visibility: 'derived' },
      ],
    },
    /**
     * A partner rows are matched to, words or a picture (one alone is named by its `alt`), kept in the authored order.
     * At most 8, so a grid row still fits a phone.
     */
    {
      tag: 'astl-column',
      visibility: 'public',
      content: 'inline',
      min: 2,
      max: 8,
      attributes: [{ name: 'id', type: 'id', visibility: 'public', required: true }],
    },
  ],
  /**
   * `per-row`: the points shared among the rows, each right when all its cells are. `per-cell` (with `multiple`): among
   * the cells, each ticked or left blank rightly. `all`: every row right, or nothing.
   */
  scoring: {
    default: 'per-row',
    modes: { 'per-row': 'proportional', 'per-cell': 'proportional', all: 'all-correct' },
  },
  /**
   * `grid`: a table of radios, or of checkboxes with `multiple` (cards on a phone). `lines`: join each row to its
   * partner with a line (on a phone each side as wide as its names need).
   */
  variants: { default: 'grid', values: ['grid', 'lines'] },
  slotKinds: ['choice', 'flag'],
  issues: [
    'MATCH_ROW_EMPTY',
    'MATCH_ROW_ALT_EMPTY',
    'MATCH_ROW_DUPLICATE',
    'MATCH_ROW_AMBIGUOUS',
    'MATCH_ROW_COLUMN_UNKNOWN',
    'MATCH_ROW_MANY_COLUMNS',
    'MATCH_MULTIPLE_LINES',
    'MATCH_CORRECT_MISSING',
    'MATCH_COLUMN_EMPTY',
    'MATCH_COLUMN_ALT_EMPTY',
    'MATCH_COLUMN_DUPLICATE',
    'MATCH_LINK',
    'MATCH_PROMPT_EMPTY',
  ],
  messages: 'astl.match',
  a11y: {
    pattern:
      'grid: a table whose rows each hold a radio group named by the row, every radio named "row: column" | multiple: a grid with one Tab stop, a checkbox named "row: column" in each cell, the arrow keys move, Space ticks | lines: toggle buttons, press an item and then its partner (or choose it with the arrow keys and press Enter), Delete removes a line, Escape cancels; plus one native select per row in a disclosure',
    keys: [
      'Tab',
      'ArrowUp',
      'ArrowDown',
      'ArrowLeft',
      'ArrowRight',
      'Home',
      'End',
      'Space',
      'Enter',
      'Delete',
      'Backspace',
      'Escape',
    ],
  },
  cssParts: [
    'match',
    'prompt',
    'row',
    'column',
    'option',
    'control',
    'dot',
    'line',
    'fallback',
    'verdict',
    'solution',
  ],
};
