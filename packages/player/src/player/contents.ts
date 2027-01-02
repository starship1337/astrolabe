/**
 * The table of contents of a view of several pages (`<astl-player page-nav="contents">`), in a module of its own: a
 * player that shows the page bar, or a view of one page, never loads it. Without it (or when its chunk fails) the
 * player shows the page bar.
 *
 * One row per page: its number, its title (the page's label, else "Page n") and what it holds, as an icon or two
 * (theory, practice, both); on a page with something to answer, a ring around the number fills as it is answered (how
 * much, never whether right). The current page is marked (`aria-current`; both pages of a spread). Rows go to their page,
 * except under linear navigation, where they only show. A player at least `SIDE_MIN_REM` wide shows the list in a
 * column of its own beside the card, in view while the page scrolls, and scrolled to the current row where it is taller
 * than the screen; a narrower one, or one showing two pages side by side that fit only without the list beside them (the
 * player folds it), shows a button with the counter at its top, which opens the list in a drawer from the start edge, a
 * modal dialog: picking a page closes it and moves the focus to the page's heading, Escape or a click beside it closes
 * it and gives the focus back to the button.
 *
 * Hosts set the column's width (`--astl-contents-size`) and the drawer's (`--astl-contents-drawer-size`; 100% covers
 * the screen), and style the parts `contents`, `contents-title`, `contents-item`, `contents-button` and
 * `contents-drawer`.
 */
import {
  type ComponentManifest,
  createI18n,
  directionOf,
  type MessageCatalog,
  type PlayerElementApi,
  type Translate,
} from '@astl/core';
import { css, html, nothing, svg, type TemplateResult } from 'lit';
import en from '../messages/contents/en.json' with { type: 'json' };
import pl from '../messages/contents/pl.json' with { type: 'json' };
import { PLAYER_NAMESPACE, playerMessages } from '../messages.js';
import { runtime } from '../runtime.js';

/** Narrowest player (rem) that shows the list beside the card; narrower, the list opens from a button in a drawer. */
export const SIDE_MIN_REM = 50;

/** What a list that scrolls to the current row leaves over and under it, in px: a ring around it and some air. */
const ROW_ROOM = 8;
/** One scroll of the page, or of what a host scrolls it in. */
const ONCE = { once: true, capture: true, passive: true };

/** How a player shows its pages: a bar of numbered buttons, or a table of contents. */
export type PageNav = 'bar' | 'contents';

/** What a page holds: something to answer (practice), that and a block of text (both), or neither (theory). */
export type PageKind = 'theory' | 'practice' | 'both';

/** The contents strings of the player namespace: in this module, so a player with the bar never loads them. */
export const contentsMessages: readonly MessageCatalog[] = [
  { namespace: PLAYER_NAMESPACE, locale: 'en', messages: en },
  { namespace: PLAYER_NAMESPACE, locale: 'pl', messages: pl },
];

interface MountedElement {
  readonly element: HTMLElement & PlayerElementApi;
  readonly manifest: ComponentManifest;
  /** Page index. */
  readonly page: number;
}

/** What the player gives the contents when it mounts a view. */
export interface ContentsHost {
  /** The mounted elements in view order, with their page index. */
  readonly mounted: readonly MountedElement[];
  /** The page elements, in order. */
  readonly pages: readonly HTMLElement[];
  /** The UI locale. */
  readonly locale: string;
  /** The player: its width decides where the contents go, its shadow root takes their stylesheets. */
  readonly player: HTMLElement;
  /** The contents moved, beside the card or into a drawer: the player draws its chrome again. */
  moved(): void;
}

/** What the contents show at a render. */
export interface ContentsState {
  /** First and last page on screen (a spread shows two). */
  readonly current: readonly [number, number];
  /** "Page 2 of 4", "Pages 1-2 of 4". */
  readonly counter: string;
  /** Linear navigation: the rows only show. */
  readonly linear: boolean;
  /** The pages show here; else in the player's bar (or there is one), and only what else is at hand does. */
  readonly listed: boolean;
  /** The scratchpad's button, which stands with the contents (player/scratchpad.ts). */
  readonly scratchpad: TemplateResult | typeof nothing;
  /** The time left of a test, over all of it (player/clock.ts); an empty template once it is over. */
  readonly clock: TemplateResult | typeof nothing;
  goTo(index: number): void;
}

