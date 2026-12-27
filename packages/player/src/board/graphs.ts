/**
 * The axes of a board and the graphs on them (`@astl/core/graph`): how they look, how they are pulled by their ends, and
 * the panel under the sheet that sets them. The panel has the graphs, each from a formula or from points, or the axes
 * themselves: what they go from and to, and what a square is worth. A number line has intervals in the place of graphs.
 * What is typed finds the axes that show it, until the student has set them or drawn on them; a graph that is then
 * outside them says so, and offers to fit them.
 *
 * Loads with a board's first axes, as `@astl/core/graph` does: never with a board that has none.
 */
import {
  AXIS_ROOM,
  axisSides,
  DRAWING_SQUARE,
  type DrawingAxes,
  type DrawingAxis,
  type DrawingColor,
  type DrawingEnd,
  type DrawingGraph,
  type DrawingPoint,
  MAX_DRAWING_FORMULA,
  MAX_GRAPH_POINTS,
} from '@astl/core/drawing';
import { mathNodes, readFormula } from '@astl/core/formula';
import {
  axisInPi,
  axisNumber,
  type DrawingPlane,
  drawAxes,
  fittedAxes,
  functionOf,
  GRAPH_NAME_FONT,
  isPlane,
  numberOf,
  numbersAt,
  placeOn,
  plot,
  plotThrough,
  pulledAxis,
  rescaledAxis,
  typedAxis,
} from '@astl/core/graph';
import { type CSSResult, css, html, type LitElement, nothing, type TemplateResult } from 'lit';
import { live } from 'lit/directives/live.js';
import en from '../messages/graphs/en.json' with { type: 'json' };
import pl from '../messages/graphs/pl.json' with { type: 'json' };
import { mathText } from '../player/math-text.js';
import { buildAxes } from './axes.js';
import type { FormulaDock } from './dock.js';
import type { OwnIcon } from './icons.js';
import { build } from './nodes.js';
import { panelStyles } from './panel.js';
import { endsOf, gripsOf } from './scene.js';
import type { Button, Toolbars } from './toolbar.js';
import { type Words, wordsOf } from './words.js';

const G = DRAWING_SQUARE;

/** The colours graphs come in, one after the other: the axes themselves are ink. */
const COLORS: readonly DrawingColor[] = ['blue', 'red', 'green', 'ink'];

/** How long nobody has typed before a formula without a graph is said to have none, in ms: `y=2x+` is on its way. */
const PAUSE = 1200;

const ICONS = {
  scale: [
    'M6 3.5V18h14.5M3.8 5.7L6 3.5l2.2 2.2M18.3 15.8l2.2 2.2-2.2 2.2M4 9.5h4M4 13.5h4M10.5 16v4M14.5 16v4',
  ],
  fit: ['M4.5 9V4.5H9M15 4.5h4.5V9M19.5 15v4.5H15M9 19.5H4.5V15M8 15.5l8-7'],
  full: ['M12 12h.01', 11.5],
  empty: ['M12 7.2a4.8 4.8 0 1 0 0 9.6a4.8 4.8 0 1 0 0-9.6', 2.4],
  none: ['M6.5 12h11', 2.4],
  // A curve, and a word beside it.
  beside: ['M4 5c1 9 5 13 11 13M12 8.5h8M16 8.5V14'],
} as const satisfies Readonly<Record<string, OwnIcon>>;

/** What a graph through points is called at first, as its axes are read. */
const NAME = 'y=f(x)';

/** How names and formulas are read here. */
const MATHS = { notation: 'maths', decimalComma: true } as const;

/** What the panel needs of the board. */
export interface GraphsOptions {
  /**
   * Takes the axes with a change, as one step to undo; changes of one `run` (the letters of a formula) go on with the
   * same step. False where the drawing would no longer fit into an answer.
   */
  change(axes: DrawingAxes, run?: string): boolean;
  /** Whether something else is drawn on the axes: a formula moves them no more. */
  covered(axes: DrawingAxes): boolean;
  say(text: string): void;
  /** Gives the focus to what a selector finds, once it is drawn. */
  focus(selector: string): void;
  done(): void;
}

/** The graphs of axes; two without any have the one whose formula comes first. */
const FIRST: readonly DrawingGraph[] = [{ latex: '', color: 'blue' }];
const graphsOf = ({ y, graphs = [] }: DrawingAxes): readonly DrawingGraph[] =>
  graphs.length > 0 || y === undefined ? graphs : FIRST;

/** Whether nothing shows of a graph yet, whatever else is set for it. */
const isBlank = ({ y }: DrawingAxes, { latex, points, from, to }: DrawingGraph): boolean =>
  y === undefined
    ? from === undefined && to === undefined
    : points === undefined
      ? latex.trim() === ''
      : points.length === 0;

const unitOf = ({ pi }: DrawingAxis): number => (pi ? Math.PI : 1);

/** A number line as axes of one level: its points have a place, and places a number, as those of a graph do. */
const levelled = (axes: DrawingAxes): DrawingPlane =>
  isPlane(axes) ? axes : { ...axes, y: { from: 0, to: 1, square: 1 } };

/** Other axes in the place of these: their corner stays where it is, and where they cross follows. */
function inPlace(axes: DrawingAxes, change: Partial<Pick<DrawingAxes, 'x' | 'y'>>): DrawingAxes {
  const { x = axes.x, y = axes.y } = change;
  const right = axisSides(x)[0] - axisSides(axes.x)[0];
  const down = y === undefined || axes.y === undefined ? 0 : axisSides(y)[1] - axisSides(axes.y)[1];
  const at: DrawingPoint = [axes.at[0] + right * G, axes.at[1] + down * G];
  return { ...axes, x, ...(y === undefined ? {} : { y }), at };
}

