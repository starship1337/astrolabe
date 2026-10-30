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
  // The first word of a new bank (its template's ids); the inspector then picks the right one.
  template: '<astl-drop id="{{id}}" answer="a" bank=""></astl-drop>',
  companion: { tag: 'astl-word-bank', attribute: 'bank' },
  fields: [
    {
      kind: 'attribute',
      name: 'answer',
      label: 'editor.answer',
      help: 'editor.answerHelp',
      options: { from: 'bank', tag: 'astl-word' },
    },
    { kind: 'attribute', name: 'bank', label: 'editor.bank', help: 'editor.bankHelp' },
    { kind: 'attribute', name: 'points', label: 'editor.points' },
  ],
};
