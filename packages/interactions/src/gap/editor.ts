import type { EditorDescriptor } from '@astrolabe/core';
import { gapManifest } from './manifest.js';
import { gapMessages } from './messages.js';

export const gapEditor: EditorDescriptor = {
  manifest: gapManifest,
  messages: gapMessages,
  label: 'editor.label',
  description: 'editor.description',
  icon: 'text-t',
  idPrefix: 'gap',
  template: '<astl-gap id="{{id}}" answer=""></astl-gap>',
  fields: [
    { kind: 'attribute', name: 'answer', label: 'editor.answer' },
    { kind: 'text-list', tag: 'astl-alt', label: 'editor.alternatives', help: 'editor.alternativesHelp' },
    { kind: 'attribute', name: 'type', label: 'editor.type' },
    { kind: 'attribute', name: 'case', label: 'editor.case' },
    { kind: 'attribute', name: 'marks', label: 'editor.marks', help: 'editor.marksHelp' },
    { kind: 'attribute', name: 'tolerance', label: 'editor.tolerance' },
    { kind: 'attribute', name: 'width', label: 'editor.width' },
    { kind: 'attribute', name: 'points', label: 'editor.points' },
  ],
};
