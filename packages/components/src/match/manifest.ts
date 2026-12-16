import type { ComponentManifest } from '@astl/core';

/**
 * Matching: the student gives every row one partner from the columns (cities to countries, words to word classes).
 * Several rows may share a column. Each row grades one `choice` slot whose answer is the opaque id of a column.
 * Variants: `grid` (a table with one radio per row and column) and `lines` (two sides of tiles joined by lines);
 * both grade the same.
 */
export const matchManifest: ComponentManifest = {
  tag: 'astl-match',
  version: 1,
  display: 'block',
  graded: true,
  attributes: [],
  children: [
    /** The task. */
    { tag: 'astl-prompt', visibility: 'public', content: 'inline', min: 0, max: 1, attributes: [] },
    /**
     * A row to match, words or a picture (one alone is named by its `alt`): `id` is local to the task, `column`
     * (private) is the id of its one correct column. The view shows the rows in a keyed shuffle, never in the
     * authored order (pairs written side by side would show the answer). At most 12, so the task stays workable on a
     * phone.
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
  scoring: { default: 'per-row', modes: { 'per-row': 'proportional', all: 'all-correct' } },
  /**
   * `grid`: a table of radios (cards on a phone). `lines`: join each row to its partner with a line (on a phone each
   * side as wide as its names need).
   */
  variants: { default: 'grid', values: ['grid', 'lines'] },
  slotKinds: ['choice'],
  issues: [
    'MATCH_ROW_EMPTY',
    'MATCH_ROW_ALT_EMPTY',
    'MATCH_ROW_DUPLICATE',
    'MATCH_ROW_AMBIGUOUS',
    'MATCH_ROW_COLUMN_UNKNOWN',
    'MATCH_COLUMN_EMPTY',
    'MATCH_COLUMN_ALT_EMPTY',
    'MATCH_COLUMN_DUPLICATE',
    'MATCH_LINK',
    'MATCH_PROMPT_EMPTY',
  ],
  messages: 'astl.match',
  a11y: {
    pattern:
      'grid: a table whose rows each hold a radio group named by the row, every radio named "row: column" | lines: toggle buttons, press an item and then its partner (or choose it with the arrow keys and press Enter), Delete removes a line, Escape cancels; plus one native select per row in a disclosure',
    keys: [
      'Tab',
      'ArrowUp',
      'ArrowDown',
      'ArrowLeft',
      'ArrowRight',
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
