import type { ComponentManifest } from '@astrolabe/core';

/**
 * A drop-down choice inside running text: the student picks one of the options ("The otter is a [mammal|fish|bird].").
 * One `choice` slot, answered with the opaque id of the picked option. Variants: `dropdown` (a native select) and
 * `search` (a combobox that keeps the options containing what the student types, ignoring case and diacritics in the
 * content language, so "zolw" finds "żółw"; typing an option in full picks it); both grade the same.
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
  variants: { default: 'dropdown', values: ['dropdown', 'search'] },
  slotKinds: ['choice'],
  issues: ['SELECT_CORRECT_MISSING', 'SELECT_MANY_CORRECT', 'SELECT_OPTION_EMPTY', 'SELECT_OPTION_DUPLICATE'],
  messages: 'astl.select',
  a11y: {
    pattern: 'native select (dropdown) | combobox with a listbox popup and list autocomplete (search)',
    keys: ['Tab', 'ArrowDown', 'ArrowUp', 'Alt+ArrowDown', 'Alt+ArrowUp', 'Home', 'End', 'Enter', 'Escape'],
  },
  cssParts: ['select', 'control', 'listbox', 'option', 'verdict', 'solution'],
};
