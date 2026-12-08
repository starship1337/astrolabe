import {
  type CompileContext,
  type ComponentDefinition,
  type ElementNode,
  isElement,
  type SlotSpec,
  type ValidateContext,
} from '@astl/core';
import { kit, normalise } from '@astl/engine';
import {
  type Axis,
  axisOf,
  compare,
  type Fraction,
  parseValue,
  type Snap,
  snapIndex,
  snapOf,
  stepsTo,
  toNumber,
} from './axis.js';
import { timelineManifest } from './manifest.js';
import { timelineMessages } from './messages.js';

const EVENT = 'astl-timeline-event';
const SLOT = 'astl-timeline-slot';
const SPAN = 'astl-timeline-span';
const MARK = 'astl-timeline-mark';
const POINT = 'astl-timeline-point';

/** How the student answers a timeline, given by its children. */
export type TimelineMode = 'fields' | 'marks' | 'points' | 'place';

const localId = (child: ElementNode): string => kit.stringAttr(child, 'id') ?? '';
const label = (child: ElementNode): string => kit.text(child).replace(/\s+/gu, ' ').trim();
const kindOf = (el: ElementNode) => kit.enumAttr(el, 'kind', ['number', 'year'], 'number');
const axisFor = (el: ElementNode) =>
  axisOf(kit.stringAttr(el, 'min'), kit.stringAttr(el, 'max'), kit.stringAttr(el, 'step'));
const within = (axis: Axis, value: Fraction): boolean =>
  compare(value, axis.min) >= 0 && compare(value, axis.max) <= 0;
const placed = (event: ElementNode) => kit.stringAttr(event, 'at') !== null;

/** The ways of answering the element's children ask for, in a fixed order: one is right, two are mixed. */
function modesOf(el: ElementNode): TimelineMode[] {
  const modes: TimelineMode[] = [];
  if (kit.children(el, SLOT).length > 0) modes.push('fields');
  if (kit.children(el, MARK).length > 0) modes.push('marks');
  if (kit.children(el, POINT).length > 0) modes.push('points');
  if (kit.children(el, EVENT).some(placed)) modes.push('place');
  return modes;
}

/** A child's place (`at`): its value on the axis, or the axis' start when it has none (the source then has an error). */
function placeOf(axis: Axis, child: ElementNode): Fraction {
  const value = parseValue(kit.stringAttr(child, 'at'));
  return value !== null && within(axis, value) ? value : axis.min;
}

/** Children of `tag` in the order the view shows them: along the axis, from its start. */
function alongAxis(el: ElementNode, tag: string, axis: Axis): ElementNode[] {
  return [...kit.children(el, tag)].sort((a, b) => compare(placeOf(axis, a), placeOf(axis, b)));
}

/** The tolerance in the axis' units: 0 without one, or with one that is no value of 0 or more. */
function toleranceOf(el: ElementNode): number {
  const value = parseValue(kit.stringAttr(el, 'tolerance'));
  return value === null || value.n < 0 ? 0 : toNumber(value);
}

