/**
 * Reference sheets in the player (`<astl-reference>` beside a view's pages: formulas, a periodic table, a rule of
 * grammar), in a module of its own: a view without them never loads it. Without it (or when its chunk fails) the
 * exercise plays without its sheets.
 *
 * They share the panel of the table of contents (player/contents.ts), beside the card on a wide player and in a drawer
 * on a narrow one: two tabs, the contents and the sheets. Where the pages are not listed there (a view of one page, or
 * `page-nav="bar"`) the panel holds the sheets alone; with the bar it opens in its drawer at any width, from a button
 * above the card. The tab lists the sheets, one opens in the list's place under its name (a single sheet at once, with
 * no list), and "Enlarge" shows it in a large dialog, for a table wider than any panel. A sheet is no page: opening one
 * turns nothing, answers nothing and checks nothing, whatever the policy. The panel keeps its tab, the open sheet and
 * how far each is scrolled until another view loads.
 *
 * All sheets stand in one element, the region that scrolls (`.reference-sheet`), which moves between the panel, the
 * drawer and the dialog: one copy of their ids, and what plays in one plays on where the browser can move it whole. Its
 * content is styled as the card's (`.canvas`), in the panel in the size of the UI.
 *
 * The buttons that open the drawer stay at the top of the screen while the page scrolls, and a field that takes the
 * focus or a key under them comes out below them.
 *
 * Hosts style the parts of the table of contents, and `contents-bar`, `contents-tab`, `reference-button`,
 * `reference-title`, `reference-sheet` and `reference-dialog`.
 */
import { createI18n, DOC_TAG, type MessageCatalog, type Translate } from '@astl/core';
import { css, html, nothing, type TemplateResult } from 'lit';
import en from '../messages/reference/en.json' with { type: 'json' };
import pl from '../messages/reference/pl.json' with { type: 'json' };
import { PLAYER_NAMESPACE, playerMessages } from '../messages.js';
import { runtime } from '../runtime.js';
import {
  CLOSE_ICON,
  type Contents,
  type ContentsHost,
  type ContentsState,
  contentsMessages,
  icon,
  LIST_ICON,
  mountContents,
} from './contents.js';

/** The strings of the sheets in the player namespace: in this module, so a view without sheets never loads them. */
export const referenceMessages: readonly MessageCatalog[] = [
  { namespace: PLAYER_NAMESPACE, locale: 'en', messages: en },
  { namespace: PLAYER_NAMESPACE, locale: 'pl', messages: pl },
];

/** What the player gives the sheets when it mounts a view that has any. */
export interface ReferenceHost extends ContentsHost {
  /** The sheets in the view's order, taken out of its document, their elements attached. */
  readonly sheets: readonly HTMLElement[];
  /** The view's document (`astl-doc`): the sheets have its language, direction and styles. */
  readonly doc: HTMLElement;
  /** Draws the player's chrome again. */
  redraw(): void;
  /** Marks content drawn outside the card as narrow or not (`data-tight`), as the player marks the card. */
  fit(content: HTMLElement): void;
}

type Tab = 'contents' | 'reference';

const SHEET_ICON = icon('M6 3.5h8l4.5 4.5v12.5H6zM14 3.5V8h4.5M9.25 12.5h6M9.25 16.5h6');
const NEXT_ICON = icon('M9 5l7 7-7 7');
const BACK_ICON = icon('M15 5l-7 7 7 7');
const ENLARGE_ICON = icon('M14 4h6v6M20 4l-7 7M10 20H4v-6M4 20l7-7');

/** Moves `node` into `place`: without a stop for what plays in it where the browser can (`moveBefore`). */
function move(node: HTMLElement, place: HTMLElement): void {
  if (node.isConnected && 'moveBefore' in place) place.moveBefore(node, null);
  else place.append(node);
}

/** Closes a dialog at a click beside it: what is in it fills it, so a click on the dialog itself is on its backdrop. */
const closeBeside = (event: Event): void => {
  if (event.target === event.currentTarget) (event.currentTarget as HTMLDialogElement).close();
};
/** Closes the dialog a button stands in. */
const closeAround = (event: Event): void => {
  (event.currentTarget as HTMLElement).closest('dialog')?.close();
};

