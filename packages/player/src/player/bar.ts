/**
 * The bar of buttons over the card that stays at the top of the screen while the page scrolls under it: the table of
 * contents in its drawer (player/contents.ts), the reference sheets (player/reference.ts) and the scratchpad
 * (player/scratchpad.ts), whichever a view has. What takes the focus or a key under it comes out below it, but for the
 * focus a press brings: with the page moved before the release, what is pressed would get no click. The card gets its
 * height (`--astl-sticky-top`), for what else stays at the top of the screen: a drawing board's tools.
 */
import type { Translate } from '@astl/core';
import { type CSSResult, css, html, type TemplateResult } from 'lit';
import { type ContentsState, LIST_ICON } from './contents.js';

export interface Bar {
  /** What of the top of the screen it covers, in px: 0 without one. */
  covered(): number;
  /** Follows a render of the player: it came, went or stayed. */
  rendered(): void;
  destroy(): void;
}

/** The bar: its buttons in one row, and what they open. */
export const renderBar = (buttons: unknown, drawer: unknown): TemplateResult =>
  html`<div class="contents-bar top-bar" part="contents-bar">
    <div class="top-buttons">${buttons}</div>
    ${drawer}
  </div>`;

/** The button of the pages in it, `total` of them: in one line, its counter short. */
export const contentsButton = (
  t: Translate,
  { current: [first, last] }: ContentsState,
  total: number,
  open: (event: Event) => void,
): TemplateResult =>
  html`<button type="button" class="contents-button" part="contents-button" aria-haspopup="dialog" @click=${open}>
    <span class="top-line"
      >${LIST_ICON}<span class="contents-open">${t('contents.title')}</span> <span class="contents-counter">${
        last > first
          ? t('contents.counter.spread', { from: first + 1, to: last + 1, total })
          : t('contents.counter', { n: first + 1, total })
      }</span></span
    >
  </button>`;

/** Follows the bar of a player, which its modules draw. */
export function watchBar(root: ShadowRoot): Bar {
  const card = root.querySelector<HTMLElement>('.root > .canvas');
  let bar: HTMLElement | null = null;
  let frame = 0;
  // A frame later: what it writes changes sizes, which an update inside the observer's callback would report again.
  const sizes = new ResizeObserver(() => {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => {
      if (bar !== null) card?.style.setProperty('--astl-sticky-top', `${bar.offsetHeight}px`);
    });
  });
  const covered = () => Math.max(0, bar?.getBoundingClientRect().bottom ?? 0);
  /** From a press to its click, or to what ends it with none: a scroll that takes the finger, a key. */
  let pressed = false;
  // Not a page's heading, which the player brings into view itself, nor a field that shows a third of the screen.
  const uncover = (event: Event) => {
    const field = event.composedPath()[0];
    if (!(field instanceof HTMLElement) || field.matches('.canvas, .astl-page-heading')) return;
    if (event.type === 'focusin' && pressed) return;
    const edge = covered();
    const { top, bottom } = field.getBoundingClientRect();
    if (edge === 0 || top >= edge || bottom - edge > innerHeight / 3) return;
    field.style.setProperty('scroll-margin-block-start', `calc(${edge}px + var(--astl-space-2))`);
    field.scrollIntoView({ block: 'nearest', behavior: 'instant' });
    field.style.removeProperty('scroll-margin-block-start');
  };
  const off = new AbortController();
  const { signal } = off;
  card?.addEventListener('focusin', uncover, { signal });
  card?.addEventListener('input', uncover, { signal });
  const press = (event: Event) => {
    pressed = event.type === 'pointerdown';
  };
  // Captured: known before what they bring. Of the whole page: Tab comes to the card from outside it.
  for (const type of ['pointerdown', 'click', 'pointercancel', 'keydown'])
    document.addEventListener(type, press, { capture: true, signal });
  const follow = (next: HTMLElement | null) => {
    if (next === bar) return;
    sizes.disconnect();
    bar = next;
    if (bar === null) card?.style.removeProperty('--astl-sticky-top');
    else sizes.observe(bar);
  };
  return {
    covered,
    rendered: () => follow(root.querySelector<HTMLElement>('.top-bar')),
    destroy() {
      follow(null);
      cancelAnimationFrame(frame);
      off.abort();
    },
  };
}

/**
 * On the canvas's colour, above whatever a component lifts in the card. In one line, whatever the text size: the
 * letters give way first in a player too narrow for both names, and the contents' counter goes where it has no room (its
 * line wraps, one line shows).
 */
export const barStyles: CSSResult = css`
  .top-bar {
    position: sticky;
    inset-block-start: 0;
    z-index: 3;
    margin-block: calc(-1 * var(--astl-space-2));
    padding-block: var(--astl-space-2);
    background: var(--astl-canvas);
  }
  .top-bar ~ .canvas {
    isolation: isolate;
  }
  .top-buttons {
    container-type: inline-size;
    display: flex;
    gap: var(--astl-space-2);
  }
  .top-buttons > .contents-button {
    flex: 0 0 auto;
    flex-wrap: nowrap;
    gap: 0.5em;
    inline-size: auto;
    min-inline-size: 0;
    padding-inline: 0.75em;
    font-size: min(var(--astl-size-ui), 5.2cqi);
    white-space: nowrap;
  }
  .top-buttons > .contents-button:has(> .top-line) {
    flex: 1 1 0;
  }
  .top-buttons .contents-icon {
    inline-size: 1.25em;
    block-size: 1.25em;
  }
  .top-line {
    display: flex;
    flex: 1 1 0;
    flex-wrap: wrap;
    align-items: baseline;
    column-gap: 0.5em;
    block-size: 1lh;
    min-inline-size: 0;
    overflow: hidden;
  }
  .top-line > .contents-icon {
    align-self: start;
    block-size: 1lh;
  }
  .top-line > .contents-counter {
    font-size: 0.875em;
    line-height: calc(1.4 / 0.875);
  }
`;
