import type { EditorDescriptor } from '@astl/core';
import { longAnswerManifest } from './manifest.js';
import { longAnswerMessages } from './messages.js';

export const longAnswerEditor: EditorDescriptor = {
  manifest: longAnswerManifest,
  messages: longAnswerMessages,
  label: 'editor.label',
  description: 'editor.description',
  icon: 'note-pencil',
  idPrefix: 'answer',
  template:
    '<astl-long-answer id="{{id}}"><astl-prompt>{{t:template.prompt}}</astl-prompt></astl-long-answer>',
  templates: [
    {
      id: 'write-your-answer',
      label: 'editor.template.write',
      description: 'editor.template.write.description',
      template:
        '<h3>{{t:template.write.title}}</h3><p>{{t:template.write.instruction}}</p>' +
        '<astl-long-answer id="{{id}}" rows="6" minlength="100" maxlength="800" placeholder="{{t:template.write.placeholder}}">' +
        '<astl-prompt>{{t:template.write.question}}</astl-prompt></astl-long-answer>',
    },
  ],
  fields: [
    { kind: 'attribute', name: 'lines', label: 'editor.lines', help: 'editor.linesHelp' },
    { kind: 'attribute', name: 'paper', label: 'editor.paper' },
    { kind: 'attribute', name: 'rows', label: 'editor.rows', help: 'editor.rowsHelp' },
    { kind: 'attribute', name: 'minlength', label: 'editor.minlength', help: 'editor.minlengthHelp' },
    { kind: 'attribute', name: 'maxlength', label: 'editor.maxlength', help: 'editor.maxlengthHelp' },
    { kind: 'attribute', name: 'placeholder', label: 'editor.placeholder' },
    { kind: 'attribute', name: 'example', label: 'editor.example', help: 'editor.exampleHelp' },
  ],
};