/** The table of contents with the view's reference sheets in it, or the sheets alone where the pages are not listed. */
export function mountReference(host: ReferenceHost): Contents {
  const { sheets, doc, locale, player } = host;
  const root = player.shadowRoot as ShadowRoot;
  const contents = mountContents(host);
  adoptReferenceSheet(root);
  const t: Translate = createI18n({
    catalogs: [...playerMessages, ...contentsMessages, ...referenceMessages, ...runtime.catalogs],
  }).translator(locale, PLAYER_NAMESPACE);
  const find = <T extends HTMLElement>(selector: string) => root.querySelector<T>(selector);
  // A sheet's name is content: in its language and direction, else the document's.
  const titles = sheets.map((one) => ({
    text: one.getAttribute('label') ?? '',
    lang: one.lang || doc.lang || nothing,
    dir: one.dir || doc.dir || nothing,
  }));

  // The sheets in a document of their own beside the card's, with its attributes (its styles through the CSSOM, which a
  // strict CSP allows).
  const home = document.createElement(DOC_TAG);
  for (const { name, value } of doc.attributes) if (name !== 'style') home.setAttribute(name, value);
  home.style.cssText = doc.style.cssText;
  home.append(...sheets);
  const body = document.createElement('div');
  body.className = 'canvas';
  body.append(home);
  const sheet = document.createElement('div');
  sheet.className = 'reference-sheet';
  sheet.setAttribute('part', 'reference-sheet');
  sheet.setAttribute('role', 'region');
  sheet.setAttribute('aria-labelledby', 'reference-title');
  sheet.append(body);

  let tab: Tab = 'contents';
  let open: number | null = sheets.length === 1 ? 0 : null;
  let enlarged = false;
  /** How far each sheet is scrolled in the panel, in px. */
  const tops = sheets.map(() => 0);
  /** What takes the focus once the chrome is drawn again. */
  let next: string | null = null;
  /** The open sheet and its place when last seen on screen. */
  let seen = '';
  const card = find('.root > .canvas');
  /** The bar over the card, which stays at the top of the window: none beside a panel. */
  let above: HTMLElement | null = null;

  const go = (focus: string) => {
    next = focus;
    host.redraw();
  };
  const show = (index: number | null, focus: string) => {
    open = index;
    go(focus);
  };
  const select = (to: Tab) => {
    tab = to;
    go(`#${to}-tab`);
  };

  /** A stop of the keyboard while it scrolls, so the arrows scroll it. */
  const reach = () => {
    if (sheet.scrollHeight > sheet.clientHeight) sheet.tabIndex = 0;
    else sheet.removeAttribute('tabindex');
  };
  /** The sheets where the open one shows now, scrolled as it was: after a render, and as a dialog opens or closes. */
  const settle = () => {
    const over = find('.reference-bar');
    if (over !== above) {
      if (above !== null) sizes.unobserve(above);
      above = over;
      if (over === null) card?.style.removeProperty('--astl-sticky-top');
      else sizes.observe(over);
    }
    const place = find(enlarged ? '.reference-large' : '.reference-place');
    if (place === null) return;
    if (sheet.parentElement !== place) move(sheet, place);
    for (const [index, one] of sheets.entries()) one.hidden = index !== open;
    const now = sheet.clientHeight === 0 || open === null ? '' : `${enlarged} ${open}`;
    if (now !== '' && now !== seen) {
      host.fit(body);
      const top = enlarged ? 0 : (tops[open as number] ?? 0);
      // On a short screen the whole panel or drawer scrolls, not the sheet in it.
      for (const scroller of [sheet, sheet.closest('.contents,.contents-drawer')]) {
        if (scroller !== null) scroller.scrollTop = top;
      }
      reach();
    }
    seen = now;
  };

  const off = new AbortController();
  const { signal } = off;
  root.addEventListener(
    'scroll',
    ({ target }) => {
      if (open === null || enlarged || sheet.clientHeight === 0) return;
      if (target instanceof Element && target.contains(sheet)) tops[open] = target.scrollTop;
    },
    { capture: true, passive: true, signal },
  );
  // A frame later: what it writes changes sizes, which an update inside the observer's callback would report again.
  let frame = 0;
  const sizes = new ResizeObserver(() => {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => {
      // What else stays at the top of the window, a drawing board's tools, stays under the bar.
      if (above !== null) card?.style.setProperty('--astl-sticky-top', `${above.offsetHeight}px`);
      if (sheet.clientHeight === 0) return;
      host.fit(body);
      reach();
    });
  });
  sizes.observe(sheet);
  sizes.observe(body);

  const covered = () => {
    const bar = contents.side ? null : find('.reference-bar');
    return bar === null ? 0 : Math.max(0, bar.getBoundingClientRect().bottom);
  };
  // Not a page's heading, which the player brings into view itself, nor a field that shows a third of the screen.
  const uncover = (event: Event) => {
    const field = event.composedPath()[0];
    if (!(field instanceof HTMLElement) || field.matches('.canvas, .astl-page-heading')) return;
    const edge = covered();
    const { top, bottom } = field.getBoundingClientRect();
    if (edge === 0 || top >= edge || bottom - edge > innerHeight / 3) return;
    field.style.setProperty('scroll-margin-block-start', `calc(${edge}px + var(--astl-space-2))`);
    field.scrollIntoView({ block: 'nearest', behavior: 'instant' });
    field.style.removeProperty('scroll-margin-block-start');
  };
  card?.addEventListener('focusin', uncover, { signal });
  card?.addEventListener('input', uncover, { signal });

  // The button takes the focus first (Safari gives a pressed button none): a dialog gives it back to what had it.
  const openDrawer = (event: Event, to: Tab) => {
    (event.currentTarget as HTMLElement).focus();
    tab = to;
    find<HTMLDialogElement>('.contents-drawer')?.showModal();
    if (to === 'contents') go('.contents-item[aria-current]');
    else go(open === null ? '.reference-item' : '.reference-title');
  };
  const enlarge = (event: Event) => {
    const dialog = find<HTMLDialogElement>('.reference-dialog');
    const place = find('.reference-place');
    if (dialog === null || place === null) return;
    (event.currentTarget as HTMLElement).focus();
    // The panel keeps its size while its sheet is in the dialog.
    place.style.setProperty('block-size', `${place.offsetHeight}px`);
    enlarged = true;
    dialog.showModal();
    settle();
    dialog.querySelector('h2')?.focus();
  };
  const reduce = () => {
    enlarged = false;
    find('.reference-place')?.style.removeProperty('block-size');
    settle();
  };

  // Two tabs: either arrow goes to the other one, round the corner too, so right to left there is nothing to mirror.
  const onTabKey = (event: KeyboardEvent) => {
    const other = tab === 'contents' ? 'reference' : 'contents';
    const keys: Record<string, Tab> = {
      ArrowLeft: other,
      ArrowRight: other,
      Home: 'contents',
      End: 'reference',
    };
    const to = keys[event.key];
    if (to === undefined) return;
    event.preventDefault();
    select(to);
  };

  const tabs = () => html`<div
    class="reference-tabs"
    role="tablist"
    aria-label=${t('reference.tabs')}
    @keydown=${onTabKey}
  >
    ${(['contents', 'reference'] as const).map(
      (name) => html`<button
        type="button"
        class="reference-tab"
        part="contents-tab"
        role="tab"
        id=${`${name}-tab`}
        aria-controls=${`${name}-tabpanel`}
        aria-selected=${name === tab ? 'true' : 'false'}
        tabindex=${name === tab ? 0 : -1}
        @click=${() => select(name)}
      >
        ${t(`${name}.title`)}
      </button>`,
    )}
  </div>`;

  const rows = (listed: boolean) => html`<ul
    class="contents-list reference-list"
    aria-labelledby=${listed ? nothing : 'reference-heading'}
  >
    ${titles.map(
      (title, index) => html`<li>
        <button
          type="button"
          class="contents-item reference-item"
          part="contents-item"
          @click=${() => show(index, '.reference-title')}
        >
          ${SHEET_ICON}<span class="contents-label" lang=${title.lang} dir=${title.dir}>${title.text}</span
          >${NEXT_ICON}
        </button>
      </li>`,
    )}
  </ul>`;

  /** What stands over a list or a sheet: the way back or, without tabs, what the panel holds; then its buttons. */
  const head = (listed: boolean, close: TemplateResult | typeof nothing) => {
    const back = open !== null && sheets.length > 1;
    if (listed && open === null) return nothing;
    return html`<div class="reference-head">
      ${
        back
          ? html`<button
              type="button"
              class="reference-action reference-back"
              aria-label=${t('reference.back')}
              @click=${() => show(null, `.reference-list > :nth-child(${(open ?? 0) + 1}) > button`)}
            >
              ${BACK_ICON}${t('reference.list')}
            </button>`
          : listed
            ? nothing
            : html`<p class="reference-heading" id="reference-heading">${t('reference.title')}</p>`
      }
      ${
        open === null
          ? nothing
          : html`<button type="button" class="reference-action reference-enlarge" @click=${enlarge}>
              ${ENLARGE_ICON}${t('reference.enlarge')}
            </button>`
      }
      ${listed ? nothing : close}
    </div>`;
  };

  const panel = (state: ContentsState, close: TemplateResult | typeof nothing) => {
    const { listed } = state;
    const title = open === null ? undefined : titles[open];
    return html`${
      listed
        ? html`<div class="reference-top">${tabs()}${close}</div>
            <div
              class="reference-scroll"
              role="tabpanel"
              id="contents-tabpanel"
              aria-labelledby="contents-tab"
              tabindex=${state.linear ? 0 : nothing}
              ?hidden=${tab !== 'contents'}
            >
              <p class="contents-counter">${state.counter}</p>
              <nav aria-labelledby="contents-tab">${contents.list(state)}</nav>
            </div>`
        : nothing
    }
      <div
        class="reference-pane"
        id="reference-tabpanel"
        role=${listed ? 'tabpanel' : nothing}
        aria-labelledby=${listed ? 'reference-tab' : nothing}
        ?hidden=${listed && tab !== 'reference'}
      >
        ${head(listed, close)}
        ${
          title === undefined
            ? rows(listed)
            : html`<h2
                class="reference-title"
                part="reference-title"
                id="reference-title"
                tabindex="-1"
                lang=${title.lang}
                dir=${title.dir}
                >${title.text}</h2
              >`
        }
        <div class="reference-place" ?hidden=${open === null}></div>
      </div>`;
  };

  /** The dialog of "Enlarge", beside the panel: it stays where it is when the panel moves into the drawer or out. */
  const large = () => {
    const title = titles[open ?? 0];
    return html`<dialog
      class="reference-dialog"
      part="reference-dialog"
      aria-labelledby="reference-dialog-title"
      @close=${reduce}
      @click=${closeBeside}
    >
      <div class="reference-dialog-head">
        <h2 id="reference-dialog-title" tabindex="-1" lang=${title?.lang ?? nothing} dir=${title?.dir ?? nothing}
          >${title?.text}</h2
        >
        <button
          type="button"
          class="contents-close reference-close"
          aria-label=${t('reference.close')}
          @click=${closeAround}
        >
          ${CLOSE_ICON}
        </button>
      </div>
      <div class="reference-large"></div>
      <div class="astl-vh live" aria-live="polite"></div>
    </dialog>`;
  };

  const bar = (state: ContentsState) => {
    const { listed } = state;
    const [first, last] = state.current;
    const total = host.pages.length;
    const counter =
      last > first
        ? t('reference.counter.spread', { from: first + 1, to: last + 1, total })
        : t('reference.counter', { n: first + 1, total });
    const close = html`<button
      type="button"
      class="contents-close"
      aria-label=${t('reference.close')}
      @click=${closeAround}
    >
      ${CLOSE_ICON}
    </button>`;
    return html`<div class="contents-bar reference-bar" part="contents-bar">
      <div class="reference-buttons">
        ${
          listed
            ? html`<button
                type="button"
                class="contents-button"
                part="contents-button"
                aria-haspopup="dialog"
                @click=${(event: Event) => openDrawer(event, 'contents')}
              >
                ${LIST_ICON}<span class="reference-line"
                  ><span class="contents-open">${t('contents.title')}</span> <span class="contents-counter">${counter}</span></span
                >
              </button>`
            : nothing
        }
        <button
          type="button"
          class="contents-button reference-button"
          part="contents-button reference-button"
          aria-haspopup="dialog"
          @click=${(event: Event) => openDrawer(event, 'reference')}
        >
          ${SHEET_ICON}<span>${t('reference.title')}</span>
        </button>
      </div>
      <dialog
        class="contents-drawer reference-drawer"
        part="contents-drawer"
        aria-label=${t(listed ? 'reference.tabs' : 'reference.title')}
        ?data-sheet=${open !== null && (!listed || tab === 'reference')}
        @close=${settle}
        @click=${closeBeside}
      >
        <div class="contents-panel">${panel(state, close)}</div>
        <div class="astl-vh live" aria-live="polite"></div>
      </dialog>
    </div>`;
  };

  return {
    get side() {
      return contents.side;
    },
    sheets: true,
    room: contents.room,
    fold: contents.fold,
    list: contents.list,
    covered,
    render: (state) =>
      html`${
        contents.side
          ? html`<div class="contents reference-panel" part="contents" data-own-keys>${panel(state, nothing)}</div>`
          : bar(state)
      }${large()}`,
    rendered() {
      settle();
      if (next === null) return;
      const target = next;
      next = null;
      find(target)?.focus();
    },
    destroy() {
      contents.destroy();
      sizes.disconnect();
      cancelAnimationFrame(frame);
      card?.style.removeProperty('--astl-sticky-top');
      off.abort();
    },
  };
}