/** The engine has checked the manifest: min, max and step given, ids on every child, at most 12 of each. */
function validate(el: ElementNode, ctx: ValidateContext): void {
  const id = localId(el);
  const year = kindOf(el) === 'year';
  const axis = axisFor(el);
  if (axis === 'range') ctx.report('TIMELINE_RANGE', { id });
  else if (axis === 'step') ctx.report('TIMELINE_STEP', { id });
  else if (axis === 'ticks') ctx.report('TIMELINE_TICKS', { id, max: 101 });
  const tolerance = kit.stringAttr(el, 'tolerance');
  if (tolerance !== null && (parseValue(tolerance)?.n ?? -1) < 0)
    ctx.report('TIMELINE_TOLERANCE', { id, tolerance });
  // On a year axis every value is a whole year (one that is no number at all has its own issue).
  const whole = (node: ElementNode, name: string) => (parseValue(kit.stringAttr(node, name))?.d ?? 1) === 1;
  const integers =
    ['min', 'max', 'step', 'snap', 'tolerance'].every((name) => whole(el, name)) &&
    (kit.stringAttr(el, 'labels-at') ?? '').split(/\s+/u).every((v) => (parseValue(v)?.d ?? 1) === 1) &&
    kit.children(el, SPAN).every((span) => whole(span, 'from') && whole(span, 'to')) &&
    [SLOT, POINT, EVENT].every((tag) => kit.children(el, tag).every((child) => whole(child, 'at'))) &&
    kit.children(el, MARK).every((mark) => whole(mark, 'answer'));
  if (year && !integers) ctx.report('TIMELINE_YEAR_INTEGER', { id });

  const modes = modesOf(el);
  if (modes.length > 1) ctx.report('TIMELINE_MIXED', { id });
  else if (modes.length === 0) ctx.report('TIMELINE_NO_ANSWER', { id });
  const mode = modes.length === 1 ? modes[0] : null;

  const comparable = (text: string) => normalise(text, ctx.profile, ctx.lang);
  const events = kit.children(el, EVENT);
  const seen = new Set<string>();
  for (const event of events) {
    const text = label(event);
    if (text === '') ctx.report('TIMELINE_EVENT_EMPTY', { id, event: localId(event) }, { child: event });
    else if (seen.has(comparable(text)))
      ctx.report('TIMELINE_EVENT_DUPLICATE', { id, text }, { severity: 'warning', child: event });
    seen.add(comparable(text));
  }
  if (mode === 'fields' && events.length < 2) ctx.report('TIMELINE_EVENTS_FEW', { id });
  if (mode === 'place') {
    for (const event of events.filter((e) => !placed(e)))
      ctx.report('TIMELINE_PLACE_PARTIAL', { id, event: localId(event) }, { child: event });
  }
  for (const mark of kit.children(el, MARK)) {
    if (label(mark) === '') ctx.report('TIMELINE_MARK_EMPTY', { id, mark: localId(mark) }, { child: mark });
  }
  for (const prompt of kit.children(el, 'astl-prompt')) {
    if (kit.text(prompt).trim() === '')
      ctx.report('TIMELINE_PROMPT_EMPTY', { id }, { severity: 'warning', child: prompt });
  }
  const known = new Set(events.map(localId));
  for (const slot of kit.children(el, SLOT)) {
    const answer = kit.stringAttr(slot, 'answer') ?? '';
    if (!known.has(answer))
      ctx.report('TIMELINE_SLOT_EVENT_UNKNOWN', { id, slot: localId(slot), event: answer }, { child: slot });
  }
  if (typeof axis !== 'object') return;

  const snap = snapOf(axis, kit.stringAttr(el, 'snap'));
  if (snap === 'snap') ctx.report('TIMELINE_SNAP', { id, snap: kit.stringAttr(el, 'snap') ?? '' });
  for (const text of (kit.stringAttr(el, 'labels-at') ?? '').split(/\s+/u).filter(Boolean)) {
    const value = parseValue(text);
    const k = value === null ? null : stepsTo(axis.min, axis.step, value);
    if (k === null || k < 0 || k >= axis.ticks) ctx.report('TIMELINE_LABELS_AT', { id, value: text });
  }
  if (kit.boolAttr(el, 'unit') && (year || !within(axis, { n: 0, d: 1 }) || !within(axis, { n: 1, d: 1 })))
    ctx.report('TIMELINE_UNIT_OFF_AXIS', { id }, { severity: 'warning' });
  for (const span of kit.children(el, SPAN)) {
    const from = parseValue(kit.stringAttr(span, 'from'));
    const to = parseValue(kit.stringAttr(span, 'to'));
    if (from === null || to === null || compare(from, to) >= 0 || !within(axis, from) || !within(axis, to))
      ctx.report('TIMELINE_SPAN', { id, span: label(span) || localId(span) }, { child: span });
  }
  // A year axis has a place for the turn of the eras, but no year 0 anything could fall in.
  const yearZero = (child: ElementNode, value: Fraction) => {
    if (year && value.n === 0) ctx.report('TIMELINE_YEAR_ZERO', { id, slot: localId(child) }, { child });
  };
  const taken: { value: Fraction; slot: string }[] = [];
  for (const slot of kit.children(el, SLOT)) {
    const at = kit.stringAttr(slot, 'at') ?? '';
    const value = parseValue(at);
    if (value === null || !within(axis, value)) {
      ctx.report('TIMELINE_SLOT_OFF_AXIS', { id, slot: localId(slot), at }, { child: slot });
      continue;
    }
    yearZero(slot, value);
    const first = taken.find((other) => compare(other.value, value) === 0);
    if (first !== undefined)
      ctx.report('TIMELINE_SLOT_SHARED', { id, slot: localId(slot), other: first.slot, at }, { child: slot });
    else taken.push({ value, slot: localId(slot) });
  }
  const letters: { value: Fraction; point: string }[] = [];
  for (const point of kit.children(el, POINT)) {
    const at = kit.stringAttr(point, 'at') ?? '';
    const value = parseValue(at);
    const k = value === null ? null : stepsTo(axis.min, axis.step, value);
    if (value === null || k === null || k < 0 || k >= axis.ticks) {
      ctx.report('TIMELINE_POINT_OFF_TICK', { id, point: localId(point), at }, { child: point });
      continue;
    }
    yearZero(point, value);
    const first = letters.find((other) => compare(other.value, value) === 0);
    if (first !== undefined)
      ctx.report(
        'TIMELINE_POINT_SHARED',
        { id, point: localId(point), other: first.point, at },
        { child: point },
      );
    else letters.push({ value, point: localId(point) });
  }
  // Markers and cards stand on snap places only: a value between two is out of reach.
  if (snap === 'snap') return;
  const reach = (child: ElementNode, name: string, by: Snap) => {
    const text = kit.stringAttr(child, name);
    if (text === null) return;
    const value = parseValue(text);
    if (value === null || snapIndex(axis, by, value) === null) {
      const every = kit.stringAttr(el, 'snap') ?? kit.stringAttr(el, 'step') ?? '';
      ctx.report(
        'TIMELINE_OFF_SNAP',
        { id, child: localId(child), value: text, snap: every, min: kit.stringAttr(el, 'min') ?? '' },
        { child },
      );
    } else yearZero(child, value);
  };
  for (const mark of kit.children(el, MARK)) reach(mark, 'answer', snap);
  for (const event of events) reach(event, 'at', snap);
}

