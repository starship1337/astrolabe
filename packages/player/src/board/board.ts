/**
 * The board of open answers: a sheet of squared paper a student draws, writes and works out on, with a mouse, a
 * finger, a stylus or the keyboard alone. A controller (`Board`) that an element creates and renders, and that reports
 * the drawing (`@astl/core/drawing`) after every change. Its words, its look and its formula field come with it.
 *
 * - The tools stand over the sheet, and over its lower corners what the tool in hand, or the items picked, can be set
 *   to. Lines and shapes keep to the squares and say how long they are. A text is typed on the sheet, a formula in a
 *   dock under it and drawn where it goes.
 * - The whole window holds the same board, with the question at hand and a zoom. A place narrower than `CARD` has no
 *   room to draw in: the page shows the drawing, and a button under it opens the window.
 * - A board that fills its place (a scratchpad beside a card) scrolls in it, and two fingers move its sheet.
 * - One in a text stands between its lines until the student is done with it.
 * - Axes are set in a panel in the dock's place (graphs.ts), and where the author lets a formula draw its graph, the
 *   formulas are typed there. Figures are taken from a palette, and get their labels in a panel like it (figures.ts).
 * - What is being typed counts as drawn from its first letter, so nothing waits for a last press to be kept.
 *
 * Loaded on first use (a dynamic import in the element that shows a board): never in a player's first load.
 */
import { DRAWING_SLOT_KIND, fitsAnswer, type MessageParams, type Paper, type Translate } from '@astl/core';
import {
  DRAWING_COLORS,
  DRAWING_SQUARE,
  type DrawingAxes,
  type DrawingBox,
  type DrawingColor,
  type DrawingFigure,
  type DrawingFormula,
  type DrawingItem,
  type DrawingPoint,
  type DrawingSolid,
  drawItem,
  drawingBox,
  drawingFont,
  drawingPictureBox,
  isFigure,
  MAX_DRAWING_AXES,
  MAX_DRAWING_FORMULA,
  MAX_DRAWING_TEXT,
  readDrawing,
  writeDrawing,
} from '@astl/core/drawing';
import type { FormulaNotation } from '@astl/core/formula';
import {
  type CSSResult,
  html,
  type LitElement,
  nothing,
  type ReactiveController,
  type SVGTemplateResult,
  svg,
  type TemplateResult,
} from 'lit';
import { guard } from 'lit/directives/guard.js';
import { live } from 'lit/directives/live.js';
import { repeat } from 'lit/directives/repeat.js';
import { ownTouch } from '../interaction/own-touch.js';
import { DRAG_THRESHOLD } from '../interaction/pick-and-place.js';
import { styles } from '../interaction/styles.js';
import en from '../messages/board/en.json' with { type: 'json' };
import pl from '../messages/board/pl.json' with { type: 'json' };
import { FormulaDock } from './dock.js';
import { INKS, PAPER } from './drawn.js';
import type { Figures } from './figures.js';
import type { Graphs } from './graphs.js';
import { Leaving } from './leaving.js';
import { build, SVG_NAMESPACE } from './nodes.js';
import { measured, type Written, weightOf } from './ruler.js';
import {
  backOn,
  bodyOf,
  boxAround,
  boxBetween,
  evenCorner,
  gripsOf,
  heldOf,
  itemAt,
  itemsIn,
  keepOn,
  labelRoom,
  type MeetsFigure,
  meets,
  moveItem,
  onSheet,
  overlap,
  type Sheet,
  sheetInPlace,
  sheetInWindow,
  sheetOnPage,
  simplify,
  snap,
  squaresOf,
  straightEnd,
  stretchItem,
} from './scene.js';
import { Tip } from './tip.js';
import { type Button, CONTROL_WORDS, chord, type RowPart, Toolbars } from './toolbar.js';
import { nameOf, type Task, WholeWindow } from './window.js';
import { type Words, type WordsHost, wordsOf } from './words.js';

export { boardStyles } from './styles.js';

const G = DRAWING_SQUARE;

/**
 * Under this width of its place, in px, the board is a picture and a button; under the next its shapes share one, in a
 * text sooner, whose bar ends with a button more.
 */
const CARD = 560;
const TIGHT = 668;
const TIGHT_WITHIN = 720;
/** The palette of figures has room for all of a group in a row. */
const ROOMY = 640;
/** The card's picture shows at least this many rows of squares. */
const CARD_ROWS = 10;
/** How many changes can be undone. */
const STEPS = 100;
const ZOOMS = [0.4, 4] as const;
/** How far from an item's line a press still meets it, in px: a mouse, a finger, the keyboard's cursor. */
const REACH = { mouse: 8, touch: 14, cursor: 12 } as const;
const TWICE_MS = 400;
/** What is written stays this far from the sheet's right edge: its frame shows. */
const FRAME = 8;

const SHAPES = ['line', 'arrow', 'rect', 'ellipse'] as const;
type Shape = (typeof SHAPES)[number];
type Drawn = 'pen' | Shape | 'figures' | 'text' | 'formula' | 'axes';
type Tool = 'select' | 'eraser' | Drawn;
/** Those that one button holds where there is little room. */
const FOLDED = [...SHAPES, 'figures'] as const satisfies readonly Tool[];
/** In groups, as the bar shows them. */
const GROUPS: readonly (readonly Tool[])[] = [
  ['select'],
  ['pen', 'eraser'],
  FOLDED,
  ['text', 'formula', 'axes'],
];

/** What an author can give a board: the pen with lines, shapes and figures, texts, formulas, axes. */
export type BoardTools = 'draw' | 'text' | 'formula' | 'axes';

const FLAGS = ['thick', 'large', 'bold', 'dashed', 'fill'] as const;
type Flag = (typeof FLAGS)[number];

/** What new items get: the look last chosen. */
interface Look extends Readonly<Record<Exclude<Flag, 'fill'>, boolean>> {
  readonly color: DrawingColor;
  readonly notation: FormulaNotation;
  /** Null until it is chosen: figures come with a tint, rectangles and ellipses without. */
  readonly fill: boolean | null;
}

/** Which of the look's flags an item has. */
const FLAGS_OF: Readonly<Record<DrawingItem['type'], readonly Flag[]>> = {
  pen: ['thick'],
  line: ['thick', 'dashed'],
  arrow: ['thick', 'dashed'],
  rect: ['thick', 'dashed', 'fill'],
  ellipse: ['thick', 'dashed', 'fill'],
  text: ['large', 'bold'],
  formula: ['large'],
  axes: [],
  polygon: ['thick', 'dashed', 'fill'],
  sector: ['thick', 'dashed', 'fill'],
  solid: ['thick', 'fill'],
};

function flagsOf(item: DrawingItem): readonly Flag[] {
  const flags = FLAGS_OF[item.type];
  if (item.type !== 'polygon' || !item.open) return flags;
  // Nothing closes round an open one, and a point is its dot alone.
  return flags.slice(0, item.points.length === 1 ? 1 : 2);
}

/** A text or a formula being typed: it is not among the items, but in every value reported. */
interface Typing {
  readonly item: Written;
  /** The item as it is drawn and reported: with its size, a text with a line for each it wraps into. */
  readonly drawn: Written;
  /** Where the sheet ends for it: it moves left before it would go past there. */
  readonly edge: number;
  /** How wide a text gets before it wraps; a formula never does. */
  readonly room: number;
  /** Its place among the items. */
  readonly index: number;
  /** The board as it was: one step back undoes all of the typing. */
  readonly before: readonly DrawingItem[];
}

/** What shows of a gesture under way: nothing of it is on the board yet. */
interface Trace {
  readonly draft?: DrawingItem;
  /** The item `draft` stands for while it is stretched. */
  readonly instead?: DrawingItem;
  readonly size?: { readonly text: string; readonly at: DrawingPoint; readonly touch: boolean };
  readonly shift?: DrawingPoint;
  readonly frame?: DrawingBox;
  readonly gone?: ReadonlySet<DrawingItem>;
  readonly eraser?: DrawingPoint;
}

interface Moves {
  move?(event: PointerEvent): void;
  end?(event: PointerEvent): void;
}
interface Gesture extends Moves {
  readonly pointer: number;
}

/** What a board needs of the element that shows it. */
export interface BoardOptions extends WordsHost {
  /** Reports the drawing after a change: its value, `''` for an empty board. */
  report(value: string): void;
  /** Whether a drawing fits into an answer that has more in it; asked before it is reported. */
  fits?(value: string): boolean;
  announce(text: string): void;
  /** The whole window closed, or the student is done with a board in a text. */
  closed?(): void;
}

/** What a render of the board takes from its element. */
export interface BoardView {
  readonly value: string;
  /** What the board is for, and named by. */
  readonly task: Task;
  readonly paper: Paper;
  /**
   * The height of the sheet on the page, in squares: at least that, and 0 for what the drawing needs; or `fill`, as
   * high as its place leaves, and what is longer scrolls in it.
   */
  readonly rows: number | 'fill';
  /**
   * In a text: what stands over the sheet and under it, between the tools and the dock. The bar ends with the button
   * that is done with the board; the whole window is the text's, and in it the bar begins with a button of the text.
   */
  readonly within?: { readonly over: unknown; readonly under: unknown; readonly first: Button | null };
  readonly picture: {
    readonly src: string;
    readonly alt: string;
    readonly width: number | null;
    readonly height: number | null;
  } | null;
  readonly tools: readonly BoardTools[];
  /** A formula typed for axes draws its graph; without it the student does. */
  readonly graphs: boolean;
  /** Nothing changes any more: the board shows what was drawn. */
  readonly locked: boolean;
}

/** The focus a press gives, with no ring: right after a field a browser would show one. */
const PRESSED = { preventScroll: true, focusVisible: false } as FocusOptions;

/** What a panel sets: axes with their graphs, a figure's labels. */
type Subject = DrawingAxes | DrawingFigure | DrawingSolid;

const isWritten = (item: DrawingItem | null): item is Written =>
  item?.type === 'text' || item?.type === 'formula';
const isAxes = (item: DrawingItem): item is DrawingAxes => item.type === 'axes';
const isBlank = (item: Written): boolean => (item.type === 'text' ? item.text : item.latex).trim() === '';
const isSubject = (item: DrawingItem): item is Subject => isAxes(item) || isFigure(item);
const isShape = (tool: Tool): tool is Shape => (SHAPES as readonly Tool[]).includes(tool);
const isFolded = (tool: Tool): tool is (typeof FOLDED)[number] => (FOLDED as readonly Tool[]).includes(tool);

const NONE: ReadonlySet<DrawingItem> = new Set();
/** What is being typed, a text or a formula, where it goes on the sheet. */
const TYPED = '.typing, .typed';

/** Of a text the line that is typed in, as it may be higher than a keyboard leaves room for; of all else the whole. */
function lineOf(target: HTMLElement): DOMRect {
  let at = target.querySelector('textarea')?.selectionEnd ?? 0;
  // The letters stand under the field too, with one more after them: a line that is still empty has its place.
  for (const text of target.querySelector('.typing > span')?.childNodes ?? []) {
    if (!(text instanceof Text)) continue;
    if (at < text.length) {
      const range = document.createRange();
      range.setStart(text, at);
      range.setEnd(text, at + 1);
      return range.getBoundingClientRect();
    }
    at -= text.length;
  }
  return target.getBoundingClientRect();
}

