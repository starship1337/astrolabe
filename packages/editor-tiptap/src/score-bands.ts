/**
 * Advice by score (`<astl-score-bands>`) once it is in the document: what its box on the surface reads (each band's
 * scores and colour, what is wrong with them) and does (a band added or taken away, its scores changed, whose points
 * they are). Each command writes into a transaction, so a caller makes it one undo step.
 */
import { type ScoreBand, scoreBandFaults } from '@astl/core';
import type { Node as PMNode } from '@tiptap/pm/model';
import { TextSelection, type Transaction } from '@tiptap/pm/state';
import { cursorFrom } from './blocks.js';

/** The node of `<astl-score-bands>`, a box on a page as its help is, and of the bands it holds. */
export const SCORE_BANDS = 'astlScoreBands';
export const SCORE_BAND = 'astlScoreBand';

type Attributes = Readonly<Record<string, string>>;

/** A band in the document: where it starts, its node, its scores (null: ones the engine refuses) and its colour. */
export interface BandAt {
  readonly pos: number;
  readonly node: PMNode;
  readonly range: ScoreBand | null;
  /** A slot of the group palette, by the band's place from the lowest: on the bar and beside its text. */
  readonly color: number;
}

/** The colours of the bands from the lowest, far apart one after another: magenta, gold, teal, then the rest. */
const COLORS: readonly number[] = [7, 4, 5, 3, 2, 1, 6, 8];

/** `min` or `max` as the engine reads it: a whole number from 0 to 100, `none` without one. */
function percentOf(value: string | undefined, none: number): number | null {
  if (value === undefined) return none;
  const n = /^\s*\d+\s*$/.test(value) ? Number(value) : Number.NaN;
  return n <= 100 ? n : null;
}

/** The scores of a band by its attributes, or null for ones the engine refuses (`SCORE_BAND_RANGE_INVALID`). */
export function rangeOf({ min, max }: Attributes): ScoreBand | null {
  const range = { min: percentOf(min, 0), max: percentOf(max, 100) };
  return range.min === null || range.max === null || range.min > range.max
    ? null
    : { min: range.min, max: range.max };
}

/** The bands of the box at `pos`, in the document's order. */
export function bandsOf(box: PMNode, pos: number): readonly BandAt[] {
  const bands: { pos: number; node: PMNode; range: ScoreBand | null }[] = [];
  box.forEach((node, offset) => {
    bands.push({ pos: pos + 1 + offset, node, range: rangeOf(node.attrs.attributes as Attributes) });
  });
  const lowest = [...bands].sort((a, b) => (a.range?.min ?? 101) - (b.range?.min ?? 101));
  return bands.map((band) => ({ ...band, color: COLORS[lowest.indexOf(band) % COLORS.length] ?? 1 }));
}

/** Where in the widest band a new one starts: its middle, on a round percentage (a multiple of 5) where one fits. */
function middleOf({ min, max }: ScoreBand): number {
  const middle = (min + max + 1) / 2;
  const round = Math.round(middle / 5) * 5;
  return round > min && round <= max ? round : Math.ceil(middle);
}

/**
 * Adds an empty band, the cursor in its line: for the lowest scores no band has, else for the upper half of the widest
 * band, which keeps the lower, so that each score still has one text. False, changing nothing, when every band is a
 * single percentage.
 */
export function addBandIn(tr: Transaction, box: PMNode, pos: number): boolean {
  const { paragraph, [SCORE_BAND]: type } = tr.doc.type.schema.nodes;
  if (paragraph === undefined || type === undefined) return false;
  const bands = bandsOf(box, pos);
  const known = bands.flatMap((band) => (band.range === null ? [] : [{ ...band, range: band.range }]));
  const [gap] = scoreBandFaults(known.map(({ range }) => range)).gaps;
  let range = gap;
  let at: number;
  if (gap !== undefined) {
    // Among bands in order, a new one goes in its place; else last.
    const next = known.find((band) => band.range.min > gap.max);
    at = next?.pos ?? pos + box.nodeSize - 1;
  } else {
    const [first, ...rest] = known;
    if (first === undefined) return false;
    const width = (band: typeof first) => band.range.max - band.range.min;
    const widest = rest.reduce((a, b) => (width(b) > width(a) ? b : a), first);
    if (width(widest) === 0) return false;
    const middle = middleOf(widest.range);
    range = { min: middle, max: widest.range.max };
    setRangeIn(tr, widest, { max: String(middle - 1) });
    at = widest.pos + widest.node.nodeSize;
  }
  if (range === undefined) return false;
  const attributes = {
    ...(range.min === 0 ? {} : { min: String(range.min) }),
    ...(range.max === 100 ? {} : { max: String(range.max) }),
  };
  tr.insert(at, type.create({ attributes }, paragraph.create()));
  tr.setSelection(TextSelection.create(tr.doc, at + 2));
  return true;
}

/**
 * Takes a band away; a cursor in it goes into the band after it, or with `back` (Backspace) to the end of the one before.
 * False, changing nothing, for the only band: the box goes instead.
 */
export function removeBandIn(
  tr: Transaction,
  box: PMNode,
  { pos, node }: Pick<BandAt, 'pos' | 'node'>,
  back = false,
): boolean {
  if (box.childCount < 2) return false;
  const before = back ? box.firstChild !== node : box.lastChild === node;
  const inside = tr.selection.from > pos && tr.selection.to < pos + node.nodeSize;
  tr.delete(pos, pos + node.nodeSize);
  if (inside) cursorFrom(tr, before ? pos - 1 : pos + 1, before ? -1 : 1);
  return true;
}

/** Writes where a band begins or ends; what it means without the attribute (0 or 100, an empty field) takes it away. */
export function setRangeIn(
  tr: Transaction,
  { pos, node }: Pick<BandAt, 'pos' | 'node'>,
  change: { readonly min?: string; readonly max?: string },
): void {
  const { min: _min, max: _max, ...rest } = node.attrs.attributes as Attributes;
  const { min = '', max = '' } = { ...(node.attrs.attributes as Attributes), ...change };
  tr.setNodeAttribute(pos, 'attributes', {
    ...(min === '' || min === '0' ? {} : { min }),
    ...(max === '' || max === '100' ? {} : { max }),
    ...rest,
  });
}
