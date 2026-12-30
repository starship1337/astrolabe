import type { EditorDescriptor } from '@astl/core';
import { uploadManifest } from './manifest.js';
import { uploadMessages } from './messages.js';

export const uploadEditor: EditorDescriptor = {
  manifest: uploadManifest,
  messages: uploadMessages,
  label: 'editor.label',
  description: 'editor.description',
  icon: 'camera',
  idPrefix: 'upload',
  template: '<astl-upload id="{{id}}"><astl-prompt>{{t:template.prompt}}</astl-prompt></astl-upload>',
  templates: [
    {
      id: 'photo-of-a-model',
      label: 'editor.template.model',
      description: 'editor.template.model.description',
      template:
        '<h3>{{t:template.model.title}}</h3><p>{{t:template.model.instruction}}</p>' +
        '<astl-upload id="{{id}}" accept="image"><astl-prompt>{{t:template.model.question}}</astl-prompt></astl-upload>',
    },
  ],
  fields: [
    { kind: 'attribute', name: 'accept', label: 'editor.accept', help: 'editor.acceptHelp' },
    { kind: 'attribute', name: 'max', label: 'editor.max', help: 'editor.maxHelp' },
  ],
};
