/**
 * Charts (`<astl-chart>`), drawn by the player from their table: the first row's header cells name the series, each
 * further row is a category with a value per series, read in the chart's language (core's `parseNumber`, as number
 * gaps are graded). A bar chart stands its bars on a value axis (`chartScale`: the source's `min`, `max` and `step`, or
 * the data's), lying across where its names do not fit or `orientation="horizontal"`; a line chart joins its points; a
 * pie cuts its slices from the top, clockwise; a pictogram draws a row of icons per category, each `per` units, the
 * last one cut for a remainder. Series take the author palette's slots in order, bars and slices a pattern each, lines
 * a marker shape each, so no series differs by colour alone; a legend names them where there are several, and a pie's
 * shares. A sketch draws its strokes by hand and hatches its bars, the same on every render (the view's `seed`).
 *
 * A field in a value cell (a number gap) is the student's: until they type, their bar, point or row is an outline with
 * a question mark; as they type, it is drawn from their number; after a check it shows the field's verdict, a frame and
 * a mark. The chart reads the field through the element API (its answer, its feedback) and draws again whenever the
 * field does (a Lit controller on it), so typing, a check, a restored attempt and a reset all reach the drawing. The
 * axis comes from the other values only: the answer never shapes it.
 *
 * The drawing is an SVG built in the DOM, hidden from assistive technology; a screen reader reads a one-line summary in
 * the UI language and the table, with its caption (the chart's title) and its fields. `data="toggle"` puts the table
 * behind a button, `data="hidden"` keeps it for assistive technology only. A chart is drawn again in the next frame
 * whenever its width changes or the page's faces finish loading. A module of its own, with its look and its strings: it
 * comes with the views that have charts, and the editor's surface draws its charts with it (`watchChart`). There the
 * drawing stands in the host's own page, so its classes carry the library's prefix: a host's `.title` or `.bar` never
 * reaches it.
 */
import {
  CHART_TAG,
  CHART_TYPES,
  type ChartType,
  createI18n,
  directionOf,
  type MessageCatalog,
  type Translate,
} from '@astl/core';
import { chartScale } from '@astl/core/chart';
import { formatNumber, parseNumber } from '@astl/core/numbers';
import { chartCss } from '@astl/tokens';
import { css, type ReactiveController, unsafeCSS } from 'lit';
import en from '../messages/chart/en.json' with { type: 'json' };
import pl from '../messages/chart/pl.json' with { type: 'json' };
import { PLAYER_NAMESPACE, playerMessages } from '../messages.js';
import { runtime } from '../runtime.js';
import { n, type Point, random, smooth } from './pen.js';

/** The chart strings of the player namespace: in this module, so a player without charts never loads them. */
export const chartMessages: readonly MessageCatalog[] = [
  { namespace: PLAYER_NAMESPACE, locale: 'en', messages: en },
  { namespace: PLAYER_NAMESPACE, locale: 'pl', messages: pl },
];

const SVG_NS = 'http://www.w3.org/2000/svg';
const SLOTS = 8;

const chartSheet = css`
  ${unsafeCSS(chartCss('.canvas', ":host([data-theme='hc']) .canvas"))}
`.styleSheet;

/** Adopts the charts' stylesheet in a player's root, once. */
export function adoptChartSheet(root: Node): void {
  if (
    chartSheet !== undefined &&
    root instanceof ShadowRoot &&
    !root.adoptedStyleSheets.includes(chartSheet)
  ) {
    root.adoptedStyleSheets = [...root.adoptedStyleSheets, chartSheet];
  }
}

/** A field in a value cell as the chart reads it: the player's element API, which an element of any type has. */
interface Field extends HTMLElement {
  getAnswers?(): Readonly<Record<string, string>>;
  feedback?: { readonly slots: Readonly<Record<string, string>>; readonly group: string | null } | null;
  addController?(controller: ReactiveController): void;
}

/** A value of a series in a category: its number (null for none, or a field not answered), its field and verdict. */
interface Value {
  readonly number: number | null;
  readonly field: Field | null;
  readonly verdict: string | null;
}

interface Series {
  readonly name: string;
  /** The author palette's slot, 1 to 8. */
  readonly slot: number;
  readonly values: readonly Value[];
}

interface Data {
  readonly categories: readonly string[];
  readonly series: readonly Series[];
}

const isType = (value: string | null): value is ChartType =>
  (CHART_TYPES as readonly string[]).includes(value ?? '');
const clean = (text: string | null | undefined): string => (text ?? '').replace(/\s+/g, ' ').trim();
const number = (value: string | null): number | undefined => {
  if (value === null || value.trim() === '') return undefined;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : undefined;
};

/**
 * The field a value cell holds alone, if it does: an element of a component (or the editor's chip of one, which shows
 * its answer: the surface draws the student's question mark as the player does), nothing but white space beside it.
 */
function fieldOf(cell: HTMLTableCellElement): Field | null {
  const custom = [...cell.querySelectorAll('*')].filter(
    (el) => el.localName.includes('-') || el.classList.contains('astl-chip'),
  );
  const [only] = custom;
  if (custom.length !== 1 || only === undefined) return null;
  const beside = [...cell.childNodes].some(
    (node) => node.nodeType === Node.TEXT_NODE && clean(node.textContent) !== '',
  );
  return beside ? null : (only as Field);
}

function readValue(cell: HTMLTableCellElement | undefined, lang: string): Value {
  if (cell === undefined) return { number: null, field: null, verdict: null };
  const field = fieldOf(cell);
  if (field !== null) {
    const typed = Object.values(field.getAnswers?.() ?? {})[0] ?? '';
    const feedback = field.feedback ?? null;
    const verdict = feedback === null ? null : (feedback.slots[field.id] ?? feedback.group);
    return { number: typed.trim() === '' ? null : parseNumber(typed, lang), field, verdict };
  }
  const text = clean(cell.textContent);
  return { number: text === '' ? null : parseNumber(text, lang), field: null, verdict: null };
}

/** The chart's table as the chart reads it; null without a row of headers and a row of data. */
function readData(chart: HTMLElement, lang: string): Data | null {
  const table = chart.querySelector('table');
  if (!(table instanceof HTMLTableElement)) return null;
  const [head, ...body] = [...table.rows];
  if (head === undefined || body.length === 0) return null;
  const names = [...head.cells].slice(1).map((cell) => clean(cell.textContent));
  return {
    categories: body.map((row) => clean(row.cells[0]?.textContent)),
    series: names.map((name, s) => ({
      name,
      slot: (s % SLOTS) + 1,
      values: body.map((row) => readValue(row.cells[s + 1], lang)),
    })),
  };
}

