import type { EditorDescriptor } from '@astl/core';
import { hotspotManifest } from './manifest.js';
import { hotspotMessages } from './messages.js';

/** The picture comes from the author: the insert menu asks for it (and its alt text) before it inserts a template. */
export const hotspotEditor: EditorDescriptor = {
  manifest: hotspotManifest,
  messages: hotspotMessages,
  label: 'editor.label',
  description: 'editor.description',
  icon: 'crosshair',
  idPrefix: 'hotspot',
  template:
    '<astl-hotspot id="{{id}}"><astl-prompt>{{t:template.prompt}}</astl-prompt>' +
    '<astl-hotspot-region id="r1" x="5" y="10" width="40" height="80" label="{{t:template.place1}}" correct></astl-hotspot-region>' +
    '<astl-hotspot-region id="r2" x="55" y="10" width="40" height="80" label="{{t:template.place2}}"></astl-hotspot-region>' +
    '</astl-hotspot>',
  templates: [
    {
      id: 'find-it-in-the-picture',
      label: 'template.find.label',
      description: 'template.find.description',
      template:
        '<h3>{{t:template.find.heading}}</h3><p>{{t:template.find.instruction}}</p>' +
        '<astl-hotspot id="{{id}}" multiple><astl-prompt>{{t:template.find.prompt}}</astl-prompt>' +
        '<astl-hotspot-region id="r1" x="4" y="6" width="22" height="26" label="{{t:template.find.topLeft}}" correct></astl-hotspot-region>' +
        '<astl-hotspot-region id="r2" shape="circle" x="85" y="18" r="10" label="{{t:template.find.topRight}}"></astl-hotspot-region>' +
        '<astl-hotspot-region id="r3" shape="circle" x="50" y="50" r="12" label="{{t:template.find.centre}}" correct></astl-hotspot-region>' +
        '<astl-hotspot-region id="r4" shape="circle" x="15" y="82" r="10" label="{{t:template.find.bottomLeft}}"></astl-hotspot-region>' +
        '<astl-hotspot-region id="r5" x="74" y="68" width="22" height="26" label="{{t:template.find.bottomRight}}" correct></astl-hotspot-region>' +
        '</astl-hotspot>',
    },
  ],
  fields: [
    {
      kind: 'picture-regions',
      tag: 'astl-hotspot-region',
      src: 'src',
      alt: 'alt',
      label: 'editor.regions',
      help: 'editor.regionsHelp',
    },
    { kind: 'attribute', name: 'alt', label: 'editor.alt', help: 'editor.altHelp' },
    {
      kind: 'child-flag',
      tag: 'astl-hotspot-region',
      attribute: 'correct',
      label: 'editor.correct',
      help: 'editor.correctHelp',
    },
    { kind: 'attribute', name: 'multiple', label: 'editor.multiple' },
    { kind: 'attribute', name: 'outline', label: 'editor.outline' },
    { kind: 'attribute', name: 'scoring', label: 'editor.scoring', help: 'editor.scoringHelp' },
    { kind: 'attribute', name: 'points', label: 'editor.points' },
  ],
};
