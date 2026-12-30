/**
 * What is drawn at one place of a line of music, and the room it takes. Ten units are the space between two lines of the
 * staff; y goes down.
 */
import type { MathNode } from '@astl/core/formula';
import type { Outline } from './signs.js';

/** How words look: in the ink of the notes, or quieter; how large, in units, and which end of them stands at `x`. */
export interface Lettering {
  readonly size: number;
  readonly weight?: number;
  readonly italic?: boolean;
  readonly muted?: boolean;
  readonly anchor?: 'start' | 'middle' | 'end';
}

const short = (n: number): string => String(Math.round(n * 100) / 100);
/** Numbers as an outline has them, a space between two of them. */
const path = (...parts: readonly (string | number)[]): string =>
  parts.map((part) => (typeof part === 'string' ? part : `${short(part)} `)).join('');

export class Marks {
  left: number = Number.POSITIVE_INFINITY;
  top: number = Number.POSITIVE_INFINITY;
  right: number = Number.NEGATIVE_INFINITY;
  bottom: number = Number.NEGATIVE_INFINITY;
  readonly #nodes: MathNode[] = [];
  /** Everything with straight sides, and dots: one outline. */
  #outline = '';

  #take(left: number, top: number, right: number, bottom: number): void {
    this.left = Math.min(this.left, left);
    this.top = Math.min(this.top, top);
    this.right = Math.max(this.right, right);
    this.bottom = Math.max(this.bottom, bottom);
  }

  /** A sign at its place, or upside down: a flag of a stem that goes down. */
  sign([d, left, top, right, bottom]: Outline, x: number, y: number, over = false): void {
    const transform = `translate(${short(x)} ${short(y)})${over ? ' scale(1 -1)' : ''}`;
    this.#nodes.push({ tag: 'path', attrs: { transform, d }, children: [] });
    this.#take(x + left, y + (over ? -bottom : top), x + right, y + (over ? -top : bottom));
  }

  box(left: number, top: number, right: number, bottom: number): void {
    this.#outline += path('M', left, top, 'H', right, 'V', bottom, 'H', left, 'Z');
    this.#take(left, top, right, bottom);
  }

  /** A shape with straight sides. All of them go round the same way, so that where two meet neither leaves a hole. */
  polygon(points: readonly (readonly [x: number, y: number])[]): void {
    const turn = points.reduce((sum, [x, y], i) => {
      const [nextX, nextY] = points[(i + 1) % points.length] ?? [x, y];
      return sum + x * nextY - nextX * y;
    }, 0);
    const [first, ...rest] = turn < 0 ? [...points].reverse() : points;
    if (first === undefined) return;
    this.#outline += path('M', ...first, ...rest.flatMap((point) => ['L', ...point]), 'Z');
    const [xs, ys] = [points.map(([x]) => x), points.map(([, y]) => y)];
    this.#take(Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys));
  }

  dot(x: number, y: number): void {
    const r = 2;
    const arc = `A${r} ${r} 0 0 1 `;
    this.#outline += path('M', x - r, y, arc, x + r, y, arc, x - r, y, 'Z');
    this.#take(x - r, y - r, x + r, y + r);
  }

  /** A bow between two places, thicker in its middle, which is `height` over them, or under them below 0. */
  bow(x0: number, y0: number, x1: number, y1: number, height: number): void {
    const [out, back] = [height / 0.75, (height - Math.sign(height) * 2.4) / 0.75];
    const by = (x1 - x0) / 4;
    const [a, b] = [x0 + by, x1 - by];
    const d = path(
      'M',
      x0,
      y0,
      'C',
      a,
      y0 - out,
      b,
      y1 - out,
      x1,
      y1,
      'C',
      b,
      y1 - back,
      a,
      y0 - back,
      x0,
      y0,
      'Z',
    );
    this.#nodes.push({ tag: 'path', attrs: { d }, children: [] });
    const [low, high] = [Math.min(y0, y1), Math.max(y0, y1)];
    this.#take(x0, Math.min(low, low - height), x1, Math.max(high, high - height));
  }

  /** Words on a line, `width` wide: a face can set them wider or closer in a picture than on the page. */
  text(words: string, x: number, y: number, width: number, look: Lettering): void {
    const { size, weight, italic = false, muted = false, anchor = 'start' } = look;
    this.#nodes.push({
      tag: 'text',
      attrs: {
        x: short(x),
        y: short(y),
        'font-size': short(size),
        textLength: short(width),
        ...(anchor === 'start' ? {} : { 'text-anchor': anchor }),
        ...(weight === undefined ? {} : { 'font-weight': String(weight) }),
        ...(italic ? { 'font-style': 'italic' } : {}),
        ...(muted ? { fill: 'var(--astl-ink-muted)' } : {}),
      },
      children: [words],
    });
    const left = x - (anchor === 'start' ? 0 : anchor === 'middle' ? width / 2 : width);
    this.#take(left, y - size * 0.8, left + width, y + size * 0.25);
  }

  /** Others, moved and made larger or smaller, with the room they take. */
  add(marks: Marks, x: number, y = 0, scale = 1): void {
    const children = marks.nodes();
    if (children.length === 0) return;
    const transform = `translate(${short(x)} ${short(y)})${scale === 1 ? '' : ` scale(${scale})`}`;
    this.#nodes.push(
      x === 0 && y === 0 && scale === 1
        ? { tag: 'g', attrs: {}, children }
        : { tag: 'g', attrs: { transform }, children },
    );
    this.#take(
      x + marks.left * scale,
      y + marks.top * scale,
      x + marks.right * scale,
      y + marks.bottom * scale,
    );
  }

  nodes(): readonly MathNode[] {
    if (this.#outline === '') return this.#nodes;
    return [{ tag: 'path', attrs: { d: this.#outline.trim() }, children: [] }, ...this.#nodes];
  }
}