export class Board implements ReactiveController {
  readonly #host: LitElement;
  readonly #options: BoardOptions;
  readonly #words: Words;
  readonly #t: Translate;
  readonly #tip: Tip;
  readonly #rows: Toolbars;
  readonly #window: WholeWindow;
  readonly #dock: FormulaDock;
  readonly #leaving: Leaving;
  #view: BoardView | null = null;

  // The drawing: its value as last reported or given, its items, what can be undone and done again.
  #value = '';
  #items: readonly DrawingItem[] = [];
  #undo: readonly (readonly DrawingItem[])[] = [];
  #redo: readonly (readonly DrawingItem[])[] = [];
  /** The last change did not fit into an answer. */
  #full = false;
  /** Every item's drawing, for as long as the item is there: a node stands in one place, and an item never changes. */
  #nodes = new WeakMap<DrawingItem, Node>();
  /** The content's language the axes are drawn in: their numbers are written in it. */
  #lang = '';

  // Axes and figures: what each are drawn and set with, once it has loaded; whether the panel of the one picked is
  // open, and the palette new figures are taken from.
  #graphs: Graphs | null = null;
  #coming: Promise<void> | null = null;
  #figures: Figures | null = null;
  #fetching: Promise<void> | null = null;
  #meets: MeetsFigure | undefined;
  #panel = false;
  #palette = false;

