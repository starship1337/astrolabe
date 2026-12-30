import type { ReactiveController, ReactiveControllerHost } from 'lit';
import { type Axis, arrowDelta } from './keys.js';

export interface RovingFocusOptions {
  /** How many items share the one tab stop, now. */
  count(): number;
  /** The rendered element of item `index` (focused after a render), or null: a shape of a drawing too. */
  item(index: number): HTMLElement | SVGElement | null;
  /** The element whose writing direction the items follow, a drawing that never mirrors. Default: the host. */
  within?(): Element | null;
  /** A list along an axis (see `Axis`), or `grid`: rows of `columns` items in reading order. */
  readonly axis: Axis | 'grid';
  /** Items per row of a grid. */
  readonly columns?: number;
  /** Past the last item comes the first (in a grid: the next row, or the top of the column), and back. */
  readonly wrap?: boolean;
  /** Rows that PageUp and PageDown move in a grid. Default 5. */
  readonly page?: number;
}

/**
 * Roving tabindex (WAI-ARIA APG): many items, one tab stop. The arrow keys move it (a grid: Left and Right along the
 * row, Up and Down along the column), Home and End go to the ends (a grid: of the row; with Ctrl, of the grid),
 * PageUp and PageDown move a few rows of a grid. Render each item with `tabindex=${roving.tabIndex(i)}`; after a
 * render the active item gets the focus back, but only while the focus is in the host (never pulled from elsewhere).
 * An item the focus moves to by key comes all into view (its scroll margin too), scrolled as little as that needs; one
 * a pointer presses stays where it is.
 */
export class RovingFocus implements ReactiveController {
  readonly #host: ReactiveControllerHost & HTMLElement;
  readonly #options: RovingFocusOptions;
  #active = 0;
  /** Focus the active item after the next render: the focus was in the host when the move was asked for. */
  #pending = false;
  /** The last input in the host was a pointer's press, not a key. */
  #pressed = false;

  constructor(host: ReactiveControllerHost & HTMLElement, options: RovingFocusOptions) {
    this.#host = host;
    this.#options = options;
    host.addController(this);
    // Captured: known before the host's own handlers ask for a move.
    host.addEventListener(
      'pointerdown',
      () => {
        this.#pressed = true;
      },
      { capture: true },
    );
    host.addEventListener(
      'keydown',
      () => {
        this.#pressed = false;
      },
      { capture: true },
    );
  }

  /** The item with the tab stop. */
  get active(): number {
    return this.#active;
  }

  tabIndex(index: number): 0 | -1 {
    return index === this.#active ? 0 : -1;
  }

  /**
   * Makes item `index` the tab stop and, when the focus is in the host now, moves it there after the next render
   * (also when the render replaces the focused element).
   */
  focus(index: number): void {
    const host = this.#host;
    const root = host.shadowRoot;
    this.#active = index;
    this.#pending = root ? root.activeElement !== null : host.contains(document.activeElement);
    host.requestUpdate();
  }

  /**
   * Moves the tab stop from item `from` (default: the active one) for a navigation key and returns true (the key is
   * used); false for other keys and for Alt and Meta shortcuts (also Ctrl, except Ctrl+Home and Ctrl+End in a grid).
   */
  keydown(event: KeyboardEvent, from: number = this.#active): boolean {
    const options = this.#options;
    const n = options.count();
    const key = event.key;
    const ends = options.axis === 'grid' && (key === 'Home' || key === 'End');
    const flow = options.within?.() ?? this.#host;
    if (n === 0 || event.altKey || event.metaKey || (event.ctrlKey && !ends)) return false;
    let to: number | null = null;
    if (options.axis !== 'grid') {
      const delta = arrowDelta(event, options.axis, flow);
      if (delta !== 0)
        to = options.wrap ? (from + delta + n) % n : Math.min(Math.max(from + delta, 0), n - 1);
      else if (key === 'Home') to = 0;
      else if (key === 'End') to = n - 1;
    } else {
      const columns = Math.max(1, options.columns ?? 1);
      const column = from % columns;
      const start = from - column;
      const end = Math.min(start + columns, n) - 1;
      const bottom = column + Math.floor((n - 1 - column) / columns) * columns;
      const across = arrowDelta(event, 'inline', flow);
      const down = arrowDelta(event, 'block', flow);
      const rows = (key === 'PageDown' ? 1 : key === 'PageUp' ? -1 : 0) * (options.page ?? 5);
      if (across !== 0) {
        to = options.wrap ? (from + across + n) % n : Math.min(Math.max(from + across, start), end);
      } else if (down !== 0) {
        const next = from + down * columns;
        to = next >= 0 && next < n ? next : !options.wrap ? from : down > 0 ? column : bottom;
      } else if (rows !== 0) to = Math.min(Math.max(from + rows * columns, column), bottom);
      else if (key === 'Home') to = event.ctrlKey ? 0 : start;
      else if (key === 'End') to = event.ctrlKey ? n - 1 : end;
    }
    if (to === null) return false;
    event.preventDefault();
    this.focus(to);
    return true;
  }

  hostUpdate(): void {
    this.#active = Math.max(0, Math.min(this.#active, this.#options.count() - 1));
  }

  hostUpdated(): void {
    if (!this.#pending) return;
    this.#pending = false;
    const target = this.#options.item(this.#active);
    if (target === null || (this.#host.shadowRoot ?? document).activeElement === target) return;
    target.focus();
    // focus() centres an item it finds hidden, but one partly hidden sideways stays cut (Chromium). After a press,
    // nothing more: scrolling would move what is under the pointer (a word search reads a drag from where letters are).
    if (!this.#pressed) target.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }
}
