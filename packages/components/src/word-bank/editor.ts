import type { EditorDescriptor } from '@astrolabe/core';
import { wordBankManifest } from './manifest.js';
import { wordBankMessages } from './messages.js';

/** Words are edited in place (Enter adds one); the inspector tags distractors and switches reuse. */
export const wordBankEditor: EditorDescriptor = {
  manifest: wordBankManifest,
  messages: wordBankMessages,
  label: 'editor.label',
  description: 'editor.description',
  icon: 'cards',
  idPrefix: 'bank',
  template:
    '<astl-word-bank id="{{id}}"><astl-word id="a">{{t:template.word1}}</astl-word>' +
    '<astl-word id="b">{{t:template.word2}}</astl-word>' +
    '<astl-word id="c" distractor>{{t:template.word3}}</astl-word></astl-word-bank>',
  fields: [
    {
      kind: 'child-flag',
      tag: 'astl-word',
      attribute: 'distractor',
      label: 'editor.distractors',
      help: 'editor.distractorsHelp',
    },
    { kind: 'attribute', name: 'reuse', label: 'editor.reuse', help: 'editor.reuseHelp' },
  ],
};
