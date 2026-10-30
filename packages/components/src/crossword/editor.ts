import type { EditorDescriptor } from '@astrolabe/core';
import { crosswordManifest } from './manifest.js';
import { crosswordMessages } from './messages.js';

/** A 5 by 5 grid of two words crossing at their first letter, after `head` (a prompt, or nothing). */
const grid = (head: string): string =>
  `<astl-crossword id="{{id}}" rows="5" columns="5">${head}` +
  '<astl-crossword-word id="w1" answer="{{t:template.crossword.across}}" row="0" column="0" direction="across">' +
  '{{t:template.crossword.acrossClue}}</astl-crossword-word>' +
  '<astl-crossword-word id="w2" answer="{{t:template.crossword.down}}" row="0" column="0" direction="down">' +
  '{{t:template.crossword.downClue}}</astl-crossword-word></astl-crossword>';

export const crosswordEditor: EditorDescriptor = {
  manifest: crosswordManifest,
  messages: crosswordMessages,
  label: 'editor.label',
  description: 'editor.description',
  icon: 'grid-four',
  idPrefix: 'crossword',
  template: grid('<astl-prompt>{{t:template.crossword.prompt}}</astl-prompt>'),
  templates: [
    {
      id: 'crossword',
      label: 'template.crossword',
      description: 'template.crossword.description',
      template: `<h3>{{t:template.crossword.heading}}</h3><p>{{t:template.crossword.prompt}}</p>${grid('')}`,
    },
  ],
  fields: [
    { kind: 'attribute', name: 'rows', label: 'editor.rows' },
    { kind: 'attribute', name: 'columns', label: 'editor.columns' },
    {
      kind: 'child-table',
      tag: 'astl-crossword-word',
      label: 'editor.words',
      help: 'editor.wordsHelp',
      columns: [
        { attribute: 'answer', label: 'editor.answer' },
        { attribute: 'row', label: 'editor.row' },
        { attribute: 'column', label: 'editor.column' },
        { attribute: 'direction', label: 'editor.direction' },
      ],
    },
    { kind: 'attribute', name: 'scoring', label: 'editor.scoring' },
    { kind: 'attribute', name: 'points', label: 'editor.points' },
  ],
};
