import type { EditorDescriptor } from '@astrolabe/core';
import { orderManifest } from './manifest.js';
import { orderMessages } from './messages.js';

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
        '<astl-item id="a">{{t:template.cycle.item1}}</astl-item>' +
        '<astl-item id="b">{{t:template.cycle.item2}}</astl-item>' +
        '<astl-item id="c">{{t:template.cycle.item3}}</astl-item>' +
        '<astl-item id="d">{{t:template.cycle.item4}}</astl-item></astl-order>',
    },
  ],
  fields: [
    // First, with the help that explains the answer: the source order is the correct one.
    { kind: 'attribute', name: 'scoring', label: 'editor.scoring', help: 'editor.scoringHelp' },
    { kind: 'attribute', name: 'variant', label: 'editor.variant', help: 'editor.variantHelp' },
    { kind: 'attribute', name: 'points', label: 'editor.points' },
  ],
};
