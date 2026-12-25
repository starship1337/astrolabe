/**
 * The axes of a board and the graphs on them (`@astl/core/graph`): how they look, how they are pulled by their ends, and
 * the panel under the sheet that sets them. The panel has the graphs, a formula each, or the axes themselves: what they
 * go from and to, and what a square is worth. A formula finds the axes that show its graph, until the student has set
 * them or drawn on them; a graph that is then outside them says so, and offers to fit them.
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
  type DrawingGraph,
  type DrawingPoint,
  drawFormula,
} from '@astl/core/drawing';
import { mathNodes, readFormula } from '@astl/core/formula';
import {
  axisInPi,
  axisNumber,
  drawAxes,
  fittedAxes,
  functionOf,
  GRAPH_NAME_FONT,
  numberOf,
  plot,
  pulledAxis,
  rescaledAxis,
  typedAxis,
} from '@astl/core/graph';
import { type CSSResult, css, html, type LitElement, nothing, type TemplateResult } from 'lit';
import { live } from 'lit/directives/live.js';
import en from '../messages/graphs/en.json' with { type: 'json' };
import pl from '../messages/graphs/pl.json' with { type: 'json' };
import { mathText } from '../player/math-text.js';
import type { FormulaDock } from './dock.js';
import type { OwnIcon } from './icons.js';
import { build, SVG_NAMESPACE } from './nodes.js';
import { endsOf } from './scene.js';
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
} as const satisfies Readonly<Record<string, OwnIcon>>;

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

/** The graphs of axes; without any, the one whose formula comes first. */
const FIRST: readonly DrawingGraph[] = [{ latex: '', color: 'blue' }];
const graphsOf = ({ graphs = [] }: DrawingAxes): readonly DrawingGraph[] =>
  graphs.length > 0 ? graphs : FIRST;

const isBlank = ({ latex }: DrawingGraph): boolean => latex.trim() === '';

/** Other axes in the place of these: their corner stays where it is, and where they cross follows. */
function inPlace(axes: DrawingAxes, change: Partial<Pick<DrawingAxes, 'x' | 'y'>>): DrawingAxes {
  const { x = axes.x, y = axes.y } = change;
  const right = axisSides(x)[0] - axisSides(axes.x)[0];
  const down = axisSides(y)[1] - axisSides(axes.y)[1];
  return { ...axes, x, y, at: [axes.at[0] + right * G, axes.at[1] + down * G] };
}

/** Axes that show what their graphs are about, as long as nobody sets them. */
function fitted({ fixed: _, ...axes }: DrawingAxes): DrawingAxes {
  const functions = graphsOf(axes).flatMap(({ latex }) => functionOf(latex) ?? []);
  return functions.length === 0 ? axes : inPlace(axes, fittedAxes(axes.x, axes.y, functions));
}

