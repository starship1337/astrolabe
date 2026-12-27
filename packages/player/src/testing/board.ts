/**
 * A board (`board/board.ts`) in a minimal element, and trusted input on its sheet: a mouse, a stylus and fingers
 * through the Chrome DevTools Protocol, at points in the sheet's own units. Browser-only, test-only.
 */
import type { MessageParams, Paper } from '@astl/core';
import { type DrawingItem, readDrawing, writeDrawing } from '@astl/core/drawing';
import { css, html, LitElement, type PropertyDeclarations, type TemplateResult } from 'lit';
import { vi } from 'vitest';
import { cdp, page, userEvent } from 'vitest/browser';
import { visuallyHidden } from '../a11y.js';
import { Board, type BoardTools, boardStyles } from '../board/board.js';
import { installTokens } from './dom.js';

export interface BoardSetup {
  readonly items?: readonly DrawingItem[];
  readonly value?: string;
  /** The language of the board's words, and of the content when it is another. */
  readonly lang?: string;
  readonly content?: string;
  readonly paper?: Paper;
  readonly rows?: number;
  /** A board that fills a place of this height, in px, and has a name in place of a question. */
  readonly fills?: number;
  /** Without them, all but the axes. */
  readonly tools?: readonly BoardTools[];
  /** Whether a formula draws its graph. */
  readonly graphs?: boolean;
  readonly locked?: boolean;
  readonly picture?: string;
  /** The width of the board's place, in px. */
  readonly width?: number;
  /** In a place that does not show yet. */
  readonly hidden?: boolean;
  readonly dir?: 'ltr' | 'rtl';
}

type Point = readonly [x: number, y: number];
type Held = 'Alt' | 'Shift';

export class BoardHost extends LitElement {
  static override properties: PropertyDeclarations = {
    value: {},
    locked: { type: Boolean },
    setup: { attribute: false },
  };
  static override styles = [
    visuallyHidden,
    ...boardStyles,
    css`
      :host {
        display: block;
      }
      :host([data-fills]) {
        display: flex;
        flex-direction: column;
        block-size: 100%;
      }
      :focus-visible {
        outline: 3px solid var(--astl-focus);
      }
    `,
  ];
  declare value: string;
  declare locked: boolean;
  declare setup: BoardSetup;
  /** Every value reported, and everything announced. */
  readonly reported: string[] = [];
  readonly said: string[] = [];
  /** How many times the whole window closed. */
  closed = 0;
  #board: Board | null = null;

  constructor() {
    super();
    this.value = '';
    this.locked = false;
    this.setup = {};
  }

  protected override async getUpdateComplete(): Promise<boolean> {
    const done = await super.getUpdateComplete();
    await this.#board?.loading;
    return done && super.getUpdateComplete();
  }

  get board(): Board {
    const host = this;
    this.#board ??= new Board(this, {
      report: (value) => {
        this.reported.push(value);
        this.value = value;
      },
      announce: (text) => this.said.push(text),
      t: (key: string, _params?: MessageParams) => key,
      get ui() {
        const { lang = 'pl', dir = 'ltr' } = host.setup;
        return { lang, dir };
      },
      get lang() {
        return host.setup.content ?? this.ui.lang;
      },
      closed: () => this.closed++,
    });
    return this.#board;
  }

  protected override render(): TemplateResult {
    const { paper = 'squares', rows = 20, fills, picture, tools, graphs } = this.setup;
    return this.board.render({
      value: this.value,
      task:
        fills === undefined
          ? { id: 'task', content: html`<p id="task">Narysuj plan ogrodu.</p>` }
          : 'Brudnopis',
      paper,
      rows: fills === undefined ? rows : 'fill',
      picture:
        picture === undefined ? null : { src: picture, alt: 'Plan działki', width: null, height: null },
      tools: tools ?? ['draw', 'text', 'formula'],
      graphs: graphs ?? false,
      locked: this.locked,
    });
  }
}

/** An element with a board: the one here, or a player's scratchpad. */
export type WithBoard = LitElement & { readonly value: string };

/** The board after its render, a measured frame and what that changed. */
export async function settled(host: WithBoard): Promise<void> {
  for (let i = 0; i < 2; i++) {
    await host.updateComplete;
    await new Promise((resolve) => requestAnimationFrame(resolve));
  }
  await host.updateComplete;
}

