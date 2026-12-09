import type { ComponentManifest } from '@astl/core';

/**
 * Statements the student marks true or false, each with its own pair of radio buttons, numbered when there are several.
 * Every statement grades one `choice` slot answered `true` or `false`, so an unanswered statement stays unanswered,
 * never false. The buttons say "True" and "False" in the UI language, or what the author names them ("Tak" / "Nie").
 */
export const trueFalseManifest: ComponentManifest = {
  tag: 'astl-true-false',
  version: 1,
  display: 'block',
  graded: true,
  attributes: [
    /** The author's name for the button that answers "true" ("Yes"), in the content language; both or neither. */
    { name: 'true-label', type: 'string', visibility: 'public' },
    /** The author's name for the button that answers "false" ("No"). */
    { name: 'false-label', type: 'string', visibility: 'public' },
  ],
  children: [
    /** The instruction above the statements. */
    { tag: 'astl-prompt', visibility: 'public', content: 'inline', min: 0, max: 1, attributes: [] },
    /**
     * One statement: `id` is local to the block, `answer` (private) says whether the statement is true. At most 12, so
     * a block stays readable on a phone; split longer lists into several blocks.
     */
    {
      tag: 'astl-statement',
      visibility: 'public',
      content: 'inline',
      min: 1,
      max: 12,
      attributes: [
        { name: 'id', type: 'id', visibility: 'public', required: true },
        { name: 'answer', type: 'enum', values: ['true', 'false'], visibility: 'private', required: true },
      ],
    },
  ],
  scoring: { default: 'all', modes: { all: 'all-correct', 'per-statement': 'proportional' } },
  /**
   * `list`: each statement in a box with its pair of buttons. `table`: the statements in the rows of a table with one
   * column per answer, headed by the buttons' names ("P" and "F", or the UI's "True" and "False"); each row is a radio
   * group named by its statement, and on a phone the two columns stay beside the statements.
   */
  variants: { default: 'list', values: ['list', 'table'] },
  slotKinds: ['choice'],
  issues: [
    'TRUE_FALSE_STATEMENT_EMPTY',
    'TRUE_FALSE_STATEMENT_DUPLICATE',
    'TRUE_FALSE_LABEL_ALONE',
    'TRUE_FALSE_LABEL_EMPTY',
    'TRUE_FALSE_LABEL_TOO_LONG',
    'TRUE_FALSE_LABEL_SAME',
  ],
  messages: 'astl.true-false',
  a11y: {
    pattern: 'one radio group per statement, named by its number and the statement',
    keys: ['Tab', 'ArrowDown', 'ArrowUp', 'ArrowRight', 'ArrowLeft', 'Space'],
  },
  cssParts: ['true-false', 'prompt', 'head', 'statement', 'option', 'control', 'verdict', 'solution'],
};
