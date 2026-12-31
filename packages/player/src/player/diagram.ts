/**
 * Diagrams (`<astl-diagram>`), laid out and drawn by the player: each node placed from its measured size and its
 * diagram's shape, the lines between them drawn in an SVG under the nodes, plain or by hand (a sketch's wobble comes
 * from the view's `seed`, the same on every render). A diagram is laid out again whenever its width or a node's size
 * changes (an answer, a verdict, larger text) and when the page's faces finish loading (a late face moves words without
 * resizing the diagram). A layout is applied in the next frame, never inside the observer's callback, and the nodes stay
 * out of sight until the first one. Where a shape does not fit its width it takes its narrow form: a column for a chain
 * and a cycle (with the way back beside it), an outline for a tree, a map and a radial diagram, columns one under the
 * other for a T-chart; a map tries all its branches on one side first.
 *
 * For assistive technology a diagram is a list in reading order (the view's order), named by its shape and count; each
 * node says how it hangs on the others ("branch of: ...", "leads to: ...") in words read after its own; the SVG is
 * hidden. The SVG is built in the DOM and placed by the stylesheet, so a strict Content Security Policy allows it. A
 * module of its own, with its look and its strings: it comes with the views that have diagrams. The editor's surface
 * lays its diagrams out with it too (`watchDiagram`), on the source's nodes: their parents name ids where a view has
 * levels. There the lines stand in the host's own page, so their classes carry the library's prefix.
 */
import {
  createI18n,
  DIAGRAM_NODE_TAG,
  DIAGRAM_SHAPES,
  DIAGRAM_TAG,
  type DiagramShape,
  directionOf,
  type MessageCatalog,
  type Translate,
} from '@astl/core';
import { diagramCss } from '@astl/tokens';
import { css, unsafeCSS } from 'lit';
import en from '../messages/diagram/en.json' with { type: 'json' };
import pl from '../messages/diagram/pl.json' with { type: 'json' };
import { PLAYER_NAMESPACE, playerMessages } from '../messages.js';
import { runtime } from '../runtime.js';
import { n, type Point, random, smooth } from './pen.js';

/** The diagram strings of the player namespace: in this module, so a player without diagrams never loads them. */
export const diagramMessages: readonly MessageCatalog[] = [
  { namespace: PLAYER_NAMESPACE, locale: 'en', messages: en },
  { namespace: PLAYER_NAMESPACE, locale: 'pl', messages: pl },
];

const SVG_NS = 'http://www.w3.org/2000/svg';

const diagramSheet = css`
  ${unsafeCSS(diagramCss('.canvas', ":host([data-theme='hc']) .canvas"))}
`.styleSheet;

/** Adopts the diagrams' stylesheet in a player's root, once. */
export function adoptDiagramSheet(root: Node): void {
  if (
    diagramSheet !== undefined &&
    root instanceof ShadowRoot &&
    !root.adoptedStyleSheets.includes(diagramSheet)
  ) {
    root.adoptedStyleSheets = [...root.adoptedStyleSheets, diagramSheet];
  }
}

/** A rectangle in the diagram's own coordinates: `x` along its lines from the inline start, `y` down from its top. */
interface Box {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}

/** A node as a layout sees it: its element, its level and its parent's index (-1 for none). */
interface Item {
  readonly el: HTMLElement;
  readonly level: number;
  readonly parent: number;
}

/** What a layout draws: lines, arrows, a mind map's branches and words' lines, a sketch's boxes, the map's ellipse. */
type Mark =
  | {
      readonly kind: 'line';
      readonly points: readonly Point[];
      readonly head: boolean;
      readonly curve?: boolean;
    }
  | {
      readonly kind: 'branch';
      readonly from: Point;
      readonly to: Point;
      readonly w0: number;
      readonly w1: number;
      readonly palette: number;
    }
  | {
      readonly kind: 'under';
      readonly from: Point;
      readonly to: Point;
      readonly w: number;
      readonly palette: number;
    }
  | { readonly kind: 'box'; readonly box: Box; readonly palette: number }
  | {
      readonly kind: 'ellipse';
      readonly cx: number;
      readonly cy: number;
      readonly rx: number;
      readonly ry: number;
    };

interface Plan {
  /** The form it took, for the stylesheet (`data-layout`). */
  readonly layout: string;
  readonly boxes: readonly Box[];
  readonly height: number;
  readonly marks: readonly Mark[];
}

/** What a layout may ask: a node's size at a width (its own when null), and to give it a height. */
interface Ctx {
  readonly items: readonly Item[];
  readonly width: number;
  readonly em: number;
  measure(index: number, inline: number | null): { readonly w: number; readonly h: number };
  /**
   * A node's size with its lines no wider than `cap` where its words allow: its own width when that is narrower, its
   * longest word's when that is wider; null for its own width. Never breaks a word.
   */
  snug(index: number, cap: number | null): { readonly w: number; readonly h: number };
  stretch(index: number, block: number): void;
}

const isShape = (value: string | null): value is DiagramShape =>
  value !== null && (DIAGRAM_SHAPES as readonly string[]).includes(value);

const nodesOf = (diagram: HTMLElement): HTMLElement[] =>
  [...diagram.children].filter((child): child is HTMLElement => child.localName === DIAGRAM_NODE_TAG);

/**
 * The nodes with their levels and parents: from the view's `level`s (reading order, a parent the nearest node before at
 * the level above), or from a source's `parent`s (the editor's surface), as the engine reads them; a parent that names
 * no node, or would close a loop, hangs the node on the first.
 */
function structure(nodes: readonly HTMLElement[], shape: DiagramShape): Item[] {
  const branched = shape === 'tree' || shape === 'mindmap' || shape === 'tchart';
  if (!branched) {
    return nodes.map((el, i) => ({
      el,
      level: shape === 'radial' && i > 0 ? 1 : 0,
      parent: shape === 'radial' ? (i > 0 ? 0 : -1) : i - 1,
    }));
  }
  if (nodes.every((el) => el.hasAttribute('level'))) {
    const last: number[] = [];
    return nodes.map((el, i) => {
      const level = Math.max(0, Number.parseInt(el.getAttribute('level') ?? '0', 10) || 0);
      last[level] = i;
      last.length = level + 1;
      return { el, level, parent: level === 0 ? -1 : (last[level - 1] ?? -1) };
    });
  }
  // A source's ids and parents; the editor's surface writes them as data, never as the page's ids.
  const idOf = (el: HTMLElement) => el.dataset.id ?? el.id;
  const byId = new Map<string, number>();
  nodes.forEach((el, i) => {
    const id = idOf(el);
    if (id && !byId.has(id)) byId.set(id, i);
  });
  const named = nodes.map((el, i) => {
    const found = byId.get(el.dataset.parent ?? el.getAttribute('parent') ?? '');
    return found === undefined || found === i ? -1 : found;
  });
  if (shape === 'tchart') {
    const heads = named.flatMap((p, i) => (p === -1 ? [i] : [])).slice(0, 2);
    return nodes.map((el, i) => {
      if (heads.includes(i)) return { el, level: 0, parent: -1 };
      const p = named[i] ?? -1;
      return { el, level: 1, parent: heads.includes(p) ? p : (heads[0] ?? -1) };
    });
  }
  const parentOf = named.map((p, i) => (i === 0 ? -1 : p === -1 ? 0 : p));
  // A walk up that meets itself is a loop: hang the node on the first.
  parentOf.forEach((_, i) => {
    const seen = new Set<number>();
    let at = i;
    while (at !== -1 && !seen.has(at)) {
      seen.add(at);
      at = parentOf[at] ?? -1;
    }
    if (at !== -1) parentOf[i] = i === 0 ? -1 : 0;
  });
  const levelOf = (i: number): number => {
    let level = 0;
    for (let at = parentOf[i] ?? -1; at !== -1 && level <= nodes.length; at = parentOf[at] ?? -1) level++;
    return level;
  };
  return nodes.map((el, i) => ({ el, level: levelOf(i), parent: parentOf[i] ?? -1 }));
}

