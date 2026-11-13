/**
 * How a placement of a picture, a figure or a component is written, and a new style's name: what the style form and a surface read, outside the
 * kit's first load. Everything a position writes has its logical form in the allow-list, so a page in any direction
 * reads the same; the player's narrow rule keeps `auto` margins and lets the others go.
 */
import type { EditorStyleChanges } from '@astl/core';
import { isStyleName } from '@astl/core/declarations';
import { styleMapOf } from './style-model.js';

/**
 * Where a picture, a figure or a component sits: in the line, floating at either side with text beside it, centred,
 * or filling.
 */
export type Placement = 'inline' | 'start' | 'end' | 'center' | 'full';

export const PLACEMENTS: readonly Placement[] = ['inline', 'start', 'end', 'center', 'full'];

/** @deprecated Use `Placement`: components are placed the same way. */
export type PicturePosition = Placement;

/** @deprecated Use `PLACEMENTS`. */
export const PICTURE_POSITIONS: readonly Placement[] = PLACEMENTS;

/** What a position may have written, also by hand: all of it goes before a new position is written. */
const POSITION_PROPERTIES = [
  'float',
  'display',
  'margin',
  ...['left', 'right', 'bottom'].map((side) => `margin-${side}`),
  'margin-inline',
  'margin-inline-start',
  'margin-inline-end',
  'margin-block-end',
];

/** The declarations of each position. */
const POSITION_STYLES: Readonly<Record<Placement, Readonly<Record<string, string>>>> = {
  inline: {},
  start: { float: 'inline-start', 'margin-inline-end': '16px', 'margin-block-end': '8px' },
  end: { float: 'inline-end', 'margin-inline-start': '16px', 'margin-block-end': '8px' },
  center: { display: 'block', 'margin-inline': 'auto' },
  full: { display: 'block', width: '100%' },
};

/** The position a `style` value says, also written by hand, with physical sides or `margin: 0 auto`. */
export function positionOf(style: string): Placement {
  const map = styleMapOf(style);
  const float = map.get('float');
  if (float === 'inline-start' || float === 'left') return 'start';
  if (float === 'inline-end' || float === 'right') return 'end';
  if (map.get('width') === '100%' && (map.get('display') === 'block' || !map.has('display'))) return 'full';
  const margin = map.get('margin')?.split(/\s+/);
  const centred =
    map.get('margin-inline') === 'auto' ||
    ['left', 'right'].every((side) => map.get(`margin-${side}`) === 'auto') ||
    (margin !== undefined && margin.length === 2 && margin[1] === 'auto');
  return centred ? 'center' : 'inline';
}

/**
 * The changes that put an element whose style is `style` at `position`; leaving "full width" lets go of its width. A
 * figure fills the line unless it has a width, so "centred" would not show on one without it (`figure`).
 */
export function positionChanges(position: Placement, style: string, figure = false): EditorStyleChanges {
  const changes: Record<string, string | null> = {};
  for (const name of POSITION_PROPERTIES) changes[name] = null;
  if (positionOf(style) === 'full') changes.width = null;
  if (figure && position === 'center' && (positionOf(style) === 'full' || !styleMapOf(style).has('width')))
    changes.width = '50%';
  return { ...changes, ...POSITION_STYLES[position] };
}

/** The changes that make an element whose style is `style` this wide: a handle and a field write the same. */
export function widthChanges(style: string, percent: number): EditorStyleChanges {
  return {
    width: `${percent}%`,
    // Narrower than the line, it is no longer "full width": what said so goes with it.
    ...(positionOf(style) === 'full' && percent < 100 ? { display: null } : {}),
  };
}

const PLACING: ReadonlySet<string> = new Set([...POSITION_PROPERTIES, 'width']);

/**
 * A `style` value in two: what places the element (its position and width) and the rest. A surface that frames an
 * element draws the first on the frame and the rest inside it.
 */
export function splitPlacement(style: string): { readonly placed: string; readonly rest: string } {
  const placed: string[] = [];
  const rest: string[] = [];
  for (const [name, value] of styleMapOf(style))
    (PLACING.has(name) ? placed : rest).push(`${name}: ${value}`);
  return { placed: placed.join('; '), rest: rest.join('; ') };
}

/** The width a `style` value gives in percent, or null: none, or another unit. */
export function widthPercent(style: string): number | null {
  const match = /^(\d+(?:\.\d+)?)%$/.exec(styleMapOf(style).get('width') ?? '');
  return match === null ? null : Number(match[1]);
}

/** A name for a new style from its label: lowercase letters, digits and dashes, the format's grammar, not taken. */
export function styleNameFrom(label: string, taken: ReadonlySet<string>): string {
  const plain = label
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/[łŁ]/g, 'l')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^[^a-z]+|-+$/g, '')
    .slice(0, 56);
  const base = isStyleName(plain) ? plain : 'style';
  if (base !== 'style' && !taken.has(base)) return base;
  let n = 1;
  while (taken.has(`${base}-${n}`)) n++;
  return `${base}-${n}`;
}
