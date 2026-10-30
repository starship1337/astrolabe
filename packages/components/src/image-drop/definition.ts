import {
  type CompileContext,
  type ComponentDefinition,
  type ElementNode,
  isElement,
  type SlotSpec,
  type ValidateContext,
} from '@astrolabe/core';
import { kit, normalise } from '@astrolabe/engine';
import { regionProblem } from '../picture.js';
import { imageDropManifest } from './manifest.js';
import { imageDropMessages } from './messages.js';

const ZONE = 'astl-image-drop-zone';
const LABEL = 'astl-image-drop-label';
/** Permutation salt of the labels. */
const SHUFFLE = 'labels';

const localId = (el: ElementNode): string => kit.stringAttr(el, 'id') ?? '';
const answerOf = (zone: ElementNode): string => kit.stringAttr(zone, 'answer') ?? '';
const hasLink = (node: ElementNode): boolean =>
  node.children.some((n) => isElement(n) && (n.tag === 'a' || hasLink(n)));

function validate(el: ElementNode, ctx: ValidateContext): void {
  const id = localId(el);
  // The engine requires `alt`; an empty one would leave the group of zones without a name.
  if ((kit.stringAttr(el, 'alt') ?? '').trim() === '') ctx.report('IMAGE_DROP_ALT_EMPTY', { id });
  const labels = kit.children(el, LABEL);
  const known = new Set(labels.map(localId));
  const taken = new Set<string>();
  for (const zone of kit.children(el, ZONE)) {
    const params = { id, zone: localId(zone) };
    const problem = regionProblem((name) => kit.stringAttr(zone, name));
    // Literal codes, so the docs can tell each one's severity.
    if (problem === 'incomplete') ctx.report('IMAGE_DROP_ZONE_INCOMPLETE', params, { child: zone });
    else if (problem === 'outside') ctx.report('IMAGE_DROP_ZONE_OUTSIDE', params, { child: zone });
    else if (problem === 'empty') ctx.report('IMAGE_DROP_ZONE_EMPTY', params, { child: zone });
    const answer = answerOf(zone);
    if (!known.has(answer)) {
      ctx.report('IMAGE_DROP_ANSWER_UNKNOWN', { ...params, answer }, { child: zone });
    } else if (taken.has(answer)) {
      const label = labels.find((l) => localId(l) === answer);
      const text = (label === undefined ? '' : kit.label(label)) || answer;
      ctx.report('IMAGE_DROP_LABEL_TWICE', { id, label: text }, { child: zone });
    }
    taken.add(answer);
  }
  const texts = new Set<string>();
  for (const label of labels) {
    const text = kit.label(label);
    // A label is a button: a link inside it is nested interactive content, and a click would both follow and pick.
    if (hasLink(label))
      ctx.report('IMAGE_DROP_LABEL_LINK', { id, label: text || localId(label) }, { child: label });
    if (text === '') {
      // A label that shows only a picture is named by its alt text: it needs one.
      if (kit.hasPicture(label))
        ctx.report('IMAGE_DROP_LABEL_ALT_EMPTY', { id, label: localId(label) }, { child: label });
      else ctx.report('IMAGE_DROP_LABEL_EMPTY', { id, label: localId(label) }, { child: label });
      continue;
    }
    // Students cannot tell two labels with the same text apart, so no placement of them grades fairly.
    const comparable = normalise(text, ctx.profile, ctx.lang);
    if (texts.has(comparable)) ctx.report('IMAGE_DROP_LABEL_DUPLICATE', { id, text }, { child: label });
    texts.add(comparable);
  }
  for (const prompt of kit.children(el, 'astl-prompt')) {
    if (kit.text(prompt).trim() === '') {
      ctx.report('IMAGE_DROP_PROMPT_EMPTY', { id }, { severity: 'warning', child: prompt });
    }
  }
}

/** One `choice` slot per zone, in source order; the answer is the opaque id of its right label. */
function slots(el: ElementNode, ctx: CompileContext): readonly SlotSpec[] {
  return kit.children(el, ZONE).map((zone) => ({
    id: ctx.opaque(localId(zone)),
    kind: 'choice',
    key: { correct: ctx.opaque(answerOf(zone)) },
  }));
}

/**
 * The public view: the prompt, the zones (without their answers or text) and the labels in a keyed order that is
 * never the source order, which authors often write in the order of the zones.
 */
function toView(el: ElementNode, ctx: CompileContext): ElementNode {
  const view = kit.publicView(el, imageDropManifest, ctx);
  const of = (tag: string) => view.children.filter((n): n is ElementNode => isElement(n, tag));
  const zones = of(ZONE).map((zone) => ({ ...zone, children: [] }));
  const labels = ctx.permute(of(LABEL), { salt: SHUFFLE, avoidOriginal: true });
  return { ...view, children: [...of('astl-prompt'), ...zones, ...labels] };
}

export const imageDropDefinition: ComponentDefinition = {
  manifest: imageDropManifest,
  messages: imageDropMessages,
  validate,
  slots,
  toView,
};
