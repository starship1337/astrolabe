import type { EditorDescriptor } from '@astrolabe/core';
import { categoriseManifest } from './manifest.js';
import { categoriseMessages } from './messages.js';

export const categoriseEditor: EditorDescriptor = {
  manifest: categoriseManifest,
  messages: categoriseMessages,
  label: 'editor.label',
  description: 'editor.description',
  icon: 'kanban',
  idPrefix: 'cat',
  template:
    '<astl-categorise id="{{id}}"><astl-prompt>{{t:template.prompt}}</astl-prompt>' +
    '<astl-category id="a">{{t:template.categoryA}}</astl-category>' +
    '<astl-category id="b">{{t:template.categoryB}}</astl-category>' +
    '<astl-card id="a1" category="a">{{t:template.cardA1}}</astl-card>' +
    '<astl-card id="a2" category="a">{{t:template.cardA2}}</astl-card>' +
    '<astl-card id="b1" category="b">{{t:template.cardB1}}</astl-card>' +
    '<astl-card id="b2" category="b">{{t:template.cardB2}}</astl-card></astl-categorise>',
  fields: [
    {
      kind: 'child-choice',
      tag: 'astl-card',
      attribute: 'category',
      options: 'astl-category',
      label: 'editor.cardCategories',
      help: 'editor.cardCategoriesHelp',
    },
    { kind: 'attribute', name: 'scoring', label: 'editor.scoring', help: 'editor.scoringHelp' },
    { kind: 'attribute', name: 'points', label: 'editor.points' },
  ],
};
