import type { ComponentManifest } from '@astl/core';

/** A gap in running text: the student types a word, a number, a fraction or a formula. */
export const gapManifest: ComponentManifest = {
  tag: 'astl-gap',
  version: 1,
  display: 'inline',
  graded: true,
  attributes: [
    /**
     * The expected answer, shown as the solution. Numbers use `.` or the content language's decimal comma. Fractions:
     * `3/8`, a mixed number `1 1/2`. Formulas: the notation students type (`x^2+1`, `3/4`, `√2`) or LaTeX of its
     * subset (`\frac{3}{4}`); chemistry: mhchem's notation (`2H2 + O2 -> 2H2O`, with or without `\ce{}`). Required but
     * in an example and a scratch field (GAP_ANSWER_MISSING).
     */
    { name: 'answer', type: 'string', visibility: 'private' },
    /**
     * A worked example: the text the gap shows as answered already, read-only, in handwriting. It has no slot and no
     * score, so it needs no `answer` (with one, GAP_EXAMPLE_WITH_ANSWER warns and the example wins).
     */
    { name: 'example', type: 'string', visibility: 'public' },
    /**
     * A scratch field: the student's own working, such as the carry of a written multiplication above its digits. It
     * takes no answer (GAP_SCRATCH_WITH_ANSWER), gets no verdict, no points, no Check and no help, and never counts as
     * unanswered; what the student writes is kept with the answers. `width` sets its length (one box or character by
     * default); with `variant="boxes"` it is that many boxes.
     */
    { name: 'scratch', type: 'boolean', default: false, visibility: 'public', ungraded: true },
    /**
     * `number`: a number in the content language's notation, compared within `tolerance`. `fraction`: a numerator over
     * a denominator; any equal fraction counts unless `exact`. `math`: a formula, typed as on a calculator (`3/4` is a
     * stacked fraction, `x^2` a power, `*` the multiplication dot) with a live preview and a palette of signs; compared
     * in one normal form (spaces, braces and the spelling of a sign do not count, the order of terms does).
     * `chemistry`: a formula or an equation in mhchem's notation (`2H2 + O2 -> 2H2O`). The value of `math` and
     * `chemistry` is LaTeX (`\frac{3}{4}`, `\ce{...}`).
     */
    {
      name: 'type',
      type: 'enum',
      values: ['text', 'number', 'fraction', 'math', 'chemistry'],
      default: 'text',
      visibility: 'public',
    },
    /** Fraction gaps: only the same numbers count (6/16 is not 3/8). */
    { name: 'exact', type: 'boolean', default: false, visibility: 'private' },
    /** Fraction gaps: a box for the whole part, for mixed numbers (`1 1/2`). */
    { name: 'mixed', type: 'boolean', default: false, visibility: 'public' },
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
   * `boxes`: one box per character, a gap between the boxes of two words; the answer is still one text. In a table's
   * cell the boxes keep together at their smallest, and the verdict goes under them where the column has no room for
   * it. Fraction and formula gaps draw their own fields and take no variant (GAP_VARIANT_IGNORED).
   */
  variants: { default: 'inline', values: ['inline', 'resizable', 'boxes'] },
  slotKinds: ['text', 'number', 'fraction', 'math', 'open'],
  issues: [
    'GAP_ANSWER_MISSING',
    'GAP_ANSWER_TOO_LONG',
    'GAP_NUMBER_INVALID',
    'GAP_FRACTION_INVALID',
    'GAP_FRACTION_MIXED',
    'GAP_FORMULA_INVALID',
    'GAP_FORMULA_UNSUPPORTED',
    'GAP_VARIANT_IGNORED',
    'GAP_ALT_EMPTY',
    'GAP_ALT_DUPLICATE',
    'GAP_TOLERANCE_TEXT',
    'GAP_BOXES_MISFIT',
    'GAP_EXAMPLE_WITH_ANSWER',
    'GAP_SCRATCH_WITH_ANSWER',
  ],
  messages: 'astl.gap',
  a11y: { pattern: 'textbox', keys: ['Tab'] },
  /**
   * `boxes` and each `box`: `variant="boxes"` only. `fraction` (the group), `numerator`, `denominator` and `whole`
   * (inputs) and `bar`: fraction gaps. `formula` (the drawn formula in the field), `panel`, `preview`, `tabs` (each a
   * `tab`) and `palette` (the signs of the tab shown, each a `key`): formula gaps.
   */
  cssParts: [
    'gap',
    'input',
    'verdict',
    'solution',
    'boxes',
    'box',
    'example',
    'fraction',
    'numerator',
    'denominator',
    'whole',
    'bar',
    'formula',
    'panel',
    'preview',
    'tabs',
    'tab',
    'palette',
    'key',
  ],
};
