import type { EditorDescriptor } from '@astl/core';
import { drawingManifest } from './manifest.js';
import { drawingMessages } from './messages.js';

export const drawingEditor: EditorDescriptor = {
  manifest: drawingManifest,
  messages: drawingMessages,
  label: 'editor.label',
  description: 'editor.description',
  icon: 'chalkboard',
  idPrefix: 'drawing',
  template: '<astl-drawing id="{{id}}"><astl-prompt>{{t:template.prompt}}</astl-prompt></astl-drawing>',
  templates: [
    {
      id: 'draw-and-work-out',
      label: 'editor.template.draw',
      description: 'editor.template.draw.description',
      template:
        '<h3>{{t:template.draw.title}}</h3><p>{{t:template.draw.instruction}}</p>' +
        '<astl-drawing id="{{id}}"><astl-prompt>{{t:template.draw.question}}</astl-prompt></astl-drawing>',
    },
  ],
  fields: [
    { kind: 'attribute', name: 'paper', label: 'editor.paper' },
    { kind: 'attribute', name: 'rows', label: 'editor.rows', help: 'editor.rowsHelp' },
    { kind: 'attribute', name: 'tools', label: 'editor.tools' },
    {
      kind: 'attribute',
      name: 'graphs',
      label: 'editor.graphs',
      help: 'editor.graphsHelp',
      when: { attribute: 'tools', values: ['axes'] },
    },
    {
      kind: 'attribute',
      name: 'src',
      label: 'editor.src',
      help: 'editor.srcHelp',
      accept: 'image/*',
      alt: 'alt',
    },
    { kind: 'attribute', name: 'alt', label: 'editor.alt', help: 'editor.altHelp' },
  ],
};
