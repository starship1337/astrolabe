import type { EditorDescriptor } from '@astrolabe/core';
import { wordSearchManifest } from './manifest.js';
import { wordSearchMessages } from './messages.js';

const DIRECTIONS = ['right', 'down', 'down-right', 'left', 'up', 'up-left', 'down-left', 'up-right'];
/** The default directions, written so the inspector's checkboxes show them. */
const OPEN = '<astl-word-search id="{{id}}" right down down-right>';
const WORDS = [1, 2, 3]
  .map((n) => `<astl-search-word id="w${n}">{{t:template.word${n}}}</astl-search-word>`)
  .join('');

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
  ],
  fields: [
    {
      kind: 'child-text',
      tag: 'astl-search-word',
      attribute: 'word',
      label: 'editor.words',
      help: 'editor.wordsHelp',
    },
    { kind: 'attribute', name: 'size', label: 'editor.size', help: 'editor.sizeHelp' },
    ...DIRECTIONS.map((name) => ({
      kind: 'attribute' as const,
      name,
      label: `editor.${name}`,
      ...(name === 'right' ? { help: 'editor.rightHelp' } : {}),
    })),
    { kind: 'attribute', name: 'scoring', label: 'editor.scoring' },
    { kind: 'attribute', name: 'points', label: 'editor.points' },
  ],
};