/**
 * One slot per answer: a field's `choice` (the opaque id of its event), along the axis; a marker's or a placed card's
 * `number` (its value: the answer is a plain decimal, right within the tolerance), in the authored order; a letter's
 * `number` (its value as typed in the content language, fractions too), along the axis. Mixed or empty sources get
 * none.
 */
function slots(el: ElementNode, ctx: CompileContext): readonly SlotSpec[] {
  const axis = axisFor(el);
  const modes = modesOf(el);
  if (typeof axis !== 'object' || modes.length !== 1) return [];
  const value = (child: ElementNode, name: string) =>
    toNumber(parseValue(kit.stringAttr(child, name)) ?? axis.min);
  const tolerance = toleranceOf(el);
  switch (modes[0]) {
    case 'marks':
      return kit.children(el, MARK).map((mark) => ({
        id: ctx.opaque(localId(mark)),
        kind: 'number',
        key: { values: [value(mark, 'answer')], tolerance, lang: 'en' },
      }));
    case 'place':
      return kit.children(el, EVENT).map((event) => ({
        id: ctx.opaque(localId(event)),
        kind: 'number',
        key: { values: [value(event, 'at')], tolerance, lang: 'en' },
      }));
    case 'points':
      return alongAxis(el, POINT, axis).map((point) => ({
        id: ctx.opaque(localId(point)),
        kind: 'number',
        key: { values: [value(point, 'at')], tolerance: 0, lang: ctx.lang, fractions: true },
      }));
    default:
      return alongAxis(el, SLOT, axis).map((slot) => ({
        id: ctx.opaque(localId(slot)),
        kind: 'choice',
        key: { correct: ctx.opaque(kit.stringAttr(slot, 'answer') ?? '') },
      }));
  }
}

/**
 * The public view: the prompt, the stretches, the events and the marks in authored order, the fields and the points
 * along the axis, `mode` for a way of answering other than fields; no answer, no event's place, no tolerance.
 */
function toView(el: ElementNode, ctx: CompileContext): ElementNode {
  const view = kit.publicView(el, timelineManifest, ctx);
  const axis = axisFor(el);
  const of = (tag: string) => view.children.filter((n): n is ElementNode => isElement(n, tag));
  const along = (tag: string) => {
    const sources = kit.children(el, tag);
    const shown = of(tag);
    return typeof axis === 'object'
      ? alongAxis(el, tag, axis).map((s) => shown[sources.indexOf(s)] as ElementNode)
      : shown;
  };
  const modes = modesOf(el);
  const [mode = null] = modes.length === 1 && modes[0] !== 'fields' ? modes : [];
  return {
    ...view,
    attrs: mode === null ? view.attrs : { ...view.attrs, mode },
    children: [...of('astl-prompt'), ...of(SPAN), ...of(EVENT), ...along(SLOT), ...of(MARK), ...along(POINT)],
  };
}

export const timelineDefinition: ComponentDefinition = {
  manifest: timelineManifest,
  messages: timelineMessages,
  validate,
  slots,
  toView,
};
