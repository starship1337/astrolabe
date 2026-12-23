/**
 * Two pages side by side or one, for any view of several pages, in a module of its own: a view of one page never loads
 * it. It says when a spread fits (two pages side by side, each at least `PAGE_MIN_REM` wide), draws the spread as wide
 * as two pages of an exercise, offers the reader the choice of two pages or one while a spread fits
 * (`book-view="auto"`), keeps that choice where the host says, and slides the pages of a new spread in. A view starts
 * as its kind says (a book with two pages, an exercise with one) until the reader picks. While the reader wants two
 * pages that fit only without the table of contents beside the card, the contents fold into their drawer. Without it
 * (or when its chunk fails) every view plays one page at a time.
 */
import {
  type BookViewDetail,
  createI18n,
  type MessageCatalog,
  PlayerEvent,
  type Translate,
} from '@astl/core';
import { css, html, nothing, svg, type TemplateResult } from 'lit';
import en from '../messages/book/en.json' with { type: 'json' };
import pl from '../messages/book/pl.json' with { type: 'json' };
import { PLAYER_NAMESPACE, playerMessages } from '../messages.js';
import { runtime } from '../runtime.js';

/** Narrowest page of a spread (rem): narrower, a view plays one page at a time. */
const PAGE_MIN_REM = 37.5;
/** A spread's turn: its pages come in from the side of travel. */
const TURN_MS = 240;
const TURN_DISTANCE_REM = 1.5;
/** Where a player with `persist` keeps the reader's view, for every view of several pages. */
const STORAGE_KEY = 'astl:book-view';

/** How a view of several pages shows: two pages side by side, or one at a time. */
export type BookView = 'spread' | 'single';

/** The book strings of the player namespace: in this module, so a player without a book never loads them. */
export const bookMessages: readonly MessageCatalog[] = [
  { namespace: PLAYER_NAMESPACE, locale: 'en', messages: en },
  { namespace: PLAYER_NAMESPACE, locale: 'pl', messages: pl },
];

// A spread: two pages side by side (the first on the start side) with a line between them as the spine, drawn in the
// middle of the gap so both pages are as wide, as an edge so forced colours keep it (they drop gradients). The card grows to two pages of an exercise's card (760px less its
// padding and border) with the spine (a padding, the line and a padding) between them. The reader's switch sits at the end of the header, two buttons joined in one box, the
// pressed one filled as the current page is.
const bookSheet = css`
  .root[data-spread] > * {
    max-inline-size: calc(1520px - var(--astl-outline-width));
  }
  .root[data-spread] > .canvas > astl-doc {
    position: relative;
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    column-gap: calc(2 * var(--astl-space-5) + var(--astl-outline-width));
  }
  .root[data-spread] > .canvas > astl-doc:has(> astl-page:not([hidden]) + astl-page:not([hidden]))::before {
    content: '';
    position: absolute;
    inset-block: 0;
    inset-inline-start: calc(50% - var(--astl-outline-width) / 2);
    border-inline-start: var(--astl-outline-width) solid var(--astl-line);
  }
  .views {
    display: inline-flex;
    margin-inline-start: auto;
    border: var(--astl-outline-width) solid var(--astl-outline);
    border-radius: var(--astl-radius-m);
    background: var(--astl-surface);
  }
  .view {
    box-sizing: border-box;
    display: inline-flex;
    align-items: center;
    gap: var(--astl-space-2);
    min-block-size: calc(var(--astl-target-min) - 2 * var(--astl-outline-width));
    padding-block: var(--astl-space-2);
    padding-inline: var(--astl-space-3);
    border: 0;
    border-radius: calc(var(--astl-radius-m) - var(--astl-outline-width));
    background: transparent;
    color: var(--astl-ink);
    font: inherit;
    font-weight: 600;
    cursor: pointer;
  }
  .view:hover {
    background: var(--astl-accent-soft);
  }
  .view[aria-pressed='true'] {
    background: var(--astl-accent);
    color: var(--astl-on-accent);
  }
  .view-icon {
    flex: none;
    inline-size: 1.25em;
    block-size: 1.25em;
    fill: none;
    stroke: currentColor;
    stroke-width: 2;
    stroke-linejoin: round;
  }
  @media (forced-colors: active) {
    .view[aria-pressed='true'] {
      forced-color-adjust: none;
    }
  }
`.styleSheet;

