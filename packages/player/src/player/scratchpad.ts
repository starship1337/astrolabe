/**
 * The scratchpad of an exercise (`<astl-player scratchpad>`): one drawing board for all of its pages, to work things out
 * on, at hand as its reference sheets are. What is on it is no answer: it is never checked nor handed in, and the player
 * keeps it with the answers in the snapshot. In a module of its own: a player without the attribute never loads it, and
 * the board (board/scratchpad.ts) loads the first time the scratchpad opens.
 *
 * Its button stands with the table of contents and the sheets (player/contents.ts). Where the player has room for both,
 * the scratchpad opens beside the card, in a column that stays in view while the page scrolls: the contents go into
 * their drawer, a spread of two pages shows the one the student was at, and what they were reading stays where it was
 * on the screen. A narrower player opens it over the whole window. A player that gets too narrow for both closes it, or
 * gives it the whole window while the student is at work on it. It opens and works after a hand-in too.
 *
 * The player has the state `scratchpad` while it is open beside the card, already as its room is measured, so a host
 * that keeps the player in a column may widen it. Hosts style the parts `scratchpad`, `scratchpad-title` and
 * `scratchpad-button` (with `contents-button`).
 */
import { createI18n, directionOf, type MessageCatalog, type Translate } from '@astl/core';
import { css, html, nothing, type TemplateResult } from 'lit';
import type { AstlScratchpad } from '../board/scratchpad.js';
import en from '../messages/scratchpad/en.json' with { type: 'json' };
import pl from '../messages/scratchpad/pl.json' with { type: 'json' };
import { PLAYER_NAMESPACE, playerMessages } from '../messages.js';
import { runtime } from '../runtime.js';
import { barStyles, contentsButton, renderBar, watchBar } from './bar.js';
import {
  CLOSE_ICON,
  type Contents,
  type ContentsHost,
  contentsMessages,
  icon,
  mountContents as mountPages,
} from './contents.js';

/** The narrowest card beside the scratchpad (rem): a small phone's. */
const CARD_MIN_REM = 20;
/** The narrowest board with its frames (px), and the player's, the panel's and the columns' spaces (rem). */
const PAD_MIN_PX = 564;
const SPACES_REM = 5.5;

/** The strings of the scratchpad in the player namespace: in this module, so a player without one never loads them. */
export const scratchpadMessages: readonly MessageCatalog[] = [
  { namespace: PLAYER_NAMESPACE, locale: 'en', messages: en },
  { namespace: PLAYER_NAMESPACE, locale: 'pl', messages: pl },
];

/** What the player gives the scratchpad when it mounts a view. */
export interface ScratchpadHost {
  /** The player: its width decides where the scratchpad opens, its shadow root takes its stylesheet. */
  readonly player: HTMLElement;
  /** The page elements, in order. */
  readonly pages: readonly HTMLElement[];
  /** The UI locale. */
  readonly locale: string;
  /** The language of the content: numbers in formulas are typed as it writes them. */
  readonly lang: string;
  /** What is on the scratchpad, as `@astl/core/drawing` writes it. */
  readonly value: string;
  /** The student changed what is on it. */
  changed(value: string): void;
  /** What of the top of the screen the bar over the card covers, in px. */
  covered(): number;
  /** Of two pages side by side, the one that stays when one shows. */
  stay(index: number): void;
  /** `side` changed: the player's states follow at once. */
  states(): void;
  /** It opened or closed, or its button changed: what else needs the room makes way, and the player renders again. */
  moved(): void;
  announce(message: string): void;
}

export interface Scratchpad {
  /** Open beside the card. */
  readonly side: boolean;
  /** The button that opens it, and beside the card closes it. */
  button(): TemplateResult;
  /** The scratchpad, from its first opening on: closed, it is hidden and keeps its steps back. */
  render(): TemplateResult | typeof nothing;
  /** Follows a render of the player. */
  rendered(): void;
  /** Closes the whole window; beside the card it stays open. */
  leave(): void;
  /** Empties it, a step the student can take back. */
  clear(): void;
  destroy(): void;
}

