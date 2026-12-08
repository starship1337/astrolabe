import type { ComponentManifest } from '@astl/core';

/**
 * Timeline: an axis of years or numbers, with ticks from `min` to `max` every `step` and labels on some of them, an
 * arrow at its end, and stretches (`astl-timeline-span`) marking an era or an interval in an author's colour. One way
 * of answering a timeline, given by its children (two ways at once: TIMELINE_MIXED; none: TIMELINE_NO_ANSWER):
 * - fields (`astl-timeline-slot`): above the axis at places on it (a tick or between two), each pointing down to its
 *   own; the student picks for each the event (`astl-timeline-event`, listed by letter under the axis) that belongs
 *   there: one `choice` slot each, its answer the opaque id of its event;
 * - marks (`astl-timeline-mark`): markers lettered A, B, C that the student moves onto the axis, each to the value its
 *   text names (a slider; a drag or a tap): one `number` slot each;
 * - points (`astl-timeline-point`): letters at ticks whose values the student types under the axis (decimals in the
 *   content language, fractions too): one `number` slot each;
 * - placing: events with a place (`at`) are cards the student moves onto the axis (a drag, a tap, or the keyboard):
 *   one `number` slot each.
 * Markers and cards stand every `snap` (default: the step) and are right within `tolerance`. The view says where the
 * fields and the points are, never an answer.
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
    /**
     * Labels at these values only, space separated (`0 5`: the student counts the ticks between), each a tick
     * (TIMELINE_LABELS_AT); `labels` then counts no more.
     */
    { name: 'labels-at', type: 'string', visibility: 'public' },
    /** On a number line, the unit, from 0 to 1, drawn thicker in the accent (it needs 0 and 1 on the axis). */
    { name: 'unit', type: 'boolean', visibility: 'public' },
    /**
     * Where markers and cards can stand: every this much from min (default: the step), so a card goes to 1957 on an
     * axis ticked every ten years. The step must be a whole number of snaps, at most 1001 places (TIMELINE_SNAP).
     */
    { name: 'snap', type: 'string', visibility: 'public' },
    /**
     * How far a marker or a card may stand from its place and still be right, in the axis' units (default 0; a value
     * of 0 or more: TIMELINE_TOLERANCE).
     */
    { name: 'tolerance', type: 'string', visibility: 'private' },
    /** In a view, the way of answering where it is not fields: `marks`, `points` or `place` (cards to place). */
    { name: 'mode', type: 'enum', visibility: 'derived', values: ['marks', 'points', 'place'] },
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
    /**
     * An event, its content what happened, lettered A, B, C in the authored order: with fields, listed under the axis
     * (at least two: TIMELINE_EVENTS_FEW); with `at` (private: its place on the axis, on a snap place:
     * TIMELINE_OFF_SNAP), a card the student places (every event then has one: TIMELINE_PLACE_PARTIAL).
     */
    {
      tag: 'astl-timeline-event',
      visibility: 'public',
      content: 'inline',
      min: 0,
      max: 12,
      attributes: [
        { name: 'id', type: 'id', visibility: 'public', required: true },
        { name: 'at', type: 'string', visibility: 'private' },
      ],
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
      min: 0,
      max: 12,
      attributes: [
        { name: 'id', type: 'id', visibility: 'public', required: true },
        { name: 'at', type: 'string', visibility: 'public', required: true },
        { name: 'answer', type: 'string', visibility: 'private', required: true },
      ],
    },
    /**
     * A marker the student moves onto the axis, lettered A, B, C in the authored order, its content the value to mark
     * as the task names it ("three quarters": TIMELINE_MARK_EMPTY when none); `answer` (private) that value, on a snap
     * place (TIMELINE_OFF_SNAP).
     */
    {
      tag: 'astl-timeline-mark',
      visibility: 'public',
      content: 'inline',
      min: 0,
      max: 12,
      attributes: [
        { name: 'id', type: 'id', visibility: 'public', required: true },
        { name: 'answer', type: 'string', visibility: 'private', required: true },
      ],
    },
    /**
     * A letter at a tick (`at`: TIMELINE_POINT_OFF_TICK; one letter a tick: TIMELINE_POINT_SHARED), lettered A, B, C
     * along the axis, whose value the student types under the axis. No content.
     */
    {
      tag: 'astl-timeline-point',
      visibility: 'public',
      content: 'text',
      min: 0,
      max: 12,
      attributes: [
        { name: 'id', type: 'id', visibility: 'public', required: true },
        { name: 'at', type: 'string', visibility: 'public', required: true },
      ],
    },
  ],
  scoring: { default: 'per-slot', modes: { 'per-slot': 'proportional', all: 'all-correct' } },
  variants: null,
  slotKinds: ['choice', 'number'],
  issues: [
    'TIMELINE_RANGE',
    'TIMELINE_STEP',
    'TIMELINE_TICKS',
    'TIMELINE_SNAP',
    'TIMELINE_LABELS_AT',
    'TIMELINE_TOLERANCE',
    'TIMELINE_YEAR_ZERO',
    'TIMELINE_YEAR_INTEGER',
    'TIMELINE_UNIT_OFF_AXIS',
    'TIMELINE_SPAN',
    'TIMELINE_MIXED',
    'TIMELINE_NO_ANSWER',
    'TIMELINE_SLOT_OFF_AXIS',
    'TIMELINE_SLOT_SHARED',
    'TIMELINE_SLOT_EVENT_UNKNOWN',
    'TIMELINE_EVENTS_FEW',
    'TIMELINE_EVENT_EMPTY',
    'TIMELINE_EVENT_DUPLICATE',
    'TIMELINE_PLACE_PARTIAL',
    'TIMELINE_MARK_EMPTY',
    'TIMELINE_OFF_SNAP',
    'TIMELINE_POINT_OFF_TICK',
    'TIMELINE_POINT_SHARED',
    'TIMELINE_PROMPT_EMPTY',
  ],
  messages: 'astl.timeline',
  a11y: {
    pattern:
      'fields: a native select per field, named by its place on the axis, its options the events by letter; marks: a slider per marker (the arrow keys move it by a snap, Page Up and Page Down by a step, Home and End to the ends), its value said as the axis says it; points: a text field per letter, named by it; placing: each card a button, Space or Enter picks it, the arrow keys choose its place (Page Up and Page Down by a step), Space or Enter puts it there, Escape puts it back, Delete takes it off the axis; the axis is a picture with its labels as text',
    keys: [
      'Tab',
      'ArrowUp',
      'ArrowDown',
      'ArrowLeft',
      'ArrowRight',
      'PageUp',
      'PageDown',
      'Home',
      'End',
      'Enter',
      'Space',
      'Escape',
      'Delete',
    ],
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
    'tray',
    'marker',
    'card',
    'point',
    'values',
    'value',
    'events',
    'event',
    'letter',
    'verdict',
    'solution',
  ],
};
