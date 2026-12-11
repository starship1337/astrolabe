import type { EditorDescriptor } from '@astl/core';
import { gapManifest } from './manifest.js';
import { gapMessages } from './messages.js';

/** A fraction or formula gap's answer and example are formulas: typed in the formula field, drawn on the surface. */
const FORMULA = {
  by: 'type',
  values: { fraction: 'fraction', math: 'maths', chemistry: 'chemistry' },
} as const;

export const gapEditor: EditorDescriptor = {
  manifest: gapManifest,
  messages: gapMessages,
  label: 'editor.label',
  description: 'editor.description',
  icon: 'text-t',
  idPrefix: 'gap',
  template: '<astl-gap id="{{id}}" answer="{{selection}}"></astl-gap>',
  templates: [
    {
      id: 'fill-the-gaps',
      label: 'template.fill.label',
      description: 'template.fill.description',
      template:
        '<h3>{{t:template.fill.heading}}</h3><p>{{t:template.fill.instruction}}</p>' +
        '<p>{{t:template.fill.start}} <astl-gap id="{{id}}" answer="{{t:template.fill.answer1}}"></astl-gap> ' +
        '{{t:template.fill.middle}} <astl-gap answer="{{t:template.fill.answer2}}"></astl-gap>' +
        '{{t:template.fill.end}}</p>',
    },
    {
      id: 'fractions-and-formulas',
      label: 'template.formulas.label',
      description: 'template.formulas.description',
      template:
        '<h3>{{t:template.formulas.heading}}</h3><p>{{t:template.formulas.instruction}}</p>' +
        '<p><math><mfrac><mn>1</mn><mn>4</mn></mfrac><mo>+</mo><mfrac><mn>1</mn><mn>4</mn></mfrac><mo>=</mo></math> ' +
        '<astl-gap id="{{id}}" type="fraction" answer="1/2"></astl-gap></p>' +
        '<p>{{t:template.formulas.square}} <math><mi>x</mi></math> {{t:template.formulas.plus}} ' +
        '<astl-gap type="math" answer="x^2+1"></astl-gap></p>',
    },
  ],
  // A scratch field accepts nothing and is never graded: what an answer, an example or scoring needs is hidden.
  fields: [
    { kind: 'attribute', name: 'answer', label: 'editor.answer', formula: FORMULA, unless: 'scratch' },
    {
      kind: 'text-list',
      tag: 'astl-alt',
      label: 'editor.alternatives',
      help: 'editor.alternativesHelp',
      unless: 'scratch',
    },
    {
      kind: 'attribute',
      name: 'example',
      label: 'editor.example',
      help: 'editor.exampleHelp',
      formula: FORMULA,
      unless: 'scratch',
    },
    { kind: 'attribute', name: 'scratch', label: 'editor.scratch', help: 'editor.scratchHelp' },
    { kind: 'attribute', name: 'type', label: 'editor.type' },
    { kind: 'attribute', name: 'case', label: 'editor.case', unless: 'scratch' },
    { kind: 'attribute', name: 'marks', label: 'editor.marks', help: 'editor.marksHelp', unless: 'scratch' },
    { kind: 'attribute', name: 'tolerance', label: 'editor.tolerance', unless: 'scratch' },
    { kind: 'attribute', name: 'exact', label: 'editor.exact', help: 'editor.exactHelp', unless: 'scratch' },
    { kind: 'attribute', name: 'mixed', label: 'editor.mixed', help: 'editor.mixedHelp' },
    { kind: 'attribute', name: 'width', label: 'editor.width' },
    { kind: 'attribute', name: 'points', label: 'editor.points', unless: 'scratch' },
  ],
};