const PAD_ICON = icon(
  'M5 3.8h9.5L19 8.3v11.9H5zM14 4v4.8h4.8M8 16.5c1.6-3.4 2.6-3.4 3 0 .3-2 1.3-3.4 2-1.6.4 1 1.1 1.6 3 1.4',
);

/** The box that scrolls what is in `node`: the nearest one of the page's, else the page. */
function scrollerOf(node: Element): Element {
  const above = (at: Element): Element | null =>
    at.assignedSlot ?? at.parentElement ?? (at.getRootNode() as ShadowRoot).host ?? null;
  for (let at = above(node); at !== null && at !== document.body; at = above(at)) {
    if (/auto|scroll/.test(getComputedStyle(at).overflowY)) return at;
  }
  return document.scrollingElement ?? document.documentElement;
}

/**
 * The table of contents with the scratchpad's button: at the foot of its panel beside the card, else after its own
 * button in the bar over the card, alone there where the pages are not listed. Without the button, the contents alone.
 * (A view with reference sheets has a place for it in theirs.)
 */
export function mountContents(host: ContentsHost): Contents {
  const contents = mountPages(host);
  const root = host.player.shadowRoot as ShadowRoot;
  const bar = watchBar(root);
  adoptScratchpadSheet(root);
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
    rendered: bar.rendered,
    render(state) {
      const { listed, scratchpad } = state;
      if (scratchpad === nothing) return contents.render(state);
      if (contents.side) {
        return html`<div class="contents contents-side" part="contents">
          <nav class="contents-scroll" aria-labelledby="contents-title">${contents.panel(state)}</nav>
          <div class="contents-foot">${scratchpad}</div>
        </div>`;
      }
      return renderBar(
        html`${listed ? contentsButton(t, state, host.pages.length, contents.open) : nothing}${scratchpad}`,
        listed ? contents.drawer(state) : nothing,
      );
    },
    destroy() {
      contents.destroy();
      bar.destroy();
    },
  };
}

