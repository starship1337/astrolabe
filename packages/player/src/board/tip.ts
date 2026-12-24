/**
 * The tooltips of the board's buttons: what a button does (`data-tip`) and the key that does it too (`data-key`). As
 * the player's tooltips of its help buttons (help.ts, which a board does not load): one, in the top layer, over its
 * button or under it where the window has no room; once a mouse or a pen moves over the button, or while the keyboard's
 * focus is on it, never on a touch, nor for a button that comes under a mouse at rest. It stays while the pointer goes
 * on to it, and goes with a press or with Escape, alone, until the pointer and the focus have left the button (WCAG
 * 1.4.13). Screen readers have the button's name and its `aria-keyshortcuts`.
 */
import { type CSSResult, css } from 'lit';

export const tipStyles: CSSResult = css`
  .tip {
    position-anchor: --astl-board-tip;
    position-area: block-start;
    position-try-fallbacks: flip-block;
    inset: auto;
    max-inline-size: 16rem;
    margin-block: 0 var(--astl-space-1);
    margin-inline: 0;
    padding-block: var(--astl-space-1);
    padding-inline: var(--astl-space-2);
    border: var(--astl-outline-width) solid transparent;
    border-radius: var(--astl-radius-s);
    background: var(--astl-ink);
    color: var(--astl-surface);
    forced-color-adjust: none;
    font: 600 var(--astl-size-small) / 1.4 var(--astl-font-body);
  }
  .tip kbd {
    display: inline-block;
    box-sizing: border-box;
    min-inline-size: 1.6em;
    margin-inline-start: var(--astl-space-2);
    padding-inline: 6px;
    border-radius: 6px;
    background: color-mix(in srgb, var(--astl-surface) 24%, transparent);
    font: inherit;
    font-weight: 800;
    text-align: center;
  }
`;

const GRACE_MS = 150;

/** Shows the tooltips of the buttons in `root`. */
export class Tip {
  readonly #root: ShadowRoot;
  readonly #tip: HTMLElement;
  /** The button the tooltip names, and the one it was sent away from. */
  #on: HTMLElement | null = null;
  #off: HTMLElement | null = null;
  #going = 0;
  #listening: AbortController | null = null;

  constructor(root: ShadowRoot) {
    this.#root = root;
    this.#tip = document.createElement('span');
    this.#tip.className = 'tip';
    this.#tip.popover = 'manual';
    this.#tip.setAttribute('aria-hidden', 'true');
  }

  start(): void {
    if (this.#listening !== null) return;
    this.#listening = new AbortController();
    const { signal } = this.#listening;
    const root = this.#root;
    const buttonAt = (target: EventTarget | null): HTMLElement | null =>
      target instanceof Element ? target.closest<HTMLElement>('[data-tip]') : null;
    root.addEventListener(
      'pointermove',
      (event) => {
        if ((event as PointerEvent).pointerType === 'touch') return;
        const button = buttonAt(event.target);
        if (button !== null) this.#show(button);
        else if (this.#tip.contains(event.target as Node)) clearTimeout(this.#going);
      },
      { signal },
    );
    root.addEventListener(
      'pointerout',
      (event) => {
        const from = this.#tip.contains(event.target as Node) ? this.#on : buttonAt(event.target);
        const to = (event as PointerEvent).relatedTarget;
        if (from === null || (to instanceof Node && (from.contains(to) || this.#tip.contains(to)))) return;
        if (from === this.#off) this.#off = null;
        if (from !== this.#on) return;
        // A moment later: the pointer may be on its way to the tooltip.
        clearTimeout(this.#going);
        this.#going = window.setTimeout(() => this.hide(), GRACE_MS);
      },
      { signal },
    );
    root.addEventListener(
      'focusin',
      (event) => {
        const button = buttonAt(event.target);
        if (button?.matches(':focus-visible')) this.#show(button);
      },
      { signal },
    );
    root.addEventListener(
      'focusout',
      (event) => {
        const button = buttonAt(event.target);
        if (button !== null && button === this.#off) this.#off = null;
        if (button !== null && button === this.#on) this.hide();
      },
      { signal },
    );
    // A press does what the tooltip says: it has nothing more to tell.
    root.addEventListener('click', () => this.#sendAway(), { signal });
    document.addEventListener(
      'keydown',
      (event) => {
        if (event.key !== 'Escape' || this.#on === null) return;
        this.#sendAway();
        // This key took away the tooltip: the window under it waits for the next one.
        event.preventDefault();
      },
      { capture: true, signal },
    );
  }

  stop(): void {
    this.hide();
    this.#listening?.abort();
    this.#listening = null;
    this.#tip.remove();
  }

  hide(): void {
    clearTimeout(this.#going);
    if (this.#tip.matches(':popover-open')) this.#tip.hidePopover();
    this.#on?.style.removeProperty('anchor-name');
    this.#on = null;
  }

  #sendAway(): void {
    this.#off = this.#on ?? this.#off;
    this.hide();
  }

  #show(button: HTMLElement): void {
    clearTimeout(this.#going);
    if (button === this.#on || button === this.#off) return;
    this.hide();
    // In the button's own window: nothing outside an open one can be pointed at.
    const home = button.closest('dialog') ?? this.#root;
    if (this.#tip.parentNode !== home) home.append(this.#tip);
    // Words of the board, not of the content around it.
    const { lang = '', dir = '' } = button.closest<HTMLElement>('[lang]') ?? {};
    Object.assign(this.#tip, { lang, dir });
    button.style.setProperty('anchor-name', '--astl-board-tip');
    this.#on = button;
    const { tip = '', key } = button.dataset;
    this.#tip.replaceChildren(tip);
    if (key !== undefined) {
      const cap = document.createElement('kbd');
      cap.textContent = key;
      this.#tip.append(cap);
    }
    this.#tip.showPopover();
  }
}