/** The children of each item, in order. */
const childrenOf = (items: readonly Item[]): number[][] => {
  const kids = items.map((): number[] => []);
  items.forEach((item, i) => {
    if (item.parent >= 0) kids[item.parent]?.push(i);
  });
  return kids;
};

/** The palette slot an item draws in: its own, else its branch's (a mind map gives each main branch the next slot). */
function palettes(items: readonly Item[], shape: DiagramShape): number[] {
  const own = items.map((item) => Number.parseInt(item.el.getAttribute('palette') ?? '', 10) || 0);
  const out: number[] = [];
  let main = 0;
  items.forEach((item, i) => {
    const mine = own[i] ?? 0;
    if (shape !== 'mindmap' || item.level === 0) out[i] = mine;
    else if (item.level === 1) out[i] = mine || (main++ % 8) + 1;
    else out[i] = mine || (out[item.parent] ?? 0);
  });
  return out;
}

const centre = (b: Box): Point => [b.x + b.w / 2, b.y + b.h / 2];
const grow = (b: Box, by: number): Box => ({ x: b.x - by, y: b.y - by, w: b.w + 2 * by, h: b.h + 2 * by });
const inside = ([x, y]: Point, b: Box): boolean => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h;
const overlap = (a: Box, b: Box): boolean =>
  a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

/** Where the segment from a box's centre towards `to` leaves the box. */
function edge(b: Box, to: Point): Point {
  const [cx, cy] = centre(b);
  const dx = to[0] - cx;
  const dy = to[1] - cy;
  const s = Math.min(Math.abs(b.w / 2 / (dx || 1e-9)), Math.abs(b.h / 2 / (dy || 1e-9)));
  return [cx + dx * s, cy + dy * s];
}

/** Moves every box (and nothing else) so the topmost starts at 0; returns the height they take. */
function settle(boxes: Box[]): number {
  const top = Math.min(...boxes.map((b) => b.y));
  const bottom = Math.max(...boxes.map((b) => b.y + b.h));
  for (let i = 0; i < boxes.length; i++) {
    const b = boxes[i] as Box;
    boxes[i] = { ...b, y: b.y - top };
  }
  return bottom - top;
}

/** A straight arrow between two points, its head at the end. */
const arrow = (from: Point, to: Point): Mark => ({ kind: 'line', points: [from, to], head: true });

/** Nodes one under the other, centred, arrows down from each to the next; `side` keeps room at the inline end. */
function column(ctx: Ctx, side = 0, arrows = true): { boxes: Box[]; height: number; marks: Mark[] } {
  const { items, width, em } = ctx;
  const w = Math.min(width - side, 24 * em);
  const x = (width - side - w) / 2;
  const gap = 2.2 * em;
  const boxes: Box[] = [];
  const marks: Mark[] = [];
  let y = 0;
  items.forEach((_, i) => {
    const { h } = ctx.measure(i, w);
    boxes.push({ x, y, w, h });
    if (arrows && i > 0) marks.push(arrow([x + w / 2, y - gap + 0.3 * em], [x + w / 2, y - 0.3 * em]));
    y += h + gap;
  });
  return { boxes, height: y - gap, marks };
}

/** A tree, a radial diagram or a map on a narrow screen: the first node on top, the others an indented list. */
function indented(ctx: Ctx, map: boolean, colours: readonly number[]): Plan {
  const { items, width, em } = ctx;
  const indent = (map ? 1.4 : 1.8) * em;
  const gap = (map ? 0.35 : 0.6) * em;
  const boxes: Box[] = [];
  const marks: Mark[] = [];
  const first = ctx.measure(0, map ? null : Math.min(width, 20 * em));
  const firstX = (width - first.w) / 2;
  // A map's centre stands in its ellipse: room for it above and below.
  const ring = map ? 0.75 * em : 0;
  boxes.push({ x: firstX, y: ring, w: first.w, h: first.h });
  let y = ring + first.h + ring + 1.1 * em;
  for (let i = 1; i < items.length; i++) {
    const item = items[i] as Item;
    const level = Math.max(1, item.level);
    // A map's main branches start at the edge, each a heading on its line; a tree's hang on the root's trunk.
    const x = 0.6 * em + (level - 1) * indent + (map ? (level > 1 ? 0.9 * em : 0) : indent);
    const { w, h } = ctx.measure(i, map ? null : Math.min(width - x, 22 * em));
    boxes.push({ x, y, w, h });
    y += h + gap;
  }
  const height = y - gap;
  if (map) {
    const c = boxes[0] as Box;
    marks.push({
      kind: 'ellipse',
      cx: c.x + c.w / 2,
      cy: c.y + c.h / 2,
      rx: c.w / 2 + 1 * em,
      ry: c.h / 2 + 0.7 * em,
    });
  }
  const kids = childrenOf(items);
  // A trunk down from each parent's start to its last child, a short line in to each child; none from a map's centre,
  // under which its main branches stand as headings.
  items.forEach((_, i) => {
    const children = (kids[i] ?? []).filter((k) => k > 0);
    if (children.length === 0 || (map && i === 0)) return;
    const p = boxes[i] as Box;
    const last = boxes[children[children.length - 1] as number] as Box;
    const trunkX = i === 0 ? 0.6 * em + 0.45 * em : p.x + 0.45 * em;
    const startY = i === 0 ? p.y + p.h + ring + 0.2 * em : p.y + p.h;
    const palette = map && i > 0 ? (colours[i] ?? 0) : 0;
    const childY = (b: Box) => (map ? b.y + b.h : b.y + b.h / 2);
    if (map)
      marks.push({
        kind: 'under',
        from: [trunkX, startY],
        to: [trunkX, childY(last)],
        w: 0.13 * em,
        palette,
      });
    else
      marks.push({
        kind: 'line',
        points: [
          [trunkX, startY],
          [trunkX, childY(last)],
        ],
        head: false,
      });
    for (const k of children) {
      const b = boxes[k] as Box;
      const c = map ? (colours[k] ?? 0) : 0;
      if (map)
        marks.push({
          kind: 'under',
          from: [trunkX, childY(b)],
          to: [b.x, childY(b)],
          w: 0.13 * em,
          palette: c,
        });
      else marks.push(arrow([trunkX, childY(b)], [b.x - 0.2 * em, childY(b)]));
    }
  });
  if (map) {
    // Each word stands on its line, as on a branch.
    items.forEach((item, i) => {
      if (i === 0 || item.level < 1) return;
      const b = boxes[i] as Box;
      marks.push({
        kind: 'under',
        from: [b.x - (item.level === 1 ? 0.3 * em : 0), b.y + b.h],
        to: [b.x + b.w, b.y + b.h],
        w: (item.level === 1 ? 0.2 : 0.13) * em,
        palette: colours[i] ?? 0,
      });
    });
  }
  return { layout: 'outline', boxes, height, marks };
}