const ICONS: Readonly<Record<BookView, TemplateResult>> = {
  spread: svg`<path d="M12 6.5c-2.5-1.6-5.5-2-9-1v13c3.5-1 6.5-.6 9 1 2.5-1.6 5.5-2 9-1v-13c-3.5-1-6.5-.6-9 1zM12 6.5v13" />`,
  single: svg`<path d="M6.5 3.5h8l3 3v14h-11zM14.5 3.5v3h3" />`,
};

/** Adopts the stylesheet of spreads in a player's root, once. */
function adoptBookSheet(root: Node): void {
  if (bookSheet !== undefined && root instanceof ShadowRoot && !root.adoptedStyleSheets.includes(bookSheet)) {
    root.adoptedStyleSheets = [...root.adoptedStyleSheets, bookSheet];
  }
}

/**
 * The player's properties a book reads: `book-view`, `book-choice` (set here when the reader picks), `book-switch` and
 * `persist`.
 */
interface BookPlayer extends HTMLElement {
  readonly bookView: string;
  bookChoice: string | null;
  readonly bookSwitch: string;
  readonly persist: boolean;
}

/** What the player gives the book when it mounts a view of several pages. */
export interface BookHost {
  /** The player: its width decides whether a spread fits, its shadow root takes the stylesheet. */
  readonly player: BookPlayer;
  /** The view a reader starts in before they pick one: two pages for a book (`kind="book"`), else one. */
  readonly start: BookView;
  /** One page, whatever the player's width: the scratchpad is open beside the card. */
  single(): boolean;
  /**
   * The width the table of contents takes beside the card, its gap included, in px: also while it is folded into its
   * drawer for a spread; 0 without one, or on a player too narrow for it.
   */
  room(): number;
  /** The UI locale. */
  locale(): string;
  /** The book switched between two pages and one, or folded the contents: the player shows its page again and draws its chrome. */
  changed(): void;
}

export interface Book {
  /** Whether two pages show side by side now. */
  readonly spread: boolean;
  /** Whether the table of contents goes into its drawer: two pages show that fit only without it beside the card. */
  readonly fold: boolean;
  /** Whether the reader may pick two pages or one now: two fit and `book-view` is `auto` (the state `spread-fits`). */
  readonly choosable: boolean;
  /** The reader's switch while a spread fits, `book-view` is `auto` and `book-switch` is not `none`; else nothing. */
  views(): TemplateResult | typeof nothing;
  /** `book-view` or `book-choice` changed. */
  refresh(): void;
  /** Follows the player's room for a spread, now and on every resize: the observer is the caller's to disconnect. */
  watch(): ResizeObserver;
  /** The pages of a new spread come in from the side of travel. */
  turn(pages: readonly HTMLElement[], direction: 1 | -1, rtl: boolean): void;
}

/** One of the views, or null. */
const viewOf = (value: string | null): BookView | null =>
  value === 'spread' || value === 'single' ? value : null;

// Storage can be missing or blocked (private mode, sandboxed frames): keeping the view is best effort.
const stored = (): BookView | null => {
  try {
    return viewOf(localStorage.getItem(STORAGE_KEY));
  } catch {
    return null;
  }
};
const store = (view: BookView): void => {
  try {
    localStorage.setItem(STORAGE_KEY, view);
  } catch {
    // Nothing to keep it in.
  }
};

/**
 * The two pages of a player: whether a spread fits (two pages of at least `PAGE_MIN_REM` in the root font size side by
 * side in the card, after its chrome), whether it fits with the table of contents beside the card too, the view
 * `book-view` allows, and the reader's view while it is `auto`: the host's `book-choice`, else the one kept with
 * `persist`, else the view's start. A pick sets `book-choice`, keeps it with `persist` and sends `astl-book-view`. A
 * spread that fits only without the contents beside the card folds them into their drawer. The card's chrome comes
 * from the player's own styles: its padding and border on both sides, and the spine, as wide as a padding on each side
 * of a line.
 */
