import type { EditorDescriptor } from '@astrolabe/core';
import { trueFalseManifest } from './manifest.js';
import { trueFalseMessages } from './messages.js';

export const trueFalseEditor: EditorDescriptor = {
  manifest: trueFalseManifest,
  messages: trueFalseMessages,
  label: 'editor.label',
  description: 'editor.description',
  icon: 'toggle-left',
  idPrefix: 'tf',
  template:
    '<astl-true-false id="{{id}}"><astl-prompt>{{t:template.prompt}}</astl-prompt>' +
    '<astl-statement id="s1" answer="true">{{t:template.statement1}}</astl-statement>' +
    '<astl-statement id="s2" answer="false">{{t:template.statement2}}</astl-statement></astl-true-false>',
  fields: [
    { kind: 'child-choice', tag: 'astl-statement', attribute: 'answer', label: 'editor.answers' },
    { kind: 'attribute', name: 'true-label', label: 'editor.trueLabel', help: 'editor.labelsHelp' },
    { kind: 'attribute', name: 'false-label', label: 'editor.falseLabel' },
    { kind: 'attribute', name: 'scoring', label: 'editor.scoring' },
    { kind: 'attribute', name: 'points', label: 'editor.points' },
  ],
};
