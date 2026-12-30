import type { EditorDescriptor } from '@astl/core';
import { colorManifest } from './manifest.js';
import { colorMessages } from './messages.js';

const SWATCH = 'astl-color-swatch';
const REGION = 'astl-color-region';

/** A setting of the shapes drawn here, or of the picture: what the element does not show asks for nothing. */
const SHAPES = { attribute: 'shape', values: ['circle', 'rect'] };
const PICTURE = { attribute: 'shape', values: ['picture'] };

const quarter = (id: string, x: number, y: number, name: string, answer: string): string =>
  `<${REGION} id="${id}" x="${x}" y="${y}" width="42" height="42" label="{{t:template.key.${name}}}" answer="${answer}"></${REGION}>`;

const COLOR = { attribute: 'color', label: 'editor.color' };
const COUNT = { attribute: 'count', label: 'editor.count' };
const LABEL = { attribute: 'label', label: 'editor.swatchLabel' };

/** Rows of the colours, each named by its colour. */
const swatches = {
  kind: 'child-table',
  tag: SWATCH,
  item: 'editor.swatch',
  label: 'editor.swatches',
} as const;

/** A picture is the author's own: the insert menu asks for it before the starter that needs one. */
export const colorEditor: EditorDescriptor = {
  manifest: colorManifest,
  messages: colorMessages,
  label: 'editor.label',
  description: 'editor.description',
  icon: 'paint-bucket',
  summary: 'editor.summary',
  idPrefix: 'colouring',
  template:
    '<astl-color id="{{id}}" shape="circle" parts="8"><astl-prompt>{{t:template.prompt}}</astl-prompt>' +
    `<${SWATCH} id="c1" color="blue" count="3"></${SWATCH}></astl-color>`,
  templates: [
    {
      id: 'fractions-in-two-colours',
      label: 'template.fractions.label',
      description: 'template.fractions.description',
      template:
        '<h3>{{t:template.fractions.heading}}</h3><p>{{t:template.fractions.instruction}}</p>' +
        '<astl-color id="{{id}}" shape="rect" parts="8" scoring="per-region" points="2">' +
        '<astl-prompt>{{t:template.fractions.prompt}}</astl-prompt>' +
        `<${SWATCH} id="c1" color="green" count="4"></${SWATCH}>` +
        `<${SWATCH} id="c2" color="red" count="1"></${SWATCH}></astl-color>`,
    },
    {
      id: 'colour-by-a-key',
      label: 'template.key.label',
      description: 'template.key.description',
      template:
        '<h3>{{t:template.key.heading}}</h3><p>{{t:template.key.instruction}}</p>' +
        '<astl-color id="{{id}}" scoring="per-region" points="4">' +
        '<astl-prompt>{{t:template.key.prompt}}</astl-prompt>' +
        `<${SWATCH} id="c1" color="red" label="{{t:template.key.animals}}"></${SWATCH}>` +
        `<${SWATCH} id="c2" color="green" label="{{t:template.key.plants}}"></${SWATCH}>` +
        quarter('r1', 5, 5, 'topLeft', 'c1') +
        quarter('r2', 53, 5, 'topRight', 'c2') +
        quarter('r3', 5, 53, 'bottomLeft', 'c2') +
        quarter('r4', 53, 53, 'bottomRight', 'c1') +
        '</astl-color>',
    },
  ],
  fields: [
    { kind: 'attribute', name: 'shape', label: 'editor.shape' },
    { kind: 'attribute', name: 'parts', label: 'editor.parts', help: 'editor.partsHelp', when: SHAPES },
    {
      kind: 'attribute',
      name: 'columns',
      label: 'editor.columns',
      help: 'editor.columnsHelp',
      when: { attribute: 'shape', values: ['rect'] },
    },
    {
      kind: 'picture-regions',
      tag: REGION,
      src: 'src',
      alt: 'alt',
      label: 'editor.regions',
      help: 'editor.regionsHelp',
      when: PICTURE,
    },
    { kind: 'attribute', name: 'alt', label: 'editor.alt', help: 'editor.altHelp', when: PICTURE },
    // How many parts to paint in a colour: any parts of a shape. On a picture each area says its colour.
    { ...swatches, columns: [COLOR, COUNT, LABEL], help: 'editor.countsHelp', when: SHAPES },
    { ...swatches, columns: [COLOR, LABEL], help: 'editor.swatchesHelp', when: PICTURE },
    {
      kind: 'child-choice',
      tag: REGION,
      attribute: 'answer',
      options: SWATCH,
      none: 'editor.noColor',
      label: 'editor.answers',
      help: 'editor.answersHelp',
      when: PICTURE,
    },
    { kind: 'attribute', name: 'scoring', label: 'editor.scoring' },
    { kind: 'attribute', name: 'points', label: 'editor.points' },
  ],
};
