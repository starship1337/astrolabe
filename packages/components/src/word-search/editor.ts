import type { EditorDescriptor, InspectorField } from '@astl/core';
import { wordSearchManifest } from './manifest.js';
import { wordSearchMessages } from './messages.js';

type Setting = Extract<InspectorField, { kind: 'attribute' }>;

const DIRECTIONS = ['right', 'down', 'down-right', 'left', 'up', 'up-left', 'down-left', 'up-right'];
const LINE_DIRECTIONS = ['right', 'left'];
/** The default directions, written so the inspector's checkboxes show them. */
const OPEN = '<astl-word-search id="{{id}}" right down down-right>';
const LINE = '<astl-word-search id="{{id}}" layout="line" right>';
const words = (key: string): string =>
  [1, 2, 3].map((n) => `<astl-search-word id="w${n}">{{t:${key}${n}}}</astl-search-word>`).join('');
const WORDS = words('template.word');
/** Fields of one layout: each has its own size, and its own default of the directions. */
const inLayout = (layout: string, fields: readonly Setting[]): Setting[] =>
  fields.map((field) => ({ ...field, when: { attribute: 'layout', values: [layout] } }));
const directions = (names: readonly string[], help: string): Setting[] =>
  names.map((name) => ({
    kind: 'attribute',
    name,
    label: `editor.${name}`,
    ...(name === 'right' ? { help } : {}),
  }));

export const wordSearchEditor: EditorDescriptor = {
  manifest: wordSearchManifest,
  messages: wordSearchMessages,
  label: 'editor.label',
  description: 'editor.description',
  icon: 'magnifying-glass',
  idPrefix: 'word-search',
  template: `${OPEN}<astl-prompt>{{t:template.instruction}}</astl-prompt>${WORDS}</astl-word-search>`,
  templates: [
    {
      id: 'word-search',
      label: 'editor.template.wordSearch',
      description: 'editor.template.wordSearch.description',
      template: `<h3>{{t:template.title}}</h3><p>{{t:template.instruction}}</p>${OPEN}${WORDS}</astl-word-search>`,
    },
    {
      id: 'word-search-line',
      label: 'editor.template.wordSearchLine',
      description: 'editor.template.wordSearchLine.description',
      template: `<h3>{{t:template.line.title}}</h3><p>{{t:template.line.instruction}}</p>${LINE}${words('template.line.word')}</astl-word-search>`,
    },
  ],
  fields: [
    { kind: 'attribute', name: 'layout', label: 'editor.layout' },
    {
      kind: 'child-text',
      tag: 'astl-search-word',
      attribute: 'word',
      label: 'editor.words',
      help: 'editor.wordsHelp',
    },
    ...inLayout('grid', [
      { kind: 'attribute', name: 'size', label: 'editor.size', help: 'editor.sizeHelp' },
      ...directions(DIRECTIONS, 'editor.rightHelp'),
    ]),
    ...inLayout('line', [
      { kind: 'attribute', name: 'length', label: 'editor.length', help: 'editor.lengthHelp' },
      ...directions(LINE_DIRECTIONS, 'editor.lineRightHelp'),
    ]),
    { kind: 'attribute', name: 'scoring', label: 'editor.scoring' },
    { kind: 'attribute', name: 'points', label: 'editor.points' },
  ],
};
