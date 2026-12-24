import type { EditorDescriptor } from '@astl/core';
import { matchManifest } from './manifest.js';
import { matchMessages } from './messages.js';

/**
 * A task of the sample set `template.<set>.*`: three rows and three columns, `matched` giving the columns of each row
 * (one to one unless told otherwise), after `head` (a prompt, or nothing) and with `attrs` on the element.
 */
const task = (set: string, attrs: string, head: string, matched = ['a', 'b', 'c']): string =>
  `<astl-match id="{{id}}"${attrs}>${head}` +
  matched
    .map((ids, i) => `<astl-row id="r${i + 1}" column="${ids}">{{t:template.${set}.row${i + 1}}}</astl-row>`)
    .join('') +
  ['A', 'B', 'C']
    .map((c) => `<astl-column id="${c.toLowerCase()}">{{t:template.${set}.column${c}}}</astl-column>`)
    .join('') +
  '</astl-match>';

/** A named starter: a level-3 heading, the instruction, then the task. */
const starter = (set: string, attrs = '', matched?: string[]): string =>
  `<h3>{{t:template.${set}.heading}}</h3><p>{{t:template.${set}.prompt}}</p>${task(set, attrs, '', matched)}`;

export const matchEditor: EditorDescriptor = {
  manifest: matchManifest,
  messages: matchMessages,
  label: 'editor.label',
  description: 'editor.description',
  icon: 'arrows-left-right',
  idPrefix: 'match',
  template: task('matching', '', '<astl-prompt>{{t:template.matching.prompt}}</astl-prompt>'),
  templates: [
    {
      id: 'matching',
      label: 'template.matching',
      description: 'template.matching.description',
      template: starter('matching'),
    },
    {
      id: 'several-answers',
      label: 'template.multiple',
      description: 'template.multiple.description',
      template: starter('multiple', ' multiple', ['a b', 'b c', 'a c']),
    },
    {
      id: 'join-the-lines',
      label: 'template.lines',
      description: 'template.lines.description',
      template: starter('lines', ' variant="lines"'),
    },
  ],
  fields: [
    // Lines join a row to one partner: several answers in a row take the grid.
    { kind: 'attribute', name: 'variant', label: 'editor.layout', unless: 'multiple' },
    { kind: 'attribute', name: 'multiple', label: 'editor.multiple', help: 'editor.multipleHelp' },
    {
      kind: 'child-choice',
      tag: 'astl-row',
      attribute: 'column',
      options: 'astl-column',
      multiple: 'multiple',
      label: 'editor.answers',
      help: 'editor.answersHelp',
    },
    { kind: 'attribute', name: 'scoring', label: 'editor.scoring', help: 'editor.scoringHelp' },
    { kind: 'attribute', name: 'points', label: 'editor.points' },
  ],
};