export interface Contents {
  /** Beside the card (a player at least `SIDE_MIN_REM` wide, not folded), else behind a button in a drawer. */
  readonly side: boolean;
  /**
   * The width the list takes beside the card, its gap included, in px: what it would take while folded; 0 on a player
   * too narrow for it.
   */
  room(): number;
  /** Folds the list into its drawer even on a wide player (two pages side by side need the room), or unfolds it. */
  fold(on: boolean): void;
  /** The list beside the card, or the button and its drawer. */
  render(state: ContentsState): TemplateResult;
  /** The rows of the pages alone. */
  list(state: ContentsState): TemplateResult;
  /** With reference sheets (player/reference.ts): shows with the pages in the player's bar too, and with one page. */
  readonly sheets?: true;
  /** What of the top of the screen its buttons cover while the page scrolls under them, in px. */
  covered?(): number;
  /** Follows a render of the player. */
  rendered?(): void;
  /** Stops following the player's width. */
  destroy(): void;
}

/** The contents alone, and their parts for the modules that show them with more: the sheets, the scratchpad. */
export interface PageContents extends Contents {
  /** The title with the counter, and the list. */
  panel(state: ContentsState): TemplateResult;
  /** The dialog that holds the panel on a narrow player. */
  drawer(state: ContentsState): TemplateResult;
  /** Opens the drawer, on the page the student is on. */
  open(): void;
  /** Follows a render of the player: a list beside the card shows the page the student is on. */
  rendered(): void;
}

/**
 * What each of `count` pages holds: an element with slots (graded, or open, as a long answer's) makes it practice, and
 * with an ungraded element that wraps rich text (a callout) besides, both; without slots it is theory, whatever it shows
 * (text, pictures, media, flash cards).
 */
export function pageKinds(mounted: readonly MountedElement[], count: number): PageKind[] {
  const answers = new Array<boolean>(count).fill(false);
  const texts = new Array<boolean>(count).fill(false);
  for (const { element, manifest, page } of mounted) {
    if (element.slotIds.length > 0) answers[page] = true;
    else if (!manifest.graded && manifest.content === 'flow') texts[page] = true;
  }
  return answers.map((answer, i) => (answer ? (texts[i] ? 'both' : 'practice') : 'theory'));
}

// Decorative icons (the row's hidden text names the kind): an open book for theory, a pencil for practice.
const ICONS: Readonly<Record<'theory' | 'practice', TemplateResult>> = {
  theory: html`<svg class="contents-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
    <path d="M3 5.5c2.8-.9 5.8-.6 9 1.2 3.2-1.8 6.2-2.1 9-1.2v13c-2.8-.9-5.8-.6-9 1.2-3.2-1.8-6.2-2.1-9-1.2z" />
    <path d="M12 6.7v13.2" />
  </svg>`,
  practice: html`<svg class="contents-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
    <path d="M15.5 4.5l4 4L9 19l-5 1 1-5z" />
    <path d="M13.5 6.5l4 4" />
  </svg>`,
};
/** A decorative icon of one path, 24 by 24. */
export const icon = (path: string): TemplateResult =>
  html`<svg class="contents-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
    <path d=${path} />
  </svg>`;
export const LIST_ICON: TemplateResult = icon('M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01');
export const CLOSE_ICON: TemplateResult = icon('M6 6l12 12M18 6 6 18');

