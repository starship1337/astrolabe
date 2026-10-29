import type { EditorDescriptor } from '@astrolabe/core';
import { selectManifest } from './manifest.js';
import { selectMessages } from './messages.js';

/** The variant picker is not listed: the authoring kit adds it for every manifest with variants. */
export const selectEditor: EditorDescriptor = {
  manifest: selectManifest,
  messages: selectMessages,
  label: 'editor.label',
  description: 'editor.description',
  icon: 'caret-circle-down',
  idPrefix: 'select',
  template:
    '<astl-select id="{{id}}"><astl-option id="a" correct>{{t:template.option1}}</astl-option>' +
    '<astl-option id="b">{{t:template.option2}}</astl-option>' +
    '<astl-option id="c">{{t:template.option3}}</astl-option></astl-select>',
  fields: [
    {
      kind: 'child-flag',
      tag: 'astl-option',
      attribute: 'correct',
      label: 'editor.correctOption',
      help: 'editor.correctOptionHelp',
    },
    { kind: 'attribute', name: 'shuffle', label: 'editor.shuffle' },
    { kind: 'attribute', name: 'points', label: 'editor.points' },
  ],
};