/** What a chart's attributes say, as the drawing uses them. */
interface Spec {
  readonly type: ChartType;
  readonly horizontal: boolean;
  readonly values: boolean;
  readonly sketch: boolean;
  readonly unit: string;
  readonly icon: string;
  readonly per: number;
  readonly min: number | undefined;
  readonly max: number | undefined;
  readonly step: number | undefined;
  readonly seed: number;
  readonly lang: string;
  readonly rtl: boolean;
}

function specOf(chart: HTMLElement): Spec {
  const written = chart.getAttribute('type');
  const lang = chart.closest('[lang]')?.getAttribute('lang') ?? 'en';
  return {
    type: isType(written) ? written : 'bar',
    horizontal: chart.getAttribute('orientation') === 'horizontal',
    values: chart.getAttribute('values') !== 'none',
    sketch: chart.getAttribute('variant') === 'sketch',
    unit: clean(chart.getAttribute('unit')),
    icon: chart.getAttribute('icon') ?? 'circle',
    per: Math.max(number(chart.getAttribute('per')) ?? 1, Number.MIN_VALUE),
    min: number(chart.getAttribute('min')),
    max: number(chart.getAttribute('max')),
    step: number(chart.getAttribute('step')),
    seed: number(chart.getAttribute('seed')) ?? 1,
    lang,
    rtl: getComputedStyle(chart).direction === 'rtl',
  };
}

/** A number as the chart shows it: the content language's decimal mark, a typeset minus sign. */
const show = (value: number, lang: string): string =>
  formatNumber(Math.round(value * 1e6) / 1e6, lang).replace('-', '−');

/** An element of the drawing, with its attributes; `null` values are left out. */
function el<K extends keyof SVGElementTagNameMap>(
  parent: Element,
  tag: K,
  attrs: Readonly<Record<string, string | number | null>>,
  text?: string,
): SVGElementTagNameMap[K] {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [name, value] of Object.entries(attrs)) {
    if (value !== null) node.setAttribute(name, typeof value === 'number' ? n(value) : value);
  }
  if (text !== undefined) node.textContent = text;
  parent.append(node);
  return node;
}

/** The width of a label as the drawing sets it: measured in the SVG, with its class. */
function measure(svg: SVGSVGElement, text: string, cls: string): number {
  if (text === '') return 0;
  const probe = el(svg, 'text', { class: cls, x: 0, y: 0 }, text);
  const width = probe.getComputedTextLength();
  probe.remove();
  return width;
}

/** The pen of a drawing: plain, or by hand with a wobble from the seed. */
interface Pen {
  readonly next: (() => number) | null;
  readonly em: number;
}

/** A straight stroke, or by hand: a little uneven along its way. */
function stroke(points: readonly Point[], pen: Pen): string {
  const next = pen.next;
  if (next === null) return points.map((p, i) => `${i === 0 ? 'M' : 'L'}${n(p[0])} ${n(p[1])}`).join(' ');
  const waver = 0.05 * pen.em;
  const out: Point[] = [];
  points.forEach((p, i) => {
    out.push([p[0] + (next() - 0.5) * waver, p[1] + (next() - 0.5) * waver]);
    const q = points[i + 1];
    if (q === undefined) return;
    const steps = Math.max(1, Math.round(Math.hypot(q[0] - p[0], q[1] - p[1]) / 30));
    for (let k = 1; k < steps; k++) {
      const t = k / steps;
      out.push([
        p[0] + (q[0] - p[0]) * t + (next() - 0.5) * 2 * waver,
        p[1] + (q[1] - p[1]) * t + (next() - 0.5) * 2 * waver,
      ]);
    }
  });
  return smooth(out);
}

/** The patterns of the series (`p<i>`): solid, stripes, dots, a grid, lines across, lines down, stripes back, a mesh. */
function patterns(defs: SVGDefsElement, id: string, count: number): void {
  for (let i = 0; i < count; i++) {
    const p = el(defs, 'pattern', {
      id: `${id}-p${i}`,
      width: 10,
      height: 10,
      patternUnits: 'userSpaceOnUse',
      'data-series': String((i % SLOTS) + 1),
    });
    if (i % SLOTS === 0) {
      el(p, 'rect', { class: 'astl-chart-ink', width: 10, height: 10 });
      continue;
    }
    el(p, 'rect', { class: 'astl-chart-ground', width: 10, height: 10 });
    const kind = i % SLOTS;
    if (kind === 2) el(p, 'circle', { class: 'astl-chart-ink', cx: 5, cy: 5, r: 2.2 });
    else {
      const d = (
        {
          1: 'M-2 12L12 -2M-2 2L2 -2M8 12L12 8',
          3: 'M0 0L10 10M10 0L0 10',
          4: 'M0 5H10',
          5: 'M5 0V10',
          6: 'M-2 -2L12 12M-2 8L2 12M8 -2L12 2',
          7: 'M0 5H10M5 0V10',
        } as Readonly<Record<number, string>>
      )[kind];
      el(p, 'path', {
        class: 'astl-chart-ink',
        d: d ?? '',
        'stroke-width': kind === 3 || kind === 7 ? 1.8 : 3,
      });
    }
  }
}

/** A marker of a line's point, its shape the series' own. */
function marker(parent: Element, at: Point, s: number, cls: string, size: number): void {
  const [x, y] = at;
  const r = size;
  const kind = s % 6;
  if (kind === 0) el(parent, 'circle', { class: cls, cx: x, cy: y, r });
  else if (kind === 1)
    el(parent, 'rect', { class: cls, x: x - r * 0.85, y: y - r * 0.85, width: 1.7 * r, height: 1.7 * r });
  else {
    const shapes: Record<number, Point[]> = {
      2: [
        [0, -1.15],
        [1, 0.75],
        [-1, 0.75],
      ],
      3: [
        [0, -1.2],
        [1.2, 0],
        [0, 1.2],
        [-1.2, 0],
      ],
      4: [
        [-1, -1],
        [1, -1],
        [0, 1.1],
      ],
      5: [
        [-0.4, -1.1],
        [0.4, -1.1],
        [0.4, -0.4],
        [1.1, -0.4],
        [1.1, 0.4],
        [0.4, 0.4],
        [0.4, 1.1],
        [-0.4, 1.1],
        [-0.4, 0.4],
        [-1.1, 0.4],
        [-1.1, -0.4],
        [-0.4, -0.4],
      ],
    };
    const points = (shapes[kind] ?? []).map(([px, py]) => `${n(x + px * r)},${n(y + py * r)}`).join(' ');
    el(parent, 'polygon', { class: cls, points });
  }
}