// The panel, beside the card or in the drawer: what stands at its top stays there (the tabs, the way back, the sheet's
// name), and the list or the sheet under them scrolls by itself. Their paddings are the room a focus ring takes: a box
// that scrolls cuts at its edge. On a short screen (a phone on its side) the whole panel scrolls instead. Beside the
// card the page scrolls on where a sheet ends: while the page is at its top, the panel ends under the screen's edge. In
// the drawer and the dialog the page behind stays. The tabs share their line in halves while each keeps its words
// whole; with no room for that they stand one under the other, and a word wider than the panel breaks.
const panelStyles = css`
  .root[data-contents='side'] > .reference-panel,
  .reference-drawer > .contents-panel {
    display: flex;
    flex-direction: column;
    padding: 0;
    overflow: hidden;
  }
  .reference-drawer > .contents-panel {
    block-size: 100%;
    min-block-size: 0;
  }
  .reference-top {
    container-type: inline-size;
    display: flex;
    flex: none;
    align-items: center;
    gap: var(--astl-space-1);
    padding: var(--astl-space-2) var(--astl-space-2) 0;
  }
  .reference-tabs {
    display: flex;
    flex: 1;
    flex-wrap: wrap;
    gap: var(--astl-space-1);
    min-inline-size: 0;
    padding: var(--astl-space-1);
    border-radius: calc(var(--astl-radius-s) + var(--astl-space-1) + var(--astl-outline-width));
    background: color-mix(in srgb, var(--astl-line) 45%, var(--astl-canvas));
  }
  .reference-tab {
    box-sizing: border-box;
    flex: 1 1 0;
    min-inline-size: min-content;
    min-block-size: var(--astl-target-min);
    padding-block: 0;
    padding-inline: var(--astl-space-2);
    border: var(--astl-outline-width) solid transparent;
    border-radius: var(--astl-radius-s);
    background: transparent;
    color: var(--astl-ink-muted);
    font: inherit;
    font-size: 0.9375rem;
    font-weight: 800;
    overflow-wrap: break-word;
    cursor: pointer;
  }
  @container (inline-size < 11rem) {
    .reference-tab {
      flex-basis: 100%;
      min-inline-size: 0;
    }
  }
  .reference-tab:hover {
    color: var(--astl-ink);
  }
  .reference-tab[aria-selected='true'] {
    border-color: var(--astl-outline);
    background: var(--astl-surface);
    color: var(--astl-ink);
  }
  .reference-scroll,
  .reference-list,
  .reference-sheet {
    min-block-size: 0;
    overflow-y: auto;
  }
  dialog :is(.reference-scroll, .reference-list, .reference-sheet) {
    overscroll-behavior: contain;
  }
  .reference-scroll {
    padding: var(--astl-space-3) var(--astl-space-2) var(--astl-space-2);
  }
  .reference-scroll > .contents-counter {
    padding: 0 var(--astl-space-3) var(--astl-space-2);
  }
  .reference-pane,
  .reference-place,
  .reference-large {
    display: flex;
    flex-direction: column;
    min-block-size: 0;
  }
  .reference-pane {
    padding-block-start: var(--astl-space-2);
  }
  .reference-top ~ .reference-pane {
    padding-block-start: calc(var(--astl-space-1) + 2px);
  }
  .reference-top ~ .reference-pane > .reference-head {
    margin-block-start: calc(var(--astl-space-1) + 2px);
  }
  .reference-scroll[hidden],
  .reference-pane[hidden],
  .reference-place[hidden] {
    display: none;
  }
  .reference-list {
    padding: calc(var(--astl-space-1) + 2px) var(--astl-space-2) var(--astl-space-2);
  }
  .reference-item {
    min-block-size: 3.25rem;
  }
  .reference-item > .contents-icon:first-child {
    justify-self: center;
    color: var(--astl-accent);
  }
  .reference-item > .contents-icon:last-child {
    color: var(--astl-ink-muted);
  }
  .reference-head {
    display: flex;
    flex: none;
    align-items: center;
    gap: var(--astl-space-2);
    padding-inline: var(--astl-space-3);
  }
  .reference-heading {
    flex: 1;
    min-inline-size: 0;
    margin: 0;
    padding-inline-start: var(--astl-space-2);
    color: var(--astl-ink-muted);
    font-weight: 800;
    line-height: 1.3;
  }
  .reference-action {
    display: inline-flex;
    align-items: center;
    gap: 0.4em;
    min-block-size: var(--astl-target-min);
    padding-block: 0;
    padding-inline: var(--astl-space-2);
    border: 0;
    border-radius: var(--astl-radius-s);
    background: transparent;
    color: var(--astl-accent);
    font: inherit;
    font-size: 0.9375rem;
    font-weight: 800;
    cursor: pointer;
  }
  .reference-action:hover {
    background: color-mix(in srgb, var(--astl-accent-soft) 40%, transparent);
  }
  .reference-enlarge {
    margin-inline-start: auto;
  }
  :is(.reference-back > .contents-icon, .reference-item > .contents-icon:last-child):dir(rtl) {
    scale: -1 1;
  }
  .reference-head .contents-close,
  .reference-top .contents-close,
  .reference-close {
    margin-block-start: 0;
  }
  .reference-title {
    flex: none;
    margin: 0 calc(var(--astl-space-2) + var(--astl-space-3)) var(--astl-space-2);
    font-family: var(--astl-font-display);
    font-size: 1.125rem;
    line-height: 1.25;
    overflow-wrap: anywhere;
  }
  @media (max-height: 30rem) {
    .root[data-contents='side'] > .reference-panel {
      overflow-y: auto;
    }
    .reference-drawer > .contents-panel {
      block-size: auto;
      min-block-size: 100%;
      overflow: visible;
    }
    .reference-panel :is(.reference-scroll, .reference-list, .reference-pane, .reference-place, .reference-sheet),
    .reference-drawer :is(.reference-scroll, .reference-list, .reference-pane, .reference-place, .reference-sheet) {
      flex: none;
      overflow: visible;
    }
  }
`;

