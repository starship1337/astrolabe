import type { ComponentManifest } from '@astrolabe/core';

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
    /** Height of the box in lines; one line makes a single-line answer. */
    { name: 'rows', type: 'integer', min: 1, max: 20, default: 5, visibility: 'public' },
    /** Fewest characters asked for: the student sees how many more to write. Nothing blocks a shorter answer. */
    { name: 'minlength', type: 'integer', min: 0, max: 2000, visibility: 'public' },
    /** Most characters the box takes (2000 without it). */
    { name: 'maxlength', type: 'integer', min: 1, max: 2000, visibility: 'public' },
    /** A hint shown in the empty box, such as how to start. */
    { name: 'placeholder', type: 'string', visibility: 'public' },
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
  cssParts: ['long-answer', 'prompt', 'input', 'counter', 'hint'],
};