/** The ring around a page's number: a track, and over it an arc for the answered share (in hundredths). */
function ring(share: number): TemplateResult {
  const filled = Math.round(share * 100);
  return html`<svg class="contents-ring" viewBox="0 0 28 28" aria-hidden="true" focusable="false">
    <circle class="contents-track" cx="14" cy="14" r="12.5"></circle>
    ${
      filled > 0
        ? svg`<circle
            class="contents-arc"
            cx="14"
            cy="14"
            r="12.5"
            pathLength="100"
            stroke-dasharray="${filled} 100"
            transform="rotate(-90 14 14)"
          ></circle>`
        : nothing
    }
  </svg>`;
}

export function mountContents(host: ContentsHost): PageContents {
  const { mounted, pages, locale, player } = host;
  const root = player.shadowRoot as ShadowRoot;
  adoptContentsSheet(root);
  const t: Translate = createI18n({
    catalogs: [...playerMessages, ...contentsMessages, ...runtime.catalogs],
  }).translator(locale, PLAYER_NAMESPACE);
  const kinds = pageKinds(mounted, pages.length);
  // An authored label is content: the content's language and direction. "Page n" is UI text.
  const doc = pages[0]?.parentElement ?? null;
  const titles = pages.map((page, index) => {
    const label = page.getAttribute('label');
    return label
      ? { text: label, lang: doc?.lang || null, dir: doc?.dir || null }
      : { text: t('page.heading', { n: index + 1 }), lang: locale, dir: directionOf(locale) };
  });

  const progress = (index: number) => {
    let answered = 0;
    let total = 0;
    for (const { element, page } of mounted) {
      if (page !== index) continue;
      const units = element.units();
      answered += units.answered;
      total += units.total;
    }
    return { answered, total };
  };

  const row = (state: ContentsState, index: number) => {
    const { answered, total } = progress(index);
    const answer = total === 0 ? null : answered >= total ? 'done' : answered === 0 ? 'none' : 'partial';
    const kind = kinds[index] ?? 'theory';
    const title = titles[index];
    const [first, last] = state.current;
    const current = index >= first && index <= last ? 'step' : nothing;
    // What a row says: its number and title as shown, then what the page holds and how much is answered, in the UI
    // language. A button takes it as its name, whole (the boxes of its parts would put spaces in it); a row that only
    // shows (linear navigation) says the rest in hidden text after the title.
    const ringed = answer === null ? nothing : ring(answered / total);
    const kindIcons = html`${kind === 'practice' ? nothing : ICONS.theory}${kind === 'theory' ? nothing : ICONS.practice}`;
    const more = `, ${t('contents.kind', { kind })}${answer === null ? '' : `, ${t('contents.progress', { state: answer })}`}`;
    const body = (hidden: string | typeof nothing) =>
      html`<span class="contents-number" data-progress=${answer ?? nothing}>${ringed}<span>${index + 1}</span></span> <span class="contents-label" lang=${title?.lang ?? nothing} dir=${title?.dir ?? nothing}>${title?.text}${hidden === nothing ? nothing : html`<span class="astl-vh" lang=${locale}>${hidden}</span>`}</span><span class="contents-kinds">${kindIcons}</span>`;
    return html`<li>
      ${
        state.linear
          ? html`<span class="contents-item" part="contents-item" aria-current=${current}>${body(more)}</span>`
          : html`<button
              type="button"
              class="contents-item"
              part="contents-item"
              aria-current=${current}
              aria-label=${`${index + 1} ${title?.text}${more}`}
              @click=${(event: Event) => {
                // The drawer first: closing gives the focus back to its button, the page then takes it.
                (event.currentTarget as HTMLElement).closest('dialog')?.close();
                state.goTo(index);
              }}
            >
              ${body(nothing)}
            </button>`
      }
    </li>`;
  };

  /** The pages on screen, and those whose rows came into view last. */
  let current: ContentsState['current'] = [0, 0];
  let seen = '';
  const list = (state: ContentsState) => {
    current = state.current;
    return html`<ol class="contents-list">
      ${pages.map((_, index) => row(state, index))}
    </ol>`;
  };
  /** The list beside the card, and the part of its panel that scrolls. */
  const scroller = () => {
    const list = root.querySelector<HTMLElement>('.contents .contents-list');
    const panel = list?.closest('.contents');
    let box = list?.parentElement ?? null;
    while (box !== null && getComputedStyle(box).overflowY !== 'auto')
      box = box === panel ? null : box.parentElement;
    return list && box ? { list, box, zoom: player.currentCSSZoom || 1 } : null;
  };
  // Below what a host shows over the player, before the page scrolls, the list goes on under the screen, and its last
  // rows with it. For one of them to come into view the list gets that much room at its end: never more than there is of
  // it under the screen, so nobody sees it. The panel keeps its size, and the page's scroll takes the room back.
  let spare = 0;
  const makeRoom = () => {
    const found = scroller();
    if (found === null) return;
    const { list, box, zoom } = found;
    spare = Math.max(0, Math.min(spare, (box.getBoundingClientRect().bottom - innerHeight) / zoom));
    if (spare === 0) box.style.blockSize = '';
    else box.style.blockSize ||= getComputedStyle(box).blockSize;
    list.style.paddingBlockEnd = spare === 0 ? '' : `${spare}px`;
    if (spare > 0) for (const type of ['scroll', 'resize']) addEventListener(type, makeRoom, ONCE);
  };
  // A list taller than the screen scrolls by itself beside the card: the rows of the pages on screen come into view when
  // the pages change and when the list comes to show, by as little as that takes, and the page behind it stays. Between
  // them it is where the student scrolled it. With the first page, so is what stands over the rows.
  const rendered = () => {
    const rows = root.querySelectorAll<HTMLElement>('.contents .contents-item[aria-current]');
    const first = rows[0];
    const last = rows[rows.length - 1];
    const now = first?.offsetHeight ? current.join() : '';
    if (now === seen) return;
    seen = now;
    const found = scroller();
    if (now === '' || first === undefined || last === undefined || found === null) return;
    const { box, zoom } = found;
    let { top, bottom } = box.getBoundingClientRect();
    // Into the part of the list that is on the screen; into the list where none of it is.
    if (top < innerHeight && bottom > 0) [top, bottom] = [Math.max(top, 0), Math.min(bottom, innerHeight)];
    // Rectangles are in the screen's px, a scroll in the page's own.
    const above = (first.getBoundingClientRect().top - top) / zoom - ROW_ROOM;
    const below = (last.getBoundingClientRect().bottom - bottom) / zoom + ROW_ROOM;
    const by = Math.min(current[0] === 0 ? -box.scrollTop : above, Math.max(0, below));
    const left = box.scrollHeight - box.clientHeight - box.scrollTop;
    if (by > left + 1) {
      spare += by - left;
      makeRoom();
    }
    box.scrollTop += by;
  };

  const head = (state: ContentsState, close: TemplateResult | typeof nothing) =>
    html`<div class="contents-head">
      <div class="contents-heading">
        <h2 class="contents-title" part="contents-title" id="contents-title">${t('contents.title')}</h2>
        <p class="contents-counter">${state.counter}</p>
      </div>
      ${close}
    </div>`;

  const panel = (state: ContentsState) => html`${head(state, nothing)} ${list(state)}`;

  // Beside the card once the player is wide enough (in the root font size), now and on every resize, unless two pages
  // side by side need the room: then in the drawer.
  let wide = false;
  let folded = false;
  let side = false;
  const place = () => {
    const next = wide && !folded;
    if (next === side) return;
    side = next;
    host.moved();
  };
  const measure = (width: number) => {
    const rem = Number.parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
    wide = width >= SIDE_MIN_REM * rem;
    root
      .querySelector<HTMLElement>('.root')
      ?.style.setProperty('--astl-zoom', `${player.currentCSSZoom || 1}`);
    place();
  };
  // A frame later, outside the observer's delivery: where the list stands changes the size it reports. Not while the
  // player is hidden, nor once it is taken off the page: the list stays where it was.
  let frame = 0;
  const observer = new ResizeObserver(() => {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => {
      if (player.clientWidth > 0) measure(player.clientWidth);
    });
  });
  observer.observe(player);
  measure(player.clientWidth);

  const open = () => {
    const dialog = root.querySelector<HTMLDialogElement>('.contents-drawer');
    dialog?.showModal();
    dialog?.querySelector<HTMLElement>('.contents-item[aria-current]')?.focus();
  };
  const drawer = (state: ContentsState) => {
    const close = html`<button
      type="button"
      class="contents-close"
      aria-label=${t('contents.close')}
      @click=${(event: Event) => (event.currentTarget as HTMLElement).closest('dialog')?.close()}
    >
      ${CLOSE_ICON}
    </button>`;
    return html`<dialog
      class="contents-drawer"
      part="contents-drawer"
      aria-labelledby="contents-title"
      @click=${(event: Event) => {
        // The panel fills the dialog: a click on the dialog itself is on its backdrop.
        if (event.target === event.currentTarget) (event.currentTarget as HTMLDialogElement).close();
      }}
    >
      <div class="contents-panel">
        ${head(state, close)}
        <nav aria-labelledby="contents-title">${list(state)}</nav>
      </div>
    </dialog>`;
  };

  return {
    get side() {
      return side;
    },
    room() {
      // The grid's first track and its gap, in the units the player's own width comes in (a rectangle on screen would
      // carry a zoom of the page, as larger text sets it). Folded, what they would take: a probe as wide as both, in
      // the player's root so it reads the host's size, placed out of the flow and invisible, and taken out again.
      if (!wide) return 0;
      const grid = side ? root.querySelector('.root[data-contents="side"]') : null;
      if (grid !== null) {
        const style = getComputedStyle(grid);
        return (
          (Number.parseFloat(style.gridTemplateColumns) || 0) + (Number.parseFloat(style.columnGap) || 0)
        );
      }
      const parent = root.querySelector('.root');
      if (parent === null) return 0;
      const probe = document.createElement('div');
      probe.style.setProperty('position', 'absolute');
      probe.style.setProperty('visibility', 'hidden');
      probe.style.setProperty('block-size', '0');
      probe.style.setProperty('inline-size', 'calc(var(--astl-contents-size, 20rem) + var(--astl-space-5))');
      parent.append(probe);
      const width = Number.parseFloat(getComputedStyle(probe).inlineSize) || 0;
      probe.remove();
      return width;
    },
    fold(on) {
      if (on === folded) return;
      folded = on;
      place();
    },
    destroy() {
      observer.disconnect();
      cancelAnimationFrame(frame);
      for (const type of ['scroll', 'resize']) removeEventListener(type, makeRoom, ONCE);
    },
    list,
    panel,
    drawer,
    open,
    rendered,
    render(state) {
      if (side) {
        return html`<nav class="contents" part="contents" aria-labelledby="contents-title">${panel(state)}</nav>`;
      }
      return html`<div class="contents-bar">
        <button type="button" class="contents-button" part="contents-button" aria-haspopup="dialog" @click=${open}>
          ${LIST_ICON}<span class="contents-open">${t('contents.title')}</span> <span class="contents-counter">${state.counter}</span>
        </button>
        ${drawer(state)}
      </div>`;
    },
  };
}

