import {
  type CompileContext,
  type ComponentDefinition,
  type ElementNode,
  isElement,
  type SlotSpec,
  type ValidateContext,
} from '@astl/core';
import { kit } from '@astl/engine';
import { centreOf, type Read, readingOrder, readRegion, regionProblem } from '../picture.js';
import { colorManifest } from './manifest.js';
import { colorMessages } from './messages.js';

const SWATCH = 'astl-color-swatch';
const REGION = 'astl-color-region';

/** The most sectors of a circle a finger still finds; the manifest's limit is a rectangle's. */
const MAX_SECTORS = 24;
/** The most parts in a row: the manifest's limit, which a row worked out from the number of parts must keep too. */
const MAX_COLUMNS = 12;

const localId = (el: ElementNode): string => kit.stringAttr(el, 'id') ?? '';
const shapeOf = (el: ElementNode): string =>
  kit.enumAttr(el, 'shape', ['picture', 'circle', 'rect'], 'picture');
const answerOf = (region: ElementNode): string => kit.stringAttr(region, 'answer') ?? '';
const countOf = (swatch: ElementNode): number => kit.intAttr(swatch, 'count') ?? 0;
const reader =
  (el: ElementNode): Read =>
  (name) =>
    kit.stringAttr(el, name);

/**
 * How many parts of a rectangle stand in a row: as written, or the fewest that fill whole rows no shorter than the
 * columns (8 parts: 4 in a row; a prime number: all in one).
 */
function columnsOf(parts: number, written: number | null): number {
  if (written !== null) return written;
  let columns = Math.ceil(Math.sqrt(parts));
  while (parts % columns !== 0) columns++;
  return columns;
}

/** Areas in reading order of their centres, whatever the order they were drawn in: the arrow keys go along them. */
const viewOrder = (regions: readonly ElementNode[]): ElementNode[] =>
  readingOrder(regions, (region) => centreOf(readRegion(reader(region))));

function validatePicture(el: ElementNode, ctx: ValidateContext, swatches: readonly ElementNode[]): void {
  const id = localId(el);
  if ((kit.stringAttr(el, 'src') ?? '').trim() === '') ctx.report('COLOR_PICTURE_MISSING', { id });
  // The areas are a group of buttons named by the picture's alt text.
  else if ((kit.stringAttr(el, 'alt') ?? '').trim() === '') ctx.report('COLOR_ALT_EMPTY', { id });
  const regions = kit.children(el, REGION);
  const colors = new Set(swatches.map(localId));
  for (const region of regions) {
    const params = { id, region: localId(region) };
    const problem = regionProblem(reader(region));
    // Literal codes, so the docs can tell each one's severity.
    if (problem === 'incomplete') {
      const shape = readRegion(reader(region)).shape;
      ctx.report('COLOR_REGION_INCOMPLETE', { ...params, shape }, { child: region });
    } else if (problem === 'points') ctx.report('COLOR_REGION_POINTS', params, { child: region });
    else if (problem === 'outside') ctx.report('COLOR_REGION_OUTSIDE', params, { child: region });
    else if (problem === 'empty') ctx.report('COLOR_REGION_EMPTY', params, { child: region });
    const answer = answerOf(region);
    if (answer !== '' && !colors.has(answer))
      ctx.report('COLOR_ANSWER_UNKNOWN', { ...params, answer }, { child: region });
  }
  if (regions.length === 0) ctx.report('COLOR_REGIONS_MISSING', { id });
  else if (regions.every((region) => answerOf(region) === '')) ctx.report('COLOR_ANSWER_MISSING', { id });
}

function validateParts(el: ElementNode, ctx: ValidateContext, swatches: readonly ElementNode[]): void {
  const id = localId(el);
  const count = swatches.reduce((sum, swatch) => sum + countOf(swatch), 0);
  if (count === 0) ctx.report('COLOR_COUNT_MISSING', { id });
  const parts = kit.intAttr(el, 'parts');
  if (parts === null) {
    ctx.report('COLOR_PARTS_MISSING', { id });
    return;
  }
  if (count > parts) ctx.report('COLOR_COUNT_TOO_MANY', { id, count, parts });
  if (shapeOf(el) === 'circle') {
    if (parts > MAX_SECTORS) ctx.report('COLOR_PARTS_TOO_MANY', { id, parts, max: MAX_SECTORS });
    return;
  }
  const written = kit.intAttr(el, 'columns');
  const columns = columnsOf(parts, written);
  if (parts % columns !== 0 || columns > MAX_COLUMNS)
    ctx.report('COLOR_PARTS_UNEVEN', { id, parts, columns: written ?? 'none' });
}

function validate(el: ElementNode, ctx: ValidateContext): void {
  const swatches = kit.children(el, SWATCH);
  const seen = new Set<string>();
  for (const swatch of swatches) {
    const color = kit.stringAttr(swatch, 'color') ?? '';
    if (color !== '' && seen.has(color))
      ctx.report('COLOR_SWATCH_DUPLICATE', { id: localId(el), color }, { child: swatch });
    seen.add(color);
  }
  if (shapeOf(el) === 'picture') validatePicture(el, ctx, swatches);
  else validateParts(el, ctx, swatches);
}

/**
 * A picture: one mark slot per area, in view order. A shape: one count slot per colour, whose solution takes the parts
 * after those of the colours before it, so that the example of all of them can be painted.
 */
function slots(el: ElementNode, ctx: CompileContext): readonly SlotSpec[] {
  if (shapeOf(el) === 'picture')
    return viewOrder(kit.children(el, REGION)).map((region) => {
      const answer = answerOf(region);
      const correct = answer === '' ? '' : ctx.opaque(answer);
      return { id: ctx.opaque(localId(region)), kind: 'mark', key: { correct } };
    });
  const of = kit.intAttr(el, 'parts') as number;
  let from = 1;
  return kit.children(el, SWATCH).map((swatch) => {
    const count = countOf(swatch);
    const key = { count, of, from: count === 0 ? 1 : from };
    from += count;
    return { id: ctx.opaque(localId(swatch)), kind: 'count', key };
  });
}

const without = (attrs: Readonly<Record<string, string>>, names: readonly string[]): Record<string, string> =>
  Object.fromEntries(Object.entries(attrs).filter(([name]) => !names.includes(name)));

/**
 * The public view: the prompt, the colours, then the areas in view order, none with its (unused) text. It holds only
 * what its `shape` reads: an author who changed it may have left what belongs to another. A rectangle's `columns` are
 * always there, so the element works nothing out.
 */
function toView(el: ElementNode, ctx: CompileContext): ElementNode {
  const view = kit.publicView(el, colorManifest, ctx);
  const of = (tag: string) => view.children.filter((n): n is ElementNode => isElement(n, tag));
  const bare = (child: ElementNode): ElementNode => ({ ...child, children: [] });
  const shape = shapeOf(el);
  const children = [...of('astl-prompt'), ...of(SWATCH).map(bare)];
  if (shape === 'picture')
    return {
      ...view,
      attrs: without(view.attrs, ['parts', 'columns']),
      children: [...children, ...viewOrder(of(REGION).map(bare))],
    };
  const attrs = without(view.attrs, ['src', 'alt', 'width', 'height', 'columns']);
  if (shape === 'rect')
    attrs.columns = String(columnsOf(kit.intAttr(el, 'parts') as number, kit.intAttr(el, 'columns')));
  return { ...view, attrs, children };
}

export const colorDefinition: ComponentDefinition = {
  manifest: colorManifest,
  messages: colorMessages,
  validate,
  slots,
  toView,
};
