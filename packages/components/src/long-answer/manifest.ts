import type { ComponentManifest } from '@astl/core';

/**
 * A question the student answers in their own words, for the teacher: one `open` slot, stored with the attempt and
 * never graded (at most 2000 characters). The box is a native text area labelled by the prompt, with a character
 * counter.
 */
export const longAnswerManifest: ComponentManifest = {
  tag: 'astl-long-answer',
  version: 1,
  display: 'block',
  graded: false,
  attributes: [
    /** Height of the box in lines; one line makes a single-line answer. `lines` takes its place when set. */
    { name: 'rows', type: 'integer', min: 1, max: 20, default: 5, visibility: 'public' },
    /** How many lines the box shows, ruled with `paper`: its height, which grows by whole lines with the answer. */
    { name: 'lines', type: 'integer', min: 1, max: 20, visibility: 'public' },
    /**
     * The look of the box: `plain` (none), `lines` (ruled), `squares` (squared paper) or `dots` (dotted lines). The text
     * sits on the lines: its line height is their spacing, on screen and in print.
     */
    {
      name: 'paper',
      type: 'enum',
      values: ['plain', 'lines', 'squares', 'dots'],
      default: 'plain',
      visibility: 'public',
    },
    /** Fewest characters asked for: the student sees how many more to write. Nothing blocks a shorter answer. */
    { name: 'minlength', type: 'integer', min: 0, max: 2000, visibility: 'public' },
    /** Most characters the box takes (2000 without it). */
    { name: 'maxlength', type: 'integer', min: 1, max: 2000, visibility: 'public' },
    /** A hint shown in the empty box, such as how to start. */
    { name: 'placeholder', type: 'string', visibility: 'public' },
    /** A worked example: the text the box shows as written already, read-only, in handwriting; nothing is stored. */
    { name: 'example', type: 'string', visibility: 'public' },
  ],
  children: [
    /** The question: the label of the box. Required (LONG_ANSWER_PROMPT_MISSING); the spec is the shared prompt's. */
    { tag: 'astl-prompt', visibility: 'public', content: 'inline', min: 0, max: 1, attributes: [] },
  ],
  scoring: null,
  variants: null,
  slotKinds: ['open'],
  issues: ['LONG_ANSWER_PROMPT_MISSING', 'LONG_ANSWER_LIMITS'],
  messages: 'astl.long-answer',
  a11y: {
    pattern: 'multi-line textbox labelled by the prompt and described by its character counter',
    keys: ['Tab'],
  },
  cssParts: ['long-answer', 'prompt', 'input', 'counter', 'hint', 'example'],
};
