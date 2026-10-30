import type { ComponentManifest } from '@astrolabe/core';

/**
 * A choice inside running text: the student picks one of the options ("The otter is a [mammal|fish|bird].").
 * One `choice` slot, answered with the opaque id of the picked option. Variants: `dropdown` (a native select),
 * `search` (a combobox that keeps the options containing what the student types, ignoring case and diacritics in the
 * content language, so "zolw" finds "żółw"; typing an option in full picks it) and `buttons` (every option a button in
 * the text, "Click the right word"); all grade the same.
 */
export const selectManifest: ComponentManifest = {
  tag: 'astl-select',
  version: 1,
  display: 'inline',
  graded: true,
  attributes: [
    /** Options are permuted at compile time (keyed) and, with a policy seed, again per attempt. */
    { name: 'shuffle', type: 'boolean', default: false, visibility: 'public' },
  ],
  children: [
    /**
     * One option, plain text (it is shown inside a control): `id` is local to the select, `correct` (private) marks
     * the one right answer.
     */
    {
      tag: 'astl-option',
      visibility: 'public',
      content: 'text',
      min: 2,
      max: 50,
      attributes: [
        { name: 'id', type: 'id', visibility: 'public', required: true },
        { name: 'correct', type: 'boolean', default: false, visibility: 'private' },
      ],
    },
  ],
  scoring: { default: 'all', modes: { all: 'all-correct' } },
  variants: { default: 'dropdown', values: ['dropdown', 'search', 'buttons'] },
  slotKinds: ['choice'],
  issues: ['SELECT_CORRECT_MISSING', 'SELECT_MANY_CORRECT', 'SELECT_OPTION_EMPTY', 'SELECT_OPTION_DUPLICATE'],
  messages: 'astl.select',
  a11y: {
    pattern:
      'native select (dropdown) | combobox with a listbox popup and list autocomplete (search) | radio group of native radios with one tab stop (buttons)',
    keys: [
      'Tab',
      'ArrowDown',
      'ArrowUp',
      'ArrowLeft',
      'ArrowRight',
      'Alt+ArrowDown',
      'Alt+ArrowUp',
      'Home',
      'End',
      'Space',
      'Enter',
      'Escape',
    ],
  },
  cssParts: ['select', 'control', 'listbox', 'option', 'separator', 'verdict', 'solution'],
};
