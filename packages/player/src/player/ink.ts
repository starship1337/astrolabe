/**
 * Hand-drawn marks (`<astl-ink>`), drawn by the player: each in an SVG of its own, put in the mark, one shape per line of
 * its text (its client rects), with a small wobble from its `seed`, so a mark looks drawn by hand and is the same on
 * every render. A mark is drawn again whenever its block changes size (a narrower player, larger text) and whenever the
 * page's faces finish loading: a face that arrives late moves words to other lines without its block changing size. A
 * highlight is no drawing: the marks' stylesheet, here too (tokens' `inkCss`), puts its
 * stroke behind the text, and lays out the SVG and colours its paths.
 *
 * The SVG is built in the DOM and placed by the styles, so a strict Content Security Policy allows it. It is hidden from
 * assistive technology, which reads the text as it is; a highlight and a strike keep their meaning as roles (`mark`,
 * `deletion`). A module of its own: it comes with the views that have marks.
 */
import { INK_TAG, INLINE_TAGS } from '@astl/core';
import { inkCss } from '@astl/tokens';
import { css, unsafeCSS } from 'lit';

const SVG_NS = 'http://www.w3.org/2000/svg';
/** How a mark's block is watched: one observer for all of them, which draws each mark of a block that changed size. */
const watched = new WeakMap<Element, HTMLElement[]>();
let observer: ResizeObserver | null = null;
/** Every mark on show, drawn again when the page's faces finish loading; a mark taken off the page leaves the set. */
const shown = new Set<HTMLElement>();
let fontsWatched = false;

/** Once: when the page's faces finish loading, each mark on show is drawn again on the lines its text now takes. */
function watchFonts(): void {
  if (fontsWatched) return;
  fontsWatched = true;
  document.fonts?.addEventListener('loadingdone', () => {
    for (const mark of shown) {
      if (mark.isConnected) drawInk(mark);
      else shown.delete(mark);
    }
  });
}

type Shape = 'circle' | 'underline' | 'double' | 'wavy' | 'box' | 'strike';
type Point = readonly [number, number];
interface Line {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}

const inkSheet = css`
  ${unsafeCSS(inkCss('.canvas', ":host([data-theme='hc']) .canvas", false))}
`.styleSheet;

/** Adopts the marks' stylesheet in a player's root, once. */
export function adoptInkSheet(root: Node): void {
  if (inkSheet !== undefined && root instanceof ShadowRoot && !root.adoptedStyleSheets.includes(inkSheet)) {
    root.adoptedStyleSheets = [...root.adoptedStyleSheets, inkSheet];
  }
}

/** The marks of fresh content: their roles, and a watch on their blocks that draws them once they are laid out. */
export function markInk(content: ParentNode): void {
  for (const mark of shown) if (!mark.isConnected) shown.delete(mark);
  for (const mark of content.querySelectorAll<HTMLElement>(INK_TAG)) {
    const shape = mark.getAttribute('shape');
    if (shape === 'highlight') mark.setAttribute('role', 'mark');
    if (shape === 'strike') mark.setAttribute('role', 'deletion');
    if (shape === 'highlight') continue;
    shown.add(mark);
    watchFonts();
    const block = blockOf(mark);
    const marks = watched.get(block);
    if (marks === undefined) {
      watched.set(block, [mark]);
      observer ??= new ResizeObserver((entries) => {
        for (const entry of entries) for (const one of watched.get(entry.target) ?? []) drawInk(one);
      });
      observer.observe(block);
    } else marks.push(mark);
  }
}

/** The nearest ancestor of a mark that is no inline element: the block whose size its lines follow. */
function blockOf(mark: HTMLElement): Element {
  let at: Element = mark;
  while (at.parentElement !== null && (INLINE_TAGS.has(at.localName) || at.localName === INK_TAG)) {
    at = at.parentElement;
  }
  return at;
}

/** Draws one mark: its SVG again, one shape per line of its text, at the box around its first and last line. */
export function drawInk(mark: HTMLElement): void {
  mark.querySelector(':scope > svg.astl-ink')?.remove();
  const shape = (mark.getAttribute('shape') ?? 'circle') as Shape | 'highlight';
  if (shape === 'highlight' || !mark.isConnected) return;
  const lines = [...mark.getClientRects()].filter((rect) => rect.width > 1 && rect.height > 1);
  if (lines.length === 0) return;
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('class', 'astl-ink');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  mark.append(svg);
  const origin = svg.getBoundingClientRect();
  const em = Number.parseFloat(getComputedStyle(mark).fontSize) || 16;
  const next = random(Number.parseInt(mark.getAttribute('seed') ?? '0', 10) || 1);
  const draw = SHAPES[shape] ?? SHAPES.circle;
  for (const rect of lines) {
    const line: Line = {
      x: rect.left - origin.left,
      y: rect.top - origin.top,
      w: rect.width,
      h: rect.height,
    };
    const { paths, width } = draw(next, line, em);
    for (const d of paths) {
      const path = document.createElementNS(SVG_NS, 'path');
      path.setAttribute('d', d);
      path.style.setProperty('stroke-width', `${width.toFixed(2)}px`);
      svg.append(path);
    }
  }
  mark.dataset.drawn = '';
}

