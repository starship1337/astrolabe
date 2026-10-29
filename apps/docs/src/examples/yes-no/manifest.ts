import type { ComponentManifest } from '@astrolabe/core';

/** A statement the student answers with yes or no. */
export const yesNoManifest: ComponentManifest = {
  tag: 'acme-yes-no', // your own prefix: `astl-` is reserved for built-ins
  version: 1,
  display: 'block',
  graded: true,
  attributes: [
    { name: 'answer', type: 'enum', values: ['yes', 'no'], visibility: 'private', required: true },
  ],
  children: [
    { tag: 'acme-statement', visibility: 'public', content: 'inline', min: 1, max: 1, attributes: [] },
  ],
  scoring: { default: 'all', modes: { all: 'all-correct' } },
  variants: null,
  slotKinds: ['choice'],
  issues: [],
  messages: 'acme.yes-no',
  a11y: { pattern: 'radiogroup', keys: ['Tab', 'ArrowUp', 'ArrowDown'] },
  cssParts: ['statement', 'option'],
};