// A sheet's content: the card's, without the card, in the size of the UI beside it and in its own size in the dialog.
// Its headings are parts of what the sheet's title names, so they are never larger than it (the browser's 1.5em would
// be). The dialog is sized in percentages of the screen: in a page that zooms itself 100vw and 100dvh are larger.
const sheetStyles = css`
  .reference-sheet:focus-visible {
    outline-offset: calc(-1 * var(--astl-focus-width));
  }
  .reference-sheet > .canvas {
    display: block;
    padding: var(--astl-space-1) calc(var(--astl-space-2) + var(--astl-space-3)) var(--astl-space-4);
    border: 0;
    border-radius: 0;
    background: transparent;
    font-size: var(--astl-size-ui);
    line-height: 1.5;
  }
  .canvas astl-reference {
    display: block;
  }
  .canvas astl-reference[hidden] {
    display: none;
  }
  .canvas astl-reference :where(h2) {
    font-size: 1.0625em;
  }
  .canvas astl-reference :where(h3, h4) {
    font-size: 1em;
  }
  .canvas astl-reference > :first-child {
    margin-block-start: 0;
  }
  .canvas astl-reference > :last-child {
    margin-block-end: 0;
  }
  .root[data-contents] > .reference-dialog {
    max-inline-size: none;
    inline-size: min(100% - 2rem, 70rem);
    max-block-size: calc(100% - 2rem);
    margin: auto;
    padding: 0;
    border: var(--astl-outline-width) solid var(--astl-outline);
    border-radius: var(--astl-radius-l);
    background: var(--astl-surface);
    color: var(--astl-ink);
    overflow: hidden;
  }
  .root[data-contents] > .reference-dialog[open] {
    display: flex;
    flex-direction: column;
  }
  .reference-dialog::backdrop {
    backdrop-filter: brightness(0.5);
  }
  .root[data-contents='side'] > .reference-panel + .reference-dialog + * {
    margin-block-start: 0;
  }
  .reference-dialog-head {
    display: flex;
    flex: none;
    align-items: center;
    gap: var(--astl-space-3);
    padding-block: var(--astl-space-3);
    padding-inline: var(--astl-space-5) var(--astl-space-3);
    border-block-end: 1px solid var(--astl-line);
  }
  .reference-dialog-head > h2 {
    flex: 1;
    min-inline-size: 0;
    margin: 0;
    font-family: var(--astl-font-display);
    font-size: 1.375rem;
    line-height: 1.25;
    overflow-wrap: anywhere;
  }
  .reference-large > .reference-sheet > .canvas {
    padding: calc(var(--astl-space-4) + var(--astl-space-1)) var(--astl-space-5) var(--astl-space-5);
    font-size: var(--astl-size-content);
    line-height: var(--astl-line-height-content);
  }
  .reference-large .astl-table > .astl-table-scroll > table {
    min-inline-size: 100%;
  }
`;

