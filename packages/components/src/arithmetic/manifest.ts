import type { ComponentManifest } from '@astl/core';

/**
 * Written calculation: an addition, a subtraction or a multiplication set out in columns on squared paper, the numbers
 * printed and a box for each digit the student writes, from right to left. The author gives the two numbers only: the
 * engine works out the result and lays out its boxes. A multiplication by a number of several digits other than 0 has
 * a row for each partial product (the number times one digit, its last digit under that digit; a digit 0 has no row),
 * then the result. One `number` slot a digit (local id `<row>-<place>`: row 0 the result, 1 and on the partial
 * products from the top; place 0 the ones, 1 the tens). With `carries`, small boxes above the first number take the
 * digits carried or left after borrowing, for the student alone: they are neither graded nor sent. Scoring
 * `per-digit` gives points for each digit, `whole` for the calculation at once. The view says how many digits each row
 * has, never which.
 */
export const arithmeticManifest: ComponentManifest = {
  tag: 'astl-arithmetic',
  version: 1,
  display: 'block',
  graded: true,
  attributes: [
    /** `+`, `-` or `*`. */
    { name: 'op', type: 'enum', visibility: 'public', required: true, values: ['+', '-', '*'] },
    /** The first number, a whole number from 0 to 9999999: in a subtraction the larger one (ARITHMETIC_NEGATIVE). */
    { name: 'a', type: 'integer', visibility: 'public', required: true, min: 0, max: 9_999_999 },
    /** The second number, under the first: a whole number from 0 to 9999999. */
    { name: 'b', type: 'integer', visibility: 'public', required: true, min: 0, max: 9_999_999 },
    /**
     * Small boxes above the first number, over the tens and up (in a subtraction over the ones too, for two digits):
     * what the student carries or borrows, an aid that is not graded.
     */
    { name: 'carries', type: 'boolean', visibility: 'public' },
    /** The rows to fill, top to bottom, each `<place of its last digit>:<digits>` (`0:2 1:2 0:3` for 34 times 12). */
    { name: 'rows', type: 'string', visibility: 'derived' },
    /** The slot ids of the boxes, row by row, left to right, space separated. */
    { name: 'cells', type: 'string', visibility: 'derived' },
  ],
  children: [
    /** The task, where the calculation does not say it by itself: one left out or empty is no fault. */
    { tag: 'astl-prompt', visibility: 'public', content: 'inline', min: 0, max: 1, attributes: [] },
  ],
  scoring: { default: 'per-digit', modes: { 'per-digit': 'proportional', whole: 'all-correct' } },
  variants: null,
  slotKinds: ['number'],
  issues: ['ARITHMETIC_NEGATIVE'],
  messages: 'astl.arithmetic',
  a11y: {
    pattern:
      'a group of text fields, one per digit, named by its row and place, one tab stop that starts at the ones of the first row to fill: a digit fills the box and moves to the one on its left, after the last digit of a row to the ones of the next row; the arrow keys move to the nearest box, Up to the small boxes for carried digits too, and Enter goes to the next row; Backspace clears the box, or the one before',
    keys: ['Tab', 'Enter', 'Backspace', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Home', 'End'],
  },
  cssParts: ['arithmetic', 'prompt', 'grid', 'digit', 'sign', 'rule', 'box', 'carry', 'verdict', 'solution'],
};