// The rows: number, title, kinds; the number in a ring on pages with something to answer.
const rowStyles = css`
  .contents-icon {
    flex: none;
    inline-size: 1.25rem;
    block-size: 1.25rem;
    fill: none;
    stroke: currentColor;
    stroke-width: 2;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
  .contents-head {
    display: flex;
    align-items: start;
    gap: var(--astl-space-3);
    padding-block-end: var(--astl-space-3);
    padding-inline: var(--astl-space-3);
  }
  .contents-heading {
    flex: 1;
    min-inline-size: 0;
  }
  .contents-title {
    margin: 0;
    font-size: var(--astl-size-ui);
    font-weight: 800;
    line-height: 1.3;
  }
  .contents-counter {
    margin: 0;
    color: var(--astl-ink-muted);
    font-size: var(--astl-size-small);
    font-weight: 600;
  }
  .contents-list {
    display: grid;
    gap: 2px;
    margin: 0;
    padding: 0;
    list-style: none;
  }
  .contents-item {
    box-sizing: border-box;
    display: grid;
    grid-template-columns: 1.75rem minmax(0, 1fr) auto;
    align-items: center;
    column-gap: var(--astl-space-3);
    inline-size: 100%;
    min-block-size: var(--astl-target-min);
    padding-block: var(--astl-space-1);
    padding-inline: var(--astl-space-3);
    border: 0;
    border-radius: var(--astl-radius-s);
    background: transparent;
    color: var(--astl-ink);
    font: inherit;
    line-height: 1.3;
    text-align: start;
  }
  button.contents-item {
    cursor: pointer;
  }
  button.contents-item:hover {
    background: color-mix(in srgb, var(--astl-accent-soft) 40%, transparent);
  }
  .contents-number {
    display: grid;
    place-items: center;
    inline-size: 1.75rem;
    block-size: 1.75rem;
    color: var(--astl-ink-muted);
    font-size: var(--astl-size-small);
    font-weight: 700;
    font-variant-numeric: tabular-nums;
  }
  .contents-number > * {
    grid-area: 1 / 1;
  }
  .contents-ring {
    inline-size: 100%;
    block-size: 100%;
    fill: none;
    stroke-width: 2.5;
  }
  .contents-track {
    stroke: var(--astl-line);
  }
  .contents-arc {
    stroke: var(--astl-accent);
    stroke-linecap: round;
  }
  .contents-number[data-progress='done'] {
    color: var(--astl-accent);
  }
  .contents-number[data-progress='done'] .contents-track {
    fill: var(--astl-accent-soft);
    stroke: var(--astl-accent);
  }
  .contents-label {
    font-weight: 600;
    overflow-wrap: break-word;
  }
  .contents-kinds {
    display: flex;
    gap: 2px;
    color: var(--astl-ink-muted);
  }
  .contents-item[aria-current] {
    background: var(--astl-accent-soft);
  }
  .contents-item[aria-current] .contents-label {
    font-weight: 800;
  }
  .contents-item[aria-current] :is(.contents-number, .contents-kinds) {
    color: var(--astl-accent);
  }
`;

