import type { EditorDescriptor } from '@astl/core';
import { choiceManifest } from './manifest.js';
import { choiceMessages } from './messages.js';

/** An opinion (`opinion`) hides what grading reads: the correct options, the scoring and the points. */
export const choiceEditor: EditorDescriptor = {
  manifest: choiceManifest,
  messages: choiceMessages,
  label: 'editor.label',
  description: 'editor.description',
  icon: 'list-checks',
  idPrefix: 'choice',
  template:
    '<astl-choice id="{{id}}"><astl-prompt>{{t:template.prompt}}</astl-prompt>' +
    '<astl-option id="a" correct>{{t:template.option1}}</astl-option>' +
    '<astl-option id="b">{{t:template.option2}}</astl-option>' +
    '<astl-option id="c">{{t:template.option3}}</astl-option></astl-choice>',
  templates: [
    {
      id: 'multiple-choice',
      label: 'template.choice.label',
      description: 'template.choice.description',
      template:
        '<h3>{{t:template.choice.heading}}</h3><p>{{t:template.choice.instruction}}</p>' +
        '<astl-choice id="{{id}}"><astl-prompt>{{t:template.choice.prompt}}</astl-prompt>' +
        '<astl-option id="a">{{t:template.choice.option1}}</astl-option>' +
        '<astl-option id="b" correct>{{t:template.choice.option2}}</astl-option>' +
        '<astl-option id="c">{{t:template.choice.option3}}</astl-option></astl-choice>',
    },
    {
      id: 'test-question',
      label: 'template.test.label',
      description: 'template.test.description',
      template:
        '<h3>{{t:template.test.heading}}</h3><p>{{t:template.test.instruction}}</p>' +
        '<astl-choice id="{{id}}" variant="row"><astl-prompt>{{t:template.test.prompt}}</astl-prompt>' +
        '<astl-option id="a">{{t:template.test.option1}}</astl-option>' +
        '<astl-option id="b" correct>{{t:template.test.option2}}</astl-option>' +
        '<astl-option id="c">{{t:template.test.option3}}</astl-option>' +
        '<astl-option id="d">{{t:template.test.option4}}</astl-option></astl-choice>',
    },
    {
      id: 'opinion-question',
      label: 'template.opinion.label',
      description: 'template.opinion.description',
      template:
        '<h3>{{t:template.opinion.heading}}</h3><p>{{t:template.opinion.instruction}}</p>' +
        '<astl-choice id="{{id}}" opinion><astl-prompt>{{t:template.opinion.prompt}}</astl-prompt>' +
        '<astl-option id="a">{{t:template.opinion.option1}}</astl-option>' +
        '<astl-option id="b">{{t:template.opinion.option2}}</astl-option>' +
        '<astl-option id="c">{{t:template.opinion.option3}}</astl-option></astl-choice>',
    },
  ],
  fields: [
    {
      kind: 'child-flag',
      tag: 'astl-option',
      attribute: 'correct',
      label: 'editor.correctOptions',
      unless: 'opinion',
    },
    { kind: 'attribute', name: 'multiple', label: 'editor.multiple' },
    { kind: 'attribute', name: 'shuffle', label: 'editor.shuffle' },
    { kind: 'attribute', name: 'opinion', label: 'editor.opinion', help: 'editor.opinionHelp' },
    {
      kind: 'attribute',
      name: 'scoring',
      label: 'editor.scoring',
      help: 'editor.scoringHelp',
      unless: 'opinion',
    },
    { kind: 'attribute', name: 'points', label: 'editor.points', unless: 'opinion' },
  ],
};