export async function mountBoard(setup: BoardSetup = {}): Promise<BoardHost> {
  if (customElements.get('x-board') === undefined) customElements.define('x-board', BoardHost);
  installTokens();
  const place = document.createElement('div');
  place.dir = setup.dir ?? 'ltr';
  place.hidden = setup.hidden ?? false;
  place.style.setProperty('inline-size', `${setup.width ?? 900}px`);
  const host = document.createElement('x-board') as BoardHost;
  host.setup = setup;
  if (setup.fills !== undefined) {
    place.style.setProperty('block-size', `${setup.fills}px`);
    host.dataset.fills = '';
  }
  host.value = setup.value ?? writeDrawing(setup.items ?? []);
  host.locked = setup.locked ?? false;
  place.append(host);
  document.body.append(place);
  await settled(host);
  return host;
}

export const find = <E extends Element = HTMLElement>(host: WithBoard, selector: string): E | null =>
  host.renderRoot.querySelector<E>(selector);
export const all = <E extends Element = HTMLElement>(host: WithBoard, selector: string): E[] => [
  ...host.renderRoot.querySelectorAll<E>(selector),
];

/** What has the focus in the board. */
export const focused = (host: WithBoard): Element | null => (host.renderRoot as ShadowRoot).activeElement;

/** The field a formula is typed in, once it has the focus: its module loads with the first formula. */
export const formulaField = (host: WithBoard): Promise<HTMLInputElement> =>
  vi.waitFor(async () => {
    await settled(host);
    const input = find<HTMLInputElement>(host, '.formula-input');
    if (input === null || focused(host) !== input) throw new Error('no formula field with the focus');
    return input;
  });

/** The drawing as reported: what a server would get. */
export const drawn = (host: WithBoard): readonly DrawingItem[] => readDrawing(host.value) ?? [];

/** A button by its name. */
export function button(host: WithBoard, name: string): HTMLButtonElement {
  const nameOf = (one: HTMLButtonElement): string =>
    // A long word says where it may break.
    (one.ariaLabel ?? (one.querySelector('.astl-vh') ?? one).textContent.trim()).replaceAll('\u00AD', '');
  const found = all<HTMLButtonElement>(host, 'button').find(
    (one) => nameOf(one) === name && one.checkVisibility(),
  );
  if (found === undefined) throw new Error(`no button "${name}"`);
  return found;
}

export async function press(host: WithBoard, name: string): Promise<void> {
  await userEvent.click(button(host, name));
  await settled(host);
}

/** Keys as `userEvent.keyboard` writes them: `L`, `{ArrowRight}`, `{Shift>}{ArrowUp}{/Shift}`. */
export async function keys(host: WithBoard, ...pressed: readonly string[]): Promise<void> {
  for (const one of pressed) {
    await userEvent.keyboard(one);
    await settled(host);
  }
}

/** The focus on the sheet, as Tab would bring it there. */
export async function onSheet(host: WithBoard): Promise<void> {
  find(host, '.sheet')?.focus();
  await settled(host);
}

/** A point of the sheet in the coordinates of the top page (the tests run in a frame). */
function pointOf(host: WithBoard, [x, y]: Point): { x: number; y: number } {
  const sheet = find(host, '.sheet') as HTMLElement;
  const box = sheet.getBoundingClientRect();
  const width = (find<SVGSVGElement>(host, 'svg.drawing') as SVGSVGElement).viewBox.baseVal.width;
  const frame = window.frameElement?.getBoundingClientRect();
  const unit = box.width / width;
  return { x: box.x + x * unit + (frame?.x ?? 0), y: box.y + y * unit + (frame?.y ?? 0) };
}

const MODIFIERS: Readonly<Record<Held, number>> = { Alt: 1, Shift: 8 };

/** A mouse or a stylus on the sheet, with a key held down or not. */
export class Pointer {
  readonly #host: WithBoard;
  readonly #type: 'mouse' | 'pen';
  readonly #modifiers: number;
  #at: Point = [0, 0];

