import type { ComponentManifest } from '@astl/core';

/**
 * Timeline: an axis of years or numbers, with ticks from `min` to `max` every `step` and labels on some of them, an
 * arrow at its end. Fields above it (`astl-timeline-slot`) stand at places on the axis (a tick or between two), each
 * pointing down to its own; the student picks for each the event (`astl-timeline-event`, listed by letter under the
 * axis) that belongs there. Each field grades one `choice` slot whose answer is the opaque id of its event. Stretches
 * of the axis (`astl-timeline-span`) mark an era or an interval in an author's colour. The view says where the fields
 * are, never which event fills them.
 */
export const timelineManifest: ComponentManifest = {
  tag: 'astl-timeline',
  version: 1,
  display: 'block',
  graded: true,
  attributes: [
    /**
     * `number` (the default): a number line, its values integers, decimals or fractions. `year`: years as integers,
     * those before year 1 negative and labelled as before the common era ("800 BC", "800 p.n.e."), the others as of
     * it where the axis reaches back past year 1 ("AD 400", "400 n.e."); there is no year 0 (TIMELINE_YEAR_ZERO), and
     * every value is a whole year (TIMELINE_YEAR_INTEGER).
     */
    { name: 'kind', type: 'enum', visibility: 'public', values: ['number', 'year'] },
    /**
     * The first and the last tick, and the step between two ticks, each an integer, a decimal with a point (`0.5`) or
     * a fraction (`3/4`, `1 1/2`): min under max (TIMELINE_RANGE), a positive step that reaches max (TIMELINE_STEP),
     * at most 101 ticks (TIMELINE_TICKS).
     */
    { name: 'min', type: 'string', visibility: 'public', required: true },
    { name: 'max', type: 'string', visibility: 'public', required: true },
    { name: 'step', type: 'string', visibility: 'public', required: true },
    /** A label on every so many ticks, from the first (1, the default: every tick). A narrow screen thins them more. */
    { name: 'labels', type: 'integer', visibility: 'public', min: 1, max: 100 },
    /** On a number line, the unit, from 0 to 1, drawn thicker in the accent (it needs 0 and 1 on the axis). */
    { name: 'unit', type: 'boolean', visibility: 'public' },
  ],
  children: [
    /** The task. */
    { tag: 'astl-prompt', visibility: 'public', content: 'inline', min: 0, max: 1, attributes: [] },
    /**
     * A stretch of the axis, its content its label (an era, an interval): `from` and `to` on the axis (TIMELINE_SPAN),
     * `palette` 1 to 8 its colour from the author palette (the accent without one).
     */
    {
      tag: 'astl-timeline-span',
      visibility: 'public',
      content: 'inline',
      min: 0,
      max: 6,
      attributes: [
        { name: 'id', type: 'id', visibility: 'public', required: true },
        { name: 'from', type: 'string', visibility: 'public', required: true },
        { name: 'to', type: 'string', visibility: 'public', required: true },
        { name: 'palette', type: 'integer', visibility: 'public', min: 1, max: 8 },
      ],
    },
    /** An event, its content what happened: listed under the axis in the authored order, lettered A, B, C. */
    {
      tag: 'astl-timeline-event',
      visibility: 'public',
      content: 'inline',
      min: 2,
      max: 12,
      attributes: [{ name: 'id', type: 'id', visibility: 'public', required: true }],
    },
    /**
     * A field above the axis: `at` its place, any value from min to max, on a tick or between two
     * (TIMELINE_SLOT_OFF_AXIS; one field a place: TIMELINE_SLOT_SHARED; on a year axis a whole year:
     * TIMELINE_YEAR_INTEGER), `answer` (private) the id of the event that belongs there (TIMELINE_SLOT_EVENT_UNKNOWN).
     * No content.
     */
    {
      tag: 'astl-timeline-slot',
      visibility: 'public',
      content: 'text',
      min: 1,
      max: 12,
      attributes: [
        { name: 'id', type: 'id', visibility: 'public', required: true },
        { name: 'at', type: 'string', visibility: 'public', required: true },
        { name: 'answer', type: 'string', visibility: 'private', required: true },
      ],
    },
  ],
  scoring: { default: 'per-slot', modes: { 'per-slot': 'proportional', all: 'all-correct' } },
  variants: null,
  slotKinds: ['choice'],
  issues: [
    'TIMELINE_RANGE',
    'TIMELINE_STEP',
    'TIMELINE_TICKS',
    'TIMELINE_YEAR_ZERO',
    'TIMELINE_YEAR_INTEGER',
    'TIMELINE_UNIT_OFF_AXIS',
    'TIMELINE_SPAN',
    'TIMELINE_SLOT_OFF_AXIS',
    'TIMELINE_SLOT_SHARED',
    'TIMELINE_SLOT_EVENT_UNKNOWN',
    'TIMELINE_EVENT_EMPTY',
    'TIMELINE_EVENT_DUPLICATE',
    'TIMELINE_PROMPT_EMPTY',
  ],
  messages: 'astl.timeline',
  a11y: {
    pattern:
      'a native select per field, named by its place on the axis, its options the events by letter; the axis is a picture with its labels as text; the events a list in order',
    keys: ['Tab', 'ArrowUp', 'ArrowDown', 'Home', 'End', 'Enter', 'Space'],
  },
  cssParts: [
    'timeline',
    'prompt',
    'axis',
    'tick',
    'label',
    'span',
    'span-label',
    'unit',
    'slot',
    'select',
    'pointer',
    'events',
    'event',
    'letter',
    'verdict',
    'solution',
  ],
};
