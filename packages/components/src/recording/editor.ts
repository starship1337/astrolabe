import type { EditorDescriptor } from '@astl/core';
import { recordingManifest } from './manifest.js';
import { recordingMessages } from './messages.js';

export const recordingEditor: EditorDescriptor = {
  manifest: recordingManifest,
  messages: recordingMessages,
  label: 'editor.label',
  description: 'editor.description',
  icon: 'microphone',
  idPrefix: 'recording',
  template: '<astl-recording id="{{id}}"><astl-prompt>{{t:template.prompt}}</astl-prompt></astl-recording>',
  templates: [
    {
      id: 'reading-aloud',
      label: 'editor.template.reading',
      description: 'editor.template.reading.description',
      template:
        '<h3>{{t:template.reading.title}}</h3><p>{{t:template.reading.text}}</p>' +
        '<astl-recording id="{{id}}" max="30"><astl-prompt>{{t:template.reading.question}}</astl-prompt></astl-recording>',
    },
  ],
  fields: [{ kind: 'attribute', name: 'max', label: 'editor.max', help: 'editor.maxHelp' }],
};