/** A chain: in a row, equal widths, joined by arrows; a column with arrows down where the row does not fit. */
function chain(ctx: Ctx): Plan {
  const { items, width, em } = ctx;
  const count = items.length;
  const gap = 2.6 * em;
  if (count * 7 * em + (count - 1) * gap <= width) {
    const w = Math.min(14 * em, (width - (count - 1) * gap) / count);
    const h = Math.max(...items.map((_, i) => ctx.measure(i, w).h));
    for (let i = 0; i < count; i++) ctx.stretch(i, h);
    const x0 = (width - (count * w + (count - 1) * gap)) / 2;
    const boxes = items.map((_, i) => ({ x: x0 + i * (w + gap), y: 0, w, h }));
    const marks = boxes.slice(1).map((b, i) => {
      const a = boxes[i] as Box;
      return arrow([a.x + a.w + 0.35 * em, h / 2], [b.x - 0.35 * em, h / 2]);
    });
    return { layout: 'row', boxes, height: h, marks };
  }
  const { boxes, height, marks } = column(ctx);
  return { layout: 'column', boxes, height, marks };
}

/**
 * Nodes round an ellipse from the top, clockwise (`ring`), or round a centre (`radial`): the widest the line allows,
 * the ellipse as flat as the boxes allow without touching. Null when even the roundest one would not keep them apart.
 */
function round(ctx: Ctx, ring: readonly number[], w: number, middle: Box | null): Box[] | null {
  const { width, em } = ctx;
  const sizes = ring.map((i) => ctx.measure(i, w));
  const angles = ring.map((_, k) => -Math.PI / 2 + (2 * Math.PI * k) / ring.length);
  const reach = Math.max(...angles.map((a) => Math.abs(Math.cos(a))), 0.5);
  const widest = Math.max(...sizes.map((s) => s.w));
  const rx = (width - widest) / 2 / reach;
  const room = 1.4 * em;
  for (let ry = Math.max(rx * 0.5, 3 * em); ry <= rx * 1.4; ry += 0.25 * em) {
    const cy = ry + Math.max(...sizes.map((s) => s.h));
    const boxes = ring.map((_, k) => {
      const s = sizes[k] as { w: number; h: number };
      const a = angles[k] as number;
      return {
        x: width / 2 + rx * Math.cos(a) - s.w / 2,
        y: cy + ry * Math.sin(a) - s.h / 2,
        w: s.w,
        h: s.h,
      };
    });
    const all =
      middle === null ? boxes : [...boxes, { ...middle, x: width / 2 - middle.w / 2, y: cy - middle.h / 2 }];
    const apart = all.every((a, i) =>
      all.every((b, j) => j <= i || !overlap(grow(a, room / 2), grow(b, room / 2))),
    );
    if (apart) return all;
  }
  return null;
}

/** The part of an ellipse from `a0` to `a1` (radians, a1 > a0) outside two boxes: an arc from one to the next. */
function arc(
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  a0: number,
  a1: number,
  from: Box,
  to: Box,
): Point[] {
  const points: Point[] = [];
  const steps = 96;
  let started = false;
  for (let i = 0; i <= steps; i++) {
    const a = a0 + ((a1 - a0) * i) / steps;
    const p: Point = [cx + rx * Math.cos(a), cy + ry * Math.sin(a)];
    const out = !inside(p, from) && !inside(p, to);
    if (out && (started || i > 0)) {
      started = true;
      points.push(p);
    } else if (started && !out) break;
  }
  return points;
}

/** A cycle: round an ellipse with arcs from each node to the next and the last to the first; else a column and the way back. */
function cycle(ctx: Ctx): Plan {
  const { items, width, em } = ctx;
  if (width >= 30 * em && items.length >= 3) {
    const ring = items.map((_, i) => i);
    const boxes = round(ctx, ring, Math.min(13 * em, width * 0.34), null);
    if (boxes !== null) {
      const height = settle(boxes);
      const centres = boxes.map(centre);
      const cx = width / 2;
      const top = centres[0] as Point;
      const cy = (Math.min(...centres.map((c) => c[1])) + Math.max(...centres.map((c) => c[1]))) / 2;
      const rx = Math.max(...centres.map((c) => Math.abs(c[0] - cx)));
      const ry = cy - top[1];
      const angleOf = ([x, y]: Point) => Math.atan2((y - cy) / ry, (x - cx) / rx);
      const marks: Mark[] = [];
      boxes.forEach((b, i) => {
        const next = boxes[(i + 1) % boxes.length] as Box;
        const a0 = angleOf(centre(b));
        let a1 = angleOf(centre(next));
        while (a1 <= a0) a1 += 2 * Math.PI;
        const points = arc(cx, cy, rx, ry, a0, a1, grow(b, 0.4 * em), grow(next, 0.4 * em));
        if (points.length > 2) marks.push({ kind: 'line', points, head: true, curve: true });
      });
      return { layout: 'ring', boxes, height, marks };
    }
  }
  const side = 2.4 * em;
  const { boxes, height, marks } = column(ctx, side);
  const first = boxes[0] as Box;
  const last = boxes[boxes.length - 1] as Box;
  const out = first.x + first.w + 0.3 * em;
  const far = first.x + first.w + side * 0.7;
  const y0 = last.y + last.h / 2;
  const y1 = first.y + first.h / 2;
  marks.push({
    kind: 'line',
    points: [
      [out, y0],
      [far, y0],
      [far, y1],
      [out, y1],
    ],
    head: true,
  });
  return { layout: 'column', boxes, height, marks };
}