export function mountScratchpad(host: ScratchpadHost): Scratchpad {
  const { player, pages, locale } = host;
  const root = player.shadowRoot as ShadowRoot;
  adoptScratchpadSheet(root);
  const t: Translate = createI18n({
    catalogs: [...playerMessages, ...scratchpadMessages, ...runtime.catalogs],
  }).translator(locale, PLAYER_NAMESPACE);
  const find = (selector: string) => root.querySelector<HTMLElement>(selector);
  const card = find('.root > .canvas') as HTMLElement;

  let { value } = host;
  let pad: AstlScratchpad | null = null;
  /** The board while it loads; whether it did not. */
  let loading: Promise<void> | null = null;
  let failed = false;
  /** Where it is open. */
  let place: 'side' | 'window' | null = null;
  let side = false;
  /** What the renders after a change do, and whether the first of them did. */
  let settle: ((first: boolean) => void) | null = null;
  let first = true;
  let frame = 0;
  /** What the student last touched in the card. */
  let touched: Element | null = null;
  const off = new AbortController();
  const { signal } = off;
  for (const type of ['pointerdown', 'focusin']) {
    const touch = ({ target }: Event) => {
      if (target instanceof Element && target !== card) touched = target;
    };
    card.addEventListener(type, touch, { signal });
  }

  /** Whether the card and the scratchpad have room beside each other. */
  const fits = () => {
    const rem = Number.parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
    return player.clientWidth >= PAD_MIN_PX + (CARD_MIN_REM + SPACES_REM) * rem;
  };

  /** What the student reads: what they last touched, while it is on the screen, else the first thing on it. */
  const reading = (): Element | null => {
    const edge = host.covered();
    const shows = (node: Element) => {
      const { top, bottom, height } = node.getBoundingClientRect();
      return height > 0 && bottom > edge && top < innerHeight;
    };
    if (touched?.isConnected && shows(touched)) return touched;
    let at: Element | null = null;
    for (
      let next = [...card.children].find(shows);
      next !== undefined;
      next = [...next.children].find(shows)
    ) {
      at = next;
      if (at.getBoundingClientRect().top >= edge) break;
    }
    return at;
  };
  /** Holds what the student reads where it is on the screen, however the page around it moves. */
  const hold = () => {
    const node = reading();
    if (node === null) return () => {};
    const { top } = node.getBoundingClientRect();
    host.stay(pages.findIndex((page) => page.contains(node)));
    const scroller = scrollerOf(player);
    // What scrolls inside a page that enlarges itself (`zoom`) counts in larger px than the window.
    const zoom = scroller === document.scrollingElement ? 1 : scroller.currentCSSZoom || 1;
    return () => {
      // It may have gone with its page: where the pages only go forward, a spread leaves its first.
      if (!node.checkVisibility()) return;
      scroller.scrollBy({ top: (node.getBoundingClientRect().top - top) / zoom, behavior: 'instant' });
    };
  };

  /** Opens it at `to` or closes it; `then` runs after each render until the player, its book and its host settle. */
  const move = (to: typeof place, then: typeof settle) => {
    place = to;
    side = to === 'side';
    settle = then;
    first = true;
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(() => {
        settle = null;
      });
    });
    host.states();
    host.moved();
  };

  /** Over the whole window, once the board has drawn what is on it. */
  const expand = async () => {
    await pad?.updateComplete;
    if (place === 'window') pad?.board.open();
  };
  const close = () => {
    pad?.board.close();
    const back = hold();
    move(null, (now) => {
      back();
      // The button may have moved with the contents: the one there now takes the focus.
      if (now || root.activeElement === null) find('.scratchpad-button')?.focus({ preventScroll: true });
    });
  };

  const load = async () => {
    try {
      const { createScratchpad } = await import('../board/scratchpad.js');
      pad = createScratchpad({
        name: t('scratchpad.title'),
        value,
        report: (now) => {
          value = now;
          host.changed(now);
        },
        announce: host.announce,
        t,
        ui: { lang: locale, dir: directionOf(locale) },
        lang: host.lang,
        closed: () => {
          // Beside the card it goes on there.
          if (place === 'window' && !signal.aborted) close();
        },
      });
    } catch (error) {
      console.error(error);
      failed = true;
      host.announce(t('scratchpad.failed'));
    }
  };

  const open = async () => {
    if (loading !== null) return;
    if (pad === null) {
      failed = false;
      loading = load();
      host.moved();
      await loading;
      loading = null;
      if (signal.aborted) return;
      if (pad === null) {
        host.moved();
        return;
      }
    }
    const back = hold();
    // The state before the player is measured: a host may give it more room for the scratchpad.
    side = true;
    host.states();
    if (!fits()) {
      move('window', (now) => {
        if (now) void expand();
      });
      return;
    }
    move('side', (now) => {
      back();
      if (now) pad?.board.focus();
      find('.scratchpad')?.scrollIntoView({ block: 'nearest', behavior: 'instant' });
    });
  };

  // A frame later, outside the observer's delivery: what moves changes the size it reports. A player hidden for a
  // while keeps it open.
  let resized = 0;
  const resize = new ResizeObserver(() => {
    cancelAnimationFrame(resized);
    resized = requestAnimationFrame(() => {
      if (place !== 'side' || player.clientWidth === 0 || fits()) return;
      // At work on it, or in the whole window already: it goes on there.
      if (pad?.board.whole || find('.scratchpad')?.contains(root.activeElement)) {
        move('window', (now) => {
          if (now) void expand();
        });
      } else {
        const back = hold();
        move(null, back);
      }
    });
  });
  resize.observe(player);

  return {
    get side() {
      return side;
    },
    button: () => html`<button
        type="button"
        class="contents-button scratchpad-button"
        part="contents-button scratchpad-button"
        aria-expanded=${side ? 'true' : 'false'}
        aria-controls=${pad === null ? nothing : 'scratchpad'}
        ?data-busy=${loading !== null}
        @click=${() => (side ? close() : void open())}
      >
        ${PAD_ICON}<span>${t('scratchpad.title')}</span></button
      >${failed ? html`<p class="scratchpad-failed">${t('scratchpad.failed')}</p>` : nothing}`,
    render: () =>
      pad === null
        ? nothing
        : html`<div class="scratchpad-place" data-place=${place ?? nothing} ?hidden=${place === null}>
            <section
              class="scratchpad"
              part="scratchpad"
              id="scratchpad"
              aria-labelledby="scratchpad-title"
              data-own-keys
            >
              <div class="scratchpad-head">
                <div class="scratchpad-heading">
                  <h2 class="scratchpad-title" part="scratchpad-title" id="scratchpad-title">${t('scratchpad.title')}</h2>
                  <p>${t('scratchpad.about')}</p>
                </div>
                <button type="button" class="contents-close" aria-label=${t('scratchpad.close')} @click=${close}>
                  ${CLOSE_ICON}
                </button>
              </div>
              ${pad}
            </section>
          </div>`,
    rendered() {
      const then = settle;
      const now = first;
      first = false;
      then?.(now);
    },
    leave() {
      if (place === 'window' || pad?.board.whole) pad?.board.close();
    },
    clear() {
      if (pad === null) value = '';
      else pad.board.clear();
    },
    destroy() {
      resize.disconnect();
      cancelAnimationFrame(resized);
      cancelAnimationFrame(frame);
      off.abort();
    },
  };
}

