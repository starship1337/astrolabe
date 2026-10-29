import type { EditorDescriptor } from '@astrolabe/core';
import { choiceManifest } from './manifest.js';
import { choiceMessages } from './messages.js';

export const choiceEditor: EditorDescriptor = {
  manifest: choiceManifest,
  messages: choiceMessages,
  label: 'editor.label',
  description: 'editor.description',
  icon: 'list-checks',
  idPrefix: 'choice',
  template:
    '<astl-choice id="{{id}}"><astl-prompt>{{t:template.prompt}}</astl-prompt>' +
    '<astl-option id="a" correct>{{t:template.option1}}</astl-option>' +
    '<astl-option id="b">{{t:template.option2}}</astl-option>' +
    '<astl-option id="c">{{t:template.option3}}</astl-option></astl-choice>',
  fields: [
    { kind: 'child-flag', tag: 'astl-option', attribute: 'correct', label: 'editor.correctOptions' },
    { kind: 'attribute', name: 'multiple', label: 'editor.multiple' },
    { kind: 'attribute', name: 'shuffle', label: 'editor.shuffle' },
    { kind: 'attribute', name: 'scoring', label: 'editor.scoring', help: 'editor.scoringHelp' },
    { kind: 'attribute', name: 'points', label: 'editor.points' },
  ],
};
