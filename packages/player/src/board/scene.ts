/**
 * The geometry of a board's scene (`@astl/core/drawing`): what a pointer meets, what a frame holds, how items move and
 * stretch, where points snap on the squares, and how large the sheet is. Pure functions, in the scene's units.
 */
import {
  axisSides,
  DRAWING_SQUARE,
  type DrawingAxes,
  type DrawingBox,
  type DrawingFigure,
  type DrawingItem,
  type DrawingPoint,
  type DrawingSolid,
  drawingBox,
  isFigure,
  sectorArc,
  turned,
} from '@astl/core/drawing';

const G = DRAWING_SQUARE;

/** How far a point is from the line between two others. */
export function distance(p: DrawingPoint, a: DrawingPoint, b: DrawingPoint): number {
  const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
  const length = dx * dx + dy * dy;
  const k = length === 0 ? 0 : Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / length));
  return Math.hypot(p[0] - a[0] - k * dx, p[1] - a[1] - k * dy);
}

/**
 * Fewer points for the same line (Ramer-Douglas-Peucker): what is left out lies within `tolerance` of what stays. A
 * pointer reports a point every pixel or two, and a drawing keeps about a tenth of them.
 */
export function simplify(points: readonly DrawingPoint[], tolerance = 0.6): readonly DrawingPoint[] {
  const kept = new Set([0, points.length - 1]);
  const spans: [number, number][] = [[0, points.length - 1]];
  for (let span = spans.pop(); span !== undefined; span = spans.pop()) {
    const [from, to] = span;
    let [far, at] = [tolerance, -1];
    for (let i = from + 1; i < to; i++) {
      const off = distance(
        points[i] as DrawingPoint,
        points[from] as DrawingPoint,
        points[to] as DrawingPoint,
      );
      if (off > far) [far, at] = [off, i];
    }
    if (at < 0) continue;
    kept.add(at);
    spans.push([from, at], [at, to]);
  }
  return points.filter((_, i) => kept.has(i));
}

const inside = (p: DrawingPoint, box: DrawingBox, pad: number): boolean =>
  p[0] >= box.x - pad &&
  p[0] <= box.x + box.width + pad &&
  p[1] >= box.y - pad &&
  p[1] <= box.y + box.height + pad;

/** What a point, `reach` units wide, meets of an item. */
type Met = 'line' | 'inside' | null;
/** The same of a figure: `figureMeets`, which comes with what draws figures; none is there to meet before that. */
export type MeetsFigure = (item: DrawingFigure | DrawingSolid, p: DrawingPoint, reach: number) => Met;
const NEVER: MeetsFigure = () => null;

/**
 * Whether a point, `reach` units wide, is on an item's line (all of a text or a formula), inside its shape or its axes,
 * or off it.
 */
export function meets(item: DrawingItem, p: DrawingPoint, reach: number, figures: MeetsFigure = NEVER): Met {
  switch (item.type) {
    case 'pen': {
      const { points } = item;
      const on = points.some((point, i) => distance(p, points[i - 1] ?? point, point) <= reach);
      return on ? 'line' : null;
    }
    case 'line':
    case 'arrow':
      return distance(p, item.from, item.to) <= reach ? 'line' : null;
    case 'text':
    case 'formula':
      return inside(p, drawingBox(item), 4) ? 'line' : null;
    case 'ellipse': {
      const { x, y, width, height } = drawingBox(item);
      const [rx, ry] = [Math.max(1, width / 2), Math.max(1, height / 2)];
      const [dx, dy] = [p[0] - x - width / 2, p[1] - y - height / 2];
      // 1 on the line, less inside it; how fast it changes there says how far the line is.
      const k = Math.hypot(dx / rx, dy / ry);
      if ((Math.abs(k - 1) * k) / Math.hypot(dx / rx ** 2, dy / ry ** 2) <= reach) return 'line';
      return k < 1 ? 'inside' : null;
    }
    case 'rect': {
      const box = drawingBox(item);
      if (!inside(p, box, reach)) return null;
      return inside(p, box, -reach) ? 'inside' : 'line';
    }
    // Never on their line: what is drawn on axes is easy to meet, and an eraser that goes over them leaves them.
    case 'axes':
      return inside(p, drawingBox(item), reach) ? 'inside' : null;
    default:
      return figures(item, p, reach);
  }
}

