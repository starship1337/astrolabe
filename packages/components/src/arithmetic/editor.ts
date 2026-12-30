import type { EditorDescriptor } from '@astl/core';
import { arithmeticManifest } from './manifest.js';
import { arithmeticMessages } from './messages.js';

/** A calculation after a heading and its instruction. */
const starter = (name: string, attributes: string): string =>
  `<h3>{{t:template.${name}.heading}}</h3><p>{{t:template.${name}.prompt}}</p>` +
  `<astl-arithmetic id="{{id}}" ${attributes}></astl-arithmetic>`;

export const arithmeticEditor: EditorDescriptor = {
  manifest: arithmeticManifest,
  messages: arithmeticMessages,
  label: 'editor.label',
  description: 'editor.description',
  icon: 'math-operations',
  summary: 'editor.summary',
  idPrefix: 'calculation',
  template:
    '<astl-arithmetic id="{{id}}" op="+" a="245" b="138"><astl-prompt>{{t:template.prompt}}</astl-prompt></astl-arithmetic>',
  templates: [
    {
      id: 'written-subtraction',
      label: 'template.subtraction.label',
      description: 'template.subtraction.description',
      template: starter('subtraction', 'op="-" a="503" b="167" carries'),
    },
    {
      id: 'written-multiplication',
      label: 'template.multiplication.label',
      description: 'template.multiplication.description',
      template: starter('multiplication', 'op="*" a="34" b="12"'),
    },
  ],
  fields: [
    { kind: 'attribute', name: 'op', label: 'editor.op' },
    { kind: 'attribute', name: 'a', label: 'editor.a' },
    { kind: 'attribute', name: 'b', label: 'editor.b', help: 'editor.bHelp' },
    { kind: 'attribute', name: 'carries', label: 'editor.carries', help: 'editor.carriesHelp' },
    { kind: 'attribute', name: 'scoring', label: 'editor.scoring' },
    { kind: 'attribute', name: 'points', label: 'editor.points' },
  ],
};