// Where the soft fill does not show (hc, forced colours) the current row gets an edge; under forced colours the ring
// keeps its two colours (GrayText and Highlight), so a share still shows.
const contrastStyles = css`
  :host([data-theme='hc']) .contents-item[aria-current] {
    outline: var(--astl-outline-width) solid var(--astl-accent);
    outline-offset: calc(-1 * var(--astl-outline-width));
  }
  @media (forced-colors: active) {
    .contents-item[aria-current] {
      outline: var(--astl-outline-width) solid;
      outline-offset: calc(-1 * var(--astl-outline-width));
    }
    .contents-ring {
      forced-color-adjust: none;
    }
  }
`;

// Wide: the list in a column of its own beside the card, the chrome in the other; it stays in view while the page
// scrolls and scrolls by itself when it is taller than the screen. In a page that enlarges itself with `zoom` 100dvh is
// taller than the screen by as much, so it is divided by the zoom, read with the player's width. The last row of the
// grid takes what the list is taller than the card, so the card's rows keep their sizes.
const sideStyles = css`
  .root[data-contents='side'] {
    display: grid;
    grid-template-columns: var(--astl-contents-size, 20rem) minmax(0, 760px);
    grid-template-rows: repeat(5, auto) 1fr;
    column-gap: var(--astl-space-5);
    row-gap: 0;
    justify-content: center;
    align-items: start;
  }
  .root[data-contents='side'][data-spread] {
    grid-template-columns: var(--astl-contents-size, 20rem) minmax(0, calc(1520px - var(--astl-outline-width)));
  }
  .root[data-contents='side'] > * {
    grid-column: 2;
    margin-inline: 0;
  }
  .root[data-contents='side'] > * + * {
    margin-block-start: var(--astl-space-4);
  }
  .root[data-contents='side'] > .contents + * {
    margin-block-start: 0;
  }
  .root[data-contents='side'] > .contents {
    position: sticky;
    inset-block-start: var(--astl-space-4);
    grid-column: 1;
    grid-row: 1 / -1;
    max-inline-size: none;
    max-block-size: calc(100dvh / var(--astl-zoom, 1) - 2 * var(--astl-space-4));
    overflow-y: auto;
    padding-block: var(--astl-space-4) var(--astl-space-2);
    padding-inline: var(--astl-space-2);
    border: var(--astl-outline-width) solid var(--astl-line);
    border-radius: var(--astl-radius-l);
    background: var(--astl-surface);
  }
`;