// Its button: filled while it is open, over the card; at the foot of the panel beside the card a line of it, as wide as
// the pages above, which scroll over it (on a short screen, a phone on its side, the whole panel does). While the board
// loads its icon and name fade, after a moment, so a quick answer never flashes.
const buttonStyles = css`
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
  .scratchpad-button[aria-expanded='true'] {
    border-color: var(--astl-accent);
    background: var(--astl-accent);
    color: var(--astl-on-accent);
  }
  .contents-foot > .scratchpad-button {
    min-block-size: 3rem;
    padding-inline: calc(var(--astl-space-3) + var(--astl-space-1) / 2);
    border-color: transparent;
    border-radius: var(--astl-radius-s);
    background: transparent;
    color: var(--astl-accent);
  }
  .contents-foot > .scratchpad-button:hover {
    background: color-mix(in srgb, var(--astl-accent-soft) 40%, transparent);
  }
  .scratchpad-button[data-busy] > * {
    animation: scratchpad-wait 0.8s 0.3s ease-in-out infinite alternate;
  }
  @keyframes scratchpad-wait {
    to {
      opacity: 0.3;
    }
  }
  .scratchpad-failed {
    flex-basis: 100%;
    margin: 0;
    font-size: 0.9375rem;
  }
  .contents-foot > .scratchpad-failed {
    padding: var(--astl-space-1) var(--astl-space-3) var(--astl-space-2);
  }
  .top-buttons:has(> .scratchpad-failed) {
    flex-wrap: wrap;
  }
  @media (forced-colors: active) {
    .scratchpad-button[aria-expanded='true'] {
      forced-color-adjust: none;
    }
  }
`;

// Three buttons over the card, with the reference sheets', in a narrow player: the contents' one keeps its icon and its
// counter, and its name for screen readers; the two others keep their words.
const threeStyles = css`
  @container (inline-size < 30rem) {
    .top-buttons > .contents-button:nth-last-of-type(3),
    .top-buttons > .contents-button:nth-last-of-type(3) ~ .contents-button {
      flex: 1 1 auto;
      justify-content: center;
      padding-inline: 0.5em;
    }
    .top-buttons > .contents-button:nth-last-of-type(3) {
      flex-shrink: 1000;
      min-inline-size: calc(2.25em + 2 * var(--astl-outline-width));
    }
    .contents-button:nth-last-of-type(3) > .top-line {
      flex: 0 1 auto;
      justify-content: center;
    }
    .contents-button:nth-last-of-type(3) .contents-open {
      position: absolute;
      inline-size: 1px;
      block-size: 1px;
      overflow: hidden;
      clip-path: inset(50%);
    }
    .contents-button:nth-last-of-type(3) .contents-counter {
      margin-inline-start: 0;
    }
    .contents-button:nth-last-of-type(3) ~ .contents-button > .contents-icon {
      display: none;
    }
  }
`;