/** A radial diagram: the first node in the middle, the others round it joined by lines; else an outline. */
function radial(ctx: Ctx): Plan {
  const { items, width, em } = ctx;
  if (width >= 30 * em && items.length >= 2) {
    const middle = ctx.measure(0, Math.min(12 * em, width * 0.3));
    const ring = items.slice(1).map((_, k) => k + 1);
    const placed = round(ctx, ring, Math.min(11 * em, width * 0.26), {
      x: 0,
      y: 0,
      w: middle.w,
      h: middle.h,
    });
    if (placed !== null) {
      const boxes = [placed[placed.length - 1] as Box, ...placed.slice(0, -1)];
      const height = settle(boxes);
      const c = boxes[0] as Box;
      const marks: Mark[] = boxes.slice(1).map((b) => {
        const from = edge(grow(c, 0.3 * em), centre(b));
        const to = edge(grow(b, 0.3 * em), centre(c));
        return { kind: 'line', points: [from, to], head: false };
      });
      return { layout: 'ring', boxes, height, marks };
    }
  }
  return indented(ctx, false, []);
}

/** A tree from its root down: each node over its children's span, elbows to them; else an outline. */
function tree(ctx: Ctx): Plan {
  const { items, width, em } = ctx;
  const kids = childrenOf(items);
  const gapY = 3 * em;
  // Narrower words first, then the leaves closer together, before the outline.
  for (const [cap, gapX] of [
    [null, 1.2 * em],
    [9 * em, 1.2 * em],
    [7 * em, 1.2 * em],
    [5.5 * em, 1.2 * em],
    [5.5 * em, 0.7 * em],
    [5.5 * em, 0.4 * em],
  ] as const) {
    const sizes = items.map((_, i) => ctx.snug(i, cap));
    const span: number[] = [];
    const spanOf = (i: number): number => {
      const children = kids[i] ?? [];
      const own = (sizes[i] as { w: number }).w;
      const below = children.reduce((sum, k) => sum + spanOf(k), 0) + gapX * Math.max(0, children.length - 1);
      span[i] = Math.max(own, below);
      return span[i] as number;
    };
    if (spanOf(0) > width) continue;
    const rows: number[] = [];
    items.forEach((item, i) => {
      rows[item.level] = Math.max(rows[item.level] ?? 0, (sizes[i] as { h: number }).h);
    });
    const rowY: number[] = [];
    rows.reduce((y, h, level) => {
      rowY[level] = y;
      return y + h + gapY;
    }, 0);
    const boxes: Box[] = [];
    const place = (i: number, left: number): void => {
      const s = sizes[i] as { w: number; h: number };
      const children = kids[i] ?? [];
      const below =
        children.reduce((sum, k) => sum + (span[k] ?? 0), 0) + gapX * Math.max(0, children.length - 1);
      const mySpan = span[i] ?? s.w;
      boxes[i] = { x: left + (mySpan - s.w) / 2, y: rowY[(items[i] as Item).level] ?? 0, w: s.w, h: s.h };
      let x = left + (mySpan - below) / 2;
      for (const k of children) {
        place(k, x);
        x += (span[k] ?? 0) + gapX;
      }
    };
    place(0, (width - (span[0] ?? 0)) / 2);
    const marks: Mark[] = [];
    items.forEach((_, i) => {
      const children = kids[i] ?? [];
      if (children.length === 0) return;
      const p = boxes[i] as Box;
      const px = p.x + p.w / 2;
      const bus = p.y + p.h + gapY * 0.45;
      const xs = children.map((k) => centre(boxes[k] as Box)[0]);
      if (children.length === 1 && Math.abs((xs[0] as number) - px) < 1) {
        marks.push(
          arrow([px, p.y + p.h + 0.25 * em], [px, (boxes[children[0] as number] as Box).y - 0.25 * em]),
        );
        return;
      }
      marks.push({
        kind: 'line',
        points: [
          [px, p.y + p.h + 0.25 * em],
          [px, bus],
        ],
        head: false,
      });
      marks.push({
        kind: 'line',
        points: [
          [Math.min(...xs, px), bus],
          [Math.max(...xs, px), bus],
        ],
        head: false,
      });
      children.forEach((k, j) => {
        marks.push(arrow([xs[j] as number, bus], [xs[j] as number, (boxes[k] as Box).y - 0.25 * em]));
      });
    });
    const height = Math.max(...boxes.map((b) => b.y + b.h));
    return { layout: 'tidy', boxes, height, marks };
  }
  return indented(ctx, false, []);
}

/** A T-chart: two heads over a line, a line down between the columns, each head's words under it; else one under the other. */
function tchart(ctx: Ctx, colours: readonly number[]): Plan {
  const { items, width, em } = ctx;
  const heads = items.flatMap((item, i) => (item.level === 0 ? [i] : []));
  items.forEach((item, i) => {
    const head = item.level === 0 ? i : item.parent;
    const slot = colours[head] ?? 0;
    if (slot > 0) item.el.style.setProperty('--astl-node-head', `var(--astl-palette-${slot})`);
    else item.el.style.removeProperty('--astl-node-head');
  });
  const gap = 1.5 * em;
  const marks: Mark[] = [];
  const boxes: Box[] = [];
  if (heads.length === 2 && width >= 18 * em + gap) {
    const w = (width - gap) / 2;
    const headH = Math.max(...heads.map((i) => ctx.measure(i, w).h));
    heads.forEach((i, col) => {
      ctx.stretch(i, headH);
      boxes[i] = { x: col * (w + gap), y: 0, w, h: headH };
    });
    const bar = headH + 0.35 * em;
    const bottoms = [bar + 0.5 * em, bar + 0.5 * em];
    items.forEach((item, i) => {
      if (item.level === 0) return;
      const col = Math.max(0, heads.indexOf(item.parent));
      const { h } = ctx.measure(i, w);
      boxes[i] = { x: col * (w + gap), y: bottoms[col] as number, w, h };
      bottoms[col] = (bottoms[col] as number) + h + 0.2 * em;
    });
    const height = Math.max(...(bottoms as number[]), bar + 2 * em);
    marks.push({
      kind: 'line',
      points: [
        [0, bar],
        [width, bar],
      ],
      head: false,
    });
    marks.push({
      kind: 'line',
      points: [
        [width / 2, bar],
        [width / 2, height],
      ],
      head: false,
    });
    return { layout: 'columns', boxes, height, marks };
  }
  let y = 0;
  for (const head of heads.length > 0 ? heads : [0]) {
    const { h } = ctx.measure(head, width);
    boxes[head] = { x: 0, y, w: width, h };
    y += h + 0.35 * em;
    marks.push({
      kind: 'line',
      points: [
        [0, y],
        [width, y],
      ],
      head: false,
    });
    y += 0.5 * em;
    items.forEach((item, i) => {
      if (item.level === 0 || item.parent !== head) return;
      const size = ctx.measure(i, width);
      boxes[i] = { x: 0, y, w: width, h: size.h };
      y += size.h + 0.2 * em;
    });
    y += 1.1 * em;
  }
  // A node without a head (a source being written) still gets a place.
  items.forEach((_, i) => {
    if (boxes[i] !== undefined) return;
    const { h } = ctx.measure(i, width);
    boxes[i] = { x: 0, y, w: width, h };
    y += h + 0.2 * em;
  });
  return { layout: 'stack', boxes, height: y - 1.1 * em, marks };
}

