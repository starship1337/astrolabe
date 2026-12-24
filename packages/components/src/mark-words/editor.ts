import type { EditorDescriptor } from '@astl/core';
import { markWordsManifest } from './manifest.js';
import { markWordsMessages } from './messages.js';

const WORD = 'astl-mark-word';
const COLOUR = 'astl-mark-category';

const word = (id: string, key: string, correct = false) =>
  `<${WORD} id="${id}"${correct ? ' correct' : ''}>{{t:template.${key}}}</${WORD}>`;
/** One line of four words of the odd-word starter, the `odd`-th of them correct. */
const line = (row: string, odd: number) =>
  `<p>${[1, 2, 3, 4].map((n) => word(`${row}${n}`, `odd.${row}${n}`, n === odd)).join(' ')}</p>`;
/** A three-letter word of the letters starter, each letter to select, the vowel in the middle correct. */
const spelled = (row: string) =>
  [1, 2, 3].map((n) => word(`${row}${n}`, `letters.${row}${n}`, n === 2)).join('');
const colour = (id: string, key: string) => `<${COLOUR} id="${id}">{{t:template.colours.${key}}}</${COLOUR}>`;
/** The `n`-th word of the starter in colours, in the colour `kind`, or in none. */
const coloured = (n: number, kind = '') =>
  `<${WORD} id="w${n}"${kind === '' ? '' : ` category="${kind}"`}>{{t:template.colours.word${n}}}</${WORD}>`;

export const markWordsEditor: EditorDescriptor = {
  manifest: markWordsManifest,
  messages: markWordsMessages,
  label: 'editor.label',
  description: 'editor.description',
  icon: 'highlighter',
  idPrefix: 'mark-words',
  template: `<astl-mark-words id="{{id}}"><p>{{t:template.before}} ${word('w1', 'word', true)} {{t:template.after}}</p></astl-mark-words>`,
  templates: [
    {
      id: 'select-words',
      label: 'template.select.label',
      description: 'template.select.description',
      template:
        '<h3>{{t:template.select.heading}}</h3><p>{{t:template.select.instruction}}</p>' +
        `<astl-mark-words id="{{id}}"><astl-prompt>{{t:template.select.prompt}}</astl-prompt><p>{{t:template.select.before}} ${word('w1', 'select.word1', true)} ` +
        `{{t:template.select.middle}} ${word('w2', 'select.word2')} {{t:template.select.and}} ` +
        `${word('w3', 'select.word3', true)} {{t:template.select.after}}</p></astl-mark-words>`,
    },
    {
      id: 'odd-word',
      label: 'template.odd.label',
      description: 'template.odd.description',
      icon: 'strikethrough',
      template:
        '<h3>{{t:template.odd.heading}}</h3><p>{{t:template.odd.instruction}}</p>' +
        `<astl-mark-words id="{{id}}" variant="strike"><astl-prompt>{{t:template.odd.prompt}}</astl-prompt>${line('a', 3)}${line('b', 4)}${line('c', 2)}</astl-mark-words>`,
    },
    {
      id: 'words-in-colours',
      label: 'template.colours.label',
      description: 'template.colours.description',
      template:
        '<h3>{{t:template.colours.heading}}</h3><p>{{t:template.colours.instruction}}</p>' +
        `<astl-mark-words id="{{id}}" scoring="per-word"><astl-prompt>{{t:template.colours.prompt}}</astl-prompt>${colour('noun', 'nouns')}${colour('verb', 'verbs')}` +
        `<p>{{t:template.colours.before}} ${coloured(1)} ${coloured(2, 'noun')} ${coloured(3, 'verb')} {{t:template.colours.middle}} ` +
        `${coloured(4)} ${coloured(5, 'noun')} {{t:template.colours.and}} ${coloured(6, 'verb')}.</p></astl-mark-words>`,
    },
    {
      id: 'letters-in-words',
      label: 'template.letters.label',
      description: 'template.letters.description',
      template:
        '<h3>{{t:template.letters.heading}}</h3><p>{{t:template.letters.instruction}}</p>' +
        `<astl-mark-words id="{{id}}"><astl-prompt>{{t:template.letters.prompt}}</astl-prompt><p>${spelled('a')} ${spelled('b')} ${spelled('c')}</p></astl-mark-words>`,
    },
  ],
  fields: [
    { kind: 'attribute', name: 'variant', label: 'editor.variant' },
    {
      kind: 'child-flag',
      tag: WORD,
      attribute: 'correct',
      label: 'editor.correct',
      help: 'editor.correctHelp',
      unless: COLOUR,
    },
    // The colours as rows, with the palette slot (1 to 8) of each, then the colour of each word.
    {
      kind: 'child-table',
      tag: COLOUR,
      columns: [{ attribute: 'palette', label: 'editor.palette' }],
      label: 'editor.colours',
      help: 'editor.coloursHelp',
      item: 'editor.colour',
    },
    {
      kind: 'child-choice',
      tag: WORD,
      attribute: 'category',
      options: COLOUR,
      none: 'editor.noColour',
      label: 'editor.wordColours',
      help: 'editor.wordColoursHelp',
    },
    { kind: 'attribute', name: 'scoring', label: 'editor.scoring' },
    { kind: 'attribute', name: 'points', label: 'editor.points' },
  ],
  wrap: { label: 'editor.wrap', child: WORD, attributes: { correct: '' } },
};
