import { boundsOf, type Point, type Region } from '../picture.js';

/** Samples along each side of an area's box, and corners of the polygon that stands for a circle. */
const SAMPLES = 24;
const CORNERS = 32;

/** An area's outline as a polygon; both coordinates in percent of the picture's width. */
function polygonOf(region: Region, aspect: number): Point[] {
  if (region.shape === 'circle')
    return Array.from({ length: CORNERS }, (_, i): Point => {
      const angle = (i / CORNERS) * 2 * Math.PI;
      return [region.x + region.r * Math.cos(angle), region.y / aspect + region.r * Math.sin(angle)];
    });
  if (region.shape === 'polygon') return region.points.map(([x, y]): Point => [x, y / aspect]);
  const { left, top, right, bottom } = boundsOf(region, aspect);
  return [
    [left, top / aspect],
    [right, top / aspect],
    [right, bottom / aspect],
    [left, bottom / aspect],
  ];
}

/** How far a point is inside a polygon: the distance to its nearest edge, negative outside. */
function depth([x, y]: Point, polygon: readonly Point[]): number {
  let inside = false;
  let nearest = Number.POSITIVE_INFINITY;
  polygon.forEach(([ax, ay], i) => {
    const [bx, by] = polygon[(i + 1) % polygon.length] ?? [ax, ay];
    if (ay > y !== by > y && x < ax + ((bx - ax) * (y - ay)) / (by - ay)) inside = !inside;
    const length = (bx - ax) ** 2 + (by - ay) ** 2;
    const along = length === 0 ? 0 : ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / length;
    const t = Math.min(1, Math.max(0, along));
    nearest = Math.min(nearest, Math.hypot(x - ax - t * (bx - ax), y - ay - t * (by - ay)));
  });
  return inside ? nearest : -nearest;
}

/**
 * Where a mark on an area sits, in percent of the picture: where there is the most room round it, inside the area and
 * off the areas that lie on it (a button on a jacket). In the middle, when there is about as much room there.
 */
export function middleOf(region: Region, over: readonly Region[], aspect: number): Point {
  const own = polygonOf(region, aspect);
  const others = over.map((other) => polygonOf(other, aspect));
  const room = (at: Point) => Math.min(depth(at, own), ...others.map((other) => -depth(at, other)));
  const { left, top, right, bottom } = boundsOf(region, aspect);
  let best: Point = [(left + right) / 2, (top + bottom) / 2 / aspect];
  let most = room(best);
  if (most > 0) most *= 1.1;
  for (let row = 1; row < SAMPLES; row++)
    for (let column = 1; column < SAMPLES; column++) {
      const at: Point = [
        left + ((right - left) * column) / SAMPLES,
        (top + ((bottom - top) * row) / SAMPLES) / aspect,
      ];
      const here = room(at);
      if (here > most) [best, most] = [at, here];
    }
  return [best[0], best[1] * aspect];
}