/** The ends of axes that show what their graphs are about; null as long as there are none. */
function endsFor(axes: DrawingAxes): Partial<Pick<DrawingAxes, 'x' | 'y'>> | null {
  const { x } = axes;
  const graphs = graphsOf(axes);
  if (!isPlane(axes)) {
    const ends = graphs
      .flatMap(({ from, to }) => [from ?? [], to ?? []].flat())
      .map((end) => end / unitOf(x));
    if (ends.length === 0) return null;
    // With a square past them: an interval without an end goes on there.
    const from = Math.min(x.from, ...ends.map((end) => end - x.square));
    const to = Math.max(x.to, ...ends.map((end) => end + x.square));
    return from === x.from && to === x.to ? {} : { x: typedAxis(from, to, x.pi) ?? x };
  }
  const functions = graphs.flatMap(({ latex, points, from, to }) => {
    const f = points === undefined ? functionOf(latex) : null;
    return f === null
      ? []
      : [{ ...f, ...(from === undefined ? {} : { from }), ...(to === undefined ? {} : { to }) }];
  });
  const through = graphs.flatMap(({ points = [] }) => points);
  return functions.length + through.length === 0 ? null : fittedAxes(x, axes.y, functions, through);
}

/** Axes that show what their graphs are about, as long as nobody sets them. */
function fitted({ fixed: _, ...axes }: DrawingAxes): DrawingAxes {
  return inPlace(axes, endsFor(axes) ?? {});
}

/** How many of the graphs lie wholly outside the axes. */
const lostOn = (axes: DrawingAxes): number =>
  graphsOf(axes).filter((graph) => {
    const { latex, points, curve = false, from = -Infinity, to = Infinity } = graph;
    if (isBlank(axes, graph) || from > to) return false;
    if (!isPlane(axes)) {
      const { x } = axes;
      return from / unitOf(x) > x.to || to / unitOf(x) < x.from;
    }
    if (points !== undefined) return plotThrough(points, curve, axes).length === 0;
    const f = functionOf(latex);
    return f !== null && plot(f, axes, graph).length === 0;
  }).length;

/** A point typed: two numbers, in brackets or not, parted by whatever a decimal comma leaves for that. */
function pointOf(text: string): DrawingPoint | null {
  const inner = text.trim().replace(/^\(|\)$/g, '');
  for (const by of [';', /,\s/, /\s+/, ',']) {
    const [a = null, b = null, ...more] = inner.split(by).map(typedNumber);
    if (a !== null && b !== null && more.length === 0) return [a, b];
  }
  return null;
}
const typedNumber = (text: string): number | null => numberOf(text.trim().replace(/pi/gi, 'π'));

/** Points with one more: in its place from left to right as long as all are so, else after the last one. */
function withPoint(points: readonly DrawingPoint[], point: DrawingPoint): readonly DrawingPoint[] {
  const onwards = points.every(([x], i) => i === 0 || x >= (points[i - 1] as DrawingPoint)[0]);
  const next = onwards ? points.findIndex(([x]) => x > point[0]) : -1;
  return points.toSpliced(next < 0 ? points.length : next, 0, point);
}

/** An interval with an end more: both of them in order, and the new one belongs to it until it is said not to. */
function withEnd({ from, to, ends = ['none', 'none'], ...graph }: DrawingGraph, end: number): DrawingGraph {
  const all: (readonly [at: number, circle: DrawingEnd])[] = [[end, 'full']];
  if (from !== undefined) all.push([from, ends[0]]);
  if (to !== undefined) all.push([to, ends[1]]);
  const [first, last] = all.toSorted(([a], [b]) => a - b) as [(typeof all)[number], (typeof all)[number]?];
  return {
    ...graph,
    from: first[0],
    ...(last === undefined ? {} : { to: last[0] }),
    ends: [first[1], last?.[1] ?? 'none'],
  };
}

/** Two numbers as a point or an interval is written: a decimal comma leaves them a semicolon. */
const pairOf = (a: string, b: string, open = '(', close = ')'): string =>
  `${open}${a}${`${a}${b}`.includes(',') ? ';' : ','} ${b}${close}`;

interface Typed {
  readonly axis: 'x' | 'y';
  readonly pi: boolean;
  readonly at: readonly number[];
  readonly made: DrawingAxis | null;
}

export class Graphs {
  readonly #host: LitElement;
  readonly #rows: Toolbars;
  readonly #dock: FormulaDock;
  readonly #options: GraphsOptions;
  readonly #words: Words;
  /** The graph in hand: its formula is in the field. */
  #line = 0;
  /** The name of a graph through points as it was typed. */
  #name = '';
  /** The panel shows the axes in place of a graph. */
  #scales = false;
  /** The ends last typed for an axis, and the axis they made: none from 10 to 4, before the 4 is a 20. */
  #typed: Typed | null = null;
  /** The formula in the field has no graph, and nobody has typed for a while. */
  #none = false;
  #pause = 0;
  /** The formulas on the graphs' buttons: a node stands in one place, and a graph never changes. */
  readonly #formulas = new WeakMap<DrawingGraph, Element>();

  constructor(host: LitElement, rows: Toolbars, words: Words, dock: FormulaDock, options: GraphsOptions) {
    this.#host = host;
    this.#rows = rows;
    this.#dock = dock;
    this.#options = options;
    this.#words = wordsOf(words, { en, pl });
  }