// The buttons over the card, on the canvas's colour, above whatever a component lifts in it. In one line, whatever the
// text size: the letters give way first in a player too narrow for both names, and the counter goes where it has no
// room (its line wraps, one line shows). An open sheet takes the whole of a phone's screen, so there it needs no larger
// view; on a wider one its drawer takes a column of text.
const barStyles = css`
  .reference-bar {
    position: sticky;
    inset-block-start: 0;
    z-index: 3;
    margin-block: calc(-1 * var(--astl-space-2));
    padding-block: var(--astl-space-2);
    background: var(--astl-canvas);
  }
  .root[data-contents='drawer'] > .canvas {
    isolation: isolate;
  }
  .reference-buttons {
    container-type: inline-size;
    display: flex;
    gap: var(--astl-space-2);
  }
  .reference-buttons > .contents-button {
    flex: 1 1 0;
    flex-wrap: nowrap;
    gap: 0.5em;
    inline-size: auto;
    min-inline-size: 0;
    padding-inline: 0.75em;
    font-size: min(var(--astl-size-ui), 5.2cqi);
    white-space: nowrap;
  }
  .reference-buttons > .reference-button {
    flex: 0 0 auto;
  }
  .reference-buttons .contents-icon {
    inline-size: 1.25em;
    block-size: 1.25em;
  }
  .reference-line {
    display: flex;
    flex: 1 1 0;
    flex-wrap: wrap;
    align-items: baseline;
    column-gap: 0.5em;
    block-size: 1lh;
    min-inline-size: 0;
    overflow: hidden;
  }
  .reference-line > .contents-counter {
    font-size: 0.875em;
    line-height: calc(1.4 / 0.875);
  }
  .reference-drawer[data-sheet] {
    inline-size: min(100%, 40rem);
  }
  @media (max-width: 40rem) {
    .reference-drawer[data-sheet] {
      inline-size: 100%;
      border: 0;
      border-radius: 0;
    }
    .reference-enlarge {
      display: none;
    }
  }
`;

