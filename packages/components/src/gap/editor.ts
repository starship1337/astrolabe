import type { EditorDescriptor } from '@astl/core';
import { gapManifest } from './manifest.js';
import { gapMessages } from './messages.js';

export const gapEditor: EditorDescriptor = {
  manifest: gapManifest,
  messages: gapMessages,
  label: 'editor.label',
  description: 'editor.description',
  icon: 'text-t',
  idPrefix: 'gap',
  template: '<astl-gap id="{{id}}" answer="{{selection}}"></astl-gap>',
  templates: [
    {
      id: 'fill-the-gaps',
      label: 'template.fill.label',
      description: 'template.fill.description',
      template:
        '<h3>{{t:template.fill.heading}}</h3><p>{{t:template.fill.instruction}}</p>' +
        '<p>{{t:template.fill.start}} <astl-gap id="{{id}}" answer="{{t:template.fill.answer1}}"></astl-gap> ' +
        '{{t:template.fill.middle}} <astl-gap answer="{{t:template.fill.answer2}}"></astl-gap>' +
        '{{t:template.fill.end}}</p>',
    },
  ],
  fields: [
    { kind: 'attribute', name: 'answer', label: 'editor.answer' },
    { kind: 'text-list', tag: 'astl-alt', label: 'editor.alternatives', help: 'editor.alternativesHelp' },
    { kind: 'attribute', name: 'example', label: 'editor.example', help: 'editor.exampleHelp' },
    { kind: 'attribute', name: 'type', label: 'editor.type' },
    { kind: 'attribute', name: 'case', label: 'editor.case' },
    { kind: 'attribute', name: 'marks', label: 'editor.marks', help: 'editor.marksHelp' },
    { kind: 'attribute', name: 'tolerance', label: 'editor.tolerance' },
    { kind: 'attribute', name: 'width', label: 'editor.width' },
    { kind: 'attribute', name: 'points', label: 'editor.points' },
  ],
};
