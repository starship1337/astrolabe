import type { EditorDescriptor } from '@astrolabe/core';
import { dropManifest } from './manifest.js';
import { dropMessages } from './messages.js';

export const dropEditor: EditorDescriptor = {
  manifest: dropManifest,
  messages: dropMessages,
  label: 'editor.label',
  description: 'editor.description',
  icon: 'arrow-square-in',
  idPrefix: 'drop',
  template: '<astl-drop id="{{id}}" answer="" bank=""></astl-drop>',
  fields: [
    { kind: 'attribute', name: 'answer', label: 'editor.answer', help: 'editor.answerHelp' },
    { kind: 'attribute', name: 'bank', label: 'editor.bank', help: 'editor.bankHelp' },
    { kind: 'attribute', name: 'points', label: 'editor.points' },
  ],
};