  constructor(host: WithBoard, type: 'mouse' | 'pen' = 'mouse', held: Held | null = null) {
    this.#host = host;
    this.#type = type;
    this.#modifiers = held === null ? 0 : MODIFIERS[held];
  }

  async #send(type: 'mouseMoved' | 'mousePressed' | 'mouseReleased', down: boolean): Promise<void> {
    await cdp().send('Input.dispatchMouseEvent', {
      type,
      ...pointOf(this.#host, this.#at),
      modifiers: this.#modifiers,
      pointerType: this.#type,
      button: type === 'mouseMoved' && !down ? 'none' : 'left',
      buttons: down ? 1 : 0,
      ...(type === 'mouseMoved' ? {} : { clickCount: 1 }),
    });
  }

  async over(...at: Point): Promise<void> {
    this.#at = at;
    await this.#send('mouseMoved', false);
    await settled(this.#host);
  }

  async down(...at: Point): Promise<void> {
    this.#at = at;
    await this.#send('mouseMoved', false);
    await this.#send('mousePressed', true);
  }

  /** Moves with the button down, by way of the points given. */
  async to(...points: readonly Point[]): Promise<void> {
    for (const at of points) {
      this.#at = at;
      await this.#send('mouseMoved', true);
    }
    await settled(this.#host);
  }

  async up(): Promise<void> {
    await this.#send('mouseReleased', false);
    await settled(this.#host);
  }
}

/** A drag over the sheet, first by one unit: a hand begins no other way. */
export async function drag(
  host: WithBoard,
  from: Point,
  to: Point,
  held: Held | null = null,
  type: 'mouse' | 'pen' = 'mouse',
): Promise<void> {
  const pointer = new Pointer(host, type, held);
  await pointer.down(...from);
  await pointer.to([from[0] + 1, from[1]], [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2], to);
  await pointer.up();
}

export async function click(host: WithBoard, at: Point, held: Held | null = null): Promise<void> {
  const pointer = new Pointer(host, 'mouse', held);
  await pointer.down(...at);
  await pointer.up();
}

/** Fingers on the sheet: where each of them is now, none once they are all up. */
export async function touch(
  host: WithBoard,
  type: 'touchStart' | 'touchMove' | 'touchEnd',
  ...fingers: readonly Point[]
): Promise<void> {
  await cdp().send('Input.dispatchTouchEvent', {
    type,
    touchPoints: fingers.map((at, id) => ({ ...pointOf(host, at), id })),
  });
  await settled(host);
}

/** Of the fingers' moves on the sheet while `act` lasts: whether the board took each from the browser. */
export async function taken(host: WithBoard, act: () => Promise<void>): Promise<readonly boolean[]> {
  const moves: boolean[] = [];
  const hear = (event: Event): void => {
    moves.push(event.defaultPrevented);
  };
  host.addEventListener('touchmove', hear);
  await act();
  host.removeEventListener('touchmove', hear);
  return moves;
}

export async function finger(host: WithBoard, from: Point, to: Point): Promise<void> {
  await touch(host, 'touchStart', from);
  await touch(host, 'touchMove', [from[0] + 1, from[1]]);
  await touch(host, 'touchMove', [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2]);
  await touch(host, 'touchMove', to);
  await touch(host, 'touchEnd');
}

/** The window the tests of a file run in; the tests' boards go after each test. */
export async function boardWindow(width = 1280, height = 900): Promise<void> {
  await page.viewport(width, height);
}

/**
 * A keyboard on the screen that leaves `height` px of the window from `top` down, as a phone's or a tablet's does: only
 * the visual viewport gets smaller, and may stand lower. With nothing given it has gone. The browser itself knows
 * nothing of it: it scrolls to what is typed as if the whole window were in sight. A test file that uses it restores
 * the mocks after each test.
 */
export async function keyboard(host: WithBoard, top?: number, height?: number): Promise<void> {
  vi.restoreAllMocks();
  if (top !== undefined && height !== undefined) {
    vi.spyOn(VisualViewport.prototype, 'offsetTop', 'get').mockReturnValue(top);
    vi.spyOn(VisualViewport.prototype, 'height', 'get').mockReturnValue(height);
  }
  window.visualViewport?.dispatchEvent(new Event('resize'));
  await settled(host);
}