/** A verdict's mark after a value: a tick for a right answer, a cross otherwise. */
function verdictMark(parent: Element, x: number, y: number, verdict: string, size: number): void {
  const g = el(parent, 'g', { 'data-verdict': verdict });
  const s = size;
  const d =
    verdict === 'correct'
      ? `M${n(x)} ${n(y)}l${n(0.4 * s)} ${n(0.4 * s)}l${n(0.8 * s)} ${n(-0.9 * s)}`
      : `M${n(x)} ${n(y - 0.45 * s)}l${n(0.9 * s)} ${n(0.9 * s)}M${n(x + 0.9 * s)} ${n(y - 0.45 * s)}l${n(-0.9 * s)} ${n(0.9 * s)}`;
  el(g, 'path', { class: 'astl-chart-mark', d });
}

/** Hatching inside a rectangle: strokes up to the inline end at 45 degrees, `gap` apart, each a little uneven by hand. */
function hatch(x: number, y: number, w: number, h: number, gap: number, pen: Pen): string {
  const parts: string[] = [];
  const next = pen.next ?? (() => 0.5);
  for (let c = gap; c < w + h; c += gap) {
    const start: Point = [x + Math.max(0, c - h), y + Math.min(h, c)];
    const end: Point = [x + Math.min(w, c), y + Math.max(0, c - w)];
    if (Math.hypot(end[0] - start[0], end[1] - start[1]) < 1) continue;
    const j = (next() - 0.5) * 0.6;
    parts.push(`M${n(start[0] + j)} ${n(start[1])}L${n(end[0])} ${n(end[1] + j)}`);
  }
  return parts.join('');
}

/** What a drawing needs from its chart and its place. */
interface Frame {
  readonly svg: SVGSVGElement;
  readonly spec: Spec;
  readonly data: Data;
  readonly width: number;
  readonly em: number;
  readonly pen: Pen;
  readonly id: string;
  /** A coordinate along the inline axis as the drawing sets it: mirrored for right-to-left text. */
  readonly x: (value: number) => number;
  /** The text anchor of the inline start or end, mirrored likewise. */
  readonly anchor: (side: 'start' | 'end') => string;
}

/** The axis's title: the series' header (one series) and the unit. */
function axisTitle(frame: Frame): string {
  const { data, spec } = frame;
  const name = data.series.length === 1 ? (data.series[0] as Series).name : '';
  if (spec.unit === '') return name;
  return name === '' ? spec.unit : `${name} (${spec.unit})`;
}

/** A student's bar or row before they type: an outline with a question mark. */
function ask(parent: Element, x: number, y: number, w: number, h: number, frame: Frame): void {
  const left = Math.min(frame.x(x), frame.x(x + w));
  el(parent, 'rect', { class: 'astl-chart-ask-box', x: left, y, width: w, height: h, rx: 4 });
  el(
    parent,
    'text',
    {
      class: 'astl-chart-ask',
      x: left + w / 2,
      y: y + h / 2,
      'text-anchor': 'middle',
      'dominant-baseline': 'central',
    },
    '?',
  );
}

/** A bar, plain or hatched by hand, in its series' slot and pattern. */
function bar(parent: Element, x0: number, y: number, w: number, h: number, s: number, frame: Frame): void {
  const x = Math.min(frame.x(x0), frame.x(x0 + w));
  const g = el(parent, 'g', { 'data-series': String((s % SLOTS) + 1) });
  if (!frame.spec.sketch) {
    el(g, 'rect', {
      class: 'astl-chart-bar',
      x,
      y,
      width: w,
      height: h,
      rx: 2,
      fill: `url(#${frame.id}-p${s % SLOTS})`,
    });
    return;
  }
  el(g, 'path', { class: 'astl-chart-hatch', d: hatch(x, y, w, h, 0.4 * frame.em, frame.pen) });
  const corners: Point[] = [
    [x, y + h],
    [x, y],
    [x + w, y],
    [x + w, y + h],
  ];
  el(g, 'path', { class: 'astl-chart-outline', d: stroke(corners, frame.pen) });
}

/** A frame round a student's bar after a check, in the verdict's colour. */
function framed(
  parent: Element,
  x0: number,
  y: number,
  w: number,
  h: number,
  verdict: string,
  frame: Frame,
): void {
  const x = Math.min(frame.x(x0), frame.x(x0 + w));
  const g = el(parent, 'g', { 'data-verdict': verdict });
  el(g, 'rect', { class: 'astl-chart-frame', x: x - 4, y: y - 4, width: w + 8, height: h + 4, rx: 4 });
}

/** A value's number beside its bar, point or row, with the verdict's mark after a check. */
function label(parent: Element, at: Point, text: string, anchor: string, value: Value, frame: Frame): void {
  const attrs: Record<string, string | number | null> = {
    class: 'astl-chart-value',
    x: at[0],
    y: at[1],
    'text-anchor': anchor,
    'dominant-baseline': 'central',
    'data-verdict':
      value.verdict === 'correct' || value.verdict === 'incorrect' || value.verdict === 'partial'
        ? value.verdict
        : null,
  };
  const t = el(parent, 'text', attrs, text);
  if (attrs['data-verdict'] === null) return;
  const width = t.getComputedTextLength();
  const end = anchor === 'middle' ? at[0] + width / 2 : anchor === 'end' ? at[0] : at[0] + width;
  verdictMark(parent, end + 0.25 * frame.em, at[1], value.verdict as string, 0.75 * frame.em);
}

/** The value axis and its grid along the vertical: ticks with their numbers, the title above. Returns its left edge. */
function verticalAxis(
  frame: Frame,
  scale: ReturnType<typeof chartScale>,
  top: number,
  height: number,
): number {
  const { svg, spec, em, pen } = frame;
  const tickWidth = Math.max(...scale.ticks.map((t) => measure(svg, show(t, spec.lang), 'astl-chart-tick')));
  const left = tickWidth + 0.7 * em;
  const y = (v: number) => top + ((scale.max - v) / (scale.max - scale.min)) * height;
  for (const tick of scale.ticks) {
    const ty = y(tick);
    el(svg, 'path', {
      class: 'astl-chart-grid',
      d: stroke(
        [
          [frame.x(left), ty],
          [frame.x(frame.width), ty],
        ],
        pen,
      ),
    });
    el(
      svg,
      'text',
      {
        class: 'astl-chart-tick',
        x: frame.x(left - 0.45 * em),
        y: ty,
        'text-anchor': frame.anchor('end'),
        'dominant-baseline': 'central',
      },
      show(tick, spec.lang),
    );
  }
  const title = axisTitle(frame);
  if (title !== '')
    el(
      svg,
      'text',
      {
        class: 'astl-chart-axis-title',
        x: frame.x(0),
        y: top - 1.3 * em,
        'text-anchor': frame.anchor('start'),
      },
      title,
    );
  return left;
}

