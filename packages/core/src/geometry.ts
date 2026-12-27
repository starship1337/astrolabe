/** Lines and boxes on a sheet: what graphs (graph.ts) and figures (figure.ts) are cut by and keep clear of. */
import type { DrawingBox, DrawingPoint } from './drawing.js';

/** The point `part` of the way from one to another. */
export const between = (a: DrawingPoint, b: DrawingPoint, part = 0.5): DrawingPoint => [
  a[0] + (b[0] - a[0]) * part,
  a[1] + (b[1] - a[1]) * part,
];

/** The part of the line from `a` to `b` that lies in a box, as how much of the way it begins and ends; null for none. */
export function inBox(
  a: DrawingPoint,
  b: DrawingPoint,
  { x, y, width, height }: DrawingBox,
): readonly [from: number, to: number] | null {
  let [from, to] = [0, 1];
  const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
  // How fast it goes towards each edge, and how far it is from there (Liang and Barsky).
  const edges = [
    [-dx, a[0] - x],
    [dx, x + width - a[0]],
    [-dy, a[1] - y],
    [dy, y + height - a[1]],
  ] as const;
  for (const [speed, room] of edges) {
    if (speed === 0 && room < 0) return null;
    if (speed < 0) from = Math.max(from, room / speed);
    if (speed > 0) to = Math.min(to, room / speed);
  }
  return from > to ? null : [from, to];
}

/** Whether two boxes share any of the sheet. */
export const overlap = (a: DrawingBox, b: DrawingBox): boolean =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
