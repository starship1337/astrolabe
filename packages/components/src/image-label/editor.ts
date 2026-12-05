import type { EditorDescriptor } from '@astl/core';
import { imageLabelManifest } from './manifest.js';
import { imageLabelMessages } from './messages.js';

/** The picture comes from the author: the insert menu asks for it (and its alt text) before it inserts a template. */
export const imageLabelEditor: EditorDescriptor = {
  manifest: imageLabelManifest,
  messages: imageLabelMessages,
  label: 'editor.label',
  description: 'editor.description',
  icon: 'map-pin',
  idPrefix: 'image-label',
  template:
    '<astl-image-label id="{{id}}"><astl-prompt>{{t:template.prompt}}</astl-prompt>' +
    '<astl-image-label-pin id="p1" x="30" y="50" label="{{t:template.answer1}}"></astl-image-label-pin>' +
    '<astl-image-label-pin id="p2" x="70" y="50" label="{{t:template.answer2}}"></astl-image-label-pin>' +
    '</astl-image-label>',
  templates: [
    {
      id: 'label-the-picture',
      label: 'template.label.label',
      description: 'template.label.description',
      template:
        '<h3>{{t:template.label.heading}}</h3><p>{{t:template.label.instruction}}</p>' +
        '<astl-image-label id="{{id}}"><astl-prompt>{{t:template.label.prompt}}</astl-prompt>' +
        '<astl-image-label-pin id="p1" x="50" y="15" label="{{t:template.label.top}}"></astl-image-label-pin>' +
        '<astl-image-label-pin id="p2" x="50" y="50" label="{{t:template.label.centre}}" alternatives="{{t:template.label.centreAlternative}}"></astl-image-label-pin>' +
        '<astl-image-label-pin id="p3" x="50" y="85" label="{{t:template.label.bottom}}"></astl-image-label-pin>' +
        '</astl-image-label>',
    },
  ],
  fields: [
    {
      kind: 'picture-points',
      tag: 'astl-image-label-pin',
      src: 'src',
      alt: 'alt',
      label: 'editor.pins',
      help: 'editor.pinsHelp',
    },
    { kind: 'attribute', name: 'alt', label: 'editor.alt', help: 'editor.altHelp' },
    {
      kind: 'child-text',
      tag: 'astl-image-label-pin',
      attribute: 'alternatives',
      label: 'editor.alternatives',
      help: 'editor.alternativesHelp',
    },
    { kind: 'attribute', name: 'case', label: 'editor.case' },
    { kind: 'attribute', name: 'scoring', label: 'editor.scoring', help: 'editor.scoringHelp' },
    { kind: 'attribute', name: 'points', label: 'editor.points' },
  ],
};
