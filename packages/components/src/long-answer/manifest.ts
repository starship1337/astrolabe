import type { ComponentManifest } from '@astl/core';

/**
 * A question the student answers in their own words, for the teacher: one slot, stored with the attempt and never
 * graded. The box is a native text area labelled by the prompt, with a character counter (an `open` slot, at most 2000
 * characters). With `tools` it is an editor: bold text, lists, formulas in a sentence or line under line, and drawings
 * between the paragraphs, on the page and over the whole window (a `writing` slot, at most 20,000 characters without the
 * drawings, see `@astl/core/writing`).
 */
export const longAnswerManifest: ComponentManifest = {
  tag: 'astl-long-answer',
  version: 1,
  display: 'block',
  graded: false,
  attributes: [
    /**
     * What the student writes the answer with: `format` (bold, italic and underlined text, lists), `formula` (formulas,
     * calculations and chemistry: in a sentence, or a line each, as in a solution step by step), `draw` (a sheet of
     * squared paper between two paragraphs, for a figure, a graph or a sketch). Without it the answer is plain text.
     */
    { name: 'tools', type: 'tokens', values: ['format', 'formula', 'draw'], visibility: 'public' },
    /** Height of the box in lines; one line makes a single-line answer. `lines` takes its place when set. */
    { name: 'rows', type: 'integer', min: 1, max: 20, default: 5, visibility: 'public' },
    /** How many lines the box shows, ruled with `paper`: its height, which grows by whole lines with the answer. */
    { name: 'lines', type: 'integer', min: 1, max: 20, visibility: 'public' },
    /**
     * The look of the box: `plain` (none), `lines` (ruled), `squares` (squared paper) or `dots` (dotted lines). The text
     * sits on the lines: its line height is their spacing, on screen and in print. For plain text only.
     */
    {
      name: 'paper',
      type: 'enum',
      values: ['plain', 'lines', 'squares', 'dots'],
      default: 'plain',
      visibility: 'public',
    },
    /** Fewest words asked for: the student sees how many are still to be written. Nothing blocks a shorter answer. */
    { name: 'minwords', type: 'integer', min: 1, max: 2000, visibility: 'public' },
    /** The same in characters. For plain text only. */
    { name: 'minlength', type: 'integer', min: 0, max: 2000, visibility: 'public' },
    /** Most characters the box takes (2000 without it). For plain text only. */
    { name: 'maxlength', type: 'integer', min: 1, max: 2000, visibility: 'public' },
    /** A hint shown in the empty box, such as how to start. */
    { name: 'placeholder', type: 'string', visibility: 'public' },
    /**
     * A worked example: the text the box shows as written already, read-only, in handwriting; nothing is stored. With
     * `tools` it is written as such an answer is: `**bold**`, `$x^2$`, lines that begin with `* `.
     */
    { name: 'example', type: 'string', visibility: 'public' },
  ],
  children: [
    /** The question: the label of the box. Required (LONG_ANSWER_PROMPT_MISSING); the spec is the shared prompt's. */
    { tag: 'astl-prompt', visibility: 'public', content: 'inline', min: 0, max: 1, attributes: [] },
  ],
  scoring: null,
  variants: null,
  slotKinds: ['open', 'writing'],
  issues: ['LONG_ANSWER_PROMPT_MISSING', 'LONG_ANSWER_LIMITS', 'LONG_ANSWER_WORDS', 'LONG_ANSWER_PLAIN_ONLY'],
  messages: 'astl.long-answer',
  a11y: {
    pattern:
      'multi-line textbox labelled by the prompt and described by its counter; with tools under a toolbar of buttons, with a field under the text for the formula that is open, and the whole window is a modal dialog; a drawing in the text is an image that says how much is on it, and opens as a drawing board between the lines',
    keys: ['Tab', 'ArrowLeft', 'ArrowRight', 'Enter', 'Delete', 'Escape'],
  },
  cssParts: ['long-answer', 'prompt', 'input', 'counter', 'hint', 'example'],
};