/** The item under a point: the topmost whose line it is on, else the smallest shape it is inside. */
export function itemAt(
  items: readonly DrawingItem[],
  p: DrawingPoint,
  reach: number,
  figures: MeetsFigure = NEVER,
): DrawingItem | null {
  let within: DrawingItem | null = null;
  let least = Infinity;
  for (const item of items.toReversed()) {
    const met = meets(item, p, reach, figures);
    if (met === 'line') return item;
    if (met === null) continue;
    const { width, height } = bodyOf(item);
    if (width * height < least) [within, least] = [item, width * height];
  }
  return within;
}

/** The box of an item without the room for a figure's labels, which stand around it. */
export function bodyOf(item: DrawingItem): DrawingBox {
  if (!isFigure(item)) return drawingBox(item);
  if (item.type !== 'solid') return drawingBox({ type: item.type, points: item.points });
  const { type, kind, at, size } = item;
  return drawingBox({ type, kind, at, size });
}

/** The box around items, or null without any; `boxOf` says how large each of them is. */
export function boxAround(
  items: readonly DrawingItem[],
  boxOf: (item: DrawingItem) => DrawingBox = drawingBox,
): DrawingBox | null {
  if (items.length === 0) return null;
  const boxes = items.map(boxOf);
  const x = Math.min(...boxes.map((box) => box.x));
  const y = Math.min(...boxes.map((box) => box.y));
  return {
    x,
    y,
    width: Math.max(...boxes.map((box) => box.x + box.width)) - x,
    height: Math.max(...boxes.map((box) => box.y + box.height)) - y,
  };
}

/** The box between two corners. */
export function boxBetween(a: DrawingPoint, b: DrawingPoint): DrawingBox {
  return {
    x: Math.min(a[0], b[0]),
    y: Math.min(a[1], b[1]),
    width: Math.abs(a[0] - b[0]),
    height: Math.abs(a[1] - b[1]),
  };
}

/** Whether two boxes share any of the sheet. */
export const overlap = (a: DrawingBox, b: DrawingBox): boolean =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

/** The items that lie wholly in a frame. */
export function itemsIn(items: readonly DrawingItem[], frame: DrawingBox): readonly DrawingItem[] {
  return items.filter((item) => {
    const box = bodyOf(item);
    return inside([box.x, box.y], frame, 0) && inside([box.x + box.width, box.y + box.height], frame, 0);
  });
}

export function moveItem(item: DrawingItem, dx: number, dy: number): DrawingItem {
  const move = ([x, y]: DrawingPoint): DrawingPoint => [x + dx, y + dy];
  if ('points' in item) return { ...item, points: item.points.map(move) };
  if ('from' in item) return { ...item, from: move(item.from), to: move(item.to) };
  return { ...item, at: move(item.at) };
}

/** A move of `box` that keeps it on the sheet: past its left, top or right edge it goes no further. */
export function keepOn(
  box: DrawingBox,
  dx: number,
  dy: number,
  width: number,
): readonly [dx: number, dy: number] {
  // What lies past an edge already (drawn on a wider sheet) may stay there, and come back.
  const left = Math.min(0, -box.x);
  const right = Math.max(0, width - box.x - box.width);
  return [Math.max(left, Math.min(right, dx)), Math.max(Math.min(0, -box.y), dy)];
}

/** A move by whole squares that brings a box back onto a sheet so wide: past its left or its top edge nothing shows. */
export function backOn({ x, y, width }: DrawingBox, sheet: number): readonly [dx: number, dy: number] {
  const back = Math.min(0, Math.floor((sheet - x - width) / G) * G);
  return [back + Math.max(0, Math.ceil(-(x + back) / G) * G), Math.max(0, Math.ceil(-y / G) * G)];
}

/** An end of one of two axes, and where it stands. */
export interface AxisEnd {
  readonly axis: 'x' | 'y';
  readonly end: 'from' | 'to';
  readonly at: DrawingPoint;
}

