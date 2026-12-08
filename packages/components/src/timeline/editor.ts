import type { EditorDescriptor } from '@astl/core';
import { timelineManifest } from './manifest.js';
import { timelineMessages } from './messages.js';

const event = (set: string, n: number) =>
  `<astl-timeline-event id="e${n}">{{t:template.${set}.event${n}}}</astl-timeline-event>`;
const field = (n: number, at: string, answer: number) =>
  `<astl-timeline-slot id="s${n}" at="${at}" answer="e${answer}"></astl-timeline-slot>`;

/**
 * The first Piasts, after `head` (a prompt, or nothing): years 950 to 1050 labelled every 20, the reign of Bolesław
 * the Brave in palette colour 3, four events listed out of order, and a field at each event's year (966, 972, 1000,
 * 1025), two of them between ticks.
 */
const years = (head: string): string =>
  `<astl-timeline id="{{id}}" kind="year" min="950" max="1050" step="10" labels="2">${head}` +
  '<astl-timeline-span id="reign" from="992" to="1025" palette="3">{{t:template.timeline.span}}</astl-timeline-span>' +
  [1, 2, 3, 4].map((n) => event('timeline', n)).join('') +
  field(1, '966', 2) +
  field(2, '972', 4) +
  field(3, '1000', 3) +
  field(4, '1025', 1) +
  '</astl-timeline>';

/** A number line from 0 to 2 in quarters, labelled at whole numbers, its unit marked, three fractions to name. */
const numbers =
  '<astl-timeline id="{{id}}" min="0" max="2" step="1/4" labels="4" unit>' +
  [1, 2, 3].map((n) => event('numberLine', n)).join('') +
  field(1, '1/4', 3) +
  field(2, '3/4', 1) +
  field(3, '1 1/2', 2) +
  '</astl-timeline>';

/** Markers to set on a number line from 0 to 2 in quarters: three quarters and one and a half. */
const marks =
  '<astl-timeline id="{{id}}" min="0" max="2" step="1/4" labels="4" unit>' +
  '<astl-timeline-mark id="m1" answer="3/4">{{t:template.timelineMarks.mark1}}</astl-timeline-mark>' +
  '<astl-timeline-mark id="m2" answer="1 1/2">{{t:template.timelineMarks.mark2}}</astl-timeline-mark>' +
  '</astl-timeline>';

/** Letters to read on an axis from 0 to 20 labelled at 0 and 5 only: 3, 9 and 16. */
const points =
  '<astl-timeline id="{{id}}" min="0" max="20" step="1" labels-at="0 5">' +
  ['3', '9', '16']
    .map((at, i) => `<astl-timeline-point id="p${i + 1}" at="${at}"></astl-timeline-point>`)
    .join('') +
  '</astl-timeline>';

/** Cards to place on years 1950 to 2000, ticked every ten years and placed by the year: the space race. */
const place =
  '<astl-timeline id="{{id}}" kind="year" min="1950" max="2000" step="10" snap="1">' +
  [
    ['1969', 1],
    ['1957', 2],
    ['1990', 3],
    ['1961', 4],
  ]
    .map(
      ([at, n]) =>
        `<astl-timeline-event id="e${n}" at="${at}">{{t:template.timelinePlace.event${n}}}</astl-timeline-event>`,
    )
    .join('') +
  '</astl-timeline>';

/** A named starter: a level-3 heading and the instruction, then the axis. */
const starter = (set: string, axis: string): string =>
  `<h3>{{t:template.${set}.heading}}</h3><p>{{t:template.${set}.prompt}}</p>${axis}`;

export const timelineEditor: EditorDescriptor = {
  manifest: timelineManifest,
  messages: timelineMessages,
  label: 'editor.label',
  description: 'editor.description',
  icon: 'ruler',
  idPrefix: 'timeline',
  template: years('<astl-prompt>{{t:template.timeline.prompt}}</astl-prompt>'),
  templates: [
    {
      id: 'timeline',
      label: 'template.timeline',
      description: 'template.timeline.description',
      template: starter('timeline', years('')),
    },
    {
      id: 'number-line',
      label: 'template.numberLine',
      description: 'template.numberLine.description',
      template: starter('numberLine', numbers),
    },
    {
      id: 'timeline-marks',
      label: 'template.timelineMarks',
      description: 'template.timelineMarks.description',
      template: starter('timelineMarks', marks),
    },
    {
      id: 'timeline-points',
      label: 'template.timelinePoints',
      description: 'template.timelinePoints.description',
      template: starter('timelinePoints', points),
    },
    {
      id: 'timeline-place',
      label: 'template.timelinePlace',
      description: 'template.timelinePlace.description',
      template: starter('timelinePlace', place),
    },
  ],
  fields: [
    { kind: 'attribute', name: 'kind', label: 'editor.kind' },
    { kind: 'attribute', name: 'min', label: 'editor.min', help: 'editor.minHelp' },
    { kind: 'attribute', name: 'max', label: 'editor.max' },
    { kind: 'attribute', name: 'step', label: 'editor.step' },
    { kind: 'attribute', name: 'labels', label: 'editor.labels', help: 'editor.labelsHelp' },
    { kind: 'attribute', name: 'labels-at', label: 'editor.labelsAt', help: 'editor.labelsAtHelp' },
    { kind: 'attribute', name: 'unit', label: 'editor.unit' },
    { kind: 'attribute', name: 'snap', label: 'editor.snap', help: 'editor.snapHelp' },
    { kind: 'attribute', name: 'tolerance', label: 'editor.tolerance', help: 'editor.toleranceHelp' },
    {
      kind: 'child-table',
      tag: 'astl-timeline-slot',
      label: 'editor.slots',
      help: 'editor.slotsHelp',
      item: 'editor.slot',
      present: true,
      columns: [
        { attribute: 'at', label: 'editor.at' },
        { attribute: 'answer', label: 'editor.answer', options: 'astl-timeline-event' },
      ],
    },
    {
      kind: 'child-table',
      tag: 'astl-timeline-mark',
      label: 'editor.marks',
      help: 'editor.marksHelp',
      present: true,
      columns: [{ attribute: 'answer', label: 'editor.markAnswer' }],
    },
    {
      kind: 'child-table',
      tag: 'astl-timeline-point',
      label: 'editor.letters',
      help: 'editor.lettersHelp',
      item: 'editor.letter',
      present: true,
      columns: [{ attribute: 'at', label: 'editor.at' }],
    },
    {
      kind: 'child-table',
      tag: 'astl-timeline-event',
      label: 'editor.places',
      help: 'editor.placesHelp',
      present: 'at',
      columns: [{ attribute: 'at', label: 'editor.placeAt' }],
    },
    {
      kind: 'child-table',
      tag: 'astl-timeline-span',
      label: 'editor.spans',
      help: 'editor.spansHelp',
      columns: [
        { attribute: 'from', label: 'editor.from' },
        { attribute: 'to', label: 'editor.to' },
        { attribute: 'palette', label: 'editor.palette' },
      ],
    },
    { kind: 'attribute', name: 'scoring', label: 'editor.scoring' },
    { kind: 'attribute', name: 'points', label: 'editor.points' },
  ],
};