/**
 * A mind map: the centre in its ellipse, the first half of the main branches on its inline end from the top, the rest on
 * its start from the bottom, each subtree a band of its leaves, each node's words on a line its branch runs into; all on
 * the end side where both do not fit, an outline where that does not either.
 */
function mindmap(ctx: Ctx, colours: readonly number[]): Plan {
  const { items, width, em } = ctx;
  const kids = childrenOf(items);
  const g1 = 2.2 * em;
  const g2 = 1.4 * em;
  const rowGap = 0.45 * em;
  const bandGap = 1.1 * em;
  const mains = kids[0] ?? [];
  let sizes: { readonly w: number; readonly h: number }[] = [];
  /** The centre's ellipse round its words. */
  const round = () => {
    const centre = sizes[0] ?? { w: 0, h: 0 };
    return { rx: centre.w / 2 + 1 * em, ry: centre.h / 2 + 0.7 * em };
  };
  /** The widest node at each level of a side's subtrees. */
  const widths = (roots: readonly number[]): number[] => {
    const out: number[] = [];
    const visit = (i: number, level: number) => {
      out[level] = Math.max(out[level] ?? 0, (sizes[i] as { w: number }).w);
      for (const k of kids[i] ?? []) visit(k, level + 1);
    };
    for (const r of roots) visit(r, 1);
    return out;
  };
  /** How far a side reaches from the centre's edge, through its columns. */
  const reach = (roots: readonly number[]): number => {
    const w = widths(roots);
    let x = g1;
    for (let level = 1; level < w.length; level++) x += (w[level] ?? 0) + (level < w.length - 1 ? g2 : 0);
    return roots.length === 0 ? 0 : x + 0.3 * em;
  };
  const half = Math.ceil(mains.length / 2);
  const both = { end: mains.slice(0, half), start: mains.slice(half).reverse() };
  const one = { end: mains, start: [] as number[] };
  const fits = (sides: { end: readonly number[]; start: readonly number[] }) =>
    reach(sides.start) + 2 * round().rx + reach(sides.end) <= width;
  // Both sides with the words on one line each, then wrapped narrower and narrower; then all on one side.
  let sides: { end: readonly number[]; start: readonly number[] } | null = null;
  const tries: [typeof both, readonly (number | null)[]][] = [
    [both, [null, 8, 6.5, 5]],
    [one, [null, 8, 6.5]],
  ];
  for (const [layout, caps] of tries) {
    for (const cap of caps) {
      sizes = items.map((_, i) => ctx.snug(i, cap === null ? null : cap * em));
      if (fits(layout)) {
        sides = layout;
        break;
      }
    }
    if (sides !== null) break;
  }
  if (sides === null) return indented(ctx, true, colours);
  const { rx, ry } = round();
  const c = sizes[0] as { w: number; h: number };
  const boxes: Box[] = [];
  const cx = reach(sides.start) + rx + (width - reach(sides.start) - 2 * rx - reach(sides.end)) / 2;
  /** Lays a side's subtrees out from `top`, columns stepping away from the centre by `dir`; returns its height. */
  const layoutSide = (roots: readonly number[], dir: 1 | -1, top: number): number => {
    const w = widths(roots);
    const colX: number[] = [];
    let x = rx + g1;
    for (let level = 1; level < w.length; level++) {
      colX[level] = x;
      x += (w[level] ?? 0) + g2;
    }
    let y = top;
    /** Places a subtree with its top at `y0`; returns its bottom. */
    const place = (i: number, level: number, y0: number): number => {
      const s = sizes[i] as { w: number; h: number };
      const children = kids[i] ?? [];
      const at = colX[level] ?? 0;
      const left = dir === 1 ? cx + at : cx - at - s.w;
      if (children.length === 0) {
        boxes[i] = { x: left, y: y0, w: s.w, h: s.h };
        return y0 + s.h;
      }
      let bottom = y0;
      children.forEach((k, j) => {
        bottom = place(k, level + 1, j === 0 ? y0 : bottom + rowGap);
      });
      const firstChild = boxes[children[0] as number] as Box;
      const lastChild = boxes[children[children.length - 1] as number] as Box;
      // On the middle of its children's words, as low as its own words need.
      const mid = (firstChild.y + firstChild.h + lastChild.y + lastChild.h) / 2;
      const y1 = Math.max(y0, mid - s.h);
      boxes[i] = { x: left, y: y1, w: s.w, h: s.h };
      return Math.max(bottom, y1 + s.h);
    };
    roots.forEach((r, j) => {
      y = place(r, 1, j === 0 ? y : y + bandGap);
    });
    return y - top;
  };
  const endHeight = layoutSide(sides.end, 1, 0);
  const startHeight = layoutSide(sides.start, -1, 0);
  const middle = Math.max(endHeight, startHeight, 2 * ry) / 2;
  // Each side, and the centre, on the same middle line.
  const shift = (roots: readonly number[], by: number) => {
    const visit = (i: number) => {
      const b = boxes[i] as Box;
      boxes[i] = { ...b, y: b.y + by };
      for (const k of kids[i] ?? []) visit(k);
    };
    for (const r of roots) visit(r);
  };
  shift(sides.end, middle - endHeight / 2);
  shift(sides.start, middle - startHeight / 2);
  boxes[0] = { x: cx - c.w / 2, y: middle - c.h / 2, w: c.w, h: c.h };
  items.forEach((_, i) => {
    if (boxes[i] === undefined)
      boxes[i] = { x: 0, y: 0, w: (sizes[i] as { w: number }).w, h: (sizes[i] as { h: number }).h };
  });
  const height = settle(boxes);
  const centreBox = boxes[0] as Box;
  const [ccx, ccy] = centre(centreBox);
  const marks: Mark[] = [{ kind: 'ellipse', cx: ccx, cy: ccy, rx, ry }];
  const startSide = new Set<number>();
  const mark = (i: number) => {
    startSide.add(i);
    for (const k of kids[i] ?? []) mark(k);
  };
  for (const r of sides.start) mark(r);
  items.forEach((item, i) => {
    if (i === 0) return;
    const b = boxes[i] as Box;
    const start = startSide.has(i);
    const under = b.y + b.h;
    const near: Point = [start ? b.x + b.w : b.x, under];
    const far: Point = [start ? b.x : b.x + b.w, under];
    const palette = colours[i] ?? 0;
    const main = item.level === 1;
    marks.push({ kind: 'under', from: near, to: far, w: (main ? 0.22 : 0.13) * em, palette });
    if (main) {
      const a = Math.atan2((under - ccy) / ry, (near[0] - ccx) / rx);
      const from: Point = [ccx + rx * Math.cos(a), ccy + ry * Math.sin(a)];
      marks.push({ kind: 'branch', from, to: near, w0: 0.55 * em, w1: 0.22 * em, palette });
    } else {
      const p = boxes[item.parent] as Box;
      const pUnder = p.y + p.h;
      const pEnd: Point = [start ? p.x : p.x + p.w, pUnder];
      marks.push({ kind: 'branch', from: pEnd, to: near, w0: 0.2 * em, w1: 0.13 * em, palette });
    }
  });
  return { layout: sides.start.length > 0 ? 'sides' : 'side', boxes, height, marks };
}