/** Category names under the plot, every one that fits (a long run thins out). */
function categoryNames(frame: Frame, left: number, band: number, y: number): void {
  const { svg, data } = frame;
  const widths = data.categories.map((c) => measure(svg, c, 'astl-chart-category'));
  const widest = Math.max(0, ...widths);
  const every = Math.max(1, Math.ceil((widest + 0.4 * frame.em) / band));
  data.categories.forEach((name, i) => {
    if (i % every !== 0) return;
    el(
      svg,
      'text',
      {
        class: 'astl-chart-category',
        x: frame.x(left + band * (i + 0.5)),
        y,
        'text-anchor': 'middle',
        'dominant-baseline': 'hanging',
      },
      name,
    );
  });
}

/** Whether the names fit under vertical bars: each in its band, with a little room. */
function namesFit(frame: Frame, band: number): boolean {
  return frame.data.categories.every(
    (c) => measure(frame.svg, c, 'astl-chart-category') <= band - 0.3 * frame.em,
  );
}

/** The height of the plot for a width: wider charts a little taller, within a page's measure. */
const plotHeight = (width: number, em: number): number => Math.min(Math.max(width * 0.42, 9 * em), 17 * em);

function columns(frame: Frame): number {
  const { svg, data, spec, em, pen } = frame;
  const all = data.series.flatMap((s) => s.values.filter((v) => v.field === null).map((v) => v.number));
  const scale = chartScale(all, { min: spec.min, max: spec.max, step: spec.step, zero: true });
  const top = 2.6 * em;
  const height = plotHeight(frame.width, em);
  const left = verticalAxis(frame, scale, top, height);
  const plot = frame.width - left;
  const band = plot / Math.max(1, data.categories.length);
  const y = (v: number) =>
    top + ((scale.max - Math.min(Math.max(v, scale.min), scale.max)) / (scale.max - scale.min)) * height;
  const zero = y(Math.min(Math.max(0, scale.min), scale.max));
  const group = band * (data.series.length > 1 ? 0.76 : 0.56);
  const w = group / data.series.length;
  data.series.forEach((series, s) => {
    series.values.forEach((value, i) => {
      const x = left + band * i + (band - group) / 2 + w * s;
      if (value.number === null) {
        if (value.field !== null) ask(svg, x + w * 0.1, zero - 2.6 * em, w * 0.8, 2.6 * em, frame);
        return;
      }
      const from = Math.min(y(value.number), zero);
      const h = Math.abs(zero - y(value.number));
      bar(svg, x, from, w, Math.max(h, 1), s, frame);
      if (value.field !== null && value.verdict !== null)
        framed(svg, x, from, w, Math.max(h, 1), value.verdict, frame);
      if (spec.values) {
        const above = value.number >= 0 ? from - 0.75 * em : from + h + 0.75 * em;
        label(svg, [frame.x(x + w / 2), above], show(value.number, spec.lang), 'middle', value, frame);
      }
    });
  });
  el(svg, 'path', {
    class: 'astl-chart-axis',
    d: stroke(
      [
        [frame.x(left), top - 0.4 * em],
        [frame.x(left), top + height],
      ],
      pen,
    ),
  });
  el(svg, 'path', {
    class: scale.min < 0 ? 'astl-chart-zero' : 'astl-chart-axis',
    d: stroke(
      [
        [frame.x(left), zero],
        [frame.x(frame.width), zero],
      ],
      pen,
    ),
  });
  categoryNames(frame, left, band, top + height + 0.5 * em);
  return top + height + 2.2 * em;
}

/** Bars across: each category's name above its bars, the value axis under them all. */
function rows(frame: Frame): number {
  const { svg, data, spec, em, pen } = frame;
  const all = data.series.flatMap((s) => s.values.filter((v) => v.field === null).map((v) => v.number));
  const scale = chartScale(all, { min: spec.min, max: spec.max, step: spec.step, zero: true });
  const room = spec.values
    ? Math.max(
        3.2 * em,
        ...data.series.flatMap((s) =>
          s.values.map((v) =>
            v.number === null ? 0 : measure(svg, show(v.number, spec.lang), 'astl-chart-value') + 1.6 * em,
          ),
        ),
      )
    : 0.5 * em;
  // The axis a stroke in from the edge; the names after it, never across it.
  const inset = 2;
  const plot = Math.max(frame.width - room - inset, 6 * em);
  const thick = Math.min(1.5 * em, (2.4 * em) / Math.max(1, data.series.length) + 0.4 * em);
  const x = (v: number) =>
    inset + ((Math.min(Math.max(v, scale.min), scale.max) - scale.min) / (scale.max - scale.min)) * plot;
  const zero = x(Math.min(Math.max(0, scale.min), scale.max));
  const title = axisTitle(frame);
  let y = title === '' ? 0.4 * em : 1.8 * em;
  if (title !== '')
    el(
      svg,
      'text',
      { class: 'astl-chart-axis-title', x: frame.x(0), y: 0.9 * em, 'text-anchor': frame.anchor('start') },
      title,
    );
  const top = y;
  data.categories.forEach((name, i) => {
    el(
      svg,
      'text',
      {
        class: 'astl-chart-category',
        x: frame.x(zero + 0.45 * em),
        y: y + 0.6 * em,
        'text-anchor': frame.anchor('start'),
        'dominant-baseline': 'central',
      },
      name,
    );
    y += 1.4 * em;
    data.series.forEach((series, s) => {
      const value = series.values[i] as Value;
      if (value.number === null) {
        if (value.field !== null) ask(svg, zero, y, 2.6 * em, thick, frame);
      } else {
        const from = Math.min(x(value.number), zero);
        const w = Math.max(Math.abs(x(value.number) - zero), 1);
        bar(svg, from, y, w, thick, s, frame);
        if (value.field !== null && value.verdict !== null)
          framed(svg, from, y, w, thick, value.verdict, frame);
        if (spec.values) {
          const end = value.number >= 0 ? from + w + 0.4 * em : from - 0.4 * em;
          label(
            svg,
            [frame.x(end), y + thick / 2],
            show(value.number, spec.lang),
            frame.anchor(value.number >= 0 ? 'start' : 'end'),
            value,
            frame,
          );
        }
      }
      y += thick + 0.2 * em;
    });
    y += 0.5 * em;
  });
  for (const tick of scale.ticks) {
    const tx = x(tick);
    el(svg, 'path', {
      class: 'astl-chart-grid',
      d: stroke(
        [
          [frame.x(tx), top],
          [frame.x(tx), y],
        ],
        pen,
      ),
    });
    // Its number under its line, kept inside the drawing at the ends.
    const text = show(tick, spec.lang);
    const half = measure(svg, text, 'astl-chart-tick') / 2 + 1;
    el(
      svg,
      'text',
      {
        class: 'astl-chart-tick',
        x: frame.x(Math.min(Math.max(tx, half), frame.width - half)),
        y: y + 0.4 * em,
        'text-anchor': 'middle',
        'dominant-baseline': 'hanging',
      },
      text,
    );
  }
  el(svg, 'path', {
    class: scale.min < 0 ? 'astl-chart-zero' : 'astl-chart-axis',
    d: stroke(
      [
        [frame.x(zero), top],
        [frame.x(zero), y],
      ],
      pen,
    ),
  });
  return y + 2 * em;
}

