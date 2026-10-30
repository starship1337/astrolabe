import type { EditorDescriptor } from '@astrolabe/core';
import { matchManifest } from './manifest.js';
import { matchMessages } from './messages.js';

/**
 * A task of the sample set `template.<set>.*`: three rows matched one to one with three columns (r1 with a, r2 with
 * b, r3 with c), after `head` (a prompt, or nothing) and with `attrs` on the element.
 */
const task = (set: string, attrs: string, head: string): string =>
  `<astl-match id="{{id}}"${attrs}>${head}` +
  ['1', '2', '3']
    .map((n, i) => `<astl-row id="r${n}" column="${'abc'[i]}">{{t:template.${set}.row${n}}}</astl-row>`)
    .join('') +
  ['A', 'B', 'C']
    .map((c) => `<astl-column id="${c.toLowerCase()}">{{t:template.${set}.column${c}}}</astl-column>`)
    .join('') +
  '</astl-match>';

/** A named starter: a level-3 heading, the instruction, then the task. */
const starter = (set: string, attrs = ''): string =>
  `<h3>{{t:template.${set}.heading}}</h3><p>{{t:template.${set}.prompt}}</p>${task(set, attrs, '')}`;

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
      id: 'join-the-lines',
      label: 'template.lines',
      description: 'template.lines.description',
      template: starter('lines', ' variant="lines"'),
    },
  ],
  fields: [
    {
      kind: 'child-choice',
      tag: 'astl-row',
      attribute: 'column',
      options: 'astl-column',
      label: 'editor.answers',
      help: 'editor.answersHelp',
    },
    { kind: 'attribute', name: 'variant', label: 'editor.layout' },
    { kind: 'attribute', name: 'scoring', label: 'editor.scoring' },
    { kind: 'attribute', name: 'points', label: 'editor.points' },
  ],
};
