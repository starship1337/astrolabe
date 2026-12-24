import type { EditorDescriptor } from '@astl/core';
import { categoriseManifest } from './manifest.js';
import { categoriseMessages } from './messages.js';

export const categoriseEditor: EditorDescriptor = {
  manifest: categoriseManifest,
  messages: categoriseMessages,
  label: 'editor.label',
  description: 'editor.description',
  icon: 'kanban',
  idPrefix: 'cat',
  template:
    '<astl-categorise id="{{id}}"><astl-prompt>{{t:template.prompt}}</astl-prompt>' +
    '<astl-category id="a">{{t:template.categoryA}}</astl-category>' +
    '<astl-category id="b">{{t:template.categoryB}}</astl-category>' +
    '<astl-card id="a1" category="a">{{t:template.cardA1}}</astl-card>' +
    '<astl-card id="a2" category="a">{{t:template.cardA2}}</astl-card>' +
    '<astl-card id="b1" category="b">{{t:template.cardB1}}</astl-card>' +
    '<astl-card id="b2" category="b">{{t:template.cardB2}}</astl-card></astl-categorise>',
  templates: [
    {
      id: 'sort-into-groups',
      label: 'template.sort.label',
      description: 'template.sort.description',
      template:
        '<h3>{{t:template.sort.heading}}</h3><p>{{t:template.sort.instruction}}</p>' +
        '<astl-categorise id="{{id}}"><astl-prompt>{{t:template.sort.prompt}}</astl-prompt>' +
        '<astl-category id="a">{{t:template.sort.groupA}}</astl-category>' +
        '<astl-category id="b">{{t:template.sort.groupB}}</astl-category>' +
        '<astl-card id="a1" category="a">{{t:template.sort.card1}}</astl-card>' +
        '<astl-card id="b1" category="b">{{t:template.sort.card2}}</astl-card>' +
        '<astl-card id="a2" category="a">{{t:template.sort.card3}}</astl-card>' +
        '<astl-card id="b2" category="b">{{t:template.sort.card4}}</astl-card></astl-categorise>',
    },
    {
      id: 'two-sets',
      label: 'template.venn.label',
      description: 'template.venn.description',
      template:
        '<h3>{{t:template.venn.heading}}</h3><p>{{t:template.venn.instruction}}</p>' +
        '<astl-categorise id="{{id}}" variant="venn" outside>' +
        '<astl-prompt>{{t:template.venn.prompt}}</astl-prompt>' +
        '<astl-category id="a">{{t:template.venn.groupA}}</astl-category>' +
        '<astl-category id="b">{{t:template.venn.groupB}}</astl-category>' +
        '<astl-card id="a1" category="a">{{t:template.venn.card1}}</astl-card>' +
        '<astl-card id="b1" category="b">{{t:template.venn.card2}}</astl-card>' +
        '<astl-card id="ab" category="a b">{{t:template.venn.card3}}</astl-card>' +
        '<astl-card id="none" category="">{{t:template.venn.card4}}</astl-card></astl-categorise>',
    },
  ],
  fields: [
    { kind: 'attribute', name: 'variant', label: 'editor.layout', help: 'editor.layoutHelp' },
    {
      kind: 'attribute',
      name: 'outside',
      label: 'editor.outside',
      help: 'editor.outsideHelp',
      variants: ['venn'],
    },
    {
      kind: 'child-choice',
      tag: 'astl-card',
      attribute: 'category',
      options: 'astl-category',
      variants: ['groups'],
      label: 'editor.cardCategories',
      help: 'editor.cardCategoriesHelp',
    },
    // In two sets a card takes one, both (the common part) or none (the place outside).
    {
      kind: 'child-choice',
      tag: 'astl-card',
      attribute: 'category',
      options: 'astl-category',
      multiple: true,
      variants: ['venn'],
      label: 'editor.cardSets',
      help: 'editor.cardSetsHelp',
    },
    // The groups as rows, with the palette slot (1 to 8) of each.
    {
      kind: 'child-table',
      tag: 'astl-category',
      columns: [{ attribute: 'palette', label: 'editor.palette' }],
      label: 'editor.groups',
      help: 'editor.groupsHelp',
    },
    { kind: 'attribute', name: 'scoring', label: 'editor.scoring', help: 'editor.scoringHelp' },
    { kind: 'attribute', name: 'points', label: 'editor.points' },
  ],
};