/** Whether a node opens with bold words (`strong` or `b` before any other text): its title, on a line of its own. */
function titled(node: HTMLElement): boolean {
  const first = [...node.childNodes].find(
    (child) => !(child.nodeType === Node.TEXT_NODE && (child.textContent ?? '').trim() === ''),
  );
  return first instanceof HTMLElement && (first.localName === 'strong' || first.localName === 'b');
}

/** Whether a node holds a component (a field to answer in), not only text, marks and badges. */
const holdsField = (node: HTMLElement): boolean =>
  [...node.querySelectorAll('*')].some(
    (el) => el.localName.includes('-') && el.localName !== 'astl-ink' && el.localName !== 'astl-badge',
  );

/** The diagram's content width, in the fractions boxes come in. */
function innerWidth(diagram: HTMLElement): number {
  const style = getComputedStyle(diagram);
  const sides = [
    'padding-inline-start',
    'padding-inline-end',
    'border-inline-start-width',
    'border-inline-end-width',
  ];
  return (
    diagram.getBoundingClientRect().width -
    sides.reduce((sum, p) => sum + (Number.parseFloat(style.getPropertyValue(p)) || 0), 0)
  );
}

/** Lays a diagram out and draws its lines in `lines`: the work of one frame, done whenever its size may have changed. */
export function layoutDiagram(diagram: HTMLElement, lines: SVGSVGElement): void {
  if (!diagram.isConnected) return;
  const nodes = nodesOf(diagram);
  const written = diagram.getAttribute('shape');
  const shape: DiagramShape = isShape(written) ? written : 'chain';
  const width = innerWidth(diagram);
  if (nodes.length === 0 || width < 1) return;
  const em = Number.parseFloat(getComputedStyle(diagram).fontSize) || 16;
  for (const el of nodes) {
    for (const p of ['inset-inline-start', 'inset-block-start', 'inline-size', 'block-size'])
      el.style.removeProperty(p);
    // A node with a field keeps the field's room (the stylesheet's `data-field`): a box that takes its width from its
    // content cannot size a field whose width is a share of its line.
    el.toggleAttribute('data-field', holdsField(el));
    // Its title, worked out again as the author writes on the editor's surface.
    el.toggleAttribute('data-title', titled(el));
  }
  const items = structure(nodes, shape);
  /** Each node's own width and its longest word's, measured once a layout. */
  const fits = new Map<number, { readonly own: number; readonly least: number }>();
  const ctx: Ctx = {
    items,
    width,
    em,
    measure(index, inline) {
      const el = (items[index] as Item).el;
      el.style.removeProperty('block-size');
      if (inline === null) el.style.removeProperty('inline-size');
      else el.style.setProperty('inline-size', `${inline}px`);
      const rect = el.getBoundingClientRect();
      return { w: rect.width, h: rect.height };
    },
    snug(index, cap) {
      if (cap === null) return ctx.measure(index, null);
      let fit = fits.get(index);
      if (fit === undefined) {
        const own = ctx.measure(index, null).w;
        const el = (items[index] as Item).el;
        el.style.setProperty('inline-size', 'min-content');
        fit = { own, least: el.getBoundingClientRect().width };
        fits.set(index, fit);
      }
      return ctx.measure(index, Math.min(fit.own, Math.max(fit.least, cap)));
    },
    stretch(index, block) {
      (items[index] as Item).el.style.setProperty('block-size', `${block}px`);
    },
  };
  const colours = palettes(items, shape);
  const plan =
    shape === 'cycle'
      ? cycle(ctx)
      : shape === 'radial'
        ? radial(ctx)
        : shape === 'tree'
          ? tree(ctx)
          : shape === 'tchart'
            ? tchart(ctx, colours)
            : shape === 'mindmap'
              ? mindmap(ctx, colours)
              : chain(ctx);
  plan.boxes.forEach((b, i) => {
    const el = (items[i] as Item).el;
    el.style.setProperty('inset-inline-start', `${n(b.x)}px`);
    el.style.setProperty('inset-block-start', `${n(b.y)}px`);
  });
  diagram.style.setProperty('block-size', `${Math.ceil(plan.height)}px`);
  diagram.dataset.layout = plan.layout;
  const sketch = diagram.getAttribute('variant') === 'sketch';
  const marks =
    sketch && shape !== 'mindmap' && shape !== 'tchart'
      ? [...plan.boxes.map((box, i): Mark => ({ kind: 'box', box, palette: colours[i] ?? 0 })), ...plan.marks]
      : plan.marks;
  draw(lines, marks, {
    em,
    width,
    rtl: getComputedStyle(diagram).direction === 'rtl',
    next: sketch ? random(Number.parseInt(diagram.getAttribute('seed') ?? '0', 10) || 1) : null,
  });
  diagram.setAttribute('data-laid', '');
}

interface Pen {
  readonly em: number;
  readonly width: number;
  readonly rtl: boolean;
  /** The wobble of a sketch, or null for plain lines. */
  readonly next: (() => number) | null;
}

/** A path in the lines' SVG, with its class and, where it has one, its branch's palette slot. */
function path(
  svg: SVGSVGElement,
  d: string,
  cls: string | null,
  palette = 0,
  width: number | null = null,
): void {
  const p = document.createElementNS(SVG_NS, 'path');
  p.setAttribute('d', d);
  if (cls !== null) p.setAttribute('class', cls);
  if (palette > 0) p.setAttribute('data-palette', String(palette));
  if (width !== null) p.style.setProperty('stroke-width', `${n(width)}px`);
  svg.append(p);
}

/** Points along a polyline, a little uneven where the pen wobbles. */
function wobbled(points: readonly Point[], next: () => number, waver: number): Point[] {
  const out: Point[] = [];
  points.forEach((p, i) => {
    out.push(p);
    const q = points[i + 1];
    if (q === undefined) return;
    const len = Math.hypot(q[0] - p[0], q[1] - p[1]);
    const steps = Math.max(1, Math.round(len / 40));
    const nx = -(q[1] - p[1]) / (len || 1);
    const ny = (q[0] - p[0]) / (len || 1);
    for (let k = 1; k < steps; k++) {
      const t = k / steps;
      const off = (next() - 0.5) * 2 * waver;
      out.push([p[0] + (q[0] - p[0]) * t + nx * off, p[1] + (q[1] - p[1]) * t + ny * off]);
    }
  });
  return out;
}