export function mountBook(host: BookHost): Book {
  const { player } = host;
  adoptBookSheet(player.shadowRoot as ShadowRoot);
  /** A spread fits with nothing beside the card. */
  let fits = false;
  /** And with the table of contents beside it. */
  let beside = false;
  let choice: BookView = viewOf(player.bookChoice) ?? (player.persist ? stored() : null) ?? host.start;
  let spread = false;
  let fold = false;
  const view = (): 'auto' | BookView => viewOf(player.bookView) ?? 'auto';
  const apply = () => {
    const now = fits && view() !== 'single' && (view() === 'spread' || choice === 'spread');
    const folded = now && !beside;
    if (now === spread && folded === fold) return false;
    spread = now;
    fold = folded;
    return true;
  };
  const measure = (width: number) => {
    const rem = Number.parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
    const shadow = player.shadowRoot;
    const root = shadow?.querySelector('.root');
    const canvas = shadow?.querySelector('.root > .canvas');
    const px = (value: string) => Number.parseFloat(value) || 0;
    const outer = root ? getComputedStyle(root) : null;
    const card = canvas ? getComputedStyle(canvas) : null;
    const padding = card ? px(card.paddingInlineStart) : 0;
    const border = card ? px(card.borderInlineStartWidth) : 0;
    const chrome = 2 * (padding + border) + (2 * padding + border);
    const around = outer ? px(outer.paddingInlineStart) + px(outer.paddingInlineEnd) : 0;
    const free = width - around - chrome;
    const nextFits = !host.single() && free >= 2 * PAGE_MIN_REM * rem;
    const nextBeside = free - host.room() >= 2 * PAGE_MIN_REM * rem;
    if (nextFits === fits && nextBeside === beside) return;
    // The switch shows or goes with `fits`: the chrome is drawn again even when the view stays.
    const switched = nextFits !== fits;
    fits = nextFits;
    beside = nextBeside;
    if (apply() || switched) host.changed();
  };
  return {
    get spread() {
      return spread;
    },
    get fold() {
      return fold;
    },
    get choosable() {
      return fits && view() === 'auto';
    },
    views() {
      if (!fits || view() !== 'auto' || player.bookSwitch === 'none') return nothing;
      return renderViews(host.locale(), choice, (picked) => {
        if (picked === choice) return;
        choice = picked;
        if (player.persist) store(picked);
        apply();
        player.bookChoice = picked;
        player.dispatchEvent(
          new CustomEvent<BookViewDetail>(PlayerEvent.bookView, {
            detail: { view: picked },
            bubbles: true,
            composed: true,
          }),
        );
        host.changed();
      });
    },
    refresh() {
      const kept = viewOf(player.bookChoice);
      const moved = kept !== null && kept !== choice;
      if (moved) choice = kept;
      if (apply() || moved) host.changed();
    },
    watch() {
      const observer = new ResizeObserver(([entry]) => {
        if (entry !== undefined) measure(entry.contentRect.width);
      });
      observer.observe(player);
      measure(player.clientWidth);
      return observer;
    },
    turn,
  };
}

let translators: { readonly locale: string; readonly t: Translate } | null = null;

/**
 * The reader's switch between two pages and one: a group of two toggle buttons, the current view pressed. `pick` gets
 * the view a press asks for.
 */
function renderViews(locale: string, view: BookView, pick: (view: BookView) => void): TemplateResult {
  if (translators?.locale !== locale) {
    const i18n = createI18n({ catalogs: [...playerMessages, ...bookMessages, ...runtime.catalogs] });
    translators = { locale, t: i18n.translator(locale, PLAYER_NAMESPACE) };
  }
  const { t } = translators;
  return html`<div class="views" part="book-views" role="group" aria-label=${t('book.views')}>
    ${(['spread', 'single'] as const).map(
      (option) =>
        html`<button
          type="button"
          class="view"
          aria-pressed=${option === view ? 'true' : 'false'}
          @click=${() => pick(option)}
        >
          <svg class="view-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">${ICONS[option]}</svg
          ><span>${t(`book.${option}`)}</span>
        </button>`,
    )}
  </div>`;
}

/**
 * The pages of a new spread come in from the side of travel (`direction` 1 forwards, mirrored right to left); they just
 * appear with reduced motion or forced colours.
 */
function turn(pages: readonly HTMLElement[], direction: 1 | -1, rtl: boolean): void {
  if (matchMedia('(prefers-reduced-motion: reduce), (forced-colors: active)').matches) return;
  const offset = `translateX(${(rtl ? -direction : direction) * TURN_DISTANCE_REM}rem)`;
  for (const page of pages) {
    page.animate(
      [
        { opacity: 0, transform: offset },
        { opacity: 1, transform: 'none' },
      ],
      { duration: TURN_MS, easing: 'ease-out' },
    );
  }
}
