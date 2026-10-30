import {
  type CompileContext,
  type ComponentDefinition,
  type ElementNode,
  isElement,
  type SlotSpec,
  type ValidateContext,
} from '@astrolabe/core';
import { kit } from '@astrolabe/engine';
import { centreOf, type Read, readingOrder, readRegion, regionProblem } from '../picture.js';
import { hotspotManifest } from './manifest.js';
import { hotspotMessages } from './messages.js';

const REGION = 'astl-hotspot-region';

const localId = (el: ElementNode): string => kit.stringAttr(el, 'id') ?? '';
const reader =
  (el: ElementNode): Read =>
  (name) =>
    kit.stringAttr(el, name);
const isCorrect = (region: ElementNode): boolean => kit.boolAttr(region, 'correct');

/**
 * Areas in reading order of their centres: authors often draw the right ones first, and the source order would tell
 * keyboard and screen reader users ("area 1" is right) what the picture does not.
 */
const viewOrder = (regions: readonly ElementNode[]): ElementNode[] =>
  readingOrder(regions, (region) => centreOf(readRegion(reader(region))));

function validate(el: ElementNode, ctx: ValidateContext): void {
  const id = localId(el);
  // The engine requires `alt`; an empty one would leave the group of areas without a name.
  if ((kit.stringAttr(el, 'alt') ?? '').trim() === '') ctx.report('HOTSPOT_ALT_EMPTY', { id });
  const regions = kit.children(el, REGION);
  for (const region of regions) {
    const params = { id, region: localId(region) };
    const problem = regionProblem(reader(region));
    // Literal codes, so the docs can tell each one's severity.
    if (problem === 'incomplete') {
      const shape = readRegion(reader(region)).shape;
      ctx.report('HOTSPOT_REGION_INCOMPLETE', { ...params, shape }, { child: region });
    } else if (problem === 'points') ctx.report('HOTSPOT_REGION_POINTS', params, { child: region });
    else if (problem === 'outside') ctx.report('HOTSPOT_REGION_OUTSIDE', params, { child: region });
    else if (problem === 'empty') ctx.report('HOTSPOT_REGION_EMPTY', params, { child: region });
  }
  const correct = regions.filter(isCorrect).length;
  const multiple = kit.boolAttr(el, 'multiple');
  if (correct === 0) ctx.report('HOTSPOT_CORRECT_MISSING', { id });
  else if (!multiple && correct > 1) ctx.report('HOTSPOT_SINGLE_MANY_CORRECT', { id, count: correct });
  else if (correct === regions.length) ctx.report('HOTSPOT_ALL_CORRECT', { id }, { severity: 'warning' });
  for (const prompt of kit.children(el, 'astl-prompt')) {
    if (kit.text(prompt).trim() === '') {
      ctx.report('HOTSPOT_PROMPT_EMPTY', { id }, { severity: 'warning', child: prompt });
    }
  }
}

/** One flag slot per area, in view order, also in single mode: the student picks areas, not one of a list. */
function slots(el: ElementNode, ctx: CompileContext): readonly SlotSpec[] {
  return viewOrder(kit.children(el, REGION)).map((region) => ({
    id: ctx.opaque(localId(region)),
    kind: 'flag',
    key: { correct: isCorrect(region) },
  }));
}

/** The public view: the prompt, then the areas in view order without their (unused) text. */
function toView(el: ElementNode, ctx: CompileContext): ElementNode {
  const view = kit.publicView(el, hotspotManifest, ctx);
  const of = (tag: string) => view.children.filter((n): n is ElementNode => isElement(n, tag));
  const regions = of(REGION).map((region) => ({ ...region, children: [] }));
  return { ...view, children: [...of('astl-prompt'), ...viewOrder(regions)] };
}

export const hotspotDefinition: ComponentDefinition = {
  manifest: hotspotManifest,
  messages: hotspotMessages,
  validate,
  slots,
  toView,
};
