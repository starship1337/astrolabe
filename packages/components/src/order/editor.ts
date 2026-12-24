import type { EditorDescriptor } from '@astl/core';
import { orderManifest } from './manifest.js';
import { orderMessages } from './messages.js';

/** The first `count` items of the sample set `template.<set>.*`, written in their correct order. */
const items = (set: string, count: number): string =>
  Array.from(
    { length: count },
    (_, k) => `<astl-item id="${'abcdefgh'[k]}">{{t:template.${set}.item${k + 1}}}</astl-item>`,
  ).join('');

/** A named starter: a level-3 heading, the instruction, then `count` items in the layout `variant`. */
const starter = (set: string, variant: string, count: number): string =>
  `<h3>{{t:template.${set}.heading}}</h3><p>{{t:template.${set}.instruction}}</p>` +
  `<astl-order id="{{id}}" variant="${variant}">${items(set, count)}</astl-order>`;

/** The items are written in their correct order, so the template's own texts already show how the answer works. */
export const orderEditor: EditorDescriptor = {
  manifest: orderManifest,
  messages: orderMessages,
  label: 'editor.label',
  description: 'editor.description',
  icon: 'list-numbers',
  idPrefix: 'order',
  template:
    '<astl-order id="{{id}}"><astl-prompt>{{t:template.prompt}}</astl-prompt>' +
    '<astl-item id="a">{{t:template.item1}}</astl-item>' +
    '<astl-item id="b">{{t:template.item2}}</astl-item>' +
    '<astl-item id="c">{{t:template.item3}}</astl-item></astl-order>',
  templates: [
    {
      id: 'ordering',
      label: 'template.cycle.label',
      description: 'template.cycle.description',
      template:
        '<h3>{{t:template.cycle.heading}}</h3><p>{{t:template.cycle.instruction}}</p>' +
        '<astl-order id="{{id}}"><astl-prompt>{{t:template.cycle.prompt}}</astl-prompt>' +
        `${items('cycle', 4)}</astl-order>`,
    },
    {
      id: 'number-the-sentences',
      label: 'template.numbers.label',
      description: 'template.numbers.description',
      template: starter('numbers', 'numbers', 4),
    },
    {
      id: 'chain',
      label: 'template.chain.label',
      description: 'template.chain.description',
      template: starter('chain', 'chain', 5),
    },
  ],
  fields: [
    // First, with the help that explains the answer: the source order is the correct one.
    { kind: 'attribute', name: 'scoring', label: 'editor.scoring', help: 'editor.scoringHelp' },
    { kind: 'attribute', name: 'variant', label: 'editor.variant', help: 'editor.variantHelp' },
    { kind: 'attribute', name: 'points', label: 'editor.points' },
  ],
};
