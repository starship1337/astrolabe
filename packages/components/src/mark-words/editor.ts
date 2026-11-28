import type { EditorDescriptor } from '@astl/core';
import { markWordsManifest } from './manifest.js';
import { markWordsMessages } from './messages.js';

const word = (id: string, key: string, correct = false) =>
  `<astl-mark-word id="${id}"${correct ? ' correct' : ''}>{{t:template.${key}}}</astl-mark-word>`;
/** One line of four words of the odd-word starter, the `odd`-th of them correct. */
const line = (row: string, odd: number) =>
  `<p>${[1, 2, 3, 4].map((n) => word(`${row}${n}`, `odd.${row}${n}`, n === odd)).join(' ')}</p>`;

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
  ],
  fields: [
    { kind: 'attribute', name: 'variant', label: 'editor.variant' },
    {
      kind: 'child-flag',
      tag: 'astl-mark-word',
      attribute: 'correct',
      label: 'editor.correct',
      help: 'editor.correctHelp',
    },
    { kind: 'attribute', name: 'scoring', label: 'editor.scoring' },
    { kind: 'attribute', name: 'points', label: 'editor.points' },
  ],
  wrap: { label: 'editor.wrap', child: 'astl-mark-word', attributes: { correct: '' } },
};