function lines(frame: Frame): number {
  const { svg, data, spec, em, pen } = frame;
  const all = data.series.flatMap((s) => s.values.filter((v) => v.field === null).map((v) => v.number));
  const scale = chartScale(all, { min: spec.min, max: spec.max, step: spec.step });
  const top = 2.6 * em;
  const height = plotHeight(frame.width, em);
  const left = verticalAxis(frame, scale, top, height);
  const band = (frame.width - left) / Math.max(1, data.categories.length);
  const y = (v: number) =>
    top + ((scale.max - Math.min(Math.max(v, scale.min), scale.max)) / (scale.max - scale.min)) * height;
  el(svg, 'path', {
    class: 'astl-chart-axis',
    d: stroke(
      [
        [frame.x(left), top - 0.4 * em],
        [frame.x(left), top + height],
      ],
      pen,
    ),
  });
  if (scale.min < 0 && scale.max > 0)
    el(svg, 'path', {
      class: 'astl-chart-zero',
      d: stroke(
        [
          [frame.x(left), y(0)],
          [frame.x(frame.width), y(0)],
        ],
        pen,
      ),
    });
  else
    el(svg, 'path', {
      class: 'astl-chart-axis',
      d: stroke(
        [
          [frame.x(left), top + height],
          [frame.x(frame.width), top + height],
        ],
        pen,
      ),
    });
  const numbers: { readonly g: Element; readonly at: Point; readonly i: number; readonly value: Value }[] =
    [];
  data.series.forEach((series, s) => {
    const g = el(svg, 'g', { 'data-series': String(series.slot) });
    let run: Point[] = [];
    const runs: Point[][] = [run];
    series.values.forEach((value, i) => {
      if (value.number === null) {
        run = [];
        runs.push(run);
        return;
      }
      run.push([frame.x(left + band * (i + 0.5)), y(value.number)]);
    });
    for (const points of runs) {
      if (points.length > 1)
        el(g, 'path', {
          class: 'astl-chart-line',
          d: frame.spec.sketch
            ? stroke(points, pen)
            : points.map((p, i) => `${i === 0 ? 'M' : 'L'}${n(p[0])} ${n(p[1])}`).join(' '),
        });
    }
    series.values.forEach((value, i) => {
      const cx = left + band * (i + 0.5);
      if (value.number === null) {
        if (value.field !== null) ask(g, cx - 1.1 * em, top + height - 2.6 * em, 2.2 * em, 2.2 * em, frame);
        return;
      }
      const at: Point = [frame.x(cx), y(value.number)];
      marker(g, at, s, 'astl-chart-marker', 0.38 * em);
      if (value.field !== null && value.verdict !== null) {
        const v = el(g, 'g', { 'data-verdict': value.verdict });
        el(v, 'circle', { class: 'astl-chart-frame', cx: at[0], cy: at[1], r: 0.75 * em });
      }
      if (spec.values) numbers.push({ g, at, i, value });
    });
  });
  // The numbers last: the students' first (they always show, with their verdicts), then a category at a time, the top
  // point's first. Each goes above its point, else below it, else beside it or across from it, else further up or
  // down, wherever it stands on no other number and no point (two series running close), within the plot and clear of
  // the names under it. A number with no such place (a narrow chart of many points) is left out: the table holds it.
  const placed: { x0: number; x1: number; y0: number; y1: number }[] = [];
  const marks = numbers.map(({ at }) => at);
  const [plotX0, plotX1] = [frame.x(left), frame.x(frame.width)].sort((a, b) => a - b) as [number, number];
  const tall = 1.05 * em;
  const order = [...numbers].sort(
    (a, b) =>
      Number(a.value.field === null) - Number(b.value.field === null) || a.i - b.i || a.at[1] - b.at[1],
  );
  for (const { g, at, value } of order) {
    const text = show(value.number as number, spec.lang);
    const wide = measure(svg, text, 'astl-chart-value');
    const beside = 0.7 * em + wide / 2;
    const across = 0.45 * em + wide / 2;
    // With room for its halo on each side; a number at the plot's edge moves in, so it stays whole.
    const pad = 0.2 * em;
    const inside = (x: number) => Math.min(Math.max(x, plotX0 + 2 + wide / 2 + pad), plotX1 - wide / 2 - pad);
    const tried = (
      [
        [at[0], at[1] - em],
        [at[0], at[1] + em],
        [at[0] + beside, at[1]],
        [at[0] - beside, at[1]],
        [at[0] + across, at[1] - 0.95 * em],
        [at[0] - across, at[1] - 0.95 * em],
        [at[0] + across, at[1] + 0.95 * em],
        [at[0] - across, at[1] + 0.95 * em],
        ...[1, 2, 3, 4].flatMap((k): Point[] => [
          [at[0], at[1] - (1 + 1.05 * k) * em],
          [at[0], at[1] + (1 + 1.05 * k) * em],
        ]),
      ] as Point[]
    ).map(([x, y]): Point => [inside(x), y]);
    const boxOf = ([x, y]: Point) => ({
      x0: x - wide / 2 - pad,
      x1: x + wide / 2 + pad,
      y0: y - tall / 2,
      y1: y + tall / 2,
    });
    const free = (c: Point) => {
      const b = boxOf(c);
      return (
        b.x0 >= plotX0 + 2 &&
        b.x1 <= plotX1 &&
        b.y0 >= top - 1.6 * em &&
        b.y1 <= top + height &&
        placed.every((o) => b.x1 <= o.x0 || o.x1 <= b.x0 || b.y1 <= o.y0 || o.y1 <= b.y0) &&
        marks.every(
          ([mx, my]) =>
            b.x1 <= mx - 0.45 * em ||
            mx + 0.45 * em <= b.x0 ||
            b.y1 <= my - 0.45 * em ||
            my + 0.45 * em <= b.y0,
        )
      );
    };
    const found = tried.find(free);
    if (found === undefined && value.field === null) continue;
    const c = found ?? (tried[0] as Point);
    placed.push(boxOf(c));
    label(g, c, text, 'middle', value, frame);
  }
  categoryNames(frame, left, band, top + height + 0.5 * em);
  return top + height + 2.2 * em;
}