const plainPath = (points: readonly Point[]): string =>
  points.map((p, i) => `${i === 0 ? 'M' : 'L'}${n(p[0])} ${n(p[1])}`).join(' ');

/** Draws what a layout planned: the lines' SVG anew, mirrored for right-to-left text. */
function draw(svg: SVGSVGElement, marks: readonly Mark[], pen: Pen): void {
  svg.replaceChildren();
  const { em, next } = pen;
  const at = ([x, y]: Point): Point => (pen.rtl ? [pen.width - x, y] : [x, y]);
  const waver = 0.06 * em;
  for (const m of marks) {
    if (m.kind === 'line') {
      const points = m.points.map(at);
      const end = points[points.length - 1] as Point;
      const before = points[points.length - (m.curve ? 3 : 2)] ?? (points[0] as Point);
      const angle = Math.atan2(end[1] - before[1], end[0] - before[0]);
      const size = 0.6 * em;
      // The line stops where the head begins, so a plain head's point is sharp.
      const trimmed =
        m.head && next === null
          ? [
              ...points.slice(0, -1),
              [end[0] - Math.cos(angle) * size * 0.7, end[1] - Math.sin(angle) * size * 0.7] as Point,
            ]
          : points;
      const d =
        next !== null
          ? smooth(m.curve ? trimmed : wobbled(trimmed, next, waver))
          : m.curve
            ? smooth(trimmed)
            : plainPath(trimmed);
      path(svg, d, null);
      if (m.head) head(svg, end, angle, size, next);
    } else if (m.kind === 'under') {
      const [a, b] = [at(m.from), at(m.to)];
      path(
        svg,
        next !== null ? smooth(wobbled([a, b], next, waver * 0.7)) : plainPath([a, b]),
        'astl-diagram-under',
        m.palette,
        m.w,
      );
    } else if (m.kind === 'branch') {
      path(svg, branch(at(m.from), at(m.to), m.w0, m.w1, next), 'astl-diagram-branch', m.palette);
    } else if (m.kind === 'box') {
      box(svg, m.box, m.palette, pen, at);
    } else {
      const [cx, cy] = at([m.cx, m.cy]);
      path(svg, ellipse(cx, cy, m.rx, m.ry, next), 'astl-diagram-centre');
    }
  }
}

/** An arrowhead at `tip`: filled, or two pen strokes in a sketch. */
function head(
  svg: SVGSVGElement,
  tip: Point,
  angle: number,
  size: number,
  next: (() => number) | null,
): void {
  const wing = (side: number, spread: number, length: number): Point => [
    tip[0] - Math.cos(angle + side * spread) * length,
    tip[1] - Math.sin(angle + side * spread) * length,
  ];
  if (next === null) {
    const [l, r] = [wing(1, 0.5, size), wing(-1, 0.5, size)];
    path(
      svg,
      `M${n(tip[0])} ${n(tip[1])} L${n(l[0])} ${n(l[1])} L${n(r[0])} ${n(r[1])} Z`,
      'astl-diagram-head',
    );
    return;
  }
  for (const side of [1, -1]) {
    const w = wing(side, 0.45 + (next() - 0.5) * 0.12, size * (1 + next() * 0.15));
    path(
      svg,
      smooth([tip, [(tip[0] + w[0]) / 2 + (next() - 0.5), (tip[1] + w[1]) / 2 + (next() - 0.5)], w]),
      null,
    );
  }
}

/** A node's box drawn by hand: four strokes, each a little askew and past its corner, in the node's colour. */
function box(svg: SVGSVGElement, b: Box, palette: number, pen: Pen, at: (p: Point) => Point): void {
  const next = pen.next as () => number;
  const over = 0.35 * pen.em;
  const jog = () => (next() - 0.5) * 0.15 * pen.em;
  const [x0, x1, y0, y1] = [b.x, b.x + b.w, b.y, b.y + b.h];
  const sides: [Point, Point][] = [
    [
      [x0 - over, y0 + jog()],
      [x1 + over * 0.6, y0 + jog()],
    ],
    [
      [x1 + jog(), y0 - over * 0.6],
      [x1 + jog(), y1 + over],
    ],
    [
      [x1 + over * 0.5, y1 + jog()],
      [x0 - over * 0.4, y1 + jog()],
    ],
    [
      [x0 + jog(), y1 + over * 0.5],
      [x0 + jog(), y0 - over],
    ],
  ];
  for (const [from, to] of sides) {
    path(svg, smooth(wobbled([at(from), at(to)], next, 0.05 * pen.em)), 'astl-diagram-box', palette);
  }
}

/** A branch of a map: a curve leaving `from` level and reaching `to` level, as a shape that tapers from w0 to w1. */
function branch(from: Point, to: Point, w0: number, w1: number, next: (() => number) | null): string {
  const dx = to[0] - from[0];
  const c1: Point = [from[0] + dx * 0.5, from[1]];
  const c2: Point = [to[0] - dx * 0.5, to[1]];
  const bez = (t: number): Point => {
    const u = 1 - t;
    return [
      u * u * u * from[0] + 3 * u * u * t * c1[0] + 3 * u * t * t * c2[0] + t * t * t * to[0],
      u * u * u * from[1] + 3 * u * u * t * c1[1] + 3 * u * t * t * c2[1] + t * t * t * to[1],
    ];
  };
  const steps = 16;
  const left: Point[] = [];
  const right: Point[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const [x, y] = bez(t);
    const a = bez(Math.max(0, t - 0.02));
    const b = bez(Math.min(1, t + 0.02));
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const nx = -(b[1] - a[1]) / len;
    const ny = (b[0] - a[0]) / len;
    let w = (w0 + (w1 - w0) * t) / 2;
    if (next !== null && i > 0 && i < steps) w *= 0.88 + next() * 0.24;
    left.push([x + nx * w, y + ny * w]);
    right.push([x - nx * w, y - ny * w]);
  }
  const start = left[0] as Point;
  const back = smooth(right.reverse());
  // A round start, as a pen's stroke begins.
  return `${smooth(left)} L${back.slice(1)} A${n(w0 / 2)} ${n(w0 / 2)} 0 0 1 ${n(start[0])} ${n(start[1])} Z`;
}

