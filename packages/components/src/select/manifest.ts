import type { ComponentManifest } from '@astl/core';

/**
 * A choice inside running text: the student picks one of the options ("The otter is a [mammal|fish|bird].").
 * One `choice` slot, answered with the opaque id of the picked option. Variants: `dropdown` (a list in the
 * components' style that opens under the field; typing jumps to the option that starts with the typed text, ignoring
 * case and diacritics; `native` shows the browser's own select instead), `search` (a combobox that keeps the options
 * containing what the student types, ignoring case and diacritics in the content language, so "zolw" finds "żółw";
 * typing an option in full picks it), `buttons` (every option a button in the text, "Click the right word") and
 * `slashes` (the options printed in brackets between slashes, "(Mars / Saturn / Venus)": the student circles one); all
 * grade the same. A dropdown's list is as wide as its longest option and its "Choose...", but with short options only
 * (three letters at most: a letter or two, yes or no) it shows a short sign for "Choose..." (part `placeholder`), so it
 * is as wide as they are; the word stays for screen readers, and a host's CSS keeps it with `--astl-select-choose: full`.
 */
export const selectManifest: ComponentManifest = {
  tag: 'astl-select',
  version: 1,
  display: 'inline',
  graded: true,
  attributes: [
    /** Options are permuted at compile time (keyed) and, with a policy seed, again per attempt. */
    { name: 'shuffle', type: 'boolean', default: false, visibility: 'public' },
    /**
     * Dropdown only: the browser's own select (its picker on phones, in the system's style) instead of the list in the
     * components' style. Answers, keys and grading stay the same.
     */
    { name: 'native', type: 'boolean', default: false, visibility: 'public' },
    /**
     * A worked example: the id of the option shown as chosen, read-only, in handwriting. It has no slot and no score,
     * so it needs no correct option (with one, SELECT_EXAMPLE_WITH_CORRECT warns and the example wins).
     */
    { name: 'example', type: 'id', visibility: 'public' },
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
  variants: { default: 'dropdown', values: ['dropdown', 'search', 'buttons', 'slashes'] },
  slotKinds: ['choice'],
  issues: [
    'SELECT_CORRECT_MISSING',
    'SELECT_MANY_CORRECT',
    'SELECT_OPTION_EMPTY',
    'SELECT_OPTION_DUPLICATE',
    'SELECT_EXAMPLE_UNKNOWN',
    'SELECT_EXAMPLE_WITH_CORRECT',
  ],
  messages: 'astl.select',
  a11y: {
    pattern:
      'select-only combobox with a listbox popup (dropdown), native select (dropdown with native) | combobox with a listbox popup and list autocomplete (search) | radio group of native radios with one tab stop (buttons, slashes)',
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
      'PageUp',
      'PageDown',
      'Space',
      'Enter',
      'Escape',
    ],
  },
  cssParts: [
    'select',
    'control',
    'listbox',
    'option',
    'option-active',
    'option-picked',
    'separator',
    'placeholder',
    'verdict',
    'solution',
    'example',
  ],
};
