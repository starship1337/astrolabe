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
 * - What is being typed counts as drawn from its first letter, so nothing waits for a last press to be kept.
 *
 * Loaded on first use (a dynamic import in the element that shows a board): never in a player's first load.
 */
import {
  type Direction,
  DRAWING_SLOT_KIND,
  directionOf,
  fitsAnswer,
  icuFormatter,
  type MessageParams,
  type Paper,
} from '@astl/core';
import {
  DRAWING_COLORS,
  DRAWING_SQUARE,
  type DrawingBox,
  type DrawingColor,
  type DrawingFormula,
  type DrawingItem,
  type DrawingPoint,
  drawItem,
  drawingBox,
  drawingFont,
  drawingPictureBox,
  MAX_DRAWING_FORMULA,
  MAX_DRAWING_TEXT,
  readDrawing,
  writeDrawing,
} from '@astl/core/drawing';
import type { FormulaNotation, MathNode } from '@astl/core/formula';
import { MATHML_NAMESPACE } from '@astl/core/mathml';
import {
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
import { announce } from '../a11y.js';
import { DRAG_THRESHOLD } from '../interaction/pick-and-place.js';
import { styles } from '../interaction/styles.js';
import en from '../messages/board/en.json' with { type: 'json' };
import pl from '../messages/board/pl.json' with { type: 'json' };
import type { FormulaField } from '../player/formula-field.js';
import { measured, type Written, weightOf } from './ruler.js';
import {
  boxAround,
  boxBetween,
  evenCorner,
  gripsOf,
  itemAt,
  itemsIn,
  keepOn,
  meets,
  moveItem,
  onSheet,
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
import { type Button, type RowPart, Toolbars } from './toolbar.js';

export { boardStyles } from './styles.js';

const G = DRAWING_SQUARE;

/** Under this width of its place, in px, the board is a picture and a button; under the next its shapes share one. */
const CARD = 560;
const TIGHT = 660;
/** A window narrower than this many rem has the tools at its bottom, where a thumb reaches them. */
const PHONE = 45;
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
type Drawn = 'pen' | Shape | 'text' | 'formula';
type Tool = 'select' | 'eraser' | Drawn;
/** In groups, as the bar shows them. */
const GROUPS: readonly (readonly Tool[])[] = [['select'], ['pen', 'eraser'], SHAPES, ['text', 'formula']];

/** What an author can give a board: the pen with lines and shapes, texts, formulas. */
export type BoardTools = 'draw' | 'text' | 'formula';

const FLAGS = ['thick', 'large', 'bold', 'dashed'] as const;
type Flag = (typeof FLAGS)[number];

/** What new items get: the look last chosen. */
interface Look extends Readonly<Record<Flag, boolean>> {
  readonly color: DrawingColor;
  readonly notation: FormulaNotation;
}

/** Which of the look's flags an item has. */
const FLAGS_OF: Readonly<Record<Drawn, readonly Flag[]>> = {
  pen: ['thick'],
  line: ['thick', 'dashed'],
  arrow: ['thick', 'dashed'],
  rect: ['thick', 'dashed'],
  ellipse: ['thick', 'dashed'],
  text: ['large', 'bold'],
  formula: ['large'],
};

/** A text or a formula being typed: it is not among the items, but in every value reported. */
interface Typing {
  readonly item: Written;
  /** The item as it is drawn and reported: with its size, a text with a line for each it wraps into. */
  readonly drawn: Written;
  /** Where the sheet ends for it: it moves left before it would go past there. */
  readonly edge: number;
  /** How wide a text gets before it wraps; a formula never does. */
  readonly room: number;
  /** A formula as typed. */
  readonly source: string;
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
export interface BoardOptions {
  /** Reports the drawing after a change: its value, `''` for an empty board. */
  report(value: string): void;
  announce(text: string): void;
  /** A message of the element's namespace in the UI language, or the key for one it has not. */
  t(key: string, params?: MessageParams): string;
  readonly ui: { readonly lang: string; readonly dir: Direction };
  /** The content's language, of the question and of what is written: numbers are typed in formulas as it writes them. */
  readonly lang: string;
  /** The whole window closed. */
  closed?(): void;
}

/** What a render of the board takes from its element. */
export interface BoardView {
  readonly value: string;
  /**
   * What the board is for, and named by: a question (its content, with an element of that id in it), over the board on
   * the page and in a strip under the tools in the whole window; or a name, which only the window shows, in its bar.
   */
  readonly task: string | { readonly id: string; readonly content: unknown };
  readonly paper: Paper;
  /**
   * The height of the sheet on the page, in squares; or `fill`, as high as its place leaves, and what is longer scrolls
   * in it.
   */
  readonly rows: number | 'fill';
  readonly picture: {
    readonly src: string;
    readonly alt: string;
    readonly width: number | null;
    readonly height: number | null;
  } | null;
  readonly tools: readonly BoardTools[];
  /** Nothing changes any more: the board shows what was drawn. */
  readonly locked: boolean;
}

const OWN_MESSAGES: Readonly<Record<string, Readonly<Record<string, string>>>> = { en, pl };

/** The colours an item is drawn in: properties of the sheet, which follow the theme (styles.ts). */
const INKS: Readonly<Record<DrawingColor, string>> = {
  ink: 'var(--pen-ink)',
  blue: 'var(--pen-blue)',
  red: 'var(--pen-red)',
  green: 'var(--pen-green)',
};

/** An abstract node as an element: SVG, and MathML from a `math` on. No `style` attributes, so a strict CSP draws it. */
function build(node: MathNode, space = 'http://www.w3.org/2000/svg'): Node {
  if (typeof node === 'string') return document.createTextNode(node);
  const own = node.tag === 'math' ? MATHML_NAMESPACE : space;
  const el = document.createElementNS(own, node.tag);
  for (const [name, value] of Object.entries(node.attrs)) el.setAttribute(name, value);
  el.append(...node.children.map((child) => build(child, own)));
  return el;
}

/** What names the board to assistive tech: the element its question has under an id, or a name of its own. */
const nameOf = (task: BoardView['task']): { readonly id?: string; readonly label?: string } =>
  typeof task === 'string' ? { label: task } : { id: task.id };

const isWritten = (item: DrawingItem | null): item is Written =>
  item?.type === 'text' || item?.type === 'formula';
const isBlank = (item: Written): boolean => (item.type === 'text' ? item.text : item.latex).trim() === '';
const isShape = (tool: Tool): tool is Shape => (SHAPES as readonly Tool[]).includes(tool);

const NONE: ReadonlySet<DrawingItem> = new Set();
/** What is being typed, a text or a formula, where it goes on the sheet. */
const TYPED = '.typing, .typed';

/** A command key's shortcut, as the tooltip shows it on this computer and as assistive tech reads it. */
function chord(letter: string, shift = false): { readonly key: string; readonly shortcut: string } {
  const mac = /mac|iphone|ipad/i.test(navigator.platform);
  return {
    key: mac ? `${shift ? '⇧' : ''}⌘${letter}` : `Ctrl+${shift ? 'Shift+' : ''}${letter}`,
    shortcut: `${mac ? 'Meta' : 'Control'}+${shift ? 'Shift+' : ''}${letter}`,
  };
}

export class Board implements ReactiveController {
  readonly #host: LitElement;
  readonly #options: BoardOptions;
  readonly #tip: Tip;
  readonly #rows: Toolbars;
  #view: BoardView | null = null;

  // The drawing: its value as last reported or given, its items, what can be undone and done again.
  #value = '';
  #items: readonly DrawingItem[] = [];
  #undo: readonly (readonly DrawingItem[])[] = [];
  #redo: readonly (readonly DrawingItem[])[] = [];
  /** The last change did not fit into an answer. */
  #full = false;
  /** Every item's drawing, for as long as the item is there: a node stands in one place, and an item never changes. */
  readonly #nodes = new WeakMap<DrawingItem, Node>();

  // The work at hand.
  #tool: Tool = 'pen';
  #shape: Shape = 'line';
  #unfolded = false;
  #look: Look = {
    color: 'ink',
    notation: 'maths',
    thick: false,
    large: false,
    bold: false,
    dashed: false,
  };
  #picked: ReadonlySet<DrawingItem> = NONE;
  #typing: Typing | null = null;
  #field: FormulaField | null = null;
  #loading: Promise<void> | null = null;
  #gesture: Gesture | null = null;
  #trace: Trace = {};
  /** The keyboard's cursor, and the point a line or a shape was begun at with it. */
  #cursor: DrawingPoint | null = null;
  #from: DrawingPoint | null = null;
  /** The items as the arrow keys last moved them: the next press goes on with the same step. */
  #nudged: readonly DrawingItem[] | null = null;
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
  #whole = false;
  /** The height the board had on the page, kept while it is in the window. */
  #rest = 0;
  #task = true;
  #zoom = 1;
  /** The part of the window a keyboard on the screen leaves, and the point that stays where it is through a zoom. */
  #visible: { readonly top: number; readonly height: number } | null = null;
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
  /** A pointer is down on the page; the focus left the board while something was typed on it. */
  #held = false;
  #left = false;

  constructor(host: LitElement, options: BoardOptions) {
    this.#host = host;
    this.#options = options;
    this.#tip = new Tip(host.renderRoot as ShadowRoot);
    this.#rows = new Toolbars(host);
    host.addController(this);
  }

  // ------------------------------------------------------------------------------------------------- life

  hostConnected(): void {
    this.#tip.start();
    this.#watched = null;
    this.#listening = new AbortController();
    const options = { capture: true, signal: this.#listening.signal };
    const release = (): void => {
      this.#held = false;
      if (this.#left) this.#leave();
    };
    document.addEventListener('pointerdown', () => (this.#held = true), options);
    document.addEventListener('pointerup', release, options);
    document.addEventListener('pointercancel', release, options);
    window.visualViewport?.addEventListener('resize', this.#fit, options);
    window.visualViewport?.addEventListener('scroll', this.#fit, options);
    this.#wake();
  }

  hostDisconnected(): void {
    this.#listening?.abort();
    this.#tip.stop();
    this.#observer.disconnect();
    cancelAnimationFrame(this.#frame);
    this.#settle();
    if (!this.#whole) return;
    this.#whole = false;
    this.#options.closed?.();
  }

  hostUpdate(): void {
    this.#focused = this.#root.activeElement?.closest('.board') != null;
  }

  hostUpdated(): void {
    const root = this.#root;
    const dialog = this.#find<HTMLDialogElement>('.window');
    if (dialog?.isConnected && !dialog.open) dialog.showModal();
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
      view.scrollLeft = at[0] * scale - (client[0] - box.left) / this.#scale;
      view.scrollTop = at[1] * scale - (client[1] - box.top) / this.#scale;
      this.#hold = null;
    }
    // Whatever had the focus may be gone (a text put on the board, a button of what was picked): the sheet has it then.
    if (this.#focused && root.activeElement === null) this.#focus ??= '.sheet';
    if (this.#focus !== null) {
      const target = this.#find(this.#focus);
      if (target !== null) {
        this.#focus = null;
        target.focus({ preventScroll: true });
        if (target instanceof HTMLTextAreaElement || target instanceof HTMLInputElement)
          target.setSelectionRange(target.value.length, target.value.length);
      }
    }
    if (this.#reveal !== null) {
      const target = this.#find(this.#reveal);
      if (target !== null) {
        this.#reveal = null;
        // Over the dock, which covers the lower part of the page's window.
        const dock = this.#framed ? 0 : (this.#find('.dock')?.offsetHeight ?? 0);
        target.style.setProperty(
          'scroll-margin-block',
          `calc(var(--astl-sticky-top, 0px) + var(--astl-target-min) + 26px) ${dock + 16}px`,
        );
        target.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      }
    }
  }

  /** Whether the board is in the whole window. */
  get whole(): boolean {
    return this.#whole;
  }

  /** Opens the whole window, the focus on the sheet. */
  open(): void {
    if (!this.#whole) this.#expand();
  }

  /** Closes the whole window; what is being typed goes on the board, there and in its place. */
  close(): void {
    if (this.#whole) {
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

  /** The formula field, while its module loads: what an element's `updateComplete` waits for. */
  get loading(): Promise<void> | null {
    return this.#field === null ? this.#loading : null;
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

  #t(key: string, params?: MessageParams): string {
    const hosts = this.#options.t(key, params);
    if (hosts !== key) return hosts;
    const { lang } = this.#options.ui;
    const message = (OWN_MESSAGES[lang.split('-')[0]?.toLowerCase() ?? ''] ?? en)[key as keyof typeof en];
    return message === undefined ? key : icuFormatter.format(message, params ?? {}, lang);
  }

  /** Says a message: in the whole window through its own live region, as nothing outside it is read then. */
  #say(key: string, params?: MessageParams): void {
    const text = this.#t(key, params);
    const region = this.#find('.window[open] > .live');
    if (region === null) this.#options.announce(text);
    else announce(region, text);
  }

  /** Reads how large the board's place is; a hidden one (another page) keeps what it had. */
  #measure(): void {
    // The whole window has a size whatever the place has.
    const place = this.#find('.mark')?.clientWidth || (this.#whole ? this.#place : 0);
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
    this.#full = !fitsAnswer(value, DRAWING_SLOT_KIND);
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
    this.#items = items;
    this.#picked = NONE;
    this.#report(items);
    this.#say(back ? 'board.said.undone' : 'board.said.redone');
  }

  #remove(): void {
    if (this.#picked.size === 0 || !this.#put(this.#items.filter((item) => !this.#picked.has(item)))) return;
    this.#picked = NONE;
    this.#say('board.said.deleted');
  }

  /** The items picked once more, a square down and to the right. */
  #copy(): void {
    const picked = this.#items.filter((item) => this.#picked.has(item));
    const around = boxAround(picked);
    if (around === null) return;
    const [dx, dy] = keepOn(around, G, G, this.#sheet.width);
    const copies = picked.map((item) => moveItem(item, dx, dy));
    if (!this.#put([...this.#items, ...copies])) return;
    this.#picked = new Set(copies);
    this.#say('board.said.copied');
  }

  /** The look of what is typed or picked, and of what is drawn next. */
  #restyle(change: Partial<Look>): void {
    this.#look = { ...this.#look, ...change };
    const dress = <I extends DrawingItem>(item: I): I =>
      Object.keys(change).every((name) => name === 'color' || FLAGS_OF[item.type].includes(name as Flag))
        ? { ...item, ...change }
        : item;
    if (this.#typing !== null) this.#type(dress(this.#typing.item), this.#typing.source);
    else if (this.#picked.size > 0)
      this.#change((item) => {
        const dressed = dress(item);
        return isWritten(dressed) ? this.#measured(dressed, this.#edge(dressed)) : dressed;
      });
    this.#wake();
  }

  /** A new item of a tool, in the look in hand: a line from `a` to `b`, a shape between them, a text at `a`. */
  #fresh(tool: Drawn, a: DrawingPoint, b: DrawingPoint = a): DrawingItem {
    const { color, notation, thick, large, bold, dashed } = this.#look;
    switch (tool) {
      case 'pen':
        return { type: 'pen', points: [a], color, thick };
      case 'line':
      case 'arrow':
        return { type: tool, from: a, to: b, color, thick, dashed };
      case 'rect':
      case 'ellipse': {
        const { x, y, width, height } = boxBetween(a, b);
        return { type: tool, at: [x, y], size: [width, height], color, thick, dashed };
      }
      case 'text':
        return { type: 'text', at: a, text: '', color, large, bold };
      case 'formula':
        return { type: 'formula', at: a, latex: '', notation, color, large };
    }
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
    if (this.#whole) return sheetInWindow(this.#size, this.#zoom, items, this.#picture);
    const rows = this.#view?.rows ?? 0;
    if (rows === 'fill') return sheetInPlace(this.#size, items, this.#picture);
    return sheetOnPage(this.#size[0], this.#card ? CARD_ROWS : rows, items, this.#picture);
  }

  /** The sheet scrolls in a frame of its own: the whole window, or a place the board fills. */
  get #framed(): boolean {
    return this.#whole || this.#view?.rows === 'fill';
  }

  /** No room to draw in on the page. */
  get #card(): boolean {
    return !this.#framed && this.#place < CARD;
  }

  get #phone(): boolean {
    if (!this.#whole) return false;
    const rem = Number.parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
    return this.#windowSize[0] < PHONE * rem;
  }

  /**
   * How many times the page enlarges the element (`zoom`, as a host's larger text does). Lengths in its styles, its own
   * sizes and what it scrolls by are that much larger on the screen, which the browser measures the window and the
   * pointer in.
   */
  get #scale(): number {
    return this.#host.currentCSSZoom || 1;
  }

  /** The width and the height of the window in the element's px. */
  get #windowSize(): DrawingPoint {
    return [window.innerWidth / this.#scale, window.innerHeight / this.#scale];
  }

  #has(tool: Tool): boolean {
    if (tool === 'select' || tool === 'eraser') return true;
    const tools = this.#view?.tools ?? [];
    return tools.includes(tool === 'text' || tool === 'formula' ? tool : 'draw');
  }

  #point(event: { readonly clientX: number; readonly clientY: number }): DrawingPoint {
    const box = (this.#find('.sheet') as HTMLElement).getBoundingClientRect();
    const unit = box.width / this.#sheet.width;
    return [(event.clientX - box.left) / unit, (event.clientY - box.top) / unit];
  }

  /** The point on the sheet, as large as it has grown by now, nearest to the pointer. */
  #pointOn(event: PointerEvent): DrawingPoint {
    const { width, height } = this.#sheet;
    return onSheet(this.#point(event), width, height);
  }

  /** Whether points keep to the squares: on any paper that has them, unless Alt lets go. */
  #squares(event: PointerEvent): boolean {
    return this.#view?.paper !== 'plain' && !event.altKey;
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
    if (this.#typing !== null) {
      this.#done();
      return;
    }
    sheet.focus({ preventScroll: true });
    sheet.setPointerCapture(event.pointerId);
    this.#drop();
    this.#cursor = null;
    this.#unfolded = false;
    this.#gesture = { pointer: event.pointerId, ...this.#start(event) };
    this.#wake();
  };

  #onMove = (event: PointerEvent): void => {
    if (this.#touches.has(event.pointerId))
      this.#touches.set(event.pointerId, [event.clientX, event.clientY]);
    if (this.#pinch !== null && this.#touches.size === 2) {
      const { distance, middle } = this.#fingers();
      const zoom = this.#whole ? (this.#pinch.zoom * distance) / this.#pinch.distance : this.#zoom;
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

  #start(event: PointerEvent): Moves {
    const at = this.#point(event);
    const reach = (event.pointerType === 'touch' ? REACH.touch : REACH.mouse) / this.#sheet.scale;
    const tool = this.#tool;
    if (this.#view?.locked) return this.#pan(event);
    if (tool === 'pen') return this.#stroke(at);
    if (tool === 'eraser') return this.#rub(at, reach);
    if (tool === 'select') return this.#pick(event, at, reach);
    if (isShape(tool)) return this.#line(tool, event);
    return {
      // At the end of the press: before it, the keyboard on a phone's screen would come up under the finger.
      end: () => {
        const under = itemAt(this.#items, at, reach);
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
        const met = this.#items.filter((item) => !gone.has(item) && meets(item, p, reach) === 'line');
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

  #line(tool: Shape, start: PointerEvent): Moves {
    const first = this.#pointOn(start);
    const from = this.#squares(start) ? snap(first) : first;
    let draft: DrawingItem | null = null;
    return {
      move: (event) => {
        draft = this.#fresh(tool, from, this.#end(event, tool, from));
        this.#show({ draft, ...this.#sizeOf(draft, event) });
      },
      // A press with no way made is no line, and a shape with no width or no height no shape.
      end: () => {
        if (draft !== null && !this.#empty(draft)) this.#add(draft);
      },
    };
  }

  #empty(item: DrawingItem): boolean {
    const { width, height } = drawingBox(item);
    return item.type === 'line' || item.type === 'arrow' ? width + height === 0 : width * height === 0;
  }

  /** Where a line or a shape from `from` ends: on the squares, and with Shift straight or as wide as high. */
  #end(event: PointerEvent, tool: Drawn, from: DrawingPoint): DrawingPoint {
    const p = this.#pointOn(event);
    const squares = this.#squares(event);
    if (event.shiftKey)
      return (tool === 'line' || tool === 'arrow' ? straightEnd : evenCorner)(from, p, squares);
    return squares ? snap(p) : p;
  }

  /** How long a line is, or how wide and high a shape: said at the pointer while it is drawn. */
  #sizeOf(item: DrawingItem, event: PointerEvent): Pick<Trace, 'size'> {
    const box = drawingBox(item);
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
    const grip = only === undefined ? -1 : gripsOf(only).findIndex((p) => near(p, at, 1.5 * reach));
    if (only !== undefined && grip >= 0) return this.#stretch(only, grip);
    const under = itemAt(this.#items, at, reach);
    if (twice && (isWritten(under) || (under === null && this.#has('text'))))
      return {
        end: () =>
          isWritten(under) ? this.#open(under) : this.#write('text', [at[0], Math.max(4, at[1] - 14)]),
      };
    if (under === null) return this.#frameFrom(at, start.shiftKey);
    if (start.shiftKey) this.#picked = toggled(this.#picked, under);
    else if (!this.#picked.has(under)) this.#picked = new Set([under]);
    const around = boxAround([...this.#picked]);
    if (around === null) return {};
    let shift: DrawingPoint | null = null;
    return {
      move: (event) => {
        const [x, y] = this.#point(event);
        const { width, scale } = this.#sheet;
        // A press that slips a little stays a press.
        if (shift === null && Math.hypot(x - at[0], y - at[1]) * scale < DRAG_THRESHOLD) return;
        const by: DrawingPoint = [x - at[0], y - at[1]];
        const [dx, dy] = this.#squares(event) ? snap(by) : by;
        shift = keepOn(around, dx, dy, width);
        this.#show({ shift });
      },
      end: () => {
        const [dx, dy] = shift ?? [0, 0];
        if (dx !== 0 || dy !== 0) this.#change((item) => moveItem(item, dx, dy));
      },
    };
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
    const grips = gripsOf(item);
    const from = grips[grips.length - 1 - grip] as DrawingPoint;
    let draft: DrawingItem | null = null;
    return {
      move: (event) => {
        draft = stretchItem(item, grip, this.#end(event, item.type, from));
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
        const scale = this.#scale;
        this.#find('.view')?.scrollBy((last[0] - event.clientX) / scale, (last[1] - event.clientY) / scale);
        last = [event.clientX, event.clientY];
      },
    };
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
    this.#typing = { item, drawn: item, edge, room, index, before, source: '' };
    this.#focus = item.type === 'text' ? '.typing > textarea' : '.formula-input';
    this.#reveal = TYPED;
    if (item.type === 'formula') this.#fill(item);
    this.#wake();
  }

  /** The formula field with a formula to type or to go on with; its module loads with the first one. */
  #fill(item: DrawingFormula): void {
    const field = this.#field;
    if (field === null) {
      this.#load();
      return;
    }
    // Not reported: the field takes another formula, and nobody has typed yet.
    const typing = this.#typing;
    this.#typing = null;
    field.setText('');
    field.notation = item.notation ?? 'maths';
    field.restore(item.latex);
    this.#typing = typing === null ? null : { ...typing, source: field.text };
  }

  #load(): void {
    this.#loading ??= import('../player/formula-field.js').then(
      ({ FormulaField, formulaFieldStyles }) => {
        const root = this.#root;
        const sheets = formulaFieldStyles.map((sheet) => sheet.styleSheet).filter((s) => s !== undefined);
        root.adoptedStyleSheets = [...root.adoptedStyleSheets, ...sheets];
        const host = this.#host;
        const options = this.#options;
        const decimal = new Intl.NumberFormat(options.lang || 'en').formatToParts(1.5)[1]?.value;
        this.#field = new FormulaField(
          {
            renderRoot: root,
            addController: (controller) => host.addController(controller),
            requestUpdate: () => host.requestUpdate(),
            report: (latex, source) => {
              const item = this.#typing?.item;
              const notation = this.#field?.notation ?? 'maths';
              if (item?.type === 'formula') this.#type({ ...item, latex, notation }, source);
            },
            t: (key, params) => options.t(key, params),
            get ui() {
              return options.ui;
            },
          },
          'maths',
          decimal === ',',
          { inline: true },
        );
        const item = this.#typing?.item;
        if (item?.type === 'formula') this.#fill(item);
        this.#wake();
      },
      () => {
        // A chunk that failed (offline, a new deployment) may load with the next formula.
        this.#loading = null;
      },
    );
  }

  /** What is typed now, unless it is longer than an answer or a formula may be: then it stays as it was. */
  #type(item: Written, source: string): void {
    const typing = this.#typing;
    if (typing === null) return;
    const next = { ...typing, item, source, drawn: this.#measured(item, typing.edge, typing.room) };
    const fits = item.type === 'text' || item.latex.length <= MAX_DRAWING_FORMULA;
    if (fits && this.#report(this.#all(next))) this.#typing = next;
    else if (item.type === 'formula') this.#field?.setText(typing.source);
    this.#wake();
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

  /** The end of typing: the next press picks and moves. */
  #done(): void {
    this.#commit();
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
    if (this.#typing !== null && target.closest('.bar, .pill, .dock') && !target.matches('input, textarea'))
      event.preventDefault();
  };

  /** Once nobody types: the press that took the focus is over, or the board would grow shorter under the pointer. */
  #onFocusOut = (): void => {
    if (this.#typing === null) return;
    this.#left = true;
    if (!this.#held) this.#leave();
  };

  #leave(): void {
    this.#left = false;
    // After the click that ends the press.
    setTimeout(() => {
      const inside = this.#root.activeElement?.closest('.board') != null;
      if (this.#typing !== null && !inside && document.hasFocus()) this.#commit();
    });
  }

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
      // Nothing to let go of: in the whole window the same key closes it (the dialog's own).
      if (this.#picked.size === 0 && this.#from === null && this.#gesture === null && !this.#unfolded)
        return false;
      this.#picked = NONE;
      this.#unfolded = false;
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
        this.#set();
        return true;
      }
    }
    const tool = GROUPS.flat().find(
      (one) => this.#has(one) && this.#t(`board.key.${one}`).toLowerCase() === key,
    );
    if (tool === undefined) return false;
    this.#choose(tool);
    this.#focus = '.sheet';
    this.#say(`board.tool.${tool}`);
    return true;
  }

  /** What the keyboard draws with the tool in hand: the pen goes in lines, from point to point. */
  get #keyTool(): Tool {
    return this.#tool === 'pen' ? 'line' : this.#tool;
  }

  /** An arrow key: moves what is picked, else the cursor, with the end of what is being drawn. */
  #go(dx: number, dy: number): void {
    const { width, height } = this.#sheet;
    const around = boxAround([...this.#picked]);
    if (around !== null) {
      const [x, y] = keepOn(around, dx, dy, width);
      const [items, undo] = [this.#items, this.#undo];
      this.#change((item) => moveItem(item, x, y));
      // Presses in a row are one move, undone as one.
      if (this.#nudged === items) this.#undo = undo;
      this.#nudged = this.#items;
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
    if (this.#from !== null) this.#show({ draft: this.#fresh(this.#keyTool as Drawn, this.#from, cursor) });
    this.#say('board.said.at', { x: cursor[0] / G, y: cursor[1] / G });
    this.#wake();
  }

  /** Space or Enter: opens a text or a formula that is picked, else does the tool's work at the cursor. */
  #set(): void {
    const tool = this.#keyTool;
    const [only] = this.#picked.size === 1 ? this.#picked : [];
    const at = this.#cursor;
    if (only !== undefined && isWritten(only)) this.#open(only);
    else if (at === null) this.#go(0, 0);
    else if (tool === 'text' || tool === 'formula') this.#write(tool, at);
    else if (isShape(tool)) this.#setPoint(tool, at);
    else {
      const under = itemAt(this.#items, at, REACH.cursor);
      this.#picked = under === null ? NONE : new Set([under]);
      if (tool === 'eraser' && under !== null) this.#remove();
      else this.#say('board.said.picked', { count: this.#picked.size });
      this.#wake();
    }
  }

  /** The first point of a line or a shape, or the last one; a line goes on from there. */
  #setPoint(tool: Shape, at: DrawingPoint): void {
    const from = this.#from;
    const draft = from === null ? null : this.#fresh(tool, from, at);
    const drawn = draft !== null && !this.#empty(draft) && this.#add(draft);
    this.#from = from === null || (drawn && tool === 'line') ? at : null;
    this.#show({});
    if (from === null) this.#say('board.said.from');
    else if (drawn) this.#say('board.said.added', { what: this.#t(`board.what.${tool}`) });
  }

  // ------------------------------------------------------------------------------------------------- the whole window

  #expand(): void {
    this.#settle();
    // A place the board fills has a height of its own.
    this.#rest = this.#framed ? 0 : this.#host.offsetHeight;
    this.#whole = true;
    this.#size = this.#windowSize;
    this.#fit();
    // On a phone all of the drawing's width shows, as long as it can still be read.
    const box = boxAround(this.#items);
    const width = box === null ? 0 : box.x + box.width + G;
    this.#zoom = this.#phone ? Math.min(1, Math.max(0.5, this.#size[0] / (width + 1))) : 1;
    this.#focus = '.sheet';
  }

  #shrink(): void {
    this.#settle();
    this.#touches.clear();
    this.#whole = false;
    this.#unfolded = false;
    this.#focus = '[data-row="window"] .tool';
    this.#options.closed?.();
  }

  /** The whole window less a keyboard on the screen, which covers its lower part. */
  #fit = (): void => {
    if (!this.#whole) return;
    const { scale, offsetTop, height } = window.visualViewport ?? { scale: 0, offsetTop: 0, height: 0 };
    // A page the browser itself has zoomed shows a part of the window at a time.
    this.#visible = Math.abs(scale - 1) < 0.01 ? { top: offsetTop, height } : null;
    // The keyboard comes up over what is about to be typed.
    if (this.#typing !== null) this.#reveal = TYPED;
    this.#wake();
  };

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
    if (!this.#whole) return;
    const view = event.currentTarget as HTMLElement;
    if (event.ctrlKey) this.#zoomTo(this.#zoom * Math.exp(-event.deltaY / 200), this.#point(event), event);
    else if (view.scrollHeight > view.clientHeight || view.scrollWidth > view.clientWidth) return;
    event.preventDefault();
  };

  // ------------------------------------------------------------------------------------------------- the buttons

  #choose(tool: Tool): void {
    this.#commit();
    this.#drop();
    this.#tool = tool;
    this.#unfolded = false;
    if (isShape(tool)) this.#shape = tool;
    if (tool !== 'select') this.#picked = NONE;
    if (tool === 'formula') this.#load();
  }

  #toolButton(tool: Tool): Button {
    const key = this.#t(`board.key.${tool}`);
    return {
      label: this.#t(`board.tool.${tool}`),
      icon: tool,
      key,
      shortcut: key,
      pressed: this.#tool === tool,
      press: () => this.#choose(tool),
    };
  }

  /** The tools; with little room the shapes are under one button, which shows the one last used. */
  #tools(tight: boolean): readonly RowPart[] {
    const inHand = isShape(this.#tool);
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
      const folds = tight && group === SHAPES && given.length > 0;
      return folds ? [shapes] : given.map((tool) => this.#toolButton(tool));
    })
      .filter((group) => group.length > 0)
      .flatMap((group, i): readonly RowPart[] => (i === 0 || tight ? group : ['rule', ...group]));
  }

  #history(): readonly Button[] {
    const typing = this.#typing !== null;
    return [
      {
        label: this.#t('board.undo'),
        icon: 'undo',
        ...chord('Z'),
        off: this.#undo.length === 0 && !typing,
        press: () => this.#step(true),
      },
      {
        label: this.#t('board.redo'),
        icon: 'redo',
        ...chord('Z', true),
        off: this.#redo.length === 0 || typing,
        press: () => this.#step(false),
      },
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
        : picked.length > 0 || tool === 'select' || tool === 'eraser'
          ? picked
          : [this.#fresh(tool, [0, 0])];
    if (of.length === 0) return nothing;
    const buttons: RowPart[] = [];
    if (typing?.type === 'formula' && this.#phone) buttons.push(...this.#notations(typing), 'rule');
    for (const color of DRAWING_COLORS)
      buttons.push({
        label: this.#t(`board.color.${color}`),
        glyph: html``,
        look: 'color',
        ink: color,
        pressed: of.every((item) => (item.color ?? 'ink') === color),
        press: () => this.#restyle({ color }),
      });
    buttons.push('rule');
    for (const flag of FLAGS) {
      const able = of.filter((item) => FLAGS_OF[item.type].includes(flag));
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
        'rule',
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

  #notations(item: DrawingFormula): readonly Button[] {
    return (['maths', 'chemistry'] as const).map((notation) => ({
      label: this.#t(`board.notation.${notation}`),
      glyph: notation === 'maths' ? html`x<sup>2</sup>` : html`H<sub>2</sub>O`,
      look: 'notation',
      pressed: (item.notation ?? 'maths') === notation,
      press: () => {
        this.#look = { ...this.#look, notation };
        if (this.#field !== null) this.#field.notation = notation;
        this.#focus = '.formula-input';
        this.#wake();
      },
    }));
  }

  // ------------------------------------------------------------------------------------------------- the view

  /** Everything of the element: the question and the board under it, or both in the whole window. */
  render(view: BoardView): TemplateResult {
    this.#take(view);
    if (this.#place === 0) {
      // Not laid out yet (a player shows its content once it is ready): as wide as a player's card leaves in this window,
      // so that little moves when it is.
      this.#place = this.#host.clientWidth || Math.min(this.#windowSize[0] - 64, 692);
      if (!this.#whole) this.#size = [this.#place, 0];
    }
    const { task } = view;
    if (!this.#whole)
      return html`<div class="mark"></div>${typeof task === 'string' ? nothing : task.content}${
        this.#card ? this.#picturesque() : this.#board()
      }`;
    const { id, label } = nameOf(task);
    const { top, height } = this.#visible ?? {};
    const px = (length: number): string => `${length / this.#scale}px`;
    return html`<div class="mark"></div>
      <div ${styles({ 'block-size': `${this.#rest}px` })}></div>
      <dialog
        class="window"
        aria-labelledby=${id ?? nothing}
        aria-label=${label ?? nothing}
        ${styles(top === undefined || height === undefined ? {} : { '--window-top': px(top), '--window-height': px(height) })}
        @cancel=${(event: Event) => {
          event.preventDefault();
          this.#shrink();
        }}
        @close=${() => {
          if (this.#whole) this.#shrink();
        }}
        >${this.#board()}<div class="live astl-vh" aria-live="polite" lang=${this.#options.ui.lang}></div
      ></dialog>`;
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
      this.#whole = false;
    }
    if (view.picture?.src !== this.#view?.picture?.src) this.#natural = null;
    this.#view = view;
    if (!this.#has(this.#tool))
      this.#tool = GROUPS.flat().find((tool) => tool in FLAGS_OF && this.#has(tool)) ?? 'select';
  }

  #board(): TemplateResult {
    const view = this.#view as BoardView;
    const whole = this.#whole;
    const phone = this.#phone;
    const { locked, task } = view;
    const typing = this.#typing?.item;
    const tight = this.#place < TIGHT && !whole;
    const tools = this.#t('board.tools');
    const history = this.#history();
    const { frame } = this.#trace;
    const { ui, lang } = this.#options;
    return html`<div
      class=${!whole && this.#framed ? 'board fill' : 'board'}
      part="board"
      lang=${ui.lang}
      dir=${ui.dir}
      data-own-keys
      ?data-busy=${this.#gesture !== null && frame === undefined && !locked}
      @keydown=${this.#onKey}
      @mousedown=${this.#onMouseDown}
      @focusout=${this.#onFocusOut}
    >
      ${
        whole
          ? html`${this.#rows.render('tools', tools, 'bar top', [
              typeof task === 'string'
                ? { name: task }
                : {
                    label: this.#t(`board.task.${this.#task ? 'hide' : 'show'}`),
                    words: this.#t(phone ? 'board.task' : `board.task.${this.#task ? 'hide' : 'show'}`),
                    icon: 'task',
                    look: 'words',
                    expanded: this.#task,
                    press: () => {
                      this.#task = !this.#task;
                      this.#wake();
                    },
                  },
              'push',
              ...(locked || phone ? [] : [...this.#tools(false), 'push' as const]),
              ...(locked ? [] : history),
              {
                label: this.#t('board.done'),
                words: this.#t('board.done'),
                look: 'words done',
                press: () => this.#shrink(),
              },
            ])}
            ${
              typeof task === 'string'
                ? nothing
                : html`<div
                    class="strip"
                    lang=${lang || nothing}
                    dir=${directionOf(lang)}
                    ?hidden=${!this.#task || (phone && typing !== undefined)}
                    >${task.content}</div
                  >`
            }`
          : locked
            ? nothing
            : html`${this.#rows.render('tools', tools, 'bar', [...this.#tools(tight), 'push', ...history])}`
      }
      ${!whole && tight && this.#unfolded ? html`<div class="under">${this.#shapes()}</div>` : nothing}
      <div class="view" @wheel=${this.#onWheel}>${this.#paper(!locked)}</div>
      <div class="corners"
        ><div
          >${this.#full ? html`<p class="notice">${this.#t('board.full')}</p>` : nothing}${
            locked ? nothing : phone && this.#unfolded ? this.#shapes() : this.#looks()
          }${whole ? (phone ? nothing : this.#zooms()) : this.#way()}</div
        ></div
      >
      ${this.#dock()}
      ${phone && !locked && typing?.type !== 'formula' ? this.#rows.render('phone', tools, 'bar bottom', this.#tools(true)) : nothing}
    </div>`;
  }

  #shapes(): TemplateResult {
    const shapes = SHAPES.map((tool) => this.#toolButton(tool));
    return this.#rows.render('shapes', this.#t('board.shapes'), 'pill shapes', shapes);
  }

  #way(): TemplateResult {
    const label = this.#t('board.window');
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
    const words = this.#t(locked ? 'board.window' : empty ? 'board.open' : 'board.goOn');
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
    const { draft, size } = this.#trace;
    const tool = this.#tool;
    const pans = locked && this.#whole;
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
        data-tool=${works ? tool : pans ? 'pan' : nothing}
        ${styles({
          'block-size': px(height),
          '--square': px(G),
          ...(this.#whole ? { 'inline-size': px(width) } : {}),
        })}
        @pointerdown=${works || pans ? this.#onDown : null}
        @pointermove=${this.#onMove}
        @pointerup=${this.#onUp}
        @pointercancel=${this.#onCancel}
        @pointerleave=${this.#onLeave}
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
          ${this.#scene()}${draft === undefined ? nothing : this.#node(draft)}${works ? this.#marks(scale) : nothing}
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
        >${this.#t('board.is', { count: this.#all().length })}${
          works ? ` ${this.#t('board.help', { tool: this.#t(`board.tool.${tool}`) })}` : nothing
        }</p
      >`;
  }

  /** What an empty sheet says: on the page what it is for, at work that it grows. Each line has a patch of its own. */
  #hint(works: boolean): TemplateResult {
    const all = works && this.#view?.tools.length === 3;
    return html`<div class="hint" aria-hidden="true" lang=${this.#options.ui.lang}
      ><strong><span>${this.#t(all ? 'board.hint' : 'board.hint.any')}</span></strong>${
        works ? html`<div><span>${this.#t('board.hint.grows')}</span></div>` : nothing
      }</div
    >`;
  }

  #node(item: DrawingItem): Node {
    let node = this.#nodes.get(item);
    if (node === undefined) {
      node = build(drawItem(item, INKS));
      this.#nodes.set(item, node);
    }
    return node;
  }

  /** The items, in the order they were drawn: those being moved, erased or stretched as they will be. */
  #scene(): unknown {
    const { gone, shift, instead } = this.#trace;
    const picked = shift === undefined ? NONE : this.#picked;
    return guard([this.#items, gone, shift, instead, picked], () =>
      repeat(
        this.#items,
        (item) => item,
        (item) =>
          item === instead
            ? nothing
            : svg`<g class=${gone?.has(item) ? 'gone' : nothing} transform=${
                shift !== undefined && picked.has(item) ? `translate(${shift[0]} ${shift[1]})` : nothing
              }>${this.#node(item)}</g>`,
      ),
    );
  }

  /** The frame and the grips of what is picked, the frame that picks, the eraser, the keyboard's cursor. */
  #marks(scale: number): SVGTemplateResult {
    const { draft, instead, shift, frame, eraser } = this.#trace;
    const picked = [...this.#picked].map((item) => (item === instead && draft !== undefined ? draft : item));
    const [only] = picked;
    const line = picked.length === 1 && (only?.type === 'line' || only?.type === 'arrow');
    const around = line ? null : boxAround(picked);
    const cursor = this.#root.activeElement?.matches('.sheet') ? this.#cursor : null;
    const box = ({ x, y, width, height }: DrawingBox, look: string, pad: number): SVGTemplateResult =>
      svg`<rect class=${look} x=${x - pad} y=${y - pad} width=${width + 2 * pad} height=${height + 2 * pad} rx=${pad / 2}></rect>`;
    return svg`<g transform=${shift === undefined ? nothing : `translate(${shift[0]} ${shift[1]})`}
        >${around === null ? nothing : box(around, 'picked', 6)}${
          picked.length === 1 && only !== undefined
            ? gripsOf(only).map(
                ([x, y]) => svg`<circle class="grip" cx=${x} cy=${y} r=${6.5 / scale}></circle>`,
              )
            : nothing
        }</g>${frame === undefined ? nothing : box(frame, 'marquee', 0)}${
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
          this.#type({ ...item, text }, '');
        }}
      ></textarea
    ></div>`;
  }

  /** Where a formula is typed: under the sheet, so that the drawing it is about stays in sight. */
  #dock(): TemplateResult | typeof nothing {
    const item = this.#typing?.item;
    if (item?.type !== 'formula') return nothing;
    const phone = this.#phone;
    return html`<div class="dock" ?data-narrow=${phone}>
      ${
        this.#field === null
          ? html`<div class="gap"></div>`
          : this.#field.render({
              label: this.#t('board.formula'),
              verdict: null,
              disabled: false,
              size: 20,
              lang: this.#options.lang,
              describedBy: [],
              inField: nothing,
              afterField: nothing,
            })
      }
      ${this.#rows.render('formula', this.#t('board.formula'), 'side', [
        ...(phone ? [] : this.#notations(item)),
        {
          label: this.#t('board.next'),
          icon: 'enter',
          key: 'Enter',
          shortcut: 'Enter',
          press: () => this.#next(),
        },
        {
          label: this.#t('board.done'),
          icon: 'done',
          key: 'Esc',
          shortcut: 'Escape',
          press: () => this.#done(),
        },
      ])}
    </div>`;
  }
}

const near = (a: DrawingPoint, b: DrawingPoint, reach: number): boolean =>
  Math.hypot(a[0] - b[0], a[1] - b[1]) <= reach;

function toggled(set: ReadonlySet<DrawingItem>, item: DrawingItem): ReadonlySet<DrawingItem> {
  return set.has(item) ? new Set([...set].filter((one) => one !== item)) : new Set([...set, item]);
}