// Narrow: the button on top, the drawer from the start edge over the page, which dims behind it in every theme and does
// not scroll on when the list reaches its end. It slides in, not with reduced motion (the durations are 0 then).
const drawerStyles = css`
  .contents-button {
    box-sizing: border-box;
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--astl-space-1) var(--astl-space-2);
    inline-size: 100%;
    min-block-size: var(--astl-target-min);
    padding-block: var(--astl-space-2);
    padding-inline: var(--astl-space-4);
    border: var(--astl-outline-width) solid var(--astl-outline);
    border-radius: var(--astl-radius-m);
    background: var(--astl-surface);
    color: var(--astl-ink);
    font: inherit;
    font-weight: 800;
    text-align: start;
    cursor: pointer;
  }
  .contents-button:hover {
    background: var(--astl-accent-soft);
  }
  .contents-button .contents-counter {
    margin-inline-start: auto;
  }
  .contents-drawer {
    position: fixed;
    inset-block: 0;
    inset-inline: 0 auto;
    box-sizing: border-box;
    inline-size: var(--astl-contents-drawer-size, min(80%, 24rem));
    max-inline-size: 100%;
    block-size: 100%;
    max-block-size: 100%;
    margin: 0;
    padding: 0;
    border: 0;
    border-inline-end: var(--astl-outline-width) solid var(--astl-line);
    border-start-end-radius: var(--astl-radius-l);
    border-end-end-radius: var(--astl-radius-l);
    background: var(--astl-surface);
    color: var(--astl-ink);
    overflow-y: auto;
    overscroll-behavior: contain;
    translate: 0;
    transition: translate var(--astl-duration-normal) ease-out;
  }
  .contents-drawer::backdrop {
    backdrop-filter: brightness(0.5);
  }
  @starting-style {
    .contents-drawer[open] {
      translate: -100%;
    }
    .contents-drawer[open]:dir(rtl) {
      translate: 100%;
    }
  }
  .contents-panel {
    box-sizing: border-box;
    min-block-size: 100%;
    padding-block: var(--astl-space-5) var(--astl-space-4);
    padding-inline: var(--astl-space-2);
  }
  .contents-close {
    display: grid;
    flex: none;
    place-items: center;
    inline-size: var(--astl-target-min);
    block-size: var(--astl-target-min);
    margin-block-start: calc(-1 * var(--astl-space-2));
    padding: 0;
    border: 0;
    border-radius: 50%;
    background: transparent;
    color: var(--astl-ink);
    cursor: pointer;
  }
  .contents-close:hover {
    background: var(--astl-accent-soft);
  }
  .contents-close .contents-icon {
    inline-size: 1.5rem;
    block-size: 1.5rem;
  }
`;

const contentsSheets = [rowStyles, contrastStyles, sideStyles, drawerStyles]
  .map((part) => part.styleSheet)
  .filter((sheet): sheet is CSSStyleSheet => sheet !== undefined);

/** Adopts the contents' stylesheets in a player's root, once. */
export function adoptContentsSheet(root: Node): void {
  if (!(root instanceof ShadowRoot)) return;
  const missing = contentsSheets.filter((sheet) => !root.adoptedStyleSheets.includes(sheet));
  if (missing.length > 0) root.adoptedStyleSheets = [...root.adoptedStyleSheets, ...missing];
}