/** A pie's slices from the top, clockwise; the shares go in the legend. Returns the drawing's height. */
function pie(frame: Frame): number {
  const { svg, data, em, pen } = frame;
  const series = data.series[0];
  const r = Math.max(4 * em, Math.min(8.5 * em, frame.width / 2 - 0.5 * em));
  const cx = r + 0.3 * em;
  const cy = r + 0.3 * em;
  const values = (series?.values ?? []).map((v) => Math.max(0, v.number ?? 0));
  const total = values.reduce((a, b) => a + b, 0);
  let angle = -Math.PI / 2;
  values.forEach((value, i) => {
    if (total <= 0 || value <= 0) return;
    const sweep = (value / total) * Math.PI * 2;
    const g = el(svg, 'g', { 'data-series': String((i % SLOTS) + 1) });
    if (sweep >= Math.PI * 2 - 1e-9) {
      el(g, 'circle', {
        class: 'astl-chart-slice',
        cx: frame.x(cx),
        cy,
        r,
        fill: `url(#${frame.id}-p${i % SLOTS})`,
      });
    } else {
      const a = angle;
      const b = angle + sweep;
      const p0: Point = [cx + r * Math.cos(a), cy + r * Math.sin(a)];
      const p1: Point = [cx + r * Math.cos(b), cy + r * Math.sin(b)];
      const flip = frame.spec.rtl ? 0 : 1;
      const d =
        `M${n(frame.x(cx))} ${n(cy)}L${n(frame.x(p0[0]))} ${n(p0[1])}` +
        `A${n(r)} ${n(r)} 0 ${sweep > Math.PI ? 1 : 0} ${flip} ${n(frame.x(p1[0]))} ${n(p1[1])}Z`;
      el(g, 'path', { class: 'astl-chart-slice', d, fill: `url(#${frame.id}-p${i % SLOTS})` });
    }
    angle += sweep;
  });
  if (frame.spec.sketch) {
    const ring: Point[] = Array.from({ length: 41 }, (_, k) => {
      const t = (k / 40) * Math.PI * 2;
      return [frame.x(cx + r * Math.cos(t)), cy + r * Math.sin(t)];
    });
    el(svg, 'path', { class: 'astl-chart-rim', d: stroke(ring, pen) });
  } else el(svg, 'circle', { class: 'astl-chart-rim', cx: frame.x(cx), cy, r });
  return 2 * r + 0.6 * em;
}

/** An icon of a pictogram, whole or cut to a share of its width from the inline start. */
function icon(
  parent: Element,
  x: number,
  y: number,
  size: number,
  share: number,
  frame: Frame,
  cls = 'astl-chart-icon',
): void {
  const g = el(parent, 'g', {});
  if (share < 1) {
    const cut = `${frame.id}-c${Math.round(x)}-${Math.round(y)}`;
    const clip = el(parent, 'clipPath', { id: cut });
    const left = frame.spec.rtl ? x + size * (1 - share) : x;
    el(clip, 'rect', { x: left, y, width: size * share, height: size });
    g.setAttribute('clip-path', `url(#${cut})`);
  }
  const cx = x + size / 2;
  const cy = y + size / 2;
  const r = size / 2;
  if (frame.spec.icon === 'square')
    el(g, 'rect', {
      class: cls,
      x: x + 0.08 * size,
      y: y + 0.08 * size,
      width: 0.84 * size,
      height: 0.84 * size,
      rx: 2,
    });
  else if (frame.spec.icon === 'star') {
    const points = Array.from({ length: 10 }, (_, k) => {
      const t = -Math.PI / 2 + (k * Math.PI) / 5;
      const rr = k % 2 === 0 ? r : r * 0.45;
      return `${n(cx + rr * Math.cos(t))},${n(cy + rr * Math.sin(t))}`;
    }).join(' ');
    el(g, 'polygon', { class: cls, points });
  } else el(g, 'circle', { class: cls, cx, cy, r: 0.46 * size });
}

/** A pictogram's rows: each category's name, then its icons, `per` units each, the last one cut for a remainder. */
function pictogram(frame: Frame): number {
  const { svg, data, spec, em } = frame;
  const series = data.series[0];
  const size = 1.6 * em;
  const gap = 0.3 * em;
  const names = Math.max(0, ...data.categories.map((c) => measure(svg, c, 'astl-chart-category'))) + 0.8 * em;
  const across = Math.max(1, Math.floor((frame.width - names - 2.5 * em) / (size + gap)));
  let y = 0.2 * em;
  data.categories.forEach((name, i) => {
    const value = series?.values[i] ?? { number: null, field: null, verdict: null };
    el(
      svg,
      'text',
      {
        class: 'astl-chart-category',
        x: frame.x(0),
        y: y + size / 2,
        'text-anchor': frame.anchor('start'),
        'dominant-baseline': 'central',
      },
      name,
    );
    const g = el(svg, 'g', { 'data-series': '1' });
    let lineY = y;
    if (value.number === null) {
      if (value.field !== null) ask(g, names, y, size, size, frame);
    } else {
      const count = Math.max(0, value.number) / spec.per;
      const whole = Math.floor(count + 1e-9);
      const part = count - whole;
      const all = whole + (part > 0.01 ? 1 : 0);
      for (let k = 0; k < all; k++) {
        const col = k % across;
        if (k > 0 && col === 0) lineY += size + gap;
        const x = frame.spec.rtl
          ? frame.width - names - (col + 1) * (size + gap)
          : names + col * (size + gap);
        icon(
          g,
          x,
          lineY,
          size,
          k < whole ? 1 : part,
          frame,
          spec.sketch ? 'astl-chart-outline' : 'astl-chart-icon',
        );
      }
      // After the row's last icon, on its line: a row that wraps keeps its number beside it.
      const last = all === 0 ? 0 : ((all - 1) % across) + 1;
      const end = names + last * (size + gap) + 0.2 * em;
      if (spec.values || value.verdict !== null)
        label(
          svg,
          [frame.x(end), lineY + size / 2],
          spec.values ? show(value.number, spec.lang) : '',
          frame.anchor('start'),
          value,
          frame,
        );
    }
    y = lineY + size + 0.7 * em;
  });
  return y;
}