  // The work at hand.
  #tool: Tool = 'pen';
  #shape: (typeof FOLDED)[number] = 'line';
  #unfolded = false;
  #look: Look = {
    color: 'ink',
    notation: 'maths',
    thick: false,
    large: false,
    bold: false,
    dashed: false,
    fill: null,
  };
  #picked: ReadonlySet<DrawingItem> = NONE;
  /** The corner of the item picked that the arrow keys move, once Space has taken it. */
  #corner: { readonly of: DrawingItem; readonly index: number } | null = null;
  #typing: Typing | null = null;
  #gesture: Gesture | null = null;
  #trace: Trace = {};
  /** The keyboard's cursor, and the point a line or a shape was begun at with it. */
  #cursor: DrawingPoint | null = null;
  #from: DrawingPoint | null = null;
  /** The last change of a run (presses of arrow keys, letters of a formula) and the items it left: see `#goOn`. */
  #run: { readonly of: string; readonly items: readonly DrawingItem[] } | null = null;
  /** The last press on the sheet: a second one soon after opens what is under it. */
  #pressed = { time: 0, at: [0, 0] as DrawingPoint };
  /** A stylus was here: what else touches the sheet is a palm. */
  #stylus = false;
  readonly #touches = new Map<number, DrawingPoint>();
  #pinch: { readonly distance: number; readonly zoom: number; readonly at: DrawingPoint } | null = null;

  // The place: the board's own width and its view's size, in px.
  #place = 0;
  #size: DrawingPoint = [0, 0];
  #natural: DrawingPoint | null = null;
  #zoom = 1;
  /** The point that stays where it is through a zoom. */
  #hold: { readonly at: DrawingPoint; readonly client: DrawingPoint } | null = null;

  // What the next render does: gives the focus to an element, scrolls one into sight.
  #focus: string | null = null;
  #reveal: string | null = null;
  #focused = false;

  readonly #observer = new ResizeObserver(() => {
    // A frame later, outside the observer's delivery: a new layout changes sizes others observe.
    cancelAnimationFrame(this.#frame);
    this.#frame = requestAnimationFrame(() => this.#measure());
  });
  #frame = 0;
  #watched: Element | null = null;
  #listening: AbortController | null = null;

  constructor(host: LitElement, options: BoardOptions) {
    const words = wordsOf(options, { en, pl }, CONTROL_WORDS);
    this.#host = host;
    this.#options = options;
    this.#words = words;
    this.#t = words.t;
    this.#tip = new Tip(host.renderRoot as ShadowRoot);
    this.#rows = new Toolbars(host);
    this.#window = new WholeWindow(host, words, {
      leave: () => this.#shrink(),
      // The keyboard comes up over what is about to be typed.
      fitted: () => {
        this.#reveal = this.#worked ?? this.#reveal;
      },
    });
    this.#dock = new FormulaDock(host, this.#rows, words, {
      typed: (latex, notation) => this.#onFormula(latex, notation),
      next: () => this.#next(),
      done: () => this.#done(),
    });
    // Once nobody types: what was being typed goes on the board.
    this.#leaving = new Leaving(host.renderRoot as ShadowRoot, '.board', () => {
      if (this.#typing !== null) this.#commit();
      this.#fold();
    });
    host.addController(this);
  }

  // ------------------------------------------------------------------------------------------------- life

  hostConnected(): void {
    this.#tip.start();
    this.#watched = null;
    this.#listening = new AbortController();
    this.#window.listen(this.#listening.signal);
    this.#leaving.listen(this.#listening.signal);
    this.#wake();
  }

  hostDisconnected(): void {
    this.#listening?.abort();
    this.#tip.stop();
    this.#observer.disconnect();
    cancelAnimationFrame(this.#frame);
    this.#settle();
    if (!this.whole) return;
    this.#window.hide();
    this.#options.closed?.();
  }

  hostUpdate(): void {
    this.#focused = this.#root.activeElement?.closest('.board') != null;
  }

  hostUpdated(): void {
    const root = this.#root;
    this.#window.updated();
    if (this.#view?.within !== undefined) this.#host.toggleAttribute('data-open', this.#palette);
    const view = this.#find('.view');
    if (view !== null && view !== this.#watched) {
      this.#watched = view;
      this.#observer.disconnect();
      this.#observer.observe(view);
      this.#observer.observe(this.#find('.mark') as HTMLElement);
      this.#measure();
    }
    if (this.#hold !== null && view !== null) {
      const { at, client } = this.#hold;
      const { scale } = this.#sheet;
      const box = view.getBoundingClientRect();
      view.scrollLeft = at[0] * scale - (client[0] - box.left) / this.#window.scale;
      view.scrollTop = at[1] * scale - (client[1] - box.top) / this.#window.scale;
      this.#hold = null;
    }
    // Whatever had the focus may be gone (a text put on the board, a button of what was picked): the sheet has it then.
    const lost = this.#focused && root.activeElement === null;
    if (lost) this.#focus ??= '.sheet';
    if (this.#focus !== null) {
      const target = this.#find(this.#focus);
      // What is to have it may be on its way (a formula's field, with its module): the sheet keeps it in the board.
      if (target === null && lost) this.#find('.sheet')?.focus({ preventScroll: true });
      if (target !== null) {
        this.#focus = null;
        const field = target instanceof HTMLTextAreaElement || target instanceof HTMLInputElement;
        // Tools and dock of a board that fills its place do not follow the window: the browser brings the field in sight.
        target.focus({ preventScroll: !field || this.whole || !this.#framed });
        // One types on in a text and a formula, and over what a panel's field has.
        if (field && !target.matches('.number'))
          target.setSelectionRange(target.value.length, target.value.length);
      }
    }
    if (this.#dock.grew()) this.#reveal = this.#worked;
    this.#find('.corners')?.style.setProperty('--dock', `${this.#dock.height}px`);
    if (this.#reveal !== null) {
      const target = this.#find(this.#reveal);
      if (target !== null) {
        this.#reveal = null;
        // Clear of what stands on the sheet's corners, and on a page of the tools and the dock, which are over it there.
        const page = !this.#framed;
        const tools = page ? 'var(--astl-sticky-top, 0px) + var(--astl-target-min) + 9px' : '0px';
        const under = (this.#find('.corners > div')?.offsetHeight ?? 0) + (page ? this.#dock.height : 0);
        const [box, line, { scale }] = [target.getBoundingClientRect(), lineOf(target), this.#window];
        const [above, below] = [(line.top - box.top) / scale, (box.bottom - line.bottom) / scale];
        target.style.setProperty(
          'scroll-margin-block',
          `calc(${tools} + ${17 - above}px) ${under + 24 - below}px`,
        );
        target.scrollIntoView({ block: 'nearest', inline: 'nearest' });
        // The dock scrolls where a keyboard leaves it no room: to the field that is typed in.
        this.#find('.dock :focus')?.scrollIntoView({ block: 'nearest' });
      }
    }
  }

  /** Whether the board is in the whole window. */
  get whole(): boolean {
    return this.#window.open;
  }

  /** Opens the whole window, the focus on the sheet and `tool` in hand; without one, the tool it was left with. */
  open(tool: Tool = this.#tool): void {
    if (this.whole) return;
    this.#tool = tool;
    this.#expand();
  }

  /** Closes the whole window, or ends the work in a text; what is being typed goes on the board, wherever it is. */
  close(): void {
    if (this.whole || this.#view?.within !== undefined) {
      this.#shrink();
      return;
    }
    this.#settle();
    this.#wake();
  }

  /** Gives the sheet the focus, once it is drawn. */
  focus(): void {
    this.#focus = '.sheet';
    this.#wake();
  }

  /** Empties the board, in one step that can be undone; whether anything was on it. */
  clear(): boolean {
    this.#commit();
    this.#picked = NONE;
    return this.#items.length > 0 && this.#put([]);
  }

  /** The formula field, the axes and the figures, while they load: what an element's `updateComplete` waits for. */
  get loading(): Promise<void> | null {
    const coming =
      this.#dock.loading ??
      (this.#graphs === null ? this.#coming : null) ??
      (this.#figures === null ? this.#fetching : null);
    return coming === null ? null : coming.then(() => this.loading ?? undefined);
  }

  /** What is being worked on over the dock: it stays in sight. */
  get #worked(): string | null {
    return this.#typing !== null ? TYPED : this.#panel ? '.work' : null;
  }

  get #root(): ShadowRoot {
    return this.#host.renderRoot as ShadowRoot;
  }

  #find<E extends HTMLElement>(selector: string): E | null {
    return this.#root.querySelector<E>(selector);
  }

  #wake(): void {
    this.#host.requestUpdate();
  }

  /** Says a message, in the whole window or on the page. */
  #say(key: string, params?: MessageParams): void {
    this.#tell(this.#t(key, params));
  }

  #tell(text: string): void {
    if (!this.#window.say(text)) this.#options.announce(text);
  }

  /** Reads how large the board's place is; a hidden one (another page) keeps what it had. */
  #measure(): void {
    // The whole window has a size whatever the place has.
    const place = this.#find('.mark')?.clientWidth || (this.whole ? this.#place : 0);
    const view = this.#find('.view');
    if (place === 0 || view === null) return;
    const size: DrawingPoint = [view.clientWidth, this.#framed ? view.clientHeight : 0];
    if (place === this.#place && size[0] === this.#size[0] && size[1] === this.#size[1]) return;
    this.#place = place;
    this.#size = size;
    // Nothing goes on where it no longer shows (a tablet turned upright).
    if (this.#card) this.#settle();
    this.#wake();
  }

  // ------------------------------------------------------------------------------------------------- the drawing

  /** Everything on the board, what is being typed at its place. */
  #all(typing: Typing | null = this.#typing): readonly DrawingItem[] {
    return typing === null || isBlank(typing.item)
      ? this.#items
      : this.#items.toSpliced(typing.index, 0, typing.drawn);
  }

  /** Reports these items as the answer, unless they do not fit into one. */
  #report(items: readonly DrawingItem[]): boolean {
    const value = writeDrawing(items);
    const axes = items.filter(isAxes).length;
    this.#full =
      axes > MAX_DRAWING_AXES ||
      !fitsAnswer(value, DRAWING_SLOT_KIND) ||
      this.#options.fits?.(value) === false;
    this.#wake();
    if (this.#full) {
      this.#say('board.full');
      return false;
    }
    if (value !== this.#value) {
      this.#value = value;
      this.#options.report(value);
    }
    return true;
  }

  /** Changes the board, by one step that can be undone. */
  #put(items: readonly DrawingItem[], before: readonly DrawingItem[] = this.#items): boolean {
    if (!this.#report(items)) return false;
    this.#undo = [...this.#undo.slice(1 - STEPS), before];
    this.#redo = [];
    this.#items = items;
    return true;
  }

  #add(item: DrawingItem): boolean {
    return this.#put([...this.#items, item]);
  }

  /** Makes a change that is one step to undo with the last one of the same run, if nothing came between them. */
  #goOn(of: string, change: () => void): void {
    const [items, undo] = [this.#items, this.#undo];
    change();
    if (this.#run?.of === of && this.#run.items === items) this.#undo = undo;
    this.#run = { of, items: this.#items };
  }

  /** Changes the items picked, which stay picked; what leaves them as they are is no step to undo. */
  #change(change: (item: DrawingItem) => DrawingItem): void {
    const now = new Map([...this.#picked].map((item) => [item, change(item)]));
    const items = this.#items.map((item) => now.get(item) ?? item);
    if (writeDrawing(items) !== this.#value && this.#put(items)) this.#picked = new Set(now.values());
  }

  #step(back: boolean): void {
    this.#commit();
    this.#drop();
    const items = (back ? this.#undo : this.#redo).at(-1);
    if (items === undefined) return;
    if (back) [this.#undo, this.#redo] = [this.#undo.slice(0, -1), [...this.#redo, this.#items]];
    else [this.#undo, this.#redo] = [[...this.#undo, this.#items], this.#redo.slice(0, -1)];
    // The panel goes on with its axes or its figure as they were.
    const subject = this.#panel ? this.#subject : null;
    const set = subject === null ? undefined : items[this.#items.indexOf(subject)];
    this.#items = items;
    this.#picked = NONE;
    if (set !== undefined && set.type === subject?.type) {
      this.#picked = new Set([set]);
      if (isAxes(set)) this.#graphs?.follow(set);
    }
    this.#report(items);
    this.#say(back ? 'controls.undone' : 'controls.redone');
  }

  #remove(): void {
    if (this.#picked.size === 0 || !this.#put(this.#items.filter((item) => !this.#picked.has(item)))) return;
    this.#picked = NONE;
    this.#say('board.said.deleted');
  }

  /** The items picked once more, a square down and to the right. */
  #copy(): void {
    const picked = this.#items.filter((item) => this.#picked.has(item));
    if (picked.length === 0) return;
    const [dx, dy] = this.#shifted(G, G, true);
    const copies = picked.map((item) => moveItem(item, dx, dy));
    if (!this.#put([...this.#items, ...copies])) return;
    this.#picked = new Set(copies);
    this.#say('board.said.copied');
  }

  /**
   * How far what is picked goes: no further than the sheet. Axes go from square to square on any paper; so do figures
   * on `squares`, whose labels would stop them between two.
   */
  #shifted(dx: number, dy: number, squares: boolean): DrawingPoint {
    const picked = [...this.#picked];
    const around = boxAround(picked);
    if (around === null) return [0, 0];
    const axes = picked.some(isAxes);
    const [x, y] = squares || axes ? snap([dx, dy]) : [dx, dy];
    const shift = keepOn(around, x, y, this.#sheet.width);
    const whole = axes || (squares && picked.some(isFigure));
    return whole ? [Math.trunc(shift[0] / G) * G, Math.trunc(shift[1] / G) * G] : shift;
  }

  /** The look of what is typed or picked, and of what is drawn next. */
  #restyle(change: Partial<Look>): void {
    this.#look = { ...this.#look, ...change };
    const dress = <I extends DrawingItem>(item: I): I =>
      Object.keys(change).every((name) =>
        name === 'color' ? !isAxes(item) : flagsOf(item).includes(name as Flag),
      )
        ? { ...item, ...change }
        : item;
    if (this.#typing !== null) this.#type(dress(this.#typing.item));
    else if (this.#picked.size > 0)
      this.#change((item) => {
        const dressed = dress(item);
        return isWritten(dressed) ? this.#measured(dressed, this.#edge(dressed)) : dressed;
      });
    this.#wake();
  }

  /** A new item of a tool, in the look in hand: a line from `a` to `b`, a shape between them, a text at `a`. */
  #fresh(
    tool: Exclude<Drawn, 'axes' | 'figures'>,
    a: DrawingPoint,
    b: DrawingPoint = a,
  ): Exclude<DrawingItem, Subject> {
    const { color, notation, thick, large, bold, dashed, fill } = this.#look;
    switch (tool) {
      case 'pen':
        return { type: 'pen', points: [a], color, thick };
      case 'line':
      case 'arrow':
        return { type: tool, from: a, to: b, color, thick, dashed };
      case 'rect':
      case 'ellipse': {
        const { x, y, width, height } = boxBetween(a, b);
        return { type: tool, at: [x, y], size: [width, height], fill: fill ?? false, color, thick, dashed };
      }
      case 'text':
        return { type: 'text', at: a, text: '', color, large, bold };
      case 'formula':
        return { type: 'formula', at: a, latex: '', notation, color, large };
    }
  }

  /** What a tool draws from one point to another; a figure without the other is of its usual size. */
  #made(tool: Shape | 'figures', a: DrawingPoint, b?: DrawingPoint): DrawingItem | null {
    if (tool !== 'figures') return this.#fresh(tool, a, b);
    return this.#figures?.fresh({ ...this.#look, fill: this.#look.fill ?? true }, a, b) ?? null;
  }

  // ------------------------------------------------------------------------------------------------- the sheet

  /** The part of the picture under the drawing: its box on the sheet, 4 to 3 until its size is known. */
  get #picture(): DrawingBox | null {
    const picture = this.#view?.picture ?? null;
    if (picture === null) return null;
    const { width, height } = picture;
    if (width !== null && height !== null) return drawingPictureBox(width, height);
    return drawingPictureBox(...(this.#natural ?? ([560, 420] as const)));
  }

  get #sheet(): Sheet {
    const items = [this.#typing?.drawn, this.#trace.draft]
      .filter((item) => item !== undefined)
      .concat(this.#items);
    if (this.whole) return sheetInWindow(this.#size, this.#zoom, items, this.#picture);
    const rows = this.#view?.rows ?? 0;
    if (rows === 'fill') return sheetInPlace(this.#size, items, this.#picture);
    return sheetOnPage(this.#size[0], this.#card && rows > 0 ? CARD_ROWS : rows, items, this.#picture);
  }

  /** The sheet scrolls in a frame of its own: the whole window, or a place the board fills. */
  get #framed(): boolean {
    return this.whole || this.#view?.rows === 'fill';
  }

  /** No room to draw in on the page. */
  get #card(): boolean {
    return !this.#framed && this.#place < CARD;
  }

  get #phone(): boolean {
    return this.whole && this.#window.phone;
  }

  #has(tool: Tool): boolean {
    if (tool === 'select' || tool === 'eraser') return true;
    const tools = this.#view?.tools ?? [];
    return tools.includes(tool === 'text' || tool === 'formula' || tool === 'axes' ? tool : 'draw');
  }

  #point(event: { readonly clientX: number; readonly clientY: number }): DrawingPoint {
    const box = (this.#find('.sheet') as HTMLElement).getBoundingClientRect();
    const unit = box.width / this.#sheet.width;
    return [(event.clientX - box.left) / unit, (event.clientY - box.top) / unit];
  }

  /** The point on the sheet, as large as it has grown by now, nearest to the pointer; `room` from its edges. */
  #pointOn(event: PointerEvent, room = 0): DrawingPoint {
    const { width, height } = this.#sheet;
    return onSheet(this.#point(event), width, height, room);
  }

  /** The item under a point. */
  #under(at: DrawingPoint, reach: number, items = this.#items): DrawingItem | null {
    return itemAt(items, at, reach, this.#meets);
  }

  /** Whether points keep to the squares: on any paper that has them and on axes, unless Alt lets go. */
  #squares(event: PointerEvent): boolean {
    if (event.altKey) return false;
    return (
      this.#view?.paper !== 'plain' || itemAt(this.#items.filter(isAxes), this.#point(event), 0) !== null
    );
  }

  // ------------------------------------------------------------------------------------------------- the pointer

  #onDown = (event: PointerEvent): void => {
    const sheet = event.currentTarget as HTMLElement;
    if (event.button !== 0 || (event.target as Element).closest('.typing') !== null) return;
    // The frame that measures a new place may be late, and the press is where the pointer is.
    this.#measure();
    if (event.pointerType === 'pen') this.#stylus = true;
    if (event.pointerType === 'touch') {
      this.#touches.set(event.pointerId, [event.clientX, event.clientY]);
      if (this.#framed && this.#touches.size === 2) {
        this.#drop();
        const { distance, middle } = this.#fingers();
        this.#pinch = { distance, zoom: this.#zoom, at: this.#point(middle) };
        return;
      }
      if (this.#stylus || this.#touches.size > 1) return;
    }
    if (this.#gesture !== null && this.#gesture.pointer !== event.pointerId) return;
    event.preventDefault();
    // A press beside what the open panel is for closes it; on it, it moves and pulls that.
    const [at, reach] = [this.#point(event), this.#reach(event)];
    const held = (item: Subject): boolean =>
      this.#under(at, reach) === item || this.#gripAt(item, at, reach) >= 0;
    const over = this.#typing !== null || (this.#panel && this.#subject !== null && !held(this.#subject));
    if (over) this.#done();
    sheet.focus(PRESSED);
    if (over) return;
    sheet.setPointerCapture(event.pointerId);
    this.#drop();
    this.#cursor = null;
    this.#corner = null;
    // Beside the open palette a press closes it, and only a drag draws.
    const closes = this.#palette;
    this.#unfolded = false;
    this.#palette = false;
    this.#gesture = { pointer: event.pointerId, ...this.#start(event, closes) };
    this.#wake();
  };

  #onMove = (event: PointerEvent): void => {
    if (this.#touches.has(event.pointerId))
      this.#touches.set(event.pointerId, [event.clientX, event.clientY]);
    if (this.#pinch !== null && this.#touches.size === 2) {
      const { distance, middle } = this.#fingers();
      const zoom = this.whole ? (this.#pinch.zoom * distance) / this.#pinch.distance : this.#zoom;
      this.#zoomTo(zoom, this.#pinch.at, middle);
    } else if (this.#gesture?.pointer === event.pointerId) this.#gesture.move?.(event);
    else if (this.#gesture === null && this.#tool === 'eraser' && event.pointerType !== 'touch')
      this.#show({ eraser: this.#point(event) });
  };

  #onUp = (event: PointerEvent): void => {
    this.#touches.delete(event.pointerId);
    this.#pinch = null;
    if (this.#gesture?.pointer !== event.pointerId) return;
    const gesture = this.#gesture;
    this.#drop();
    gesture.end?.(event);
  };

  /** The browser took the pointer over (two fingers scroll the page): what was being drawn is no line. */
  #onCancel = (event: PointerEvent): void => {
    this.#touches.delete(event.pointerId);
    this.#pinch = null;
    if (this.#gesture?.pointer === event.pointerId) this.#drop();
  };

  #onLeave = (): void => {
    if (this.#gesture === null && this.#trace.eraser !== undefined) this.#show({});
  };

  /** A finger's moves on the sheet, but for the field one types in; two fingers' where the board fills its place. */
  readonly #touchmove: typeof ownTouch = {
    ...ownTouch,
    handleEvent: (event: TouchEvent): void => {
      if ((event.target as Element).closest('.typing') !== null) return;
      if (this.#framed || event.touches.length === 1) ownTouch.handleEvent(event);
    },
  };

  #show(trace: Trace): void {
    this.#trace = trace;
    this.#wake();
  }

  /** Lets go of what is half drawn. */
  #drop(): void {
    this.#gesture = null;
    this.#from = null;
    this.#show({});
  }

  /** How far from what a press is for it may be, on the sheet. */
  #reach(event: PointerEvent): number {
    return (event.pointerType === 'touch' ? REACH.touch : REACH.mouse) / this.#sheet.scale;
  }

  #start(event: PointerEvent, closes: boolean): Moves {
    const [at, reach] = [this.#point(event), this.#reach(event)];
    const tool = this.#panel ? 'select' : this.#tool;
    if (this.#view?.locked) return this.#pan(event);
    if (tool === 'pen') return this.#stroke(at);
    if (tool === 'eraser') return this.#rub(at, reach);
    if (tool === 'select') return this.#pick(event, at, reach);
    if (isShape(tool)) return this.#line(tool, event);
    if (tool === 'figures' && this.#figures?.kind !== 'line') return this.#line(tool, event, closes);
    return {
      // At the end of the press: before it, the keyboard on a phone's screen would come up under the finger.
      end: () => {
        if (tool === 'axes') return this.#putAxes(at);
        if (tool === 'figures') return closes ? undefined : this.#putAxes(at, true);
        const under = this.#under(at, reach);
        if (under?.type === tool) this.#open(under as Written);
        else this.#write(tool, [at[0], Math.max(4, at[1] - 14)]);
      },
    };
  }

  #stroke(at: DrawingPoint): Moves {
    const pen = this.#fresh('pen', at) as DrawingItem & { readonly type: 'pen' };
    let points: readonly DrawingPoint[] = [at];
    this.#show({ draft: pen });
    return {
      move: (event) => {
        const more = event.getCoalescedEvents?.() ?? [];
        points = [...points, ...(more.length > 0 ? more : [event]).map((one) => this.#pointOn(one))];
        this.#show({ draft: { ...pen, points } });
      },
      end: () => this.#add({ ...pen, points: simplify(points) }),
    };
  }

  /** Takes away what its lines meet, whole items at a time; what is inside a shape stays, and so does the shape. */
  #rub(at: DrawingPoint, reach: number): Moves {
    let last = at;
    let gone = NONE;
    const rub = (to: DrawingPoint): void => {
      // A fast hand reports points far apart: nothing between them is skipped.
      const steps = Math.max(1, Math.ceil(Math.hypot(to[0] - last[0], to[1] - last[1]) / reach));
      for (let i = 1; i <= steps; i++) {
        const p: DrawingPoint = [
          last[0] + ((to[0] - last[0]) * i) / steps,
          last[1] + ((to[1] - last[1]) * i) / steps,
        ];
        const met = this.#items.filter(
          (item) => !gone.has(item) && meets(item, p, reach, this.#meets) === 'line',
        );
        if (met.length > 0) gone = new Set([...gone, ...met]);
      }
      last = to;
      this.#show({ gone, eraser: to });
    };
    rub(at);
    return {
      move: (event) => rub(this.#point(event)),
      end: (event) => {
        if (gone.size > 0) this.#put(this.#items.filter((item) => !gone.has(item)));
        if (event.pointerType === 'mouse') this.#show({ eraser: last });
      },
    };
  }

  /** Draws from corner to corner; `closes` where the press was there to close the palette. */
  #line(tool: Shape | 'figures', start: PointerEvent, closes = false): Moves {
    // The labels of a figure go with it: at the edge they would widen the sheet under the pointer.
    const like = tool === 'figures' ? this.#made(tool, [0, 0]) : null;
    const room = like === null ? 0 : labelRoom(like);
    const first = this.#pointOn(start, room);
    const from = this.#squares(start) ? snap(first) : first;
    const straight = tool === 'line' || tool === 'arrow' || this.#figures?.kind === 'segment';
    let draft: DrawingItem | null = null;
    return {
      move: (event) => {
        const way = Math.hypot(event.clientX - start.clientX, event.clientY - start.clientY);
        // A press that slips a little puts a figure of its usual size.
        if (tool === 'figures' && draft === null && way < DRAG_THRESHOLD) return;
        draft = this.#made(tool, from, this.#end(event, from, straight, room));
        if (draft !== null) this.#show({ draft, ...this.#sizeOf(draft, event) });
      },
      // A press with no way made is no line, and a shape with no width or no height no shape.
      end: (event) => {
        const drawn = draft === null || this.#empty(draft) ? null : draft;
        if (tool !== 'figures') {
          if (drawn !== null) this.#add(drawn);
        } else if (drawn !== null || !closes)
          this.#putFigure(drawn ?? this.#made(tool, from), event.pointerType !== 'touch');
      },
    };
  }

  #empty(item: DrawingItem): boolean {
    const { width, height } = bodyOf(item);
    const line = item.type === 'line' || item.type === 'arrow' || (item.type === 'polygon' && item.open);
    // A point is where it is.
    if (item.type === 'polygon' && item.points.length === 1) return false;
    return line ? width + height === 0 : width * height === 0;
  }

  /** Where what is drawn from `from` ends: on the squares, and with Shift `straight` or as wide as high. */
  #end(event: PointerEvent, from: DrawingPoint, straight: boolean, room: number): DrawingPoint {
    const p = this.#pointOn(event, room);
    const squares = this.#squares(event);
    if (event.shiftKey) return (straight ? straightEnd : evenCorner)(from, p, squares);
    return squares ? snap(p) : p;
  }

  /** How long a line is, or how wide and high a shape: said at the pointer while it is drawn. */
  #sizeOf(item: DrawingItem, event: PointerEvent): Pick<Trace, 'size'> {
    const box = bodyOf(item);
    const [width, height] = [squaresOf(box.width), squaresOf(box.height)];
    if (width + height === 0) return {};
    const text =
      width * height === 0
        ? this.#t('board.length', { length: width + height })
        : this.#t('board.size', { width, height });
    return { size: { text, at: this.#point(event), touch: event.pointerType === 'touch' } };
  }

  /** Picks what is under the pointer and moves it, stretches it by a grip, or picks all that a frame holds. */
  #pick(start: PointerEvent, at: DrawingPoint, reach: number): Moves {
    const twice =
      start.timeStamp - this.#pressed.time < TWICE_MS &&
      Math.hypot(at[0] - this.#pressed.at[0], at[1] - this.#pressed.at[1]) <= reach;
    this.#pressed = { time: twice ? 0 : start.timeStamp, at };
    const [only] = this.#picked.size === 1 ? this.#picked : [];
    const grip = only === undefined ? -1 : this.#gripAt(only, at, reach);
    if (only !== undefined && grip >= 0) return this.#stretch(only, grip);
    const under = this.#under(at, reach);
    const open = this.#panel && under !== null && under === only;
    if (twice && under !== null && !open) {
      if (isWritten(under)) return { end: () => this.#open(under) };
      if (isSubject(under)) return { end: () => this.#unfold(under) };
    }
    if (twice && under === null && this.#has('text'))
      return { end: () => this.#write('text', [at[0], Math.max(4, at[1] - 14)]) };
    if (under === null) return this.#frameFrom(at, start.shiftKey);
    if (start.shiftKey) this.#picked = toggled(this.#picked, under);
    else if (!this.#picked.has(under)) this.#picked = new Set([under]);
    if (this.#picked.size === 0) return {};
    let shift: DrawingPoint | null = null;
    return {
      move: (event) => {
        const [x, y] = this.#point(event);
        // A press that slips a little stays a press.
        if (shift === null && Math.hypot(x - at[0], y - at[1]) * this.#sheet.scale < DRAG_THRESHOLD) return;
        shift = this.#shifted(x - at[0], y - at[1], this.#squares(event));
        this.#show({ shift });
      },
      end: () => {
        const [dx, dy] = shift ?? [0, 0];
        if (dx !== 0 || dy !== 0) this.#change((item) => moveItem(item, dx, dy));
        else if (shift === null && open && isAxes(under)) this.#graphs?.press(under, at);
      },
    };
  }

  /** What an item is held by: axes whose panel is open by the points of the graph it sets, if there are any. */
  #grips(item: DrawingItem): readonly DrawingPoint[] {
    return (this.#panel && isAxes(item) ? this.#graphs?.grips(item) : undefined) ?? gripsOf(item);
  }

  /** The grip of an item at a point, or -1. */
  #gripAt(item: DrawingItem, at: DrawingPoint, reach: number): number {
    return this.#grips(item).findIndex((p) => near(p, at, 1.5 * reach));
  }

  #frameFrom(at: DrawingPoint, more: boolean): Moves {
    const kept = more ? this.#picked : NONE;
    this.#picked = kept;
    let frame: DrawingBox | null = null;
    return {
      move: (event) => {
        frame = boxBetween(at, this.#point(event));
        this.#show({ frame });
      },
      end: () => {
        if (frame !== null) this.#picked = new Set([...kept, ...itemsIn(this.#items, frame)]);
      },
    };
  }

  #stretch(item: DrawingItem, grip: number): Moves {
    const from = heldOf(item, grip);
    const straight = !('size' in item);
    const room = labelRoom(item);
    let draft: DrawingItem | null = null;
    return {
      move: (event) => {
        if (isAxes(item)) {
          draft = this.#graphs?.pull(item, grip, this.#pointOn(event), this.#sheet.width) ?? item;
          this.#show({ draft, instead: item });
          return;
        }
        draft = stretchItem(item, grip, this.#end(event, from, straight, room));
        this.#show({ draft, instead: item, ...this.#sizeOf(draft, event) });
      },
      end: () => {
        const stretched = draft;
        if (stretched !== null && !this.#empty(stretched)) this.#change(() => stretched);
      },
    };
  }

  /** A board nobody draws on any more goes with the pointer. */
  #pan(start: PointerEvent): Moves {
    let last = [start.clientX, start.clientY] as const;
    return {
      move: (event) => {
        const { scale } = this.#window;
        this.#find('.view')?.scrollBy((last[0] - event.clientX) / scale, (last[1] - event.clientY) / scale);
        last = [event.clientX, event.clientY];
      },
    };
  }

  // ------------------------------------------------------------------------------------------------- axes and figures

  /** The axes or the figure picked, where that is all: what the panel sets. */
  get #subject(): Subject | null {
    const [only] = this.#picked.size === 1 ? this.#picked : [];
    return only !== undefined && isSubject(only) ? only : null;
  }
  get #axes(): DrawingAxes | null {
    const subject = this.#subject;
    return subject !== null && isAxes(subject) ? subject : null;
  }

  /** What both panels need of the board. */
  readonly #settings = {
    change: (next: Subject, run?: string): boolean => this.#reset(next, run),
    focus: (selector: string): void => {
      this.#focus = selector;
      this.#wake();
    },
    done: (): void => this.#done(),
  };

  /** Gives the element's root the look that comes with a module. */
  #adopt(look: readonly CSSResult[]): void {
    const root = this.#root;
    const sheets = look.map(({ styleSheet }) => styleSheet).filter((sheet) => sheet !== undefined);
    const fresh = sheets.filter((sheet) => !root.adoptedStyleSheets.includes(sheet));
    root.adoptedStyleSheets = [...root.adoptedStyleSheets, ...fresh];
  }

  /** Loads what figures are drawn, taken and labelled with, the first time a board has any or is about to. */
  #fetch(): void {
    this.#fetching ??= import('./figures.js').then(
      ({ Figures, figureMeets, figuresStyles }) => {
        this.#adopt(figuresStyles);
        this.#meets = figureMeets;
        this.#figures = new Figures(this.#host, this.#rows, this.#words, {
          ...this.#settings,
          items: () => this.#items,
        });
        if (this.#panel && this.#subject !== null && this.#axes === null) this.#figures.open(true);
        this.#wake();
      },
      () => {
        this.#fetching = null;
        this.#palette = false;
        this.#fold();
      },
    );
  }

  /** Puts a new figure on the board, whole on the sheet, and opens its labels; `typing` as `Figures.open` has it. */
  #putFigure(item: DrawingItem | null, typing: boolean): void {
    if (item === null) return;
    const figure = moveItem(item, ...backOn(drawingBox(item), this.#sheet.width)) as DrawingFigure;
    if (!this.#add(figure)) return;
    this.#tool = 'select';
    const what = this.#figures?.name().toLocaleLowerCase(this.#options.ui.lang) ?? '';
    this.#say('board.said.added', { what });
    this.#unfold(figure, typing);
  }

  /** Loads what axes are drawn and set with, the first time a board has any or is about to. */
  #summon(): void {
    this.#coming ??= import('./graphs.js').then(
      ({ Graphs, graphsStyles }) => {
        this.#adopt(graphsStyles);
        this.#graphs = new Graphs(this.#host, this.#rows, this.#words, this.#dock, {
          ...this.#settings,
          covered: (axes) => {
            const box = drawingBox(axes);
            return this.#items.some((item) => item !== axes && overlap(drawingBox(item), box));
          },
          say: (text) => this.#tell(text),
        });
        const axes = this.#axes;
        if (this.#panel && axes !== null) this.#graphs.open(axes, this.#view?.graphs ?? false);
        this.#wake();
      },
      () => {
        // A chunk that failed (offline, a new deployment) may load with the next axes.
        this.#coming = null;
        this.#fold();
      },
    );
  }

  /** New axes that cross at a point of the sheet, or a number `line`; on axes that are there already, those open. */
  #putAxes(at: DrawingPoint, line = false): void {
    const same = this.#items.filter((item) => isAxes(item) && (item.y === undefined) === line);
    const there = this.#under(at, 0, same) as DrawingAxes | null;
    if (there !== null) {
      this.#unfold(there);
      return;
    }
    const { width } = this.#sheet;
    // Two squares are 1, as in a notebook, where the sheet has room for it.
    const most = width >= CARD ? (line ? 5 : 4) : line ? 3 : null;
    const axis = most === null ? { from: -5, to: 5, square: 1 } : { from: -most, to: most, square: 0.5 };
    const fresh: DrawingAxes = { type: 'axes', at: snap(at), x: axis, ...(line ? {} : { y: axis }) };
    const axes = moveItem(fresh, ...backOn(drawingBox(fresh), width)) as DrawingAxes;
    if (!this.#add(axes)) return;
    this.#say('board.said.added', { what: this.#t(line ? 'board.what.number' : 'board.what.axes') });
    if (line) this.#tool = 'select';
    if (line || this.#view?.graphs) this.#unfold(axes);
    else {
      this.#picked = new Set([axes]);
      this.#tool = 'select';
      this.#focus = '.sheet';
    }
  }

  /** Opens the panel for axes, or for a figure: `typing` as `Figures.open` has it. */
  #unfold(item: Subject, typing = true): void {
    if (this.#panel && this.#subject === item) return;
    this.#picked = new Set([item]);
    this.#panel = true;
    if (isAxes(item)) {
      this.#summon();
      this.#graphs?.open(item, this.#view?.graphs ?? false);
    } else {
      this.#fetch();
      this.#figures?.open(typing);
    }
    this.#wake();
  }

  /** Closes it: the next press picks and moves. */
  #fold(): void {
    if (!this.#panel) return;
    const [axes, subject] = [this.#axes, this.#subject];
    if (subject !== null && !isAxes(subject)) this.#figures?.close(subject);
    this.#panel = false;
    const left = this.#graphs?.close(axes) ?? null;
    if (axes !== null && left !== null) this.#swap(axes, left);
    if (this.#tool === 'axes') this.#tool = 'select';
    this.#wake();
  }

  /** Puts another item in the place of the one picked, where the value stays the same: nothing to undo. */
  #swap(item: DrawingItem, other: DrawingItem): void {
    const items = this.#items.map((one) => (one === item ? other : one));
    // What is typed goes on: with a space after its first word it is still the same.
    if (this.#run?.items === this.#items) this.#run = { ...this.#run, items };
    this.#items = items;
    this.#picked = new Set([other]);
  }

  /** Takes the axes or the figure picked as the panel has set them, whole on the sheet. */
  #reset(next: Subject, run?: string): boolean {
    const subject = this.#subject;
    if (subject === null) return false;
    const on = moveItem(next, ...backOn(drawingBox(next), this.#sheet.width));
    const items = this.#items.map((item) => (item === subject ? on : item));
    let fits = true;
    // A graph without a formula yet is in no value.
    if (writeDrawing(items) === this.#value) this.#swap(subject, on);
    else if (run === undefined) fits = this.#put(items);
    else this.#goOn(run, () => (fits = this.#put(items)));
    if (fits) this.#picked = new Set([on]);
    this.#wake();
    return fits;
  }

  // ------------------------------------------------------------------------------------------------- typing

  /** Begins a text or a formula at a point of the sheet. */
  #write(type: 'text' | 'formula', at: DrawingPoint): void {
    this.#begin(this.#fresh(type, at) as Written, this.#items.length);
  }

  /** Goes on with a text or a formula that is on the board, in its own look. */
  #open(item: Written): void {
    const { color = 'ink', large = false } = item;
    this.#look = { ...this.#look, color, large };
    if (item.type === 'text') this.#look = { ...this.#look, bold: item.bold ?? false };
    else this.#look = { ...this.#look, notation: item.notation ?? 'maths' };
    this.#begin(item, this.#items.indexOf(item));
  }

  #begin(item: Written, index: number): void {
    const before = this.#items;
    const edge = this.#edge(item);
    const room = item.type === 'text' ? Math.max(8 * G, edge - item.at[0]) : Number.POSITIVE_INFINITY;
    this.#picked = NONE;
    this.#items = before.filter((one) => one !== item);
    this.#typing = { item, drawn: item, edge, room, index, before };
    this.#focus = item.type === 'text' ? '.typing > textarea' : '.formula-input';
    this.#reveal = TYPED;
    if (item.type === 'formula') this.#dock.fill(item.latex, item.notation ?? 'maths');
    this.#wake();
  }

  /** The formula in the dock, as far as it is typed. */
  #onFormula(latex: string, notation: FormulaNotation): boolean {
    const [item, axes] = [this.#typing?.item, this.#axes];
    if (this.#panel && axes !== null)
      return latex.length <= MAX_DRAWING_FORMULA && this.#graphs?.typed(axes, latex) === true;
    if (item?.type !== 'formula') return false;
    this.#look = { ...this.#look, notation };
    return latex.length <= MAX_DRAWING_FORMULA && this.#type({ ...item, latex, notation });
  }

  /** What is typed now; one that no longer fits into an answer stays as it was. */
  #type(item: Written): boolean {
    const typing = this.#typing;
    if (typing === null) return false;
    const next = { ...typing, item, drawn: this.#measured(item, typing.edge, typing.room) };
    const fits = this.#report(this.#all(next));
    if (fits) this.#typing = next;
    this.#reveal = TYPED;
    this.#wake();
    return fits;
  }

  /** Puts what is typed on the board, where it is in the value already; without a letter typed nothing stays. */
  #commit(): Written | null {
    const typing = this.#typing;
    if (typing === null) return null;
    const { before, drawn } = typing;
    const items = this.#all();
    this.#typing = null;
    // Opened and left as it was: no step to undo.
    if (writeDrawing(items) === writeDrawing(before)) this.#items = before;
    else this.#put(items, before);
    this.#wake();
    return isBlank(drawn) ? null : drawn;
  }

  /** The end of typing, and of setting axes or a figure: the next press picks and moves. */
  #done(): void {
    this.#commit();
    this.#fold();
    this.#tool = 'select';
    this.#focus = '.sheet';
    this.#wake();
  }

  /** Enter in a formula: it goes on the board and the next line opens under it, as in a notebook. */
  #next(): void {
    const item = this.#commit();
    if (item === null) {
      this.#done();
      return;
    }
    const { x, y, height } = drawingBox(item);
    this.#write('formula', [x, y + Math.max(Math.ceil((height - 8) / G) * G, 2 * G)]);
  }

  /** The end of all work at hand. */
  #settle(): void {
    this.#commit();
    this.#fold();
    this.#picked = NONE;
    this.#drop();
  }

  /** Where the sheet ends for what is written: at its own edge, unless it goes further already. */
  #edge(item: Written): number {
    return Math.max(this.#sheet.width - FRAME, item.at[0] + (item.size?.[0] ?? 0));
  }

  /**
   * What is written with the size it takes here, a text with a line for each it wraps into in the room it has. It moves
   * left where it would go past the edge: a sheet no wider than its place never shrinks under what is being typed.
   */
  #measured<I extends Written>(item: I, edge: number, room = Number.POSITIVE_INFINITY): I {
    const ruler = this.#find('.ruler');
    if (ruler === null) return item;
    const sized = measured(ruler, item, item.type === 'formula' ? this.#formula(item) : [], room);
    const [x, y] = item.at;
    return { ...sized, at: [Math.min(x, Math.max(0, edge - (sized.size?.[0] ?? 0))), y] };
  }

  /** A formula drawn once more, beside the one on the sheet. */
  #formula(item: DrawingFormula): readonly Node[] {
    return [...(this.#node(item) as Element).children].map((math) => math.cloneNode(true));
  }

  /** A press on a button leaves the focus, and a phone's keyboard, with what is being typed. */
  #onMouseDown = (event: MouseEvent): void => {
    const target = event.target as Element;
    if (!target.closest('.bar, .pill, .dock') || target.closest('input, textarea, label')) return;
    const field = this.#root.activeElement;
    const typed =
      this.#typing !== null ||
      field?.matches('.formula-input') === true ||
      // A sign goes into the label that is typed.
      (field?.matches('.label') === true && target.closest('.signs') !== null);
    // The one that shows the axes takes the formula's field away.
    if (typed && target.closest('.scales') === null) event.preventDefault();
    else if (this.#panel) {
      // Not every browser gives a pressed button the focus, and without it in the panel nobody would work there.
      event.preventDefault();
      (target.closest('button') ?? this.#find('.dock'))?.focus(PRESSED);
    }
  };

  // ------------------------------------------------------------------------------------------------- keys

  #onKey = (event: KeyboardEvent): void => {
    if (event.defaultPrevented || event.isComposing || this.#view?.locked) return;
    const target = event.target as HTMLElement;
    const key = event.key.toLowerCase();
    const command = event.ctrlKey || event.metaKey;
    const typing = this.#typing?.item;
    const field = target.matches('textarea, input');
    if (typing !== undefined && (key === 'escape' || target.closest('.typing, .dock') !== null)) {
      if (key === 'escape' || (field && command && key === 'enter')) this.#done();
      else if (field && key === 'enter' && typing.type === 'formula') this.#next();
      else if (command && key === 'b' && typing.type === 'text') this.#restyle({ bold: !this.#look.bold });
      else return;
    } else if (this.#panel && (key === 'escape' || target.closest('.dock') !== null)) {
      if (key === 'escape' || (key === 'enter' && target.matches('.formula-input, .label'))) this.#done();
      // What is typed in a field is undone there, by the browser.
      else if (field || !command || !this.#onCommand(key, event.shiftKey)) return;
    } else if (command) {
      if (!this.#onCommand(key, event.shiftKey)) return;
    } else if (!this.#onPlain(event, key, target.matches('.sheet'))) return;
    event.preventDefault();
  };

  #onCommand(key: string, shift: boolean): boolean {
    if (key === 'z') this.#step(!shift);
    else if (key === 'y') this.#step(false);
    else if (key === 'd') this.#copy();
    else if (key === 'a') {
      this.#choose('select');
      this.#picked = new Set(this.#items);
      this.#say('board.said.picked', { count: this.#items.length });
    } else return false;
    return true;
  }

  /** A key without a command key; `true` when the board used it. */
  #onPlain(event: KeyboardEvent, key: string, sheet: boolean): boolean {
    if (event.altKey) return false;
    if (key === 'escape') {
      // Nothing to let go of: the board itself, in a text; in the whole window the same key closes it (the dialog's own).
      const open = this.#unfolded || this.#palette;
      if (this.#picked.size === 0 && this.#from === null && this.#gesture === null && !open) {
        if (this.whole || this.#view?.within === undefined) return false;
        this.close();
        return true;
      }
      // The palette has the focus: the sheet takes it over.
      if (this.#palette) this.#focus = '.sheet';
      this.#picked = NONE;
      this.#unfolded = false;
      this.#palette = false;
      this.#drop();
      return true;
    }
    if (key === 'delete' || key === 'backspace') {
      this.#remove();
      return true;
    }
    if (sheet) {
      const way = { arrowleft: [-1, 0], arrowright: [1, 0], arrowup: [0, -1], arrowdown: [0, 1] }[key];
      const step = event.shiftKey ? 5 * G : G;
      if (way !== undefined) {
        this.#go((way[0] as number) * step, (way[1] as number) * step);
        return true;
      }
      if (key === ' ' || key === 'enter') {
        this.#set(key === 'enter');
        return true;
      }
    }
    const tool = GROUPS.flat().find(
      (one) => this.#has(one) && this.#t(`board.key.${one}`).toLowerCase() === key,
    );
    if (tool === undefined) return false;
    if (tool === 'figures') this.#offer();
    else {
      this.#choose(tool);
      this.#focus = '.sheet';
    }
    this.#say(this.#named(tool));
    return true;
  }

  /** What the keyboard draws with the tool in hand: the pen goes in lines, from point to point. */
  get #keyTool(): Tool {
    return this.#tool === 'pen' ? 'line' : this.#tool;
  }

  /** An arrow key: moves what is picked, else the cursor, with the end of what is being drawn. */
  #go(dx: number, dy: number): void {
    const { width, height } = this.#sheet;
    if (this.#held >= 0) {
      this.#pull(dx, dy);
      return;
    }
    if (this.#picked.size > 0) {
      const [x, y] = this.#shifted(dx, dy, true);
      // Presses in a row are one move, undone as one.
      this.#goOn('move', () => this.#change((item) => moveItem(item, x, y)));
      return;
    }
    const at: DrawingPoint = this.#cursor ?? [4 * G - dx, 4 * G - dy];
    const cursor = onSheet(
      snap([at[0] + dx, at[1] + dy]),
      Math.floor(width / G) * G,
      Math.floor(height / G) * G,
    );
    this.#cursor = cursor;
    this.#reveal = '.cursor';
    const draft = this.#from === null ? null : this.#made(this.#keyTool as Shape, this.#from, cursor);
    if (draft !== null) this.#show({ draft });
    this.#say('board.said.at', { x: cursor[0] / G, y: cursor[1] / G });
    this.#wake();
  }

  /** The corner in hand, or -1: gone with what was picked. */
  get #held(): number {
    const [only] = this.#picked.size === 1 ? this.#picked : [];
    return only !== undefined && this.#corner?.of === only ? this.#corner.index : -1;
  }

  /** Takes the next corner of the item picked in hand; after the last one the whole of it again. */
  #grab(item: DrawingItem): void {
    const count = gripsOf(item).length;
    const index = this.#held + 1;
    this.#corner = index < count ? { of: item, index } : null;
    if (this.#corner === null) this.#say('board.said.whole');
    else this.#say('board.said.corner', { n: index + 1, count });
    this.#wake();
  }

  /** Moves the corner in hand, as one step to undo with the presses before; not to where nothing of the item is left. */
  #pull(dx: number, dy: number): void {
    const [item] = this.#picked as ReadonlySet<DrawingItem> & Iterable<DrawingItem>;
    const index = this.#held;
    const from = item === undefined ? undefined : gripsOf(item)[index];
    if (item === undefined || from === undefined) return;
    const { width } = this.#sheet;
    const to = onSheet([from[0] + dx, from[1] + dy], width, Number.POSITIVE_INFINITY, labelRoom(item));
    const pulled = stretchItem(item, index, to);
    if (this.#empty(pulled)) return;
    this.#goOn(`corner ${index}`, () => this.#change(() => pulled));
    const [now] = this.#picked;
    if (now !== pulled) return;
    const grips = gripsOf(pulled);
    // A box pulled past its other side has the same corner in another place.
    const same = 'size' in pulled ? grips.findIndex((grip) => near(grip, to, 0.5)) : index;
    this.#corner = { of: pulled, index: same };
    const [x, y] = (grips[same] ?? to).map((units) => Math.round((units / G) * 10) / 10) as [number, number];
    this.#say('board.said.at', { x, y });
  }

  /**
   * Space or Enter: opens a text, a formula or axes that are picked, and with Enter the labels of a figure; Space takes
   * a corner of what has any. With nothing picked it does the tool's work at the cursor.
   */
  #set(enter: boolean): void {
    const tool = this.#keyTool;
    const [only] = this.#picked.size === 1 ? this.#picked : [];
    const at = this.#cursor;
    if (only !== undefined && isWritten(only)) this.#open(only);
    else if (only !== undefined && (isAxes(only) || (enter && isFigure(only)))) this.#unfold(only);
    else if (only !== undefined && gripsOf(only).length > 0) this.#grab(only);
    else if (at === null) this.#go(0, 0);
    else if (tool === 'text' || tool === 'formula') this.#write(tool, at);
    else if (tool === 'axes') this.#putAxes(at);
    else if (tool === 'figures' && this.#figures?.kind === 'line') this.#putAxes(at, true);
    else if (tool === 'figures' && this.#figures?.kind === 'point')
      this.#putFigure(this.#made(tool, at), true);
    else if (isShape(tool) || tool === 'figures') this.#setPoint(tool, at);
    else {
      // As under a pointer, the eraser goes over axes and leaves them.
      const items = tool === 'eraser' ? this.#items.filter((item) => !isAxes(item)) : this.#items;
      const under = this.#under(at, REACH.cursor, items);
      this.#picked = under === null ? NONE : new Set([under]);
      if (tool === 'eraser' && under !== null) this.#remove();
      else this.#say('board.said.picked', { count: this.#picked.size });
      this.#wake();
    }
  }

  /** The first point of a line or a shape, or the last one; a line goes on from there. */
  #setPoint(tool: Shape | 'figures', at: DrawingPoint): void {
    const from = this.#from;
    const draft = from === null ? null : this.#made(tool, from, at);
    if (tool === 'figures' && from !== null) {
      this.#drop();
      // Twice in one place: of its usual size.
      this.#putFigure(draft === null || this.#empty(draft) ? this.#made(tool, at) : draft, true);
      return;
    }
    const drawn = draft !== null && !this.#empty(draft) && this.#add(draft);
    this.#from = from === null || (drawn && tool === 'line') ? at : null;
    this.#show({});
    if (from === null) this.#say('board.said.from');
    else if (drawn) this.#say('board.said.added', { what: this.#t(`board.what.${tool}`) });
  }

  // ------------------------------------------------------------------------------------------------- the whole window

  #expand(): void {
    this.#settle();
    this.#palette = false;
    // A place the board fills has a height of its own.
    this.#window.show(this.#framed ? 0 : this.#host.offsetHeight);
    this.#size = this.#window.size;
    // On a phone all of the drawing's width shows, as long as it can still be read.
    const box = boxAround(this.#items);
    const width = box === null ? 0 : box.x + box.width + G;
    this.#zoom = this.#phone ? Math.min(1, Math.max(0.5, this.#size[0] / (width + 1))) : 1;
    this.#focus = '.sheet';
  }

  #shrink(): void {
    this.#settle();
    this.#touches.clear();
    this.#window.hide();
    this.#unfolded = false;
    this.#palette = false;
    this.#focus = '[data-row="window"] .tool';
    this.#options.closed?.();
  }

  /** Zooms, and `at` stays under `client`: the fingers, the pointer, else the middle of the view. */
  #zoomTo(
    zoom: number,
    at?: DrawingPoint,
    client?: { readonly clientX: number; readonly clientY: number },
  ): void {
    const box = (this.#find('.view') as HTMLElement).getBoundingClientRect();
    const point = client ?? { clientX: box.left + box.width / 2, clientY: box.top + box.height / 2 };
    this.#hold = { at: at ?? this.#point(point), client: [point.clientX, point.clientY] };
    this.#zoom = Math.max(ZOOMS[0], Math.min(ZOOMS[1], zoom));
    this.#wake();
  }

  /** The two fingers on the sheet: how far apart, and the point between them. */
  #fingers(): {
    readonly distance: number;
    readonly middle: { readonly clientX: number; readonly clientY: number };
  } {
    const [a, b] = [...this.#touches.values()] as [DrawingPoint, DrawingPoint];
    return {
      distance: Math.max(1, Math.hypot(a[0] - b[0], a[1] - b[1])),
      middle: { clientX: (a[0] + b[0]) / 2, clientY: (a[1] + b[1]) / 2 },
    };
  }

  /** Ctrl and the wheel, which is also a trackpad's pinch, zooms; a sheet with nothing past the window stays put. */
  #onWheel = (event: WheelEvent): void => {
    if (!this.whole) return;
    const view = event.currentTarget as HTMLElement;
    if (event.ctrlKey) this.#zoomTo(this.#zoom * Math.exp(-event.deltaY / 200), this.#point(event), event);
    else if (view.scrollHeight > view.clientHeight || view.scrollWidth > view.clientWidth) return;
    event.preventDefault();
  };

  // ------------------------------------------------------------------------------------------------- the buttons

  #choose(tool: Tool): void {
    this.#commit();
    this.#fold();
    this.#drop();
    this.#tool = tool;
    this.#unfolded = false;
    this.#palette = false;
    if (isFolded(tool)) this.#shape = tool;
    if (tool !== 'select') this.#picked = NONE;
    if (tool === 'axes') this.#summon();
    if (tool === 'figures') this.#fetch();
    if (tool === 'formula' || (tool === 'axes' && this.#view?.graphs)) this.#dock.load();
  }

  /** Takes the tool of figures and opens their palette, the focus on what it drew last; once more closes it. */
  #offer(): void {
    const open = !this.#palette;
    this.#choose('figures');
    this.#palette = open;
    this.#focus = open ? '.tile[aria-pressed="true"]' : '.sheet';
    if (open && !this.#framed) this.#reveal = '.kinds';
  }

  /** The key of a tool's name: axes draw graphs too where the author lets formulas do it. */
  #named(tool: Tool): string {
    return `board.tool.${tool === 'axes' && this.#view?.graphs ? 'graphs' : tool}`;
  }

  #toolButton(tool: Tool): Button {
    const key = this.#t(`board.key.${tool}`);
    const button: Button = {
      label: this.#t(this.#named(tool)),
      icon: tool,
      key,
      shortcut: key,
      pressed: this.#tool === tool,
      press: () => this.#choose(tool),
    };
    return tool === 'figures'
      ? { ...button, look: 'more', expanded: this.#palette, press: () => this.#offer() }
      : button;
  }

  /** The tools; with little room the shapes are under one button, which shows the one last used. */
  #tools(tight: boolean): readonly RowPart[] {
    const inHand = isFolded(this.#tool);
    const shapes: Button = {
      label: this.#t('board.shapes'),
      icon: inHand ? this.#shape : 'shapes',
      look: 'more',
      pressed: inHand,
      expanded: this.#unfolded,
      press: () => {
        const unfolded = !this.#unfolded;
        if (!inHand) this.#choose(this.#shape);
        this.#unfolded = unfolded;
        this.#wake();
      },
    };
    return GROUPS.map((group) => {
      const given = group.filter((tool) => this.#has(tool));
      const folds = tight && group === FOLDED && given.length > 0;
      return folds ? [shapes] : given.map((tool) => this.#toolButton(tool));
    })
      .filter((group) => group.length > 0)
      .flatMap((group, i): readonly RowPart[] => (i === 0 || tight ? group : ['rule', ...group]));
  }

  #history(): readonly Button[] {
    const typing = this.#typing !== null;
    const steps: readonly Button[] = [
      {
        label: this.#t('controls.undo'),
        icon: 'undo',
        ...chord('Z'),
        off: this.#undo.length === 0 && !typing,
        press: () => this.#step(true),
      },
      {
        label: this.#t('controls.redo'),
        icon: 'redo',
        ...chord('Z', true),
        off: this.#redo.length === 0 || typing,
        press: () => this.#step(false),
      },
    ];
    // Done with a sheet in a text, one takes it away whole.
    if (!this.whole && this.#view?.within !== undefined) return steps;
    return [
      ...steps,
      {
        label: this.#t('board.clear'),
        icon: 'delete',
        off: this.#all().length === 0,
        press: () => {
          if (this.clear()) this.#say('board.said.deleted');
        },
      },
    ];
  }

  /** The colour and the look of what is typed or picked, else of what the tool in hand draws, and what goes with them. */
  #looks(): TemplateResult | typeof nothing {
    const tool = this.#tool;
    const typing = this.#typing?.item;
    const picked = [...this.#picked];
    const of: readonly DrawingItem[] =
      typing !== undefined
        ? [typing]
        : picked.length > 0 || tool === 'select' || tool === 'eraser' || tool === 'axes'
          ? picked
          : [tool === 'figures' ? this.#made(tool, [0, 0]) : this.#fresh(tool, [0, 0])].filter(
              (item) => item !== null,
            );
    const subject = this.#subject;
    const axes = this.#axes;
    // The panel of axes has all there is to set; beside that of a figure there is no room for more on a narrow board.
    if (of.length === 0 || (this.#panel && (axes !== null || this.#narrow))) return nothing;
    const buttons: RowPart[] = [];
    if (subject !== null && !this.#panel) {
      const open = (): void => this.#unfold(subject);
      const opener =
        axes === null
          ? this.#figures?.opener(open)
          : this.#graphs?.opener(axes, this.#view?.graphs ?? false, open);
      if (opener !== undefined) buttons.push(opener);
    }
    if (typing?.type === 'formula' && this.#phone) buttons.push(...this.#dock.notations(), 'rule');
    const inked = of.filter((item) => !isAxes(item));
    if (inked.length > 0) {
      for (const color of DRAWING_COLORS)
        buttons.push({
          label: this.#t(`board.color.${color}`),
          glyph: html``,
          look: 'color',
          ink: color,
          pressed: inked.every((item) => (item.color ?? 'ink') === color),
          press: () => this.#restyle({ color }),
        });
      buttons.push('rule');
    }
    for (const flag of FLAGS) {
      const able = of.filter((item) => flagsOf(item).includes(flag));
      if (able.length === 0) continue;
      const pressed = able.every((item) => (item as Partial<Look>)[flag] === true);
      buttons.push({
        label: this.#t(`board.${flag}`),
        icon: flag,
        ...(flag === 'bold' && typing !== undefined ? chord('B') : {}),
        pressed,
        press: () => this.#restyle({ [flag]: !pressed }),
      });
    }
    if (picked.length > 0)
      buttons.push(
        ...(buttons.length > 0 ? (['rule'] as const) : []),
        { label: this.#t('board.copy'), icon: 'copy', ...chord('D'), press: () => this.#copy() },
        {
          label: this.#t('board.delete'),
          icon: 'delete',
          key: 'Delete',
          shortcut: 'Delete',
          press: () => this.#remove(),
        },
      );
    return this.#rows.render('look', this.#t('board.look'), 'pill', buttons);
  }

  // ------------------------------------------------------------------------------------------------- the view

  /** Everything of the element: the question and the board under it, or both in the whole window. */
  render(view: BoardView): TemplateResult {
    this.#take(view);
    if (this.#place === 0) {
      // Not laid out yet (a player shows its content once it is ready): as wide as a player's card leaves in this window,
      // so that little moves when it is.
      this.#place = this.#host.clientWidth || Math.min(this.#window.size[0] - 64, 692);
      if (!this.whole) this.#size = [this.#place, 0];
    }
    const { task } = view;
    if (!this.whole)
      return html`<div class="mark"></div>${typeof task !== 'string' && 'id' in task ? task.content : nothing}${
        this.#card ? this.#picturesque() : this.#board()
      }`;
    return html`<div class="mark"></div>${this.#window.render(task, this.#board())}`;
  }

  /** What changed outside: another value (a restored answer, a new start), the question handed in, other tools. */
  #take(view: BoardView): void {
    const { locked, value } = view;
    if (value !== this.#value) {
      this.#value = value;
      this.#typing = null;
      this.#settle();
      this.#items = readDrawing(value) ?? [];
      this.#undo = [];
      this.#redo = [];
      this.#full = false;
    }
    if (locked && this.#view?.locked === false) {
      this.#settle();
      if (this.whole) this.#options.closed?.();
      this.#window.hide();
    }
    if (view.picture?.src !== this.#view?.picture?.src) this.#natural = null;
    this.#view = view;
    if (this.#options.lang !== this.#lang) {
      this.#lang = this.#options.lang;
      this.#nodes = new WeakMap();
    }
    if (this.#items.some(isAxes)) this.#summon();
    if (this.#items.some(isFigure)) this.#fetch();
    // What the panel was open for is gone, or something else is picked too.
    if (this.#subject === null) this.#fold();
    if (!this.#has(this.#tool))
      this.#tool = GROUPS.flat().find((tool) => tool in FLAGS_OF && this.#has(tool)) ?? 'select';
  }

  #board(): TemplateResult {
    const view = this.#view as BoardView;
    const whole = this.whole;
    const phone = this.#phone;
    const { locked, task } = view;
    const within = whole ? undefined : view.within;
    const typing = this.#typing?.item;
    const subject = this.#panel ? this.#subject : null;
    const docked = typing?.type === 'formula' || subject !== null;
    const first = within?.first ?? null;
    const tight =
      whole || first !== null
        ? this.#window.narrow
        : this.#place < (within === undefined ? TIGHT : TIGHT_WITHIN);
    const tools = this.#t('controls.tools');
    const history = this.#history();
    const { frame } = this.#trace;
    const { ui } = this.#options;
    const popup = this.#palette ? this.#tiles() : tight && this.#unfolded ? this.#shapes() : nothing;
    const shapes = phone || popup === nothing ? nothing : html`<div class="under">${popup}</div>`;
    const sheet = html`<div class="view" @wheel=${this.#onWheel}>${this.#paper(!locked)}</div>
      <div class="corners"
        ><div
          >${this.#full ? html`<p class="notice">${this.#t('board.full')}</p>` : nothing}${
            locked ? nothing : phone && popup !== nothing ? popup : this.#looks()
          }${whole ? (phone ? nothing : this.#zooms()) : within === undefined ? this.#way() : nothing}</div
        ></div
      >`;
    return html`<div
      class=${within !== undefined ? 'board within' : !whole && this.#framed ? 'board fill' : 'board'}
      part="board"
      lang=${ui.lang}
      dir=${ui.dir}
      data-own-keys
      ?data-open=${this.#palette}
      ?data-busy=${this.#gesture !== null && frame === undefined && !locked}
      ${styles(this.#window.edges)}
      @keydown=${this.#onKey}
      @mousedown=${this.#onMouseDown}
      @focusout=${this.#leaving.focusOut}
    >
      ${
        whole
          ? html`${this.#rows.render('tools', tools, 'bar top', [
              this.#window.task(task),
              'push',
              ...(locked || phone ? [] : [...this.#tools(tight), 'push' as const]),
              ...(locked ? [] : history),
              this.#window.done(),
            ])}${shapes}${this.#window.strip(task, phone && (typing !== undefined || docked))}`
          : locked
            ? nothing
            : html`${this.#rows.render('tools', tools, first === null ? 'bar' : 'bar top', [
                ...(first === null ? [] : [first, 'push' as const]),
                ...this.#tools(tight),
                'push',
                ...history,
                ...(within === undefined ? [] : [this.#window.done()]),
              ])}${within === undefined ? shapes : nothing}`
      }
      ${
        within === undefined
          ? sheet
          : html`<div class="lines">${shapes}${within.over}<div class="between">${sheet}</div>${within.under}</div>`
      }
      ${typing?.type === 'formula' ? this.#dock.render(this.#t('board.formula'), phone ? [] : this.#dock.notations(), phone) : nothing}
      ${subject === null ? nothing : this.#setter(subject)}
      ${phone && !locked && !docked ? this.#rows.render('phone', tools, 'bar bottom', this.#tools(true)) : nothing}
    </div>`;
  }

  /** The panel for what is picked. */
  #setter(subject: Subject): TemplateResult | typeof nothing {
    const formulas = this.#view?.graphs ?? false;
    const panel = isAxes(subject)
      ? this.#graphs?.panel(subject, formulas, this.#narrow)
      : this.#figures?.panel(subject, this.#narrow);
    return panel ?? nothing;
  }

  /** How wide the board is, in px, and whether a panel has to do with little of it. */
  get #across(): number {
    return this.whole ? this.#window.size[0] : this.#place;
  }
  get #narrow(): boolean {
    return this.#across < TIGHT;
  }

  #shapes(): TemplateResult {
    const shapes = FOLDED.map((tool) => this.#toolButton(tool));
    return this.#rows.render('shapes', this.#t('board.shapes'), 'pill shapes', shapes);
  }

  /** The palette of figures, once its module is there. */
  #tiles(): TemplateResult | typeof nothing {
    const room = this.#framed ? this.#size[1] - 16 : null;
    const taken = (): void => {
      this.#palette = false;
      this.#focus = '.sheet';
      if (this.#figures?.kind === 'line') this.#summon();
      this.#wake();
    };
    return this.#figures?.palette(this.#across < ROOMY, room, taken) ?? nothing;
  }

  #way(): TemplateResult {
    const label = this.#t('controls.window');
    return this.#rows.render('window', label, 'pill way', [
      { label, words: label, icon: 'window', look: 'words', press: () => this.#expand() },
    ]);
  }

  #zooms(): TemplateResult {
    const zoom = this.#zoom;
    const label = this.#t('board.zoom');
    return html`<div class="pill way"
      >${this.#rows.render('zoom', label, 'group', [
        { label: this.#t('board.zoom.out'), icon: 'zoomOut', press: () => this.#zoomTo(zoom / 1.25) },
        { label: this.#t('board.zoom.in'), icon: 'zoomIn', press: () => this.#zoomTo(zoom * 1.25) },
      ])}<output>${this.#t('board.zoom.is', { zoom })}</output></div
    >`;
  }

  /** On the page of a phone: the drawing as a picture, and the button that opens it to draw. */
  #picturesque(): TemplateResult {
    const { locked } = this.#view as BoardView;
    const empty = this.#items.length === 0;
    const words = this.#t(locked ? 'controls.window' : empty ? 'board.open' : 'board.goOn');
    const { ui } = this.#options;
    return html`<div class="board card" part="board" lang=${ui.lang} dir=${ui.dir}>
      <div class="view" @click=${() => this.#expand()}>${this.#paper(false)}</div>
      ${this.#rows.render('window', words, 'group', [
        { label: words, words, icon: locked ? 'window' : 'pen', look: 'open', press: () => this.#expand() },
      ])}
    </div>`;
  }

  /** The sheet: its paper, the picture under the drawing, the drawing, and what shows only while one works on it. */
  #paper(works: boolean): TemplateResult {
    const view = this.#view as BoardView;
    const { width, height, scale } = this.#sheet;
    const { picture, locked } = view;
    const { id, label } = nameOf(view.task);
    const box = this.#picture;
    const { draft, instead, size } = this.#trace;
    const tool = this.#tool;
    const pans = locked && this.whole;
    const px = (units: number): string => `${units * scale}px`;
    const { ui, lang } = this.#options;
    return html`<div
        class="sheet"
        part="sheet"
        lang=${lang || nothing}
        role=${works ? 'application' : 'group'}
        tabindex=${works || pans ? 0 : nothing}
        aria-labelledby=${id ?? nothing}
        aria-label=${label ?? nothing}
        aria-describedby="board-is"
        data-paper=${view.paper}
        data-tool=${works ? (this.#panel ? 'select' : tool) : pans ? 'pan' : nothing}
        ${styles({
          'block-size': px(height),
          '--square': px(G),
          ...(this.whole ? { 'inline-size': px(width) } : {}),
        })}
        @pointerdown=${works || pans ? this.#onDown : null}
        @pointermove=${this.#onMove}
        @pointerup=${this.#onUp}
        @pointercancel=${this.#onCancel}
        @pointerleave=${this.#onLeave}
        @touchmove=${works || pans ? this.#touchmove : null}
        @focus=${() => this.#wake()}
        @blur=${() => this.#wake()}
      >
        ${
          picture === null || box === null
            ? nothing
            : html`<img
                class="picture"
                loading="lazy"
                decoding="async"
                referrerpolicy="no-referrer"
                draggable="false"
                src=${picture.src}
                alt=${picture.alt}
                ${styles({ left: px(box.x), top: px(box.y), width: px(box.width), height: px(box.height) })}
                @load=${(event: Event) => {
                  const { naturalWidth, naturalHeight } = event.target as HTMLImageElement;
                  // A vector picture may have no size of its own.
                  if (naturalWidth === 0 || naturalHeight === 0) return;
                  this.#natural = [naturalWidth, naturalHeight];
                  this.#wake();
                }}
              />`
        }
        <svg class="drawing" viewBox=${`0 0 ${width} ${height}`} preserveAspectRatio="xMinYMin">
          ${this.#scene()}${draft === undefined || instead !== undefined ? nothing : this.#node(draft)}${works ? this.#marks(scale) : nothing}
        </svg>
        ${works ? this.#typed(scale) : nothing}
        ${
          size === undefined
            ? nothing
            : html`<span
                class="measure"
                lang=${ui.lang}
                ${styles({ transform: `translate(${px(size.at[0])}, ${px(size.at[1])}) translate(${size.at[0] * scale > width * scale - 140 ? 'calc(-100% - 14px)' : '14px'}, ${size.touch ? '-56px' : '14px'})` })}
                >${size.text}</span
              >`
        }
        ${locked || this.#all().length > 0 || draft !== undefined || this.#typing !== null ? nothing : this.#hint(works)}
        <div class="ruler" aria-hidden="true"></div>
      </div>
      <p class="astl-vh" id="board-is"
        >${this.#t('board.is', { count: this.#all().length })}${works ? ` ${this.#help()}` : nothing}</p
      >`;
  }

  /** What the keys do now, for screen readers. */
  #help(): string {
    const [only] = this.#picked.size === 1 ? this.#picked : [];
    if (only !== undefined && !isAxes(only) && gripsOf(only).length > 0)
      return `${this.#t('board.help.corners')}${isFigure(only) ? ` ${this.#t('board.help.labels')}` : ''}`;
    const tool = this.#tool;
    const name = tool === 'figures' ? this.#figures?.name() : undefined;
    return this.#t('board.help', { tool: name ?? this.#t(this.#named(tool)) });
  }

  /** What an empty sheet says: on the page what it is for, at work that it grows. Each line has a patch of its own. */
  #hint(works: boolean): TemplateResult {
    const all =
      works && (['draw', 'text', 'formula'] as const).every((one) => this.#view?.tools.includes(one));
    return html`<div class="hint" aria-hidden="true" lang=${this.#options.ui.lang}
      ><strong><span>${this.#t(all ? 'board.hint' : 'board.hint.any')}</span></strong>${
        works ? html`<div><span>${this.#t('board.hint.grows')}</span></div>` : nothing
      }</div
    >`;
  }

  #node(item: DrawingItem): Node {
    let node = this.#nodes.get(item);
    if (node === undefined) {
      const inks = { ...INKS, paper: PAPER };
      node = isAxes(item)
        ? this.#graphs?.draw(item, inks)
        : isFigure(item)
          ? this.#figures?.draw(item, inks)
          : build(drawItem(item, INKS));
      // Nothing yet: what draws axes or figures is on its way.
      if (node === undefined) return document.createElementNS(SVG_NAMESPACE, 'g');
      this.#nodes.set(item, node);
    }
    return node;
  }

  /** The items, in the order they were drawn: those being moved, erased or stretched as they will be. */
  #scene(): unknown {
    const { gone, shift, instead } = this.#trace;
    // Stretched, an item stays between the same others.
    const draft = instead === undefined ? undefined : this.#trace.draft;
    const picked = shift === undefined ? NONE : this.#picked;
    const drawers = [this.#nodes, this.#graphs, this.#figures];
    return guard([this.#items, gone, shift, draft, picked, ...drawers], () =>
      repeat(
        this.#items,
        (item) => item,
        (item) =>
          svg`<g class=${gone?.has(item) ? 'gone' : nothing} transform=${
            shift !== undefined && picked.has(item) ? `translate(${shift[0]} ${shift[1]})` : nothing
          }>${this.#node(item === instead && draft !== undefined ? draft : item)}</g>`,
      ),
    );
  }

  /** The frame and the grips of what is picked, the frame that picks, the eraser, the keyboard's cursor. */
  #marks(scale: number): SVGTemplateResult {
    const { draft, instead, shift, frame, eraser } = this.#trace;
    const picked = [...this.#picked].map((item) => (item === instead && draft !== undefined ? draft : item));
    const [only] = picked;
    const grips = picked.length === 1 && only !== undefined ? this.#grips(only) : [];
    const graph = this.#panel && only !== undefined && isAxes(only) ? only : null;
    const circled = (i: number): boolean => graph !== null && this.#graphs?.circled(graph, i) === true;
    // A line, a figure and a graph through their points show by those that they are picked.
    const pointed = graph !== null && this.#graphs?.pointed(graph) === true;
    const line = grips.length > 0 && only !== undefined && (pointed || !('at' in only));
    const around = line ? null : boxAround(picked, bodyOf);
    const cursor = this.#root.activeElement?.matches('.sheet') ? this.#cursor : null;
    const box = ({ x, y, width, height }: DrawingBox, look: string, pad: number): SVGTemplateResult =>
      svg`<rect class=${look} x=${x - pad} y=${y - pad} width=${width + 2 * pad} height=${height + 2 * pad} rx=${pad / 2}></rect>`;
    return svg`<g class="work" transform=${shift === undefined ? nothing : `translate(${shift[0]} ${shift[1]})`}
        >${around === null ? nothing : box(around, 'picked', 6)}${grips.map(
          ([x, y], i) =>
            svg`<circle class="grip" ?data-held=${i === this.#held} ?data-around=${circled(i)} cx=${x} cy=${y} r=${
              circled(i) ? Math.max(10, 6.5 / scale) : 6.5 / scale
            }></circle>`,
        )}</g>${frame === undefined ? nothing : box(frame, 'marquee', 0)}${
          eraser === undefined
            ? nothing
            : svg`<circle class="eraser" cx=${eraser[0]} cy=${eraser[1]} r=${11 / scale}></circle>`
        }${
          cursor === null
            ? nothing
            : svg`<path class="cursor" d=${`M${cursor[0] - 12} ${cursor[1]}h24M${cursor[0]} ${cursor[1] - 12}v24`}></path>`
        }`;
  }

  /** What is being typed, where it goes: a text's own field, or the formula typed in the dock. */
  #typed(scale: number): TemplateResult | typeof nothing {
    if (this.#typing === null) return nothing;
    const { item, drawn, room } = this.#typing;
    const [x, y] = drawn.at;
    const place = {
      transform: `translate(${x * scale}px, ${y * scale}px) scale(${scale})`,
      'font-size': `${drawingFont(item)}px`,
    };
    if (item.type === 'formula')
      return html`<div class="typed" data-ink=${item.color ?? 'ink'} ${styles(place)}
        >${isBlank(item) ? nothing : this.#formula(item)}</div
      >`;
    return html`<div
      class="typing"
      data-ink=${item.color ?? 'ink'}
      ${styles({ ...place, 'font-weight': weightOf(item), 'max-inline-size': `${room}px` })}
      ><span aria-hidden="true">${item.text}&#8288;</span
      ><textarea
        aria-label=${this.#t('board.text')}
        rows="1"
        spellcheck="false"
        maxlength=${MAX_DRAWING_TEXT}
        .value=${live(item.text)}
        @input=${(event: Event) => {
          const text = (event.target as HTMLTextAreaElement).value;
          this.#type({ ...item, text });
        }}
      ></textarea
    ></div>`;
  }
}

const near = (a: DrawingPoint, b: DrawingPoint, reach: number): boolean =>
  Math.hypot(a[0] - b[0], a[1] - b[1]) <= reach;

function toggled(set: ReadonlySet<DrawingItem>, item: DrawingItem): ReadonlySet<DrawingItem> {
  return set.has(item) ? new Set([...set].filter((one) => one !== item)) : new Set([...set, item]);
}
