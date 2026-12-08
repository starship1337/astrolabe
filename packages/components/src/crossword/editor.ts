import type { EditorDescriptor } from '@astl/core';
import { crosswordManifest } from './manifest.js';
import { crosswordMessages } from './messages.js';

/** A 5 by 5 grid of two words crossing at their first letter, after `head` (a prompt, or nothing). */
const grid = (head: string): string =>
  `<astl-crossword id="{{id}}" rows="5" columns="5">${head}` +
  '<astl-crossword-word id="w1" answer="{{t:template.crossword.across}}" row="0" column="0" direction="across">' +
  '{{t:template.crossword.acrossClue}}</astl-crossword-word>' +
  '<astl-crossword-word id="w2" answer="{{t:template.crossword.down}}" row="0" column="0" direction="down">' +
  '{{t:template.crossword.downClue}}</astl-crossword-word></astl-crossword>';

/** Three words in rows whose marked letters spell a keyword that fills itself, after a heading and a prompt. */
const rows = (n: number) =>
  `<astl-crossword-word id="w${n}" answer="{{t:template.crosswordRows.word${n}}}" key="{{t:template.crosswordRows.key${n}}}">` +
  `{{t:template.crosswordRows.clue${n}}}</astl-crossword-word>`;
const keywordRows =
  '<h3>{{t:template.crosswordRows.heading}}</h3><p>{{t:template.crosswordRows.prompt}}</p>' +
  '<astl-crossword id="{{id}}" layout="rows" keyword="auto" keyword-answer="{{t:template.crosswordRows.keyword}}">' +
  `${rows(1)}${rows(2)}${rows(3)}</astl-crossword>`;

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
    {
      id: 'crossword-rows',
      label: 'template.crosswordRows',
      description: 'template.crosswordRows.description',
      template: keywordRows,
    },
  ],
  fields: [
    { kind: 'attribute', name: 'layout', label: 'editor.layout' },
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
        { attribute: 'key', label: 'editor.key' },
      ],
    },
    { kind: 'attribute', name: 'keyword', label: 'editor.keyword', help: 'editor.keywordHelp' },
    {
      kind: 'attribute',
      name: 'keyword-answer',
      label: 'editor.keywordAnswer',
      help: 'editor.keywordAnswerHelp',
    },
    { kind: 'attribute', name: 'scoring', label: 'editor.scoring' },
    { kind: 'attribute', name: 'points', label: 'editor.points' },
  ],
};
