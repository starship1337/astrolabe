import type { EditorDescriptor } from '@astrolabe/core';
import { memoryManifest } from './manifest.js';
import { memoryMessages } from './messages.js';

/** Three text-only pairs, written pair by pair (the view shuffles them), after `head` (a prompt, or nothing). */
const game = (head: string): string =>
  `<astl-memory id="{{id}}">${head}` +
  ['1', '2', '3']
    .map(
      (n) =>
        `<astl-card-a id="a${n}">{{t:template.memory.a${n}}}</astl-card-a>` +
        `<astl-card-b id="b${n}" pair="a${n}">{{t:template.memory.b${n}}}</astl-card-b>`,
    )
    .join('') +
  '</astl-memory>';

export const memoryEditor: EditorDescriptor = {
  manifest: memoryManifest,
  messages: memoryMessages,
  label: 'editor.label',
  description: 'editor.description',
  icon: 'cards',
  idPrefix: 'memory',
  template: game('<astl-prompt>{{t:template.memory.prompt}}</astl-prompt>'),
  templates: [
    {
      id: 'memory',
      label: 'template.memory',
      description: 'template.memory.description',
      template: `<h3>{{t:template.memory.heading}}</h3><p>{{t:template.memory.prompt}}</p>${game('')}`,
    },
  ],
  fields: [
    {
      kind: 'child-choice',
      tag: 'astl-card-b',
      attribute: 'pair',
      options: 'astl-card-a',
      label: 'editor.pairs',
      help: 'editor.pairsHelp',
    },
    { kind: 'attribute', name: 'scoring', label: 'editor.scoring' },
    { kind: 'attribute', name: 'points', label: 'editor.points' },
  ],
};
