import type { EditorDescriptor } from '@astl/core';
import { selectManifest } from './manifest.js';
import { selectMessages } from './messages.js';

/** The variant is listed so the dropdown's `native` switch can follow it (the kit would add it after the fields). */
export const selectEditor: EditorDescriptor = {
  manifest: selectManifest,
  messages: selectMessages,
  label: 'editor.label',
  description: 'editor.description',
  icon: 'caret-circle-down',
  idPrefix: 'select',
  template:
    '<astl-select id="{{id}}"><astl-option id="a" correct>{{t:template.option1}}</astl-option>' +
    '<astl-option id="b">{{t:template.option2}}</astl-option>' +
    '<astl-option id="c">{{t:template.option3}}</astl-option></astl-select>',
  templates: [
    {
      id: 'choose-from-a-list',
      label: 'template.list.label',
      description: 'template.list.description',
      template:
        '<h3>{{t:template.list.heading}}</h3><p>{{t:template.list.instruction}}</p>' +
        '<p>{{t:template.list.start}} <astl-select id="{{id}}">' +
        '<astl-option id="a">{{t:template.list.option1}}</astl-option>' +
        '<astl-option id="b" correct>{{t:template.list.option2}}</astl-option>' +
        '<astl-option id="c">{{t:template.list.option3}}</astl-option></astl-select>{{t:template.list.end}}</p>',
    },
    {
      id: 'click-the-right-word',
      label: 'template.click.label',
      description: 'template.click.description',
      template:
        '<h3>{{t:template.click.heading}}</h3><p>{{t:template.click.instruction}}</p>' +
        '<p>{{t:template.click.start1}} <astl-select id="{{id}}" variant="buttons">' +
        '<astl-option id="a">{{t:template.click.option1a}}</astl-option>' +
        '<astl-option id="b" correct>{{t:template.click.option1b}}</astl-option>' +
        '<astl-option id="c">{{t:template.click.option1c}}</astl-option></astl-select>{{t:template.click.end}}</p>' +
        '<p>{{t:template.click.start2}} <astl-select variant="buttons">' +
        '<astl-option id="a">{{t:template.click.option2a}}</astl-option>' +
        '<astl-option id="b" correct>{{t:template.click.option2b}}</astl-option></astl-select>' +
        '{{t:template.click.end}}</p>',
    },
    {
      id: 'options-in-brackets',
      label: 'template.brackets.label',
      description: 'template.brackets.description',
      template:
        '<h3>{{t:template.brackets.heading}}</h3><p>{{t:template.brackets.instruction}}</p>' +
        '<p>{{t:template.brackets.start}} <astl-select id="{{id}}" variant="slashes">' +
        '<astl-option id="a">{{t:template.brackets.option1}}</astl-option>' +
        '<astl-option id="b" correct>{{t:template.brackets.option2}}</astl-option>' +
        '<astl-option id="c">{{t:template.brackets.option3}}</astl-option></astl-select>' +
        '{{t:template.brackets.end}}</p>',
    },
  ],
  fields: [
    {
      kind: 'child-flag',
      tag: 'astl-option',
      attribute: 'correct',
      label: 'editor.correctOption',
      help: 'editor.correctOptionHelp',
    },
    {
      kind: 'attribute',
      name: 'example',
      label: 'editor.example',
      help: 'editor.exampleHelp',
      options: { tag: 'astl-option' },
    },
    { kind: 'attribute', name: 'shuffle', label: 'editor.shuffle' },
    { kind: 'attribute', name: 'points', label: 'editor.points' },
    { kind: 'attribute', name: 'variant', label: 'editor.variant' },
    {
      kind: 'attribute',
      name: 'native',
      label: 'editor.native',
      help: 'editor.nativeHelp',
      variants: ['dropdown'],
    },
  ],
};
