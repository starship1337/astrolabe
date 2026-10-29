import type { EditorDescriptor } from '@astrolabe/core';
import { yesNoManifest } from './manifest.js';
import { yesNoMessages } from './messages.js';

export const yesNoEditor: EditorDescriptor = {
  manifest: yesNoManifest,
  messages: yesNoMessages,
  label: 'editor.label',
  description: 'editor.description',
  icon: 'check-circle',
  idPrefix: 'yesno',
  template:
    '<acme-yes-no id="{{id}}" answer="yes"><acme-statement>{{t:template.statement}}</acme-statement></acme-yes-no>',
  fields: [{ kind: 'attribute', name: 'answer', label: 'editor.answer' }],
};
