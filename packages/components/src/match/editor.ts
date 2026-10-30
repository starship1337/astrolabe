import type { EditorDescriptor } from '@astrolabe/core';
import { matchManifest } from './manifest.js';
import { matchMessages } from './messages.js';

export const matchEditor: EditorDescriptor = {
  manifest: matchManifest,
  messages: matchMessages,
  label: 'editor.label',
  description: 'editor.description',
  icon: 'arrows-left-right',
  idPrefix: 'match',
  template:
    '<astl-match id="{{id}}"><astl-prompt>{{t:template.prompt}}</astl-prompt>' +
    '<astl-row id="r1" column="a">{{t:template.row1}}</astl-row>' +
    '<astl-row id="r2" column="b">{{t:template.row2}}</astl-row>' +
    '<astl-row id="r3" column="c">{{t:template.row3}}</astl-row>' +
    '<astl-column id="a">{{t:template.columnA}}</astl-column>' +
    '<astl-column id="b">{{t:template.columnB}}</astl-column>' +
    '<astl-column id="c">{{t:template.columnC}}</astl-column></astl-match>',
  fields: [
    {
      kind: 'child-choice',
      tag: 'astl-row',
      attribute: 'column',
      options: 'astl-column',
      label: 'editor.answers',
      help: 'editor.answersHelp',
    },
    { kind: 'attribute', name: 'variant', label: 'editor.layout' },
    { kind: 'attribute', name: 'scoring', label: 'editor.scoring' },
    { kind: 'attribute', name: 'points', label: 'editor.points' },
  ],
};