/** An ellipse: exact, or drawn by hand, a little tilted and overshooting where it closes. */
function ellipse(cx: number, cy: number, rx: number, ry: number, next: (() => number) | null): string {
  if (next === null) {
    return `M${n(cx - rx)} ${n(cy)} A${n(rx)} ${n(ry)} 0 1 0 ${n(cx + rx)} ${n(cy)} A${n(rx)} ${n(ry)} 0 1 0 ${n(cx - rx)} ${n(cy)}`;
  }
  const tilt = (next() - 0.5) * 0.08;
  const start = next() * Math.PI * 2;
  const points: Point[] = [];
  let scale = 1;
  for (let i = 0; i <= 30; i++) {
    const a = start + (Math.PI * 2 * 1.08 * i) / 30;
    scale = Math.min(1.05, Math.max(0.96, scale + (next() - 0.5) * 0.03));
    const px = Math.cos(a) * rx * scale;
    const py = Math.sin(a) * ry * scale * (1 + 0.06 * (i / 30));
    points.push([
      cx + px * Math.cos(tilt) - py * Math.sin(tilt),
      cy + px * Math.sin(tilt) + py * Math.cos(tilt),
    ]);
  }
  return smooth(points);
}

/** Diagrams being watched: each with its lines and its observers' marks. */
const layers = new WeakMap<HTMLElement, SVGSVGElement>();
const pending = new Set<HTMLElement>();
let frame = 0;
let widths: ResizeObserver | null = null;
let sizes: ResizeObserver | null = null;
const owners = new WeakMap<Element, HTMLElement>();
const shown = new Set<HTMLElement>();
let fontsWatched = false;

/** Lays a diagram out in the next frame (once, however often asked). */
function later(diagram: HTMLElement): void {
  pending.add(diagram);
  if (frame !== 0) return;
  frame = requestAnimationFrame(() => {
    frame = 0;
    const due = [...pending];
    pending.clear();
    for (const d of due) {
      const lines = layers.get(d);
      if (lines !== undefined && d.isConnected) layoutDiagram(d, lines);
    }
  });
}

/**
 * Watches a diagram: lays it out in the next frame whenever `width` (an element across its width, whose height the
 * layout never changes) or one of its nodes changes size, and when the page's faces finish loading. Returns the
 * unwatching, for a surface that takes the diagram away.
 */
export function watchDiagram(diagram: HTMLElement, lines: SVGSVGElement, width: HTMLElement): () => void {
  layers.set(diagram, lines);
  shown.add(diagram);
  owners.set(width, diagram);
  widths ??= new ResizeObserver((entries) => {
    for (const entry of entries) {
      const owner = owners.get(entry.target);
      if (owner !== undefined) later(owner);
    }
  });
  sizes ??= new ResizeObserver((entries) => {
    for (const entry of entries) {
      const owner = owners.get(entry.target);
      if (owner !== undefined) later(owner);
    }
  });
  widths.observe(width);
  const nodes = nodesOf(diagram);
  for (const node of nodes) {
    owners.set(node, diagram);
    sizes.observe(node);
  }
  if (!fontsWatched) {
    fontsWatched = true;
    document.fonts?.addEventListener('loadingdone', () => {
      for (const d of shown) {
        if (d.isConnected) later(d);
        else shown.delete(d);
      }
    });
  }
  later(diagram);
  return () => {
    widths?.unobserve(width);
    for (const node of nodes) sizes?.unobserve(node);
    shown.delete(diagram);
    pending.delete(diagram);
  };
}

/** A node's words for another node's description: its title, else its text, cut short; a number when it has none. */
function nameOf(node: HTMLElement, index: number, t: Translate): string {
  const title = node.hasAttribute('data-title') ? node.querySelector(':scope > :is(strong, b)') : null;
  const source = title ?? node;
  let text = '';
  const read = (el: Node): void => {
    for (const child of el.childNodes) {
      if (child.nodeType === Node.TEXT_NODE) text += child.textContent ?? '';
      else if (child instanceof HTMLElement && !child.classList.contains('astl-diagram-said')) read(child);
    }
  };
  read(source);
  text = text.replace(/\s+/g, ' ').trim();
  if (text === '') return t('diagram.node', { n: index + 1 });
  if ([...text].length <= 40) return text;
  const cut = [...text].slice(0, 40).join('');
  return `${cut.slice(0, Math.max(cut.lastIndexOf(' '), 20)).trim()}…`;
}

/**
 * Prepares a view's diagrams: each a list named by its shape and count, each node a list item, its opening bold words
 * its title, and words after it that say how it hangs on the others; then the lines' SVG and the width mark, and the
 * watch that lays it out.
 */
export function markDiagrams(content: ParentNode, locale: string): void {
  const diagrams = [...content.querySelectorAll<HTMLElement>(DIAGRAM_TAG)];
  if (diagrams.length === 0) return;
  const t = createI18n({ catalogs: [...playerMessages, ...diagramMessages, ...runtime.catalogs] }).translator(
    locale,
    PLAYER_NAMESPACE,
  );
  for (const diagram of diagrams) {
    const written = diagram.getAttribute('shape');
    const shape: DiagramShape = isShape(written) ? written : 'chain';
    const nodes = nodesOf(diagram);
    diagram.setAttribute('role', 'list');
    diagram.setAttribute('aria-label', t('diagram.label', { shape, count: nodes.length }));
    for (const node of nodes) {
      node.setAttribute('role', 'listitem');
      node.toggleAttribute('data-title', titled(node));
    }
    const items = structure(nodes, shape);
    items.forEach((item, i) => {
      let words: string | null = null;
      if (shape === 'chain' && i < items.length - 1)
        words = t('diagram.next', { to: nameOf(nodes[i + 1] as HTMLElement, i + 1, t) });
      else if (shape === 'cycle')
        words =
          i < items.length - 1
            ? t('diagram.next', { to: nameOf(nodes[i + 1] as HTMLElement, i + 1, t) })
            : t('diagram.back', { to: nameOf(nodes[0] as HTMLElement, 0, t) });
      else if ((shape === 'tree' || shape === 'mindmap') && item.parent >= 0)
        words = t('diagram.branch', { of: nameOf(nodes[item.parent] as HTMLElement, item.parent, t) });
      else if (shape === 'tchart' && item.level > 0 && item.parent >= 0)
        words = t('diagram.column', { head: nameOf(nodes[item.parent] as HTMLElement, item.parent, t) });
      else if (shape === 'radial' && i > 0)
        words = t('diagram.spoke', { centre: nameOf(nodes[0] as HTMLElement, 0, t) });
      if (words === null) return;
      const said = document.createElement('span');
      said.className = 'astl-vh astl-diagram-said';
      said.lang = locale;
      said.dir = directionOf(locale);
      said.textContent = `, ${words}`;
      item.el.append(said);
    });
    const lines = document.createElementNS(SVG_NS, 'svg');
    lines.setAttribute('class', 'astl-diagram-lines');
    lines.setAttribute('aria-hidden', 'true');
    lines.setAttribute('focusable', 'false');
    const width = document.createElement('span');
    width.className = 'astl-diagram-width';
    width.setAttribute('aria-hidden', 'true');
    diagram.prepend(lines, width);
    watchDiagram(diagram, lines, width);
  }
}
