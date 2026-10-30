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
  templates: [
    {
      // The kit gives the gaps their ids and links them to this bank.
      id: 'drag-words',
      label: 'editor.template.dragWords',
      description: 'editor.template.dragWords.description',
      template:
        '<h3>{{t:template.dragWords.heading}}</h3><p>{{t:template.dragWords.instruction}}</p>' +
        '<astl-word-bank id="{{id}}"><astl-word id="a">{{t:template.dragWords.answer1}}</astl-word>' +
        '<astl-word id="b">{{t:template.dragWords.answer2}}</astl-word>' +
        '<astl-word id="c" distractor>{{t:template.dragWords.distractor}}</astl-word></astl-word-bank>' +
        '<p>{{t:template.dragWords.start}} <astl-drop answer="a"></astl-drop>{{t:template.dragWords.middle}} ' +
        '<astl-drop answer="b"></astl-drop>{{t:template.dragWords.end}}</p>',
    },
  ],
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
