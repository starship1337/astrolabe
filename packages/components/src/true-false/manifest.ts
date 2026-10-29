import type { ComponentManifest } from '@astrolabe/core';

/**
 * Statements the student marks true or false, each with its own pair of radio buttons. Every statement grades one
 * `choice` slot answered `true` or `false`, so an unanswered statement stays unanswered, never false.
 */
export const trueFalseManifest: ComponentManifest = {
  tag: 'astl-true-false',
  version: 1,
  display: 'block',
  graded: true,
  attributes: [],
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
  variants: null,
  slotKinds: ['choice'],
  issues: ['TRUE_FALSE_STATEMENT_EMPTY', 'TRUE_FALSE_STATEMENT_DUPLICATE'],
  messages: 'astl.true-false',
  a11y: {
    pattern: 'one radio group per statement, named by the statement',
    keys: ['Tab', 'ArrowDown', 'ArrowUp', 'ArrowRight', 'ArrowLeft', 'Space'],
  },
  cssParts: ['true-false', 'prompt', 'statement', 'option', 'control', 'verdict', 'solution'],
};