/** A small, fast generator of numbers in [0, 1) from a seed (mulberry32): the same seed, the same wobble. */
function random(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const n = (value: number): string => value.toFixed(1);

/** A smooth path through points: Catmull-Rom segments as cubic curves. */
function smooth(points: readonly Point[]): string {
  const [first] = points;
  if (first === undefined) return '';
  let d = `M${n(first[0])} ${n(first[1])}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p1 = points[i] as Point;
    const p2 = points[i + 1] as Point;
    const p0 = points[i - 1] ?? p1;
    const p3 = points[i + 2] ?? p2;
    d +=
      ` C${n(p1[0] + (p2[0] - p0[0]) / 6)} ${n(p1[1] + (p2[1] - p0[1]) / 6)}` +
      ` ${n(p2[0] - (p3[0] - p1[0]) / 6)} ${n(p2[1] - (p3[1] - p1[1]) / 6)} ${n(p2[0])} ${n(p2[1])}`;
  }
  return d;
}

/** A stroke from one point to another that wavers a little across its length, as a pen does. */
function stroke(next: () => number, x0: number, y0: number, x1: number, y1: number, waver: number): string {
  const points: Point[] = [];
  for (let i = 0; i <= 4; i++) {
    const t = i / 4;
    const off = i === 0 || i === 4 ? 0 : (next() - 0.5) * 2 * waver;
    points.push([x0 + (x1 - x0) * t, y0 + (y1 - y0) * t + off]);
  }
  return smooth(points);
}

type Draw = (next: () => number, line: Line, em: number) => { paths: string[]; width: number };

/** Each shape on one line of text, sized by the text (`em`), wobbling by `next`. */
const SHAPES: Readonly<Record<Shape, Draw>> = {
  // An ellipse around the words that overshoots where it closes, a little tilted, its radius drifting.
  circle(next, { x, y, w, h }, em) {
    const cx = x + w / 2;
    const cy = y + h / 2;
    const rx = w / 2 + 0.42 * em;
    const ry = h / 2 + 0.22 * em;
    const tilt = (next() - 0.5) * 0.07;
    const start = next() * Math.PI * 2;
    const sweep = Math.PI * 2 * 1.1;
    const points: Point[] = [];
    let scale = 1;
    for (let i = 0; i <= 28; i++) {
      const a = start + (sweep * i) / 28;
      scale = Math.min(1.06, Math.max(0.95, scale + (next() - 0.5) * 0.035));
      const px = Math.cos(a) * rx * scale;
      const py = Math.sin(a) * ry * scale * (1 + 0.08 * (i / 28));
      points.push([
        cx + px * Math.cos(tilt) - py * Math.sin(tilt),
        cy + px * Math.sin(tilt) + py * Math.cos(tilt),
      ]);
    }
    return { paths: [smooth(points)], width: 0.11 * em };
  },
  underline(next, { x, y, w, h }, em) {
    const base = y + h - 0.1 * em;
    const from = base + (next() - 0.5) * 0.05 * em;
    const to = base + (next() - 0.5) * 0.08 * em;
    return { paths: [stroke(next, x - 0.08 * em, from, x + w + 0.12 * em, to, 0.05 * em)], width: 0.1 * em };
  },
  double(next, { x, y, w, h }, em) {
    const base = y + h - 0.16 * em;
    const gap = 0.2 * em;
    const paths = [0, 1].map((k) =>
      stroke(
        next,
        x - 0.08 * em + k * 0.05 * em,
        base + k * gap,
        x + w + 0.1 * em - k * 0.04 * em,
        base + k * gap + (next() - 0.5) * 0.06 * em,
        0.04 * em,
      ),
    );
    return { paths, width: 0.085 * em };
  },
  // A wavy line under the words, its waves a little uneven, as a pen's: a smooth path through points by turns above
  // and below the line, a quarter em apart.
  wavy(next, { x, y, w, h }, em) {
    const base = y + h - 0.1 * em;
    const from = x - 0.06 * em;
    const to = x + w + 0.08 * em;
    const steps = Math.max(2, Math.round((to - from) / (0.25 * em)));
    const points: Point[] = [];
    for (let i = 0; i <= steps; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      points.push([from + ((to - from) * i) / steps, base + side * 0.1 * em * (0.8 + next() * 0.4)]);
    }
    return { paths: [smooth(points)], width: 0.09 * em };
  },
  // Four strokes, each past its corner, as the sketch frame's.
  box(next, { x, y, w, h }, em) {
    const x0 = x - 0.18 * em;
    const x1 = x + w + 0.18 * em;
    const y0 = y - 0.04 * em;
    const y1 = y + h + 0.04 * em;
    const over = 0.14 * em;
    const jog = () => (next() - 0.5) * 0.08 * em;
    const waver = 0.03 * em;
    return {
      paths: [
        stroke(next, x0 - over, y0 + jog(), x1 + over * 0.6, y0 + jog(), waver),
        stroke(next, x1 + jog(), y0 - over * 0.6, x1 + jog(), y1 + over, waver),
        stroke(next, x1 + over * 0.5, y1 + jog(), x0 - over * 0.4, y1 + jog(), waver),
        stroke(next, x0 + jog(), y1 + over * 0.5, x0 + jog(), y0 - over, waver),
      ],
      width: 0.09 * em,
    };
  },
  strike(next, { x, y, w, h }, em) {
    const middle = y + h * 0.56;
    const from = middle + (next() - 0.2) * 0.12 * em;
    const to = middle - (next() - 0.2) * 0.12 * em;
    return { paths: [stroke(next, x - 0.12 * em, from, x + w + 0.12 * em, to, 0.04 * em)], width: 0.1 * em };
  },
};
