/**
 * Geometry of the picture types (hotspot regions, image-drop zones, image-label pins), shared by their definitions
 * (validation, view order) and their elements (layout). Coordinates are percent of the picture, which never mirrors:
 * x of its width from the left edge, y of its height from the top. A circle's radius is percent of the width, so it
 * stays round on a picture of any shape. No imports: the engine side and the student side both load it.
 */

export type Shape = 'rect' | 'circle' | 'polygon';
export type Point = readonly [x: number, y: number];

/** Fewest and most points a polygon takes. */
export const MIN_POINTS = 3;
export const MAX_POINTS = 64;

/** A zone of a picture: a rectangle (x, y its top-left corner), a circle (x, y its centre) or a polygon. */
export interface Region {
  readonly shape: Shape;
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
  /** The radius of a circle, in percent of the picture's width. */
  readonly r: number;
  readonly points: readonly Point[];
}

/** Reads one attribute of a zone: definitions read source nodes, elements DOM elements. */
export type Read = (name: string) => string | null;

/** What a region lacks: a value of its shape, valid points, room inside the picture, an area. */
export type RegionProblem = 'incomplete' | 'points' | 'outside' | 'empty';

/** The decimal grammar of number attributes (a dot, no exponent), as the engine checks them. */
const DECIMAL = /^-?(\d+(\.\d+)?|\.\d+)$/;
/** Sums of decimals such as 33.3 + 66.7 land a hair past 100. */
const EPSILON = 1e-9;

const numberOf = (value: string | null): number | null =>
  value !== null && DECIMAL.test(value.trim()) ? Number(value) : null;

/** Polygon points written as `x,y x,y ...`; null when one is not two numbers. */
export function parsePoints(value: string | null): Point[] | null {
  const pairs = (value ?? '').trim().split(/\s+/).filter(Boolean);
  const points: Point[] = [];
  for (const pair of pairs) {
    const [x = null, y = null, extra] = pair.split(',').map((n) => numberOf(n));
    if (x === null || y === null || extra !== undefined) return null;
    points.push([x, y]);
  }
  return points;
}

const shapeOf = (read: Read): Shape => {
  const shape = read('shape');
  return shape === 'circle' || shape === 'polygon' ? shape : 'rect';
};

/** The region the attributes describe; a missing or unreadable value reads as 0 (views are validated). */
export function readRegion(read: Read): Region {
  const n = (name: string) => numberOf(read(name)) ?? 0;
  return {
    shape: shapeOf(read),
    x: n('x'),
    y: n('y'),
    width: n('width'),
    height: n('height'),
    r: n('r'),
    points: parsePoints(read('points')) ?? [],
  };
}

/** Twice the signed area of a polygon (shoelace). */
function shoelace(points: readonly Point[]): number {
  let sum = 0;
  points.forEach(([x, y], i) => {
    const [nx, ny] = points[(i + 1) % points.length] ?? [x, y];
    sum += x * ny - nx * y;
  });
  return sum;
}

/**
 * What is wrong with a region, or null. The engine has checked each value against the manifest (numbers from 0 to
 * 100, a radius up to 50); this adds what spans values: every value of the shape there, polygons of 3 to 64 points
 * inside the picture, a rectangle or a circle's width inside it, and an area. A circle's height depends on the
 * picture's shape, which the source need not say.
 */
export function regionProblem(read: Read): RegionProblem | null {
  const shape = shapeOf(read);
  const has = (...names: string[]) => names.every((name) => numberOf(read(name)) !== null);
  if (shape === 'polygon') {
    const points = parsePoints(read('points'));
    if (points === null || points.length < MIN_POINTS || points.length > MAX_POINTS) return 'points';
    if (points.some(([x, y]) => x < 0 || x > 100 || y < 0 || y > 100)) return 'outside';
    return Math.abs(shoelace(points)) > EPSILON ? null : 'empty';
  }
  const { x, y, width, height, r } = readRegion(read);
  if (shape === 'circle') {
    if (!has('x', 'y', 'r')) return 'incomplete';
    if (x - r < -EPSILON || x + r > 100 + EPSILON || y < 0 || y > 100) return 'outside';
    return r > 0 ? null : 'empty';
  }
  if (!has('x', 'y', 'width', 'height')) return 'incomplete';
  if (x < 0 || y < 0 || x + width > 100 + EPSILON || y + height > 100 + EPSILON) return 'outside';
  return width > 0 && height > 0 ? null : 'empty';
}

export interface Bounds {
  readonly left: number;
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
}

/**
 * A region's bounding box in percent. `aspect` is the picture's width over its height: a circle's radius in percent
 * of the height is its radius in percent of the width times the aspect.
 */
export function boundsOf(region: Region, aspect: number): Bounds {
  const { shape, x, y, width, height, r, points } = region;
  if (shape === 'circle') return { left: x - r, top: y - r * aspect, right: x + r, bottom: y + r * aspect };
  if (shape === 'rect') return { left: x, top: y, right: x + width, bottom: y + height };
  // A loop, not Math.min(...xs): any number of points stays off the call stack.
  const box = { left: 100, top: 100, right: 0, bottom: 0 };
  for (const [px, py] of points) {
    box.left = Math.min(box.left, px);
    box.top = Math.min(box.top, py);
    box.right = Math.max(box.right, px);
    box.bottom = Math.max(box.bottom, py);
  }
  return box;
}

/** Where a region's marker sits: its centre (the centre of the bounding box of a polygon). */
export function centreOf(region: Region): Point {
  if (region.shape === 'circle') return [region.x, region.y];
  const box = boundsOf(region, 1);
  return [(box.left + box.right) / 2, (box.top + box.bottom) / 2];
}

/** A region's area in square percent of the picture (`aspect` as in `boundsOf`). */
export function areaOf(region: Region, aspect: number): number {
  if (region.shape === 'circle') return Math.PI * region.r * region.r * aspect;
  if (region.shape === 'rect') return region.width * region.height;
  return Math.abs(shoelace(region.points)) / 2;
}

/** Items in reading order of their centres: top to bottom, then left to right (the source order breaks ties). */
export function readingOrder<T>(items: readonly T[], centre: (item: T) => Point): T[] {
  return items
    .map((item, index) => ({ item, index, at: centre(item) }))
    .sort((a, b) => a.at[1] - b.at[1] || a.at[0] - b.at[0] || a.index - b.index)
    .map(({ item }) => item);
}