/** The legend: the series' names (several series), a pie's slices with their shares, a pictogram's icon. */
function legend(chart: HTMLElement, frame: Frame): void {
  const { data, spec } = frame;
  const list = figureOf(chart)?.querySelector<HTMLUListElement>(':scope > .astl-chart-legend') ?? null;
  if (list === null) return;
  list.replaceChildren();
  const swatch = (li: HTMLLIElement, s: number, kind: 'fill' | 'marker' | 'icon') => {
    const box = document.createElementNS(SVG_NS, 'svg');
    box.setAttribute('viewBox', '0 0 20 20');
    box.setAttribute('aria-hidden', 'true');
    const g = el(box, 'g', { 'data-series': String((s % SLOTS) + 1) });
    if (kind === 'fill')
      el(g, 'rect', {
        class: 'astl-chart-swatch astl-chart-bar',
        x: 1,
        y: 1,
        width: 18,
        height: 18,
        rx: 3,
        fill: `url(#${frame.id}-p${s % SLOTS})`,
      });
    else if (kind === 'marker') {
      el(g, 'path', { class: 'astl-chart-line', d: 'M0 10H20' });
      marker(g, [10, 10], s, 'astl-chart-marker', 5);
    } else
      icon(
        g,
        1,
        1,
        18,
        1,
        { ...frame, spec: { ...frame.spec, rtl: false } },
        spec.sketch ? 'astl-chart-outline' : 'astl-chart-icon',
      );
    li.append(box);
  };
  const item = (text: string, s: number, kind: 'fill' | 'marker' | 'icon') => {
    const li = document.createElement('li');
    swatch(li, s, kind);
    const words = document.createElement('span');
    words.textContent = text;
    li.append(words);
    list.append(li);
  };
  if (spec.type === 'pie') {
    const values = (data.series[0]?.values ?? []).map((v) => Math.max(0, v.number ?? 0));
    const total = values.reduce((a, b) => a + b, 0);
    const percent = new Intl.NumberFormat(spec.lang || 'en', { style: 'percent', maximumFractionDigits: 1 });
    data.categories.forEach((name, i) => {
      const value = values[i] ?? 0;
      const unit = spec.unit === '' ? '' : ` ${spec.unit}`;
      const share = total > 0 ? percent.format(value / total) : '';
      item(spec.values ? `${name}: ${show(value, spec.lang)}${unit} (${share})` : name, i, 'fill');
    });
  } else if (spec.type === 'pictogram') {
    item(`= ${show(spec.per, spec.lang)}${spec.unit === '' ? '' : ` ${spec.unit}`}`, 0, 'icon');
  } else if (data.series.length > 1) {
    data.series.forEach((series, s) => {
      item(series.name, s, spec.type === 'line' ? 'marker' : 'fill');
    });
  }
  list.hidden = list.childElementCount === 0;
}

let ids = 0;
const named = new WeakMap<HTMLElement, string>();
/** Each chart's drawing: in the chart in a player, beside it on the editor's surface (`watchChart`). */
const figures = new WeakMap<HTMLElement, HTMLElement>();
const figureOf = (chart: HTMLElement): HTMLElement | null =>
  figures.get(chart) ?? chart.querySelector<HTMLElement>(':scope > .astl-chart-figure');

/** The chart's own prefix for the ids its drawing needs (patterns, cuts, the table a button shows). */
function idOf(chart: HTMLElement): string {
  let id = named.get(chart);
  if (id === undefined) {
    id = `astl-chart-${++ids}`;
    named.set(chart, id);
  }
  return id;
}

/** Draws a chart anew, for the width it has now. */
export function drawChart(chart: HTMLElement): void {
  const figure = figureOf(chart);
  const svg = figure?.querySelector<SVGSVGElement>(':scope > svg.astl-chart-svg') ?? null;
  if (figure === null || svg === null) return;
  // A drawing beside its chart (a surface's) inherits from elsewhere: it takes the chart's face, as one inside it does
  // (a named style, the chart's own style, the page's look), through the CSSOM, which a strict CSP allows.
  if (!chart.contains(figure)) {
    const face = getComputedStyle(chart);
    for (const name of ['font-family', 'font-size', 'font-style', 'font-weight', 'letter-spacing'])
      figure.style.setProperty(name, face.getPropertyValue(name));
  }
  const spec = specOf(chart);
  const data = readData(chart, spec.lang);
  svg.replaceChildren();
  const available = Math.max(figure.getBoundingClientRect().width || chart.clientWidth, 1);
  const em = Number.parseFloat(getComputedStyle(svg).fontSize) || 16;
  const id = idOf(chart);
  if (data === null || data.series.length === 0) {
    svg.setAttribute('viewBox', `0 0 ${n(available)} 1`);
    return;
  }
  const defs = el(svg, 'defs', {});
  patterns(defs, id, Math.max(SLOTS, data.categories.length));
  const width = spec.type === 'pie' ? Math.min(available, 17.6 * em) : available;
  const frame: Frame = {
    svg,
    spec,
    data,
    width,
    em,
    pen: { next: spec.sketch ? random(spec.seed) : null, em },
    id,
    x: (value) => (spec.rtl ? width - value : value),
    anchor: (side) => (spec.rtl ? (side === 'start' ? 'end' : 'start') : side),
  };
  let height: number;
  if (spec.type === 'pie') height = pie(frame);
  else if (spec.type === 'pictogram') height = pictogram(frame);
  else if (spec.type === 'line') height = lines(frame);
  else {
    const across =
      spec.horizontal || !namesFit(frame, (width - 3 * em) / Math.max(1, data.categories.length));
    height = across ? rows(frame) : columns(frame);
    chart.setAttribute('data-layout', across ? 'rows' : 'columns');
  }
  svg.setAttribute('viewBox', `0 0 ${n(width)} ${n(height)}`);
  svg.setAttribute('width', n(width));
  svg.setAttribute('height', n(height));
  legend(chart, frame);
}