// In high contrast and forced colours the chosen tab is filled, as the current page's button is.
const contrastStyles = css`
  :host([data-theme='hc']) .reference-tabs {
    outline: var(--astl-outline-width) solid var(--astl-outline);
    outline-offset: calc(-1 * var(--astl-outline-width));
    background: transparent;
  }
  :host([data-theme='hc']) .reference-tab[aria-selected='true'] {
    border-color: var(--astl-accent);
    background: var(--astl-accent);
    color: var(--astl-on-accent);
  }
  @media (forced-colors: active) {
    .reference-tab[aria-selected='true'] {
      forced-color-adjust: none;
      border-color: var(--astl-accent);
      background: var(--astl-accent);
      color: var(--astl-on-accent);
    }
  }
`;

const referenceSheets = [panelStyles, sheetStyles, barStyles, contrastStyles]
  .map((part) => part.styleSheet)
  .filter((sheet): sheet is CSSStyleSheet => sheet !== undefined);

/** Adopts the stylesheets of the sheets in a player's root, once, after those of the contents. */
function adoptReferenceSheet(root: ShadowRoot): void {
  const missing = referenceSheets.filter((sheet) => !root.adoptedStyleSheets.includes(sheet));
  if (missing.length > 0) root.adoptedStyleSheets = [...root.adoptedStyleSheets, ...missing];
}
