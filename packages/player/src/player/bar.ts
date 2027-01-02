/**
 * What stands with the table of contents (player/contents.ts): the reference sheets (player/reference.ts), the
 * scratchpad (player/scratchpad.ts) and the time left of a test (player/clock.ts), whichever a view has. Beside the card
 * they share its panel; on a narrow player they are buttons, with the time over them, in a bar over the card that stays
 * at the top of the screen while the page scrolls under it. What takes the focus or a key under the bar comes out below
 * it, but for the focus a press brings: with the page moved before the release, what is pressed would get no click. The
 * card gets its height (`--astl-sticky-top`), for what else stays at the top of the screen: a drawing board's tools.
 */
import { createI18n, type Translate } from '@astl/core';
import { type CSSResult, css, html, nothing, type TemplateResult } from 'lit';
import { PLAYER_NAMESPACE, playerMessages } from '../messages.js';
import { runtime } from '../runtime.js';
import {
  type Contents,
  type ContentsHost,
  type ContentsState,
  contentsMessages,
  LIST_ICON,
  mountContents as mountPages,
} from './contents.js';

export interface Bar {
  /** What of the top of the screen it covers, in px: 0 without one. */
  covered(): number;
  /** Follows a render of the player: it came, went or stayed. */
  rendered(): void;
  destroy(): void;
}

/** The bar: the time left, the buttons in one row, and what they open. */
export const renderBar = (clock: unknown, buttons: unknown, drawer: unknown): TemplateResult =>
  html`<div class="contents-bar top-bar" part="contents-bar">
    ${clock}${buttons === nothing ? nothing : html`<div class="top-buttons">${buttons}</div>`}${drawer}
  </div>`;

/** What a panel beside the card holds, under the time left of a test that has one. */
export const renderUnder = (clock: unknown, held: TemplateResult): TemplateResult =>
  clock === nothing ? held : html`${clock}<div class="contents-under">${held}</div>`;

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

/**
 * The table of contents with the time left and the scratchpad's button: over its panel beside the card and at its foot,
 * else over and after its own button in the bar over the card, alone there where the pages are not listed. Without
 * either, the contents alone. (A view with reference sheets has a place for both in theirs.)
 */
export function mountContents(host: ContentsHost): Contents {
  const contents = mountPages(host);
  const root = host.player.shadowRoot as ShadowRoot;
  const bar = watchBar(root);
  adopt(root, panelSheets);
  const t: Translate = createI18n({
    catalogs: [...playerMessages, ...contentsMessages, ...runtime.catalogs],
  }).translator(host.locale, PLAYER_NAMESPACE);
  return {
    get side() {
      return contents.side;
    },
    room: contents.room,
    fold: contents.fold,
    list: contents.list,
    covered: bar.covered,
    rendered() {
      bar.rendered();
      contents.rendered();
    },
    render(state) {
      const { listed, scratchpad, clock } = state;
      if (scratchpad === nothing && clock === nothing) return contents.render(state);
      if (contents.side) {
        return html`<div class="contents contents-side" part="contents">${renderUnder(
          clock,
          html`<nav class="contents-scroll" aria-labelledby="contents-title">${contents.panel(state)}</nav>
            ${scratchpad === nothing ? nothing : html`<div class="contents-foot">${scratchpad}</div>`}`,
        )}</div>`;
      }
      return renderBar(
        clock,
        listed
          ? html`${contentsButton(t, state, host.pages.length, contents.open)}${scratchpad}`
          : scratchpad,
        listed ? contents.drawer(state) : nothing,
      );
    },
    destroy() {
      contents.destroy();
      bar.destroy();
    },
  };
}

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

/**
 * The panel beside the card where more than the contents stands in it: the pages scroll over what stands at its foot (on
 * a short screen, a phone on its side, the whole panel does).
 */
export const sideStyles: CSSResult = css`
  .root[data-contents='side'] > .contents-side {
    display: flex;
    flex-direction: column;
    padding: 0;
    overflow: hidden;
  }
  .contents-scroll {
    padding-block: var(--astl-space-4) var(--astl-space-2);
    padding-inline: var(--astl-space-2);
    overflow-y: auto;
  }
  .contents-foot {
    flex: none;
    padding: var(--astl-space-2);
    border-block-start: 1px solid var(--astl-line);
  }
  @media (max-height: 30rem) {
    .root[data-contents='side'] > .contents-side {
      overflow-y: auto;
    }
    .contents-scroll {
      flex: none;
      overflow: visible;
    }
  }
`;

/** The stylesheets of some styles, none where the browser has no adopted ones. */
export const sheetsOf = (styles: readonly CSSResult[]): readonly CSSStyleSheet[] =>
  styles.map((part) => part.styleSheet).filter((sheet): sheet is CSSStyleSheet => sheet !== undefined);

/** Adopts stylesheets in a player's root, each once, after those that are there. */
export function adopt(root: Node, sheets: readonly CSSStyleSheet[]): void {
  if (!(root instanceof ShadowRoot)) return;
  const missing = sheets.filter((sheet) => !root.adoptedStyleSheets.includes(sheet));
  if (missing.length > 0) root.adoptedStyleSheets = [...root.adoptedStyleSheets, ...missing];
}

const panelSheets = sheetsOf([barStyles, sideStyles]);
