import {
  type CompileContext,
  type ComponentDefinition,
  type ElementNode,
  isElement,
  type SlotSpec,
  type ValidateContext,
} from '@astl/core';
import { kit, normalise } from '@astl/engine';
import { type Axis, axisOf, compare, type Fraction, parseValue } from './axis.js';
import { timelineManifest } from './manifest.js';
import { timelineMessages } from './messages.js';

const EVENT = 'astl-timeline-event';
const SLOT = 'astl-timeline-slot';
const SPAN = 'astl-timeline-span';

const localId = (child: ElementNode): string => kit.stringAttr(child, 'id') ?? '';
const label = (child: ElementNode): string => kit.text(child).replace(/\s+/gu, ' ').trim();
const kindOf = (el: ElementNode) => kit.enumAttr(el, 'kind', ['number', 'year'], 'number');
const axisFor = (el: ElementNode) =>
  axisOf(kit.stringAttr(el, 'min'), kit.stringAttr(el, 'max'), kit.stringAttr(el, 'step'));
const within = (axis: Axis, value: Fraction): boolean =>
  compare(value, axis.min) >= 0 && compare(value, axis.max) <= 0;

/** A field's place: its value, or the axis' start when it has none on the axis (the source then has an error). */
function placeOf(axis: Axis, slot: ElementNode): Fraction {
  const value = parseValue(kit.stringAttr(slot, 'at'));
  return value !== null && within(axis, value) ? value : axis.min;
}

/** The fields in the order the view shows them: along the axis, from its start. */
function fieldsOf(el: ElementNode, axis: Axis): ElementNode[] {
  return [...kit.children(el, SLOT)].sort((a, b) => compare(placeOf(axis, a), placeOf(axis, b)));
}

/** The engine has checked the manifest: min, max and step given, 2 to 12 events and 1 to 12 fields with ids. */
function validate(el: ElementNode, ctx: ValidateContext): void {
  const id = localId(el);
  const year = kindOf(el) === 'year';
  const axis = axisFor(el);
  if (axis === 'range') ctx.report('TIMELINE_RANGE', { id });
  else if (axis === 'step') ctx.report('TIMELINE_STEP', { id });
  else if (axis === 'ticks') ctx.report('TIMELINE_TICKS', { id, max: 101 });
  // On a year axis every value is a whole year: the axis' own, its stretches' and its fields' (one that is no number
  // at all has its own issue).
  const whole = (node: ElementNode, name: string) => (parseValue(kit.stringAttr(node, name))?.d ?? 1) === 1;
  const integers =
    ['min', 'max', 'step'].every((name) => whole(el, name)) &&
    kit.children(el, SPAN).every((span) => whole(span, 'from') && whole(span, 'to')) &&
    kit.children(el, SLOT).every((slot) => whole(slot, 'at'));
  if (year && !integers) ctx.report('TIMELINE_YEAR_INTEGER', { id });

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

  if (kit.boolAttr(el, 'unit') && (year || !within(axis, { n: 0, d: 1 }) || !within(axis, { n: 1, d: 1 })))
    ctx.report('TIMELINE_UNIT_OFF_AXIS', { id }, { severity: 'warning' });
  for (const span of kit.children(el, SPAN)) {
    const from = parseValue(kit.stringAttr(span, 'from'));
    const to = parseValue(kit.stringAttr(span, 'to'));
    if (from === null || to === null || compare(from, to) >= 0 || !within(axis, from) || !within(axis, to))
      ctx.report('TIMELINE_SPAN', { id, span: label(span) || localId(span) }, { child: span });
  }
  const taken: { value: Fraction; slot: string }[] = [];
  for (const slot of kit.children(el, SLOT)) {
    const at = kit.stringAttr(slot, 'at') ?? '';
    const value = parseValue(at);
    if (value === null || !within(axis, value)) {
      ctx.report('TIMELINE_SLOT_OFF_AXIS', { id, slot: localId(slot), at }, { child: slot });
      continue;
    }
    // A year axis has a place for the turn of the eras, but no year 0 an event could fall in.
    if (year && value.n === 0) ctx.report('TIMELINE_YEAR_ZERO', { id, slot: localId(slot) }, { child: slot });
    const first = taken.find((other) => compare(other.value, value) === 0);
    if (first !== undefined)
      ctx.report('TIMELINE_SLOT_SHARED', { id, slot: localId(slot), other: first.slot, at }, { child: slot });
    else taken.push({ value, slot: localId(slot) });
  }
}

/** One `choice` slot per field, along the axis; the answer is the opaque id of its event. */
function slots(el: ElementNode, ctx: CompileContext): readonly SlotSpec[] {
  const axis = axisFor(el);
  if (typeof axis !== 'object') return [];
  return fieldsOf(el, axis).map((slot) => ({
    id: ctx.opaque(localId(slot)),
    kind: 'choice',
    key: { correct: ctx.opaque(kit.stringAttr(slot, 'answer') ?? '') },
  }));
}

/** The public view: the prompt, the stretches, the events in authored order, the fields along the axis, no answers. */
function toView(el: ElementNode, ctx: CompileContext): ElementNode {
  const view = kit.publicView(el, timelineManifest, ctx);
  const axis = axisFor(el);
  const of = (tag: string) => view.children.filter((n): n is ElementNode => isElement(n, tag));
  const sources = kit.children(el, SLOT);
  const shown = of(SLOT);
  const fields =
    typeof axis === 'object'
      ? fieldsOf(el, axis).map((s) => shown[sources.indexOf(s)] as ElementNode)
      : shown;
  return { ...view, children: [...of('astl-prompt'), ...of(SPAN), ...of(EVENT), ...fields] };
}

export const timelineDefinition: ComponentDefinition = {
  manifest: timelineManifest,
  messages: timelineMessages,
  validate,
  slots,
  toView,
};