  get #lang(): string {
    return this.#words.lang || 'en';
  }

  // ------------------------------------------------------------------------------------------------- on the sheet

  /** Axes with their graphs, drawn. */
  draw(axes: DrawingAxes, inks: Readonly<Record<DrawingColor | 'paper', string>>): Node {
    return buildAxes(drawAxes(axes, inks, this.#lang), inks, GRAPH_NAME_FONT);
  }

  /**
   * The points the graph in hand is made of, if it is: those it goes through, or the ends of an interval. The panel sets
   * them, they are pulled, and a press on the axes adds one.
   */
  #through(axes: DrawingAxes): readonly DrawingPoint[] | null {
    const graph = this.#scales ? undefined : graphsOf(axes)[this.#line];
    if (graph === undefined) return null;
    if (isPlane(axes)) return graph.points ?? null;
    return [graph.from ?? [], graph.to ?? []].flat().map((end) => [end, 0] as const);
  }

  /** What axes are held by while their panel is open: the points of a graph through some, else their own ends. */
  grips(axes: DrawingAxes): readonly DrawingPoint[] {
    return this.#through(axes)?.map((point) => placeOn(levelled(axes), point)) ?? gripsOf(axes);
  }

  /** Whether axes are held by points of the graph in hand. */
  pointed(axes: DrawingAxes): boolean {
    return this.#through(axes) !== null;
  }

  /** Whether grip `index` is around the circle at an end of a graph: which circle it is stays in sight. */
  circled(axes: DrawingAxes, index: number): boolean {
    const count = this.#through(axes)?.length;
    if (count === undefined) return false;
    const ends = graphsOf(axes)[this.#line]?.ends ?? ['none', 'none'];
    return (
      !isPlane(axes) || (index === 0 && ends[0] !== 'none') || (index === count - 1 && ends[1] !== 'none')
    );
  }

  /** A press on the axes while their panel is open: another point of a graph through some, an end of an interval. */
  press(axes: DrawingAxes, at: DrawingPoint): void {
    const points = this.#through(axes);
    const plane = isPlane(axes);
    const point = numbersAt(levelled(axes), plane ? at : [at[0], axes.at[1]]);
    if (points === null || point === null || points.length >= (plane ? MAX_GRAPH_POINTS : 2)) return;
    this.#options.change(
      this.#with(axes, (graph) =>
        plane ? { ...graph, points: withPoint(points, point) } : withEnd(graph, point[0]),
      ),
    );
  }

  /** Axes pulled by their grip `index` to a point of a sheet so wide, no further than they fit on it. */
  pull(axes: DrawingAxes, index: number, [px, py]: DrawingPoint, sheet: number): DrawingAxes {
    const points = this.#through(axes);
    if (points !== null) {
      const plane = levelled(axes);
      const to = numbersAt(plane, nearestOn(plane, [px, isPlane(axes) ? py : axes.at[1]]));
      if (to === null) return axes;
      return this.#with(axes, (graph) => {
        if (isPlane(axes)) return { ...graph, points: points.with(index, to) };
        // An interval's end goes no further than the other one.
        const { from = -Infinity, to: last = Infinity } = graph;
        return index === 0 && graph.from !== undefined
          ? { ...graph, from: Math.min(to[0], last) }
          : { ...graph, to: Math.max(to[0], from) };
      });
    }
    const pulled = endsOf(axes)[index];
    if (pulled === undefined) return axes;
    const { axis: name, end } = pulled;
    const set = axes[name] as DrawingAxis;
    const [ox, oy] = axes.at;
    const [way, room] =
      name === 'x'
        ? end === 'to'
          ? [px - ox, sheet - ox]
          : [ox - px, ox]
        : end === 'to'
          ? [oy - py, oy]
          : [py - oy, Number.POSITIVE_INFINITY];
    const squares = Math.min(Math.round(way / G), Math.floor((room - AXIS_ROOM) / G));
    const axis = pulledAxis(set, end, squares);
    this.#typed = null;
    return axis[end] === set[end] ? axes : { ...axes, [name]: axis, fixed: true };
  }

  // ------------------------------------------------------------------------------------------------- what the board asks

  /** What a square is worth on the axes, in words. */
  #scale({ x, y = x }: DrawingAxes): string {
    const { t } = this.#words;
    const worth = ({ square, pi = false }: DrawingAxis): string => axisNumber(square, pi, this.#lang);
    return worth(x) === worth(y)
      ? t('board.axes.scale', { value: worth(x) })
      : t('board.axes.scale.each', { x: worth(x), y: worth(y) });
  }

  /** Axes that show graphs: two of them where formulas may draw, a number line anywhere. */
  #graphed = (axes: DrawingAxes, formulas: boolean): boolean => formulas || !isPlane(axes);

  /** The button that opens the panel for axes picked: what they have is on it. */
  opener(axes: DrawingAxes, formulas: boolean, press: () => void): Button {
    const { t } = this.#words;
    const graphed = this.#graphed(axes, formulas);
    const words = !graphed
      ? `${t('board.axes.scales')}: ${this.#scale(axes)}`
      : t(isPlane(axes) ? 'board.axes.graphs' : 'board.line.graphs');
    return { label: words, words, icon: graphed ? 'axes' : ICONS.scale, look: 'words', press };
  }

  /** Begins with axes: their first graph, or the axes themselves where there is none to begin with. */
  open(axes: DrawingAxes, formulas: boolean): void {
    this.#scales = !this.#graphed(axes, formulas) || graphsOf(axes).length === 0;
    this.#typed = null;
    if (this.#scales) this.#options.focus('.dock');
    else this.#go(axes, 0);
  }

  /** Goes on with axes that changed elsewhere: a step undone. */
  follow(axes: DrawingAxes): void {
    this.#typed = null;
    this.#choose(axes, Math.max(0, Math.min(this.#line, graphsOf(axes).length - 1)));
  }

  /** The axes with the graph in hand as it is `made`. */
  #with(axes: DrawingAxes, made: (graph: DrawingGraph) => DrawingGraph): DrawingAxes {
    return { ...axes, graphs: graphsOf(axes).map((graph, i) => (i === this.#line ? made(graph) : graph)) };
  }

  /**
   * Takes the axes with what was typed for a graph: they move so that they show it, unless the student has set them or
   * drawn on them. False where it does not fit into an answer.
   */
  #take(axes: DrawingAxes, typed: DrawingAxes, run?: string): boolean {
    const still = axes.fixed || this.#options.covered(axes);
    const next = still ? typed : fitted(typed);
    const before = lostOn(axes);
    if (!this.#options.change(next, run)) return false;
    const lost = lostOn(next);
    if (lost > before) this.#options.say(this.#missing(next, lost));
    return true;
  }

  /** Says that graphs are outside their axes. */
  #missing(axes: DrawingAxes, count: number): string {
    return this.#words.t(isPlane(axes) ? 'board.axes.lost' : 'board.line.lost', { count });
  }

  /** The formula typed now; false where it does not fit. */
  typed(axes: DrawingAxes, latex: string): boolean {
    const next = this.#with(axes, (graph) => ({ ...graph, latex }));
    if (!this.#take(axes, next, `graph ${this.#line}`)) return false;
    this.#judge(latex);
    return true;
  }

  /** Says that a formula has no graph, after a while. */
  #judge(latex: string): void {
    clearTimeout(this.#pause);
    this.#none = false;
    if (latex.trim() === '' || functionOf(latex) !== null) return;
    this.#pause = window.setTimeout(() => {
      this.#none = true;
      this.#options.say(this.#words.t('board.axes.none'));
      this.#host.requestUpdate();
    }, PAUSE);
  }

  /** The end of setting axes; the axes without the graphs that got no formula, where there are any. */
  close(axes: DrawingAxes | null): DrawingAxes | null {
    clearTimeout(this.#pause);
    this.#none = false;
    if (axes?.graphs?.some((graph) => isBlank(axes, graph)) !== true) return null;
    return { ...axes, graphs: axes.graphs.filter((graph) => !isBlank(axes, graph)) };
  }

  #choose(axes: DrawingAxes, line: number): void {
    const graph = graphsOf(axes)[line];
    this.#line = line;
    this.#name = graph === undefined ? '' : readFormula(graph.latex, MATHS).shown;
    // A number line without intervals has its own settings alone.
    if (graph === undefined) this.#scales = true;
    const formula = graph !== undefined && isPlane(axes) && graph.points === undefined;
    if (formula) this.#dock.fill(graph.latex, 'maths');
    this.#judge(formula ? graph.latex : '');
    this.#host.requestUpdate();
  }

  /** Takes a graph in hand, with the focus where it is typed: points are pressed rather, on the axes. */
  #go(axes: DrawingAxes, line: number): void {
    this.#scales = false;
    this.#choose(axes, line);
    const through = this.#through(axes);
    const typed = isPlane(axes) ? through === null : through?.length === 0;
    this.#options.focus(!typed ? '.dock' : isPlane(axes) ? '.formula-input' : '.limit .number');
  }

  // ------------------------------------------------------------------------------------------------- the panel

  /** The panel, in the place of the dock: with the graphs where `formulas` draw them, `narrow` on a phone. */
  panel(axes: DrawingAxes, formulas: boolean, narrow: boolean): TemplateResult {
    const { t } = this.#words;
    const plane = isPlane(axes);
    const graphed = this.#graphed(axes, formulas);
    const label = t(plane ? 'board.axes' : 'board.line');
    return html`<div class="dock settings axes" role="group" tabindex="-1" aria-label=${label} ?data-narrow=${narrow}>
      ${graphed ? this.#graphs(axes, narrow) : nothing}${
        this.#scales || !graphed
          ? html`${this.#axis(axes, 'x')}${plane ? this.#axis(axes, 'y') : nothing}${this.#end(axes, graphed)}`
          : html`${this.#lost(axes)}${plane ? this.#graph(axes, narrow) : this.#interval(axes, narrow)}`
      }
    </div>`;
  }

  /** A number of an axis as it is typed: in units of pi where the axis counts in them, and it is a whole part of one. */
  #number(value: number, { pi = false }: DrawingAxis): string {
    const twelfths = (value / Math.PI) * 12;
    const whole = pi && Math.abs(twelfths - Math.round(twelfths)) < 1e-7;
    return axisNumber(whole ? value / Math.PI : value, whole, this.#lang);
  }

  get #done(): Button {
    const { done } = this.#options;
    return {
      label: this.#words.t('controls.done'),
      icon: 'done',
      key: 'Esc',
      shortcut: 'Escape',
      press: done,
    };
  }

  /** A graph's formula, drawn as the name it has on the axes. */
  #drawn(graph: DrawingGraph): Element {
    let drawn = this.#formulas.get(graph);
    if (drawn === undefined) {
      const latex = graph.latex.includes('=') ? graph.latex : `y=${graph.latex}`;
      drawn = build(mathNodes(readFormula(latex, MATHS).tree)) as Element;
      this.#formulas.set(graph, drawn);
    }
    return drawn;
  }

  /** An interval as it is written: `[−2, 3)`, with an infinity where it has no end. */
  #written({ from, to, ends = ['none', 'none'] }: DrawingGraph, x: DrawingAxis): string {
    const [a, b] = [
      from === undefined ? '−∞' : this.#number(from, x),
      to === undefined ? '∞' : this.#number(to, x),
    ] as const;
    const closed = (end: number | undefined, i: 0 | 1): boolean => end !== undefined && ends[i] === 'full';
    return pairOf(a, b, closed(from, 0) ? '[' : '(', closed(to, 1) ? ']' : ')');
  }

  /** What a graph is called on its button: words, and the same as an element where it is a formula. */
  #called(axes: DrawingAxes, graph: DrawingGraph): readonly [text: string, words: string | TemplateResult] {
    if (!isPlane(axes)) {
      const written = isBlank(axes, graph) ? '…' : this.#written(graph, axes.x);
      return [written, written];
    }
    if (graph.points !== undefined && graph.latex.trim() === '') {
      const words = this.#words.t('board.axes.unnamed');
      return [words, words];
    }
    const drawn = this.#drawn(graph);
    return [mathText(drawn), html`${drawn}`];
  }

  /** The graphs, a button each, one for another graph, and the one that shows the axes. */
  #graphs(axes: DrawingAxes, narrow: boolean): TemplateResult {
    const { t } = this.#words;
    const graphs = graphsOf(axes);
    const plane = isPlane(axes);
    const buttons = graphs.map((graph, line): Button => {
      const [text, words] = this.#called(axes, graph);
      return {
        label: plane
          ? t('board.axes.graph', { count: line + 1, formula: text })
          : t('board.line.interval', { count: line + 1, interval: text }),
        words,
        look: 'chip',
        ink: graph.color ?? 'ink',
        pressed: line === this.#line && !this.#scales,
        press: () => this.#go(axes, line),
      };
    });
    const add = t(plane ? 'board.axes.add' : 'board.line.add');
    const more: Button = {
      label: add,
      ...(narrow ? {} : { words: add }),
      icon: 'zoomIn',
      look: 'words quiet',
      press: () => {
        const blank = graphs.findIndex((graph) => isBlank(axes, graph));
        if (blank >= 0) return this.#go(axes, blank);
        const color = COLORS.find((one) => !graphs.some((graph) => (graph.color ?? 'ink') === one)) ?? 'ink';
        const next = { ...axes, graphs: [...graphs, { latex: '', color }] };
        if (this.#options.change(next)) this.#go(next, graphs.length);
      },
    };
    const [scales, scale] = [t(plane ? 'board.axes.scales' : 'board.line.scales'), this.#scale(axes)];
    const label = t(plane ? 'board.axes.graphs' : 'board.line.graphs');
    return this.#rows.render('graphs', label, 'line graphs', [
      ...buttons,
      ...(graphs.length < COLORS.length ? [more] : []),
      {
        label: `${scales} ${scale}`,
        words: html`${scales} <span class="scale">${scale}</span>`,
        icon: ICONS.scale,
        look: 'chip scales',
        pressed: this.#scales,
        press: () => {
          this.#typed = null;
          if (this.#scales && graphs.length > 0)
            return this.#go(axes, Math.min(this.#line, graphs.length - 1));
          this.#scales = true;
          this.#options.focus('.scales');
        },
      },
    ]);
  }

  /** Over a graph: how many are outside the axes, and what fits those to them. */
  #lost(axes: DrawingAxes): TemplateResult | typeof nothing {
    const lost = lostOn(axes);
    if (lost === 0) return nothing;
    const fit = this.#words.t('board.axes.fit');
    const press = (): void => {
      this.#fit(axes);
      this.#options.focus(this.#through(axes) === null && isPlane(axes) ? '.formula-input' : '.dock');
    };
    return html`<div class="line lost"><span>${this.#missing(axes, lost)}</span>${this.#rows.render(
      'fit',
      fit,
      'group',
      [{ label: fit, words: fit, icon: ICONS.fit, look: 'words quiet', press }],
    )}</div>`;
  }

  /** What takes the graph in hand away, and the end of setting; `more` stands before them. */
  #side(axes: DrawingAxes, label: string, remove: string, more: readonly Button[] = []): TemplateResult {
    const graphs = graphsOf(axes);
    return this.#rows.render('graph', label, 'side', [
      ...more,
      {
        label: remove,
        icon: 'delete',
        off:
          graphs === FIRST ||
          (isPlane(axes) && graphs.length === 1 && isBlank(axes, graphs[0] as DrawingGraph)),
        press: () => {
          const next = { ...axes, graphs: graphs.filter((_, line) => line !== this.#line) };
          if (this.#options.change(next)) this.#choose(next, 0);
        },
      },
      this.#done,
    ]);
  }

  /** The graph in hand: from a formula, on all of the axes or on a part of them, or through points. */
  #graph(axes: DrawingPlane, narrow: boolean): TemplateResult {
    const { t } = this.#words;
    const { points } = graphsOf(axes)[this.#line] as DrawingGraph;
    const label = t('board.axes.formula', { count: this.#line + 1 });
    const by = (through: boolean): Button => {
      const words = t(through ? 'board.axes.by.points' : 'board.axes.by.formula');
      const pressed = through === (points !== undefined);
      return {
        label: words,
        words,
        look: 'words',
        pressed,
        press: () => (pressed ? undefined : this.#turn(axes, through)),
      };
    };
    return html`${this.#none ? html`<p class="line none">${t('board.axes.none')}</p>` : nothing}<div class="formula"
      >${this.#rows.render('by', t('board.axes.by'), 'seg', [by(false), by(true)])}<div class="given"
        >${points === undefined ? this.#dock.field(label) : this.#nameField(axes)}</div
      >${this.#side(axes, label, t('board.axes.remove'), narrow && points === undefined ? [this.#beside(axes, true)] : [])}</div
    >${points === undefined ? this.#domain(axes, narrow) : this.#pointFields(axes, points, narrow)}`;
  }

  /** A graph from its formula becomes one through points, and the other way round: its formula, if it was one, stays. */
  #turn(axes: DrawingPlane, through: boolean): void {
    const next = this.#with(axes, ({ latex, color = 'ink' }) =>
      through
        ? { latex: latex.trim() === '' ? NAME : latex, points: [], color }
        : { latex: functionOf(latex) === null ? '' : latex, color },
    );
    if (!this.#options.change(next)) return;
    this.#choose(next, this.#line);
    if (!through) this.#options.focus('.formula-input');
  }

  /** What stands beside a graph through points: a formula, as it is typed. */
  #nameField(axes: DrawingPlane): TemplateResult {
    const set = (event: Event): void => {
      const text = (event.currentTarget as HTMLInputElement).value.slice(0, MAX_DRAWING_FORMULA / 2);
      const { latex } = readFormula(text, MATHS);
      const next = this.#with(axes, (graph) => ({ ...graph, latex: text.trim() === '' ? '' : latex }));
      if (this.#options.change(next, `name ${this.#line}`)) this.#name = text;
      this.#host.requestUpdate();
    };
    return html`<label class="end"
      ><strong>${this.#words.t('board.axes.name')}</strong><input
        class="number named"
        type="text"
        autocomplete="off"
        autocapitalize="off"
        spellcheck="false"
        .value=${live(this.#name)}
        @input=${set}
    /></label>`;
  }

  /** Where the graph in hand begins or ends on x, and the circle there: on a phone once there is one to choose. */
  #limit(axes: DrawingAxes, end: 0 | 1, circles: readonly DrawingEnd[], narrow: boolean): TemplateResult {
    const { t } = this.#words;
    const name = end === 0 ? 'from' : 'to';
    const graph = graphsOf(axes)[this.#line] as DrawingGraph;
    const { [name]: value, from = -Infinity, to = Infinity } = graph;
    const set = (event: Event): void => {
      const text = (event.currentTarget as HTMLInputElement).value;
      const number = typedNumber(text);
      // What is no number goes: the field shows what the graph has.
      this.#host.requestUpdate();
      if (number === null && text.trim() !== '') return;
      const next = this.#with(axes, ({ [name]: _, ends = ['none', 'none'], ...rest }) => {
        if (number === null) return { ...rest, ends };
        // Where it did not end yet, that end belongs to it until it is said not to.
        const [a, b] = value === undefined && ends[end] === 'none' ? ends.with(end, 'full') : ends;
        return { ...rest, [name]: number, ends: [a as DrawingEnd, b as DrawingEnd] };
      });
      this.#take(axes, next);
    };
    return html`<span class="limit"><label class="end"
      >${t(`board.axes.${name}`)}<input
        class="number"
        type="text"
        autocomplete="off"
        spellcheck="false"
        aria-invalid=${from > to ? 'true' : nothing}
        .value=${live(value === undefined ? '' : this.#number(value, axes.x))}
        @focus=${(event: Event) => (event.currentTarget as HTMLInputElement).select()}
        @change=${set}
    /></label>${narrow && value === undefined ? nothing : this.#circles(axes, end, circles, value === undefined)}</span>`;
  }

  /** The circle at an end of the graph in hand: full where the end belongs to it, empty where it does not. */
  #circles(axes: DrawingAxes, end: 0 | 1, kinds: readonly DrawingEnd[], off = false): TemplateResult {
    const { t } = this.#words;
    const { ends = ['none', 'none'] } = graphsOf(axes)[this.#line] as DrawingGraph;
    const buttons = kinds.map(
      (kind): Button => ({
        label: t(`board.axes.end.${kind}`),
        icon: ICONS[kind],
        pressed: !off && kind === ends[end],
        off,
        press: () => {
          const [a, b] = ends.with(end, kind);
          const set = [a as DrawingEnd, b as DrawingEnd] as const;
          this.#options.change(this.#with(axes, (graph) => ({ ...graph, ends: set })));
        },
      }),
    );
    return this.#rows.render(
      `end ${end}`,
      t(end === 0 ? 'board.axes.start' : 'board.axes.finish'),
      'seg',
      buttons,
    );
  }

  /** The part of the axes a formula's graph is on, and whether the formula stands beside it. */
  #domain(axes: DrawingPlane, narrow: boolean): TemplateResult {
    const { t } = this.#words;
    const label = t('board.axes.domain');
    const limit = (end: 0 | 1) => this.#limit(axes, end, ['full', 'empty', 'none'], narrow);
    return html`<div class="line domain" role="group" aria-label=${label}
      ><strong aria-hidden="true">${label}</strong>${limit(0)}${limit(1)}${
        narrow
          ? nothing
          : html`<p class="muted">${t('board.axes.domain.empty')}</p><span class="push"></span>${this.#rows.render(
              'beside',
              t('board.axes.beside'),
              'group',
              [this.#beside(axes, false)],
            )}`
      }</div
    >`;
  }

  /** Whether a graph's formula stands beside it: a switch, with no room for its words on a phone. */
  #beside(axes: DrawingPlane, narrow: boolean): Button {
    const { unnamed = false } = graphsOf(axes)[this.#line] as DrawingGraph;
    const label = this.#words.t('board.axes.beside');
    return {
      label,
      ...(narrow ? { icon: ICONS.beside } : { words: label, look: 'chip' }),
      pressed: !unnamed,
      press: () => {
        const next = this.#with(axes, ({ unnamed: _, ...graph }) =>
          unnamed ? graph : { ...graph, unnamed: true },
        );
        this.#options.change(next);
      },
    };
  }

  /** The points of the graph in hand, a field each and an empty one for another; how they are joined, and its ends. */
  #pointFields(axes: DrawingPlane, points: readonly DrawingPoint[], narrow: boolean): TemplateResult {
    const { t } = this.#words;
    const { curve = false } = graphsOf(axes)[this.#line] as DrawingGraph;
    const take = (next: readonly DrawingPoint[]): boolean =>
      this.#take(
        axes,
        this.#with(axes, (graph) => ({ ...graph, points: next })),
      );
    const field = (name: string, value: string, set: (text: string) => void, i?: number): TemplateResult =>
      html`<input
        class="number point"
        type="text"
        autocomplete="off"
        spellcheck="false"
        aria-label=${name}
        placeholder=${i === undefined ? '(x, y)' : nothing}
        data-point=${i ?? 'new'}
        .value=${live(value)}
        @focus=${(event: Event) => (event.currentTarget as HTMLInputElement).select()}
        @change=${(event: Event) => {
          set((event.currentTarget as HTMLInputElement).value);
          // What is no point goes: the field shows what there is.
          this.#host.requestUpdate();
        }}
      />`;
    const fields = points.map((point, i) => {
      const [a, b] = [this.#number(point[0], axes.x), this.#number(point[1], axes.y)];
      const set = (text: string): void => {
        const typed = pointOf(text);
        if (typed !== null) take(points.with(i, typed));
        else if (text.trim() === '') take(points.toSpliced(i, 1));
      };
      return field(t('board.axes.point', { count: i + 1 }), pairOf(a, b), set, i);
    });
    const add = (text: string): void => {
      const typed = pointOf(text);
      if (typed !== null) take(withPoint(points, typed));
    };
    const label = t('board.axes.points');
    const join = (curved: boolean): Button => {
      const words = t(curved ? 'board.axes.join.curve' : 'board.axes.join.lines');
      return {
        label: words,
        words,
        look: 'words',
        pressed: curve === curved,
        press: () => {
          this.#options.change(
            this.#with(axes, ({ curve: _, ...graph }) => (curved ? { ...graph, curve: true } : graph)),
          );
        },
      };
    };
    const kinds = ['full', 'empty', 'none'] as const;
    const joined = t('board.axes.join');
    return html`<div class="line points" role="group" aria-label=${label}
      ><strong aria-hidden="true">${label}</strong>${fields}${
        points.length < MAX_GRAPH_POINTS ? field(t('board.axes.point.new'), '', add) : nothing
      }${narrow && points.length > 2 ? nothing : html`<p class="muted">${t('board.axes.points.how')}</p>`}</div
    ><div class="line"
      ><span class="of"><strong aria-hidden="true">${joined}</strong>${this.#rows.render(
        'join',
        joined,
        'seg',
        [join(false), join(true)],
      )}</span><span class="of"><strong aria-hidden="true">${t('board.axes.start')}</strong>${this.#circles(
        axes,
        0,
        kinds,
      )}</span><span class="of"><strong aria-hidden="true">${t('board.axes.finish')}</strong>${this.#circles(
        axes,
        1,
        kinds,
      )}</span></div
    >`;
  }

  /** The interval in hand on a number line. */
  #interval(axes: DrawingAxes, narrow: boolean): TemplateResult {
    const { t } = this.#words;
    const graph = graphsOf(axes)[this.#line] as DrawingGraph;
    const [interval] = this.#called(axes, graph);
    const label = t('board.line.interval', { count: this.#line + 1, interval });
    const limit = (end: 0 | 1) => this.#limit(axes, end, ['full', 'empty'], narrow);
    return html`<div class="line domain" role="group" aria-label=${label}
      >${limit(0)}${limit(1)}${narrow ? nothing : html`<p class="muted">${t('board.line.empty')}</p>`}<span class="push"></span>${this.#side(axes, label, t('board.line.remove'))}</div
    >`;
  }

  #fit(axes: DrawingAxes): void {
    this.#typed = null;
    this.#options.change(fitted(axes));
  }

  /** The student sets an axis: a formula no longer moves the axes. */
  #set(axes: DrawingAxes, name: 'x' | 'y', axis: DrawingAxis): void {
    this.#typed = null;
    this.#options.change({ ...inPlace(axes, { [name]: axis }), fixed: true });
    this.#host.requestUpdate();
  }

  /** One axis: from, to, in units of pi or not, and what a square is worth. */
  #axis(axes: DrawingAxes, name: 'x' | 'y'): TemplateResult {
    const { t } = this.#words;
    const axis = axes[name] as DrawingAxis;
    const label = t('board.axes.axis', { axis: name });
    const { pi = false, square } = axis;
    const typed = this.#typed?.axis === name && this.#typed.made === null ? this.#typed : null;
    const field = (end: 0 | 1): TemplateResult => html`<label class="end"
      >${t(end === 0 ? 'board.axes.from' : 'board.axes.to')}<input
        class="number"
        type="text"
        autocomplete="off"
        spellcheck="false"
        aria-invalid=${typed === null ? nothing : 'true'}
        .value=${live(axisNumber((typed?.at ?? [axis.from, axis.to])[end] as number, typed?.pi ?? pi, this.#lang))}
        @focus=${(event: Event) => (event.currentTarget as HTMLInputElement).select()}
        @change=${(event: Event) => this.#type(axes, name, end, (event.currentTarget as HTMLInputElement).value)}
    /></label>`;
    const step = (by: 1 | -1): Button => {
      const next = rescaledAxis(axis, by);
      return {
        label: t(by > 0 ? 'board.axes.more' : 'board.axes.less'),
        icon: by > 0 ? 'zoomIn' : 'zoomOut',
        off: next === axis,
        press: () => {
          this.#set(axes, name, next);
          const value = axisNumber(next.square, next.pi ?? false, this.#lang);
          this.#options.say(`${label}: ${t('board.axes.scale', { value })}`);
        },
      };
    };
    const worth = t('board.axes.square');
    // The letter as in the axes' own look, wherever a language has it in the name.
    const [before = '', after = ''] = t('board.axes.axis', { axis: '\n' }).split('\n');
    return html`<div class="line axis" role="group" aria-label=${label}
      ><strong aria-hidden="true">${before}<em>${name}</em>${after}</strong>${field(0)}${field(1)}${
        name === 'x'
          ? this.#rows.render('pi', '', 'group', [
              {
                label: t('board.axes.pi'),
                glyph: html`π`,
                look: 'notation',
                pressed: pi,
                press: () => this.#set(axes, name, axisInPi(axis, !pi)),
              },
            ])
          : nothing
      }<span class="worth"><span>${worth}</span>${this.#rows.render(
        `square ${name}`,
        `${label}, ${worth}`,
        'stepper',
        [step(-1), { name: axisNumber(square, pi, this.#lang) }, step(1)],
      )}</span
    ></div>`;
  }

  /**
   * An end typed: a number, or one in units of pi (`3π/2`, `2pi`), which the axis then counts in. The other end is as
   * it was typed, not as the axis has it: from -6000, an axis to 8 ends at 500, and from -8 it ends at 8 after all.
   */
  #type(axes: DrawingAxes, name: 'x' | 'y', end: 0 | 1, text: string): void {
    const axis = axes[name] as DrawingAxis;
    const number = text.trim().replace(/pi/gi, 'π');
    const value = numberOf(number);
    // What is no number goes: the field shows what the axis has.
    this.#host.requestUpdate();
    if (value === null) return;
    const last = this.#typed;
    const was =
      last?.axis === name && (last.made ?? axis) === axis
        ? last
        : { pi: axis.pi ?? false, at: [axis.from, axis.to] };
    const pi = was.pi || number.includes('π');
    const unit = pi ? Math.PI : 1;
    const at = was.at.map((other, i) => (i === end ? value : other * (was.pi ? Math.PI : 1)) / unit);
    const made = typedAxis(at[0] as number, at[1] as number, pi);
    if (made !== null) this.#set(axes, name, made);
    this.#typed = { axis: name, pi, at, made };
  }

  /** Under the axes: what fits them to the graphs, whether they have numbers, and the end. */
  #end(axes: DrawingAxes, graphed: boolean): TemplateResult {
    const { t } = this.#words;
    const { plain = false, ...numbered } = axes;
    const plane = isPlane(axes);
    const fits = t(plane ? 'board.axes.fit.graphs' : 'board.line.fit');
    const fit: Button = {
      label: fits,
      words: fits,
      icon: ICONS.fit,
      look: 'words quiet',
      off: endsFor(axes) === null,
      press: () => this.#fit(axes),
    };
    const numbers = t(plane ? 'board.axes.numbers' : 'board.line.numbers');
    return this.#rows.render('axes', t(plane ? 'board.axes.scales' : 'board.line.scales'), 'line', [
      ...(graphed ? [fit] : []),
      {
        label: numbers,
        words: numbers,
        look: 'chip',
        pressed: !plain,
        press: () => {
          this.#options.change(plain ? numbered : { ...axes, plain: true });
        },
      },
      'push',
      this.#done,
    ]);
  }
}