const pending = new Set<HTMLElement>();
let frameId = 0;
let widths: ResizeObserver | null = null;
const drawn = new Set<HTMLElement>();
const widthOf = new WeakMap<Element, number>();
const owners = new WeakMap<Element, HTMLElement>();
let fontsWatched = false;

/** Draws a chart in the next frame (once, however often asked). */
function later(chart: HTMLElement): void {
  pending.add(chart);
  if (frameId !== 0) return;
  frameId = requestAnimationFrame(() => {
    frameId = 0;
    const due = [...pending];
    pending.clear();
    for (const c of due) if (c.isConnected) drawChart(c);
  });
}

/** Draws a watched chart again in the next frame: the editor's surface, after the chart or its table changed. */
export function redrawChart(chart: HTMLElement): void {
  if (drawn.has(chart)) later(chart);
}

/**
 * Watches a chart: draws it in the next frame, again whenever its width changes, a field in its table renders (an
 * answer typed, a verdict, a reset) and the page's faces finish loading. Its drawing (`figure`) is the one in it, or
 * the one a surface puts beside it. Returns the unwatching, for a surface that takes the chart away.
 */
export function watchChart(chart: HTMLElement, figure: HTMLElement | null = figureOf(chart)): () => void {
  if (figure === null) return () => undefined;
  figures.set(chart, figure);
  drawn.add(chart);
  widths ??= new ResizeObserver((entries) => {
    for (const entry of entries) {
      const owner = owners.get(entry.target);
      const width = Math.round(entry.contentRect.width);
      if (owner === undefined || widthOf.get(entry.target) === width) continue;
      widthOf.set(entry.target, width);
      later(owner);
    }
  });
  owners.set(figure, chart);
  widths.observe(figure);
  let gone = false;
  const redraw: ReactiveController = { hostUpdated: () => (gone ? undefined : later(chart)) };
  for (const cell of chart.querySelectorAll<HTMLTableCellElement>('table td')) {
    const field = fieldOf(cell);
    if (field === null) continue;
    // An element of a component, once its type is defined; the editor's chip of one draws nothing of its own.
    if (!field.localName.includes('-')) continue;
    void customElements.whenDefined(field.localName).then(() => {
      if (!gone) field.addController?.(redraw);
      later(chart);
    });
  }
  if (!fontsWatched) {
    fontsWatched = true;
    document.fonts?.addEventListener('loadingdone', () => {
      for (const c of drawn) {
        if (c.isConnected) later(c);
        else drawn.delete(c);
      }
    });
  }
  later(chart);
  return () => {
    gone = true;
    widths?.unobserve(figure);
    drawn.delete(chart);
    pending.delete(chart);
  };
}

/**
 * Prepares a view's charts: the drawing (hidden from assistive technology) and its legend first, a summary in the UI
 * language read before the table, and for `data="toggle"` a button that shows and hides the table; then the watch that
 * draws it.
 */
export function markCharts(content: ParentNode, locale: string): void {
  const charts = [...content.querySelectorAll<HTMLElement>(CHART_TAG)];
  if (charts.length === 0) return;
  const t: Translate = createI18n({
    catalogs: [...playerMessages, ...chartMessages, ...runtime.catalogs],
  }).translator(locale, PLAYER_NAMESPACE);
  for (const chart of charts) prepareChart(chart, locale, t);
}

/**
 * The chart's title for the eyes, from its table's caption: the copy a player's table shows above its rows, moved above
 * the drawing (so the table under it does not show it again), or made here; hidden from assistive technology, since the
 * caption stays the table's name. It stays in sight when the table is behind its button or hidden. Null without one.
 */
function titleOf(table: HTMLTableElement): HTMLElement | null {
  let title =
    table.closest('.astl-table')?.querySelector<HTMLElement>(':scope > .astl-table-caption') ?? null;
  if (title === null) {
    const caption = table.querySelector<HTMLElement>(':scope > caption');
    if (caption === null || clean(caption.textContent) === '') return null;
    title = document.createElement('div');
    title.setAttribute('aria-hidden', 'true');
    title.style.cssText = caption.style.cssText;
    for (const node of caption.childNodes) title.append(node.cloneNode(true));
    for (const named of title.querySelectorAll('[id]')) named.removeAttribute('id');
    caption.classList.add('astl-vh');
  }
  title.className = 'astl-chart-title';
  return title;
}

/** Prepares one chart (`markCharts`); the editor's surface prepares its own with the same parts. */
export function prepareChart(chart: HTMLElement, locale: string, t: Translate): void {
  const table = chart.querySelector<HTMLTableElement>('table');
  const written = chart.getAttribute('type');
  const type: ChartType = isType(written) ? written : 'bar';
  const figure = document.createElement('div');
  figure.className = 'astl-chart-figure';
  figure.setAttribute('aria-hidden', 'true');
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('class', 'astl-chart-svg');
  svg.setAttribute('focusable', 'false');
  const list = document.createElement('ul');
  list.className = 'astl-chart-legend';
  list.hidden = true;
  figure.append(svg, list);
  const rows = table === null ? [] : [...table.rows];
  const summary = document.createElement('span');
  summary.className = 'astl-vh astl-chart-summary';
  summary.lang = locale;
  summary.dir = directionOf(locale);
  summary.textContent = t('chart.summary', {
    type,
    categories: Math.max(0, rows.length - 1),
    series: Math.max(0, (rows[0]?.cells.length ?? 1) - 1),
  });
  const title = table === null ? null : titleOf(table);
  chart.prepend(...(title === null ? [] : [title]), figure, summary);
  if (chart.getAttribute('data') === 'toggle' && table !== null) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'astl-chart-toggle';
    button.lang = locale;
    button.dir = directionOf(locale);
    table.id ||= `${idOf(chart)}-data`;
    button.setAttribute('aria-controls', table.id);
    // The table with what a player or a surface puts round it (its box that scrolls, its caption).
    const box = table.closest<HTMLElement>('.astl-table') ?? table;
    const set = (open: boolean) => {
      box.hidden = !open;
      button.setAttribute('aria-expanded', String(open));
      button.textContent = t(open ? 'chart.hide' : 'chart.show');
    };
    set(false);
    button.addEventListener('click', () => set(box.hidden !== false));
    box.before(button);
  }
  watchChart(chart);
}
