import type { EditorDescriptor } from '@astrolabe/core';
import { audioManifest } from './manifest.js';
import { audioMessages } from './messages.js';

/** The default template has a title and a transcript to replace; the author gives the file (until then, an error). */
export const audioEditor: EditorDescriptor = {
  manifest: audioManifest,
  messages: audioMessages,
  label: 'editor.label',
  description: 'editor.description',
  icon: 'speaker-high',
  idPrefix: 'audio',
  template:
    '<astl-audio id="{{id}}" label="{{t:template.label}}">' +
    '<astl-transcript>{{t:template.transcript}}</astl-transcript></astl-audio>',
  fields: [
    { kind: 'attribute', name: 'label', label: 'editor.title', help: 'editor.titleHelp' },
    { kind: 'attribute', name: 'src', label: 'editor.src', help: 'editor.srcHelp', accept: 'audio/*' },
    {
      kind: 'text-list',
      tag: 'astl-transcript',
      label: 'editor.transcript',
      help: 'editor.transcriptHelp',
      multiline: true,
    },
  ],
};
