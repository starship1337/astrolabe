import type { EditorDescriptor } from '@astl/core';
import { imageDropManifest } from './manifest.js';
import { imageDropMessages } from './messages.js';

/** The picture comes from the author: the insert menu asks for it (and its alt text) before it inserts a template. */
export const imageDropEditor: EditorDescriptor = {
  manifest: imageDropManifest,
  messages: imageDropMessages,
  label: 'editor.label',
  description: 'editor.description',
  icon: 'tag',
  idPrefix: 'image-drop',
  template:
    '<astl-image-drop id="{{id}}"><astl-prompt>{{t:template.prompt}}</astl-prompt>' +
    '<astl-image-drop-zone id="z1" x="10" y="35" width="30" height="30" answer="l1"></astl-image-drop-zone>' +
    '<astl-image-drop-zone id="z2" x="60" y="35" width="30" height="30" answer="l2"></astl-image-drop-zone>' +
    '<astl-image-drop-label id="l1">{{t:template.label1}}</astl-image-drop-label>' +
    '<astl-image-drop-label id="l2">{{t:template.label2}}</astl-image-drop-label></astl-image-drop>',
  templates: [
    {
      id: 'drag-labels-onto-the-picture',
      label: 'template.drag.label',
      description: 'template.drag.description',
      template:
        '<h3>{{t:template.drag.heading}}</h3><p>{{t:template.drag.instruction}}</p>' +
        '<astl-image-drop id="{{id}}"><astl-prompt>{{t:template.drag.prompt}}</astl-prompt>' +
        '<astl-image-drop-zone id="z1" x="20" y="5" width="60" height="25" answer="l1"></astl-image-drop-zone>' +
        '<astl-image-drop-zone id="z2" x="20" y="37.5" width="60" height="25" answer="l2"></astl-image-drop-zone>' +
        '<astl-image-drop-zone id="z3" x="20" y="70" width="60" height="25" answer="l3"></astl-image-drop-zone>' +
        '<astl-image-drop-label id="l1">{{t:template.drag.label1}}</astl-image-drop-label>' +
        '<astl-image-drop-label id="l2">{{t:template.drag.label2}}</astl-image-drop-label>' +
        '<astl-image-drop-label id="l3">{{t:template.drag.label3}}</astl-image-drop-label>' +
        '<astl-image-drop-label id="l4">{{t:template.drag.label4}}</astl-image-drop-label></astl-image-drop>',
    },
  ],
  fields: [
    {
      kind: 'picture-regions',
      tag: 'astl-image-drop-zone',
      src: 'src',
      alt: 'alt',
      label: 'editor.zones',
      help: 'editor.zonesHelp',
    },
    { kind: 'attribute', name: 'alt', label: 'editor.alt', help: 'editor.altHelp' },
    {
      kind: 'child-choice',
      tag: 'astl-image-drop-zone',
      attribute: 'answer',
      options: 'astl-image-drop-label',
      label: 'editor.answers',
      help: 'editor.answersHelp',
    },
    { kind: 'attribute', name: 'scoring', label: 'editor.scoring', help: 'editor.scoringHelp' },
    { kind: 'attribute', name: 'points', label: 'editor.points' },
  ],
};