/** The point of the axes nearest to one of the sheet. */
function nearestOn({ at: [ox, oy], x, y }: DrawingPlane, [px, py]: DrawingPoint): DrawingPoint {
  const [[left, right], [below, above]] = [axisSides(x), axisSides(y)];
  return [
    Math.max(ox - left * G, Math.min(ox + right * G, px)),
    Math.max(oy - above * G, Math.min(oy + below * G, py)),
  ];
}

/** The look of the panel, over the dock's and the buttons' own (styles.ts). */
export const graphsStyles: readonly CSSResult[] = [
  panelStyles,
  css`
    .axes .graphs {
      gap: 6px;
    }
    .chip {
      gap: 8px;
      max-inline-size: 100%;
      padding-inline: 12px;
      border: var(--astl-outline-width) solid var(--astl-line);
      background: var(--astl-surface);
      overflow: clip;
    }
    .chip[aria-pressed='true'] {
      border-color: var(--astl-accent);
      background: var(--astl-accent-soft);
      box-shadow: inset 0 0 0 1px var(--astl-accent);
      color: inherit;
    }
    .chip[data-ink]::before {
      content: '';
      flex: none;
      inline-size: 14px;
      block-size: 14px;
      border-radius: 50%;
      background: var(--ink);
      forced-color-adjust: none;
    }
    .chip math {
      font-size: 1.12em;
      font-weight: 400;
    }
    .scales {
      margin-inline-start: auto;
    }
    .scale {
      color: var(--astl-ink-muted);
      font-weight: 600;
    }
    .dock[data-narrow] .scale {
      display: none;
    }
    .quiet {
      color: var(--astl-accent);
    }
    .axes .lost {
      flex-wrap: nowrap;
      justify-content: space-between;
      padding-inline: 12px 0;
      border: var(--astl-outline-width) solid var(--astl-danger);
      border-radius: var(--astl-radius-s);
      font-weight: 600;
    }
    .axes .none {
      padding: 0 4px;
      color: var(--astl-ink-muted);
      font-weight: 600;
    }
    .axes .formula {
      display: grid;
      grid-template-columns: auto minmax(0, 1fr) auto;
      gap: 9px 12px;
      align-items: center;
      min-block-size: var(--astl-target-min);
    }
    .axes .formula > .given,
    .axes .given > .gap {
      display: contents;
    }
    .axes .formula > .seg {
      grid-area: 1 / 1;
      justify-self: start;
    }
    .axes .formula > .side {
      grid-area: 1 / 3;
    }
    .axes .given :is(.end, .field) {
      grid-area: 1 / 2;
    }
    .axes .given .formula-box {
      margin-inline-end: 0;
    }
    .axes .given :is(.tabs, .palette) {
      grid-column: 1 / -1;
      min-inline-size: 0;
    }
    .axes[data-narrow] .formula {
      grid-template-columns: minmax(0, 1fr) auto;
    }
    .axes[data-narrow] .formula > .side {
      grid-area: 1 / 2;
    }
    .axes[data-narrow] .given :is(.end, .field) {
      grid-area: 2 / 1 / auto / -1;
    }
    .axes .domain {
      gap: 8px 14px;
    }
    .limit {
      display: inline-flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 6px;
    }
    .axes .points {
      gap: 6px;
    }
    .points > strong {
      margin-inline-end: 6px;
    }
    .number.point {
      inline-size: 92px;
    }
    .number.named {
      inline-size: min(220px, 60vw);
      text-align: start;
      padding-inline: 12px;
    }
    .axes .axis {
      max-inline-size: 720px;
      padding-inline: 4px;
    }
    .axis > strong {
      min-inline-size: 46px;
    }
    .dock[data-narrow] .axis {
      column-gap: 8px;
    }
    .dock[data-narrow] :is(.axis, .limit) .number {
      inline-size: min(88px, 18.4vw);
    }
    .worth {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      margin-inline-start: auto;
    }
    .dock[data-narrow] .worth {
      margin-inline-start: 0;
    }
  `,
];