/** How many of the graphs lie wholly outside the axes. */
const lostOn = (axes: DrawingAxes): number =>
  graphsOf(axes).filter(({ latex }) => {
    const f = functionOf(latex);
    return f !== null && plot(f, axes).length === 0;
  }).length;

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
  /** The graph whose formula is in the field. */
  #line = 0;
  /** The panel shows the axes in place of a formula. */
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
    const { node, names } = drawAxes(axes, inks, this.#lang);
    const group = document.createElementNS(SVG_NAMESPACE, 'g');
    const formulas = names.map((name) => drawFormula(name, inks[name.color ?? 'ink'], GRAPH_NAME_FONT));
    group.append(build(node), ...formulas.map((formula) => build(formula)));
    return group;
  }

  /** Axes pulled by their grip `index` (`endsOf`) to a point of a sheet so wide, no further than they fit on it. */
  pull(axes: DrawingAxes, index: number, [px, py]: DrawingPoint, sheet: number): DrawingAxes {
    const pulled = endsOf(axes)[index];
    if (pulled === undefined) return axes;
    const { axis: name, end } = pulled;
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
    const axis = pulledAxis(axes[name], end, squares);
    this.#typed = null;
    return axis[end] === axes[name][end] ? axes : { ...axes, [name]: axis, fixed: true };
  }

  // ------------------------------------------------------------------------------------------------- what the board asks

  /** What a square is worth on the axes, in words. */
  #scale({ x, y }: DrawingAxes): string {
    const { t } = this.#words;
    const worth = ({ square, pi = false }: DrawingAxis): string => axisNumber(square, pi, this.#lang);
    return worth(x) === worth(y)
      ? t('board.axes.scale', { value: worth(x) })
      : t('board.axes.scale.each', { x: worth(x), y: worth(y) });
  }

  /** The button that opens the panel for axes picked: what they have is on it. */
  opener(axes: DrawingAxes, formulas: boolean, press: () => void): Button {
    const { t } = this.#words;
    const words = formulas ? t('board.axes.graphs') : `${t('board.axes.scales')}: ${this.#scale(axes)}`;
    return { label: words, words, icon: formulas ? 'axes' : ICONS.scale, look: 'words', press };
  }

  /** Begins with axes: their first formula, or the axes themselves where formulas draw nothing. */
  open(axes: DrawingAxes, formulas: boolean): void {
    this.#scales = !formulas;
    this.#typed = null;
    if (formulas) this.#choose(axes, 0);
    this.#options.focus(formulas ? '.formula-input' : '.dock');
  }

  /** Goes on with axes that changed elsewhere: a step undone. */
  follow(axes: DrawingAxes): void {
    this.#typed = null;
    this.#choose(axes, Math.min(this.#line, graphsOf(axes).length - 1));
  }

  /** The formula typed now; false where it does not fit. */
  typed(axes: DrawingAxes, latex: string): boolean {
    const graphs = graphsOf(axes).map((graph, i) => (i === this.#line ? { ...graph, latex } : graph));
    const typed = { ...axes, graphs };
    const still = axes.fixed || this.#options.covered(axes);
    const next = still ? typed : fitted(typed);
    const before = lostOn(axes);
    if (!this.#options.change(next, `graph ${this.#line}`)) return false;
    const lost = lostOn(next);
    if (lost > before) this.#options.say(this.#words.t('board.axes.lost', { count: lost }));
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
    if (axes?.graphs?.some(isBlank) !== true) return null;
    return { ...axes, graphs: axes.graphs.filter((graph) => !isBlank(graph)) };
  }

  #choose(axes: DrawingAxes, line: number): void {
    const { latex } = graphsOf(axes)[line] as DrawingGraph;
    this.#line = line;
    this.#dock.fill(latex, 'maths');
    this.#judge(latex);
    this.#host.requestUpdate();
  }

  // ------------------------------------------------------------------------------------------------- the panel

  /** The panel, in the place of the dock: with the graphs where `formulas` draw them, `narrow` on a phone. */
  panel(axes: DrawingAxes, formulas: boolean, narrow: boolean): TemplateResult {
    const { t } = this.#words;
    return html`<div class="dock axes" role="group" tabindex="-1" aria-label=${t('board.axes')} ?data-narrow=${narrow}>
      ${formulas ? this.#graphs(axes, narrow) : nothing}${
        this.#scales || !formulas
          ? html`${this.#axis(axes, 'x')}${this.#axis(axes, 'y')}${this.#end(axes, formulas)}`
          : this.#formula(axes)
      }
    </div>`;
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
      drawn = build(mathNodes(readFormula(latex, { notation: 'maths', decimalComma: true }).tree)) as Element;
      this.#formulas.set(graph, drawn);
    }
    return drawn;
  }

  /** The graphs, a button each, one for another graph, and the one that shows the axes. */
  #graphs(axes: DrawingAxes, narrow: boolean): TemplateResult {
    const { t } = this.#words;
    const graphs = graphsOf(axes);
    const go = (on: DrawingAxes, line: number): void => {
      this.#scales = false;
      this.#choose(on, line);
      this.#options.focus('.formula-input');
    };
    const buttons = graphs.map((graph, line): Button => {
      const drawn = this.#drawn(graph);
      return {
        label: t('board.axes.graph', { count: line + 1, formula: mathText(drawn) }),
        words: html`${drawn}`,
        look: 'chip',
        ink: graph.color ?? 'ink',
        pressed: line === this.#line && !this.#scales,
        press: () => go(axes, line),
      };
    });
    const add = t('board.axes.add');
    const more: Button = {
      label: add,
      ...(narrow ? {} : { words: add }),
      icon: 'zoomIn',
      look: 'words quiet',
      press: () => {
        const blank = graphs.findIndex(isBlank);
        if (blank >= 0) return go(axes, blank);
        const color = COLORS.find((one) => !graphs.some((graph) => (graph.color ?? 'ink') === one)) ?? 'ink';
        const next = { ...axes, graphs: [...graphs, { latex: '', color }] };
        if (this.#options.change(next)) go(next, graphs.length);
      },
    };
    const [scales, scale] = [t('board.axes.scales'), this.#scale(axes)];
    return this.#rows.render('graphs', t('board.axes.graphs'), 'line graphs', [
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
          this.#scales = !this.#scales;
          this.#options.focus(this.#scales ? '.scales' : '.formula-input');
        },
      },
    ]);
  }

  /** The formula of the graph chosen, over it what is wrong with it. */
  #formula(axes: DrawingAxes): TemplateResult {
    const { t } = this.#words;
    const graphs = graphsOf(axes);
    const label = t('board.axes.formula', { count: this.#line + 1 });
    const lost = lostOn(axes);
    const fit = t('board.axes.fit');
    return html`${
      lost === 0
        ? nothing
        : html`<div class="line lost"><span>${t('board.axes.lost', { count: lost })}</span>${this.#rows.render(
            'fit',
            fit,
            'group',
            [
              {
                label: fit,
                words: fit,
                icon: ICONS.fit,
                look: 'words quiet',
                press: () => {
                  this.#fit(axes);
                  this.#options.focus('.formula-input');
                },
              },
            ],
          )}</div>`
    }${this.#none ? html`<p class="line none">${t('board.axes.none')}</p>` : nothing}<div class="formula"
      >${this.#dock.field(label)}${this.#rows.render('graph', label, 'side', [
        {
          label: t('board.axes.remove'),
          icon: 'delete',
          off: graphs.length === 1 && isBlank(graphs[0] as DrawingGraph),
          press: () => {
            const next = { ...axes, graphs: graphs.filter((_, line) => line !== this.#line) };
            if (this.#options.change(next)) this.#choose(next, 0);
          },
        },
        this.#done,
      ])}</div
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
    const axis = axes[name];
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
    const axis = axes[name];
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

  /** Under the axes: what fits them to the graphs, and the end. */
  #end(axes: DrawingAxes, formulas: boolean): TemplateResult {
    const { t } = this.#words;
    const fit: Button = {
      label: t('board.axes.fit.graphs'),
      words: t('board.axes.fit.graphs'),
      icon: ICONS.fit,
      look: 'words quiet',
      off: graphsOf(axes).every(({ latex }) => functionOf(latex) === null),
      press: () => this.#fit(axes),
    };
    return this.#rows.render('axes', t('board.axes.scales'), 'line', [
      ...(formulas ? [fit] : []),
      'push',
      this.#done,
    ]);
  }
}

/** The look of the panel, over the dock's and the buttons' own (styles.ts). */
export const graphsStyles: CSSResult = css`
  .axes {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 9px;
  }
  .dock.axes:focus-visible {
    outline-offset: calc(-1 * var(--astl-focus-width));
  }
  :is(.window, .fill) .axes {
    max-block-size: 66%;
  }
  .axes .line {
    display: flex;
    align-items: center;
    gap: 6px 12px;
    margin: 0;
  }
  .axes .graphs {
    flex-wrap: wrap;
    gap: 6px;
  }
  .axes .words {
    flex-shrink: 1;
    white-space: normal;
    text-align: start;
  }
  .words > .icon {
    flex: none;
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
    position: relative;
    min-block-size: var(--astl-target-min);
  }
  .axes .formula-box {
    margin-inline-end: 98px;
  }
  .formula > .side {
    position: absolute;
    inset-block-start: 0;
    inset-inline-end: 0;
  }
  .axes .axis {
    flex-wrap: wrap;
    max-inline-size: 720px;
    padding-inline: 4px;
  }
  .axis > strong {
    min-inline-size: 46px;
  }
  .end {
    display: inline-flex;
    align-items: center;
    gap: 6px;
  }
  .number {
    box-sizing: border-box;
    inline-size: 88px;
    block-size: var(--astl-target-min);
    margin: 0;
    padding: 0 var(--astl-space-1);
    border: var(--astl-outline-width) solid var(--astl-outline);
    border-radius: var(--astl-radius-s);
    background: var(--astl-surface);
    color: inherit;
    font: inherit;
    font-size: max(16px, 1.06em);
    text-align: center;
  }
  .dock[data-narrow] .axis {
    column-gap: 8px;
  }
  .dock[data-narrow] .number {
    inline-size: min(88px, 18.4vw);
  }
  .number[aria-invalid] {
    border-color: var(--astl-danger);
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
  .stepper {
    display: flex;
    align-items: center;
    padding: 2px;
    border-radius: calc(var(--astl-radius-s) + 2px);
    background: var(--astl-accent-soft);
  }
  .stepper .name {
    min-inline-size: 58px;
    padding: 0;
    font-size: inherit;
    font-weight: 700;
    text-align: center;
  }
`;