/** The ends of axes, for those that do not end where they cross. */
export function endsOf({ at: [ox, oy], x, y }: DrawingAxes): readonly AxisEnd[] {
  const [left, right] = axisSides(x);
  const [below, above] = y === undefined ? [0, 0] : axisSides(y);
  const ends: readonly AxisEnd[] = [
    { axis: 'x', end: 'from', at: [ox - left * G, oy] },
    { axis: 'x', end: 'to', at: [ox + right * G, oy] },
    { axis: 'y', end: 'from', at: [ox, oy + below * G] },
    { axis: 'y', end: 'to', at: [ox, oy - above * G] },
  ];
  return ends.filter(({ at: [ex, ey] }) => ex !== ox || ey !== oy);
}

/** The points of a figure, the last one of a sector on its arc, at the distance of the second from the centre. */
function pointsOf(item: DrawingFigure): readonly DrawingPoint[] {
  const [centre, start] = item.points;
  if (item.type === 'polygon' || centre === undefined || start === undefined) return item.points;
  const { radius, from, turn } = sectorArc(item);
  return [centre, start, turned(centre, from + turn, radius)];
}

/**
 * The points an item is stretched by: a line's ends, the corners of a shape and of a solid's box (the opposite of corner
 * `i` is `3 - i`), the points of a figure, the ends of axes. None for the pen's lines, texts and formulas, nor for a
 * point, which is moved.
 */
export function gripsOf(item: DrawingItem): readonly DrawingPoint[] {
  if (item.type === 'line' || item.type === 'arrow') return [item.from, item.to];
  if (item.type === 'axes') return endsOf(item).map(({ at }) => at);
  if (item.type === 'polygon' || item.type === 'sector') return item.points.length > 1 ? pointsOf(item) : [];
  if (item.type !== 'rect' && item.type !== 'ellipse' && item.type !== 'solid') return [];
  const [x, y] = item.at;
  const [width, height] = item.size;
  return [
    [x, y],
    [x + width, y],
    [x, y + height],
    [x + width, y + height],
  ];
}

/** The point a grip keeps a direction from (Shift): the opposite corner, a line's other end, a figure's point before. */
export function heldOf(item: DrawingItem, index: number): DrawingPoint {
  let other = -1 - index;
  // The arc of a sector turns around its centre.
  if (item.type === 'sector') other = index === 0 ? 1 : 0;
  // Before the first point of an open figure there is none.
  if (item.type === 'polygon') other = index === 0 && item.open ? 1 : index - 1;
  return gripsOf(item).at(other) as DrawingPoint;
}

/**
 * An item with its grip `index` at another point: a line's end, a figure's point, or a corner of a shape, whose opposite
 * stays. Axes are pulled by what they are drawn with (graphs.ts).
 */
export function stretchItem(item: DrawingItem, index: number, to: DrawingPoint): DrawingItem {
  if (item.type === 'line' || item.type === 'arrow')
    return index === 0 ? { ...item, from: to } : { ...item, to };
  if (item.type === 'polygon' || item.type === 'sector') {
    const stretched = { ...item, points: pointsOf(item).with(index, to) };
    return { ...stretched, points: pointsOf(stretched) };
  }
  if (item.type !== 'rect' && item.type !== 'ellipse' && item.type !== 'solid') return item;
  const { x, y, width, height } = boxBetween(gripsOf(item)[3 - index] as DrawingPoint, to);
  return { ...item, at: [x, y], size: [width, height] };
}

/** The nearest corner of the squares. */
export const snap = ([x, y]: DrawingPoint): DrawingPoint => [Math.round(x / G) * G, Math.round(y / G) * G];

/** The point on the sheet nearest to `p`: nothing is drawn past its edges, or so near them that `room` is not left. */
export const onSheet = ([x, y]: DrawingPoint, width: number, height: number, room = 0): DrawingPoint => [
  Math.max(room, Math.min(width - room, x)),
  Math.max(room, Math.min(height, y)),
];

/** The room that the labels around a figure take on each side of it, in whole squares. */
export const labelRoom = (item: DrawingItem): number =>
  Math.ceil((bodyOf(item).x - drawingBox(item).x) / G) * G;

/**
 * The end of a line from `from` that keeps to a direction (Shift): every 15 degrees. On squares, a level, upright or
 * diagonal line still ends on a corner of them.
 */