// Beside the card: its place covers the player, with the space around it that the player has itself (a host may take it
// away: `::part(player)`), so its panel and the card share one room. The panel stands at the end edge, as tall as the
// screen, and stays in view while the page scrolls. The card and its chrome keep their own layout in the room before it,
// and both stand in the middle of a wide player. In a page that enlarges itself with `zoom` 100dvh is taller than the
// screen by as much (contents.ts). Over the whole window its place on the page has no size.
const placeStyles = css`
  .root[data-scratchpad='side'] {
    --astl-scratchpad-size: clamp(
      564px + 2 * var(--astl-space-4),
      (100% - var(--astl-space-5)) / 2,
      760px
    );
    --astl-scratchpad-edge: max(
      0px,
      (100% - 760px - var(--astl-space-5) - var(--astl-scratchpad-size)) / 2
    );
    --astl-scratchpad-height: min(100dvh / var(--astl-zoom, 1) - 2 * var(--astl-space-4), 56rem);
    position: relative;
    min-block-size: var(--astl-scratchpad-height);
  }
  .root[data-scratchpad='side'] > :not(.scratchpad-place) {
    inline-size: calc(
      100% - 2 * var(--astl-scratchpad-edge) - var(--astl-space-5) - var(--astl-scratchpad-size)
    );
    margin-inline-start: var(--astl-scratchpad-edge);
  }
  .scratchpad-place {
    position: absolute;
    inline-size: 0;
    block-size: 0;
    overflow: clip;
  }
  .root[data-scratchpad='side'] > .scratchpad-place {
    inset: 0;
    inline-size: auto;
    max-inline-size: none;
    block-size: auto;
    margin: 0;
    padding: inherit;
    overflow: visible;
    pointer-events: none;
  }
  .root[data-contents='side'] > .scratchpad-place + * {
    margin-block-start: 0;
  }
  .scratchpad {
    position: sticky;
    inset-block-start: var(--astl-space-2);
    box-sizing: border-box;
    display: flex;
    flex-direction: column;
    inline-size: var(--astl-scratchpad-size);
    block-size: var(--astl-scratchpad-height);
    margin-inline: auto var(--astl-scratchpad-edge);
    padding: var(--astl-space-3) var(--astl-space-4) var(--astl-space-4);
    border: var(--astl-outline-width) solid var(--astl-line);
    border-radius: var(--astl-radius-l);
    background: var(--astl-surface);
    pointer-events: auto;
    scroll-margin-block: var(--astl-space-2) var(--astl-space-4);
  }
  .scratchpad-head {
    display: flex;
    flex: none;
    align-items: center;
    gap: var(--astl-space-3);
    margin-block-end: var(--astl-space-2);
    padding-inline-start: var(--astl-space-2);
  }
  .scratchpad-heading {
    display: flex;
    flex: 1;
    flex-wrap: wrap;
    align-items: baseline;
    gap: 2px var(--astl-space-3);
    min-inline-size: 0;
  }
  .scratchpad-title {
    margin: 0;
    font-size: 1.15rem;
    line-height: 1.3;
  }
  .scratchpad-heading > p {
    margin: 0;
    color: var(--astl-ink-muted);
    font-size: 0.95rem;
  }
  .scratchpad-head > .contents-close {
    margin-block-start: 0;
  }
  @media print {
    .root[data-scratchpad='side'] {
      min-block-size: 0;
    }
    .root[data-scratchpad='side'] > :not(.scratchpad-place) {
      inline-size: 100%;
      margin-inline: auto;
    }
    .root[data-scratchpad='side'] > .scratchpad-place {
      display: none;
    }
  }
`;

const scratchpadSheets = [barStyles, buttonStyles, threeStyles, placeStyles]
  .map((part) => part.styleSheet)
  .filter((sheet): sheet is CSSStyleSheet => sheet !== undefined);

/** Adopts the stylesheets of the scratchpad in a player's root, once. */
function adoptScratchpadSheet(root: ShadowRoot): void {
  const missing = scratchpadSheets.filter((sheet) => !root.adoptedStyleSheets.includes(sheet));
  if (missing.length > 0) root.adoptedStyleSheets = [...root.adoptedStyleSheets, ...missing];
}