export function straightEnd(from: DrawingPoint, p: DrawingPoint, squares: boolean): DrawingPoint {
  const [dx, dy] = [p[0] - from[0], p[1] - from[1]];
  const turn = Math.round(Math.atan2(dy, dx) / (Math.PI / 12));
  const angle = (turn * Math.PI) / 12;
  const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
  let length = dx * cos + dy * sin;
  if (squares && turn % 3 === 0) {
    const step = turn % 6 === 0 ? G : G * Math.SQRT2;
    length = Math.round(length / step) * step;
  }
  return [from[0] + cos * length, from[1] + sin * length];
}

/** The corner of a square or a circle's box opposite `from` (Shift), as far as `p` goes the farther way. */
export function evenCorner(from: DrawingPoint, p: DrawingPoint, squares: boolean): DrawingPoint {
  const [dx, dy] = [p[0] - from[0], p[1] - from[1]];
  let side = Math.max(Math.abs(dx), Math.abs(dy));
  if (squares) side = Math.round(side / G) * G;
  return [from[0] + (dx < 0 ? -side : side), from[1] + (dy < 0 ? -side : side)];
}

/** A length in squares, to a tenth. */
export const squaresOf = (units: number): number => Math.round((Math.abs(units) / G) * 10) / 10;

export interface Sheet {
  /** The sheet in the scene's units. */
  readonly width: number;
  readonly height: number;
  /** CSS pixels a unit takes. */
  readonly scale: number;
}

/** How far right and down a sheet's items and the picture under them reach, with room to go on under the items. */
function extentOf(
  items: readonly DrawingItem[],
  picture: DrawingBox | null,
  room = 4 * G,
): readonly [number, number] {
  const box = boxAround(items);
  const right = box === null ? 0 : box.x + box.width;
  const bottom = box === null ? 0 : box.y + box.height + room;
  return picture === null
    ? [right, bottom]
    : [Math.max(right, picture.x + picture.width), Math.max(bottom, picture.y + picture.height + G)];
}

/** At least `least` wide; with a square free beside what reaches past it, or a line to the edge would widen a sheet. */
const wideAs = (least: number, right: number): number => (right > least ? right + G : least);

/**
 * The sheet on the page: as wide as its place and at least `rows` squares high. It grows down with what is on it, by
 * whole squares; what is wider than the place (a drawing made on a wider screen) shrinks to fit it.
 */
export function sheetOnPage(
  place: number,
  rows: number,
  items: readonly DrawingItem[],
  picture: DrawingBox | null,
): Sheet {
  const [right, bottom] = extentOf(items, picture);
  const least = Math.max(1, place);
  const width = wideAs(least, right);
  return { width, height: Math.max(rows, Math.ceil(bottom / G)) * G, scale: least / width };
}

/**
 * The sheet in a place it scrolls in: it fills the place and grows down with what is on it, by whole squares. What is
 * wider than the place (drawn in the whole window) shrinks to fit it, as on the page.
 */
export function sheetInPlace(
  [place, high]: readonly [width: number, height: number],
  items: readonly DrawingItem[],
  picture: DrawingBox | null,
): Sheet {
  const { width, height, scale } = sheetOnPage(place, 0, items, picture);
  return { width, height: Math.max(high / scale, height), scale };
}

/** What the tools take on the lower corners of a window as narrow as they come, in two rows, in CSS pixels. */
const CORNERS = 132;

/**
 * The sheet in the whole window, at a zoom: it fills the window and holds everything. Its lowest item can be scrolled up
 * over the tools on its corners: over a keyboard on a phone there is no more in sight than that. Zoomed in, it is as
 * large as at full size, so there is all of it to go over and the point zoomed at can stay in its place.
 */
export function sheetInWindow(
  window: readonly [width: number, height: number],
  zoom: number,
  items: readonly DrawingItem[],
  picture: DrawingBox | null,
): Sheet {
  const [right, bottom] = extentOf(items, picture, Math.max(4 * G, CORNERS / zoom));
  const [width, height] = window.map((side) => side / Math.min(1, zoom)) as [number, number];
  return { width: wideAs(width, right), height: Math.max(height, bottom), scale: zoom };
}
