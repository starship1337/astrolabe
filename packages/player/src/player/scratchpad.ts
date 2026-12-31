/**
 * The scratchpads of an exercise (`<astl-player scratchpad>`): drawing boards to work things out on. An exercise has one
 * for all of its pages, at hand as its reference sheets are, whose button stands with the table of contents and the
 * sheets (player/contents.ts), unless its author turned it off (`scratchpad="off"` on the document). A task its author
 * gave one (`scratchpad` on the task) has its own besides, whose button stands at the task's foot. What is on a task's
 * goes with the answers of a hand-in, as the working under a task on paper; what is on the exercise's is the student's
 * alone. None is ever checked, and the player keeps them all with the answers in the snapshot. In a module of its own: a
 * player without the attribute never loads it, and the board (board/scratchpad.ts) loads the first time a scratchpad
 * opens.
 *
 * Where the player has room for both, a scratchpad opens beside the card, in a column that stays in view while the page
 * scrolls: the contents go into their drawer, a spread of two pages shows the one the student was at, and what they were
 * reading stays where it was on the screen. The button of another task turns to the board of that task. A narrower
 * player opens it over the whole window, where a strip shows what the task says. A player that gets too narrow for both
 * closes it, or gives it the whole window while the student is at work on it.
 *
 * With something on it the button of a task's is a small picture of it; after a hand-in it stands under its task, large
 * and locked. The exercise's opens and works after a hand-in too.
 *
 * The player has the state `scratchpad` while one is open beside the card, already as its room is measured, so a host
 * that keeps the player in a column may widen it. Hosts style the parts `scratchpad`, `scratchpad-title` and
 * `scratchpad-button` (with `contents-button`), and at a task `task-scratchpad`, `task-scratchpad-button` and
 * `task-scratchpad-title`.
 */
import {
  createI18n,
  directionOf,
  type MessageCatalog,
  SCRATCHPAD_ATTRIBUTE,
  SCRATCHPAD_GRAPHS_ATTRIBUTE,
  type Scratchpads,
  type Translate,
} from '@astl/core';
import { css, html, nothing, render, type TemplateResult } from 'lit';
import type { AttemptController } from '../attempt/controller.js';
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
import { FOOT, placeFoot, type ReadView, taskText } from './task-pad.js';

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

/** What the player gives the scratchpads when it mounts a view. */
export interface ScratchpadHost {
  /** The player: its width decides where a scratchpad opens, its shadow root takes its stylesheet. */
  readonly player: HTMLElement;
  /** The document, which says whether there is one for all of it and whether a formula draws its graph on them. */
  readonly doc: HTMLElement;
  /** The page elements, in order. */
  readonly pages: readonly HTMLElement[];
  /** The tasks of the view, in order: each says whether it has one, which its place among them names. */
  readonly tasks: readonly HTMLElement[];
  readonly view: ReadView;
  readonly controller: AttemptController;
  /** The UI locale. */
  readonly locale: string;
  /** The language of the content: numbers in formulas are typed as it writes them. */
  readonly lang: string;
  /** What is on the exercise's scratchpad, as `@astl/core/drawing` writes it. */
  readonly value: string;
  /** What is on those of the tasks. */
  readonly values: Scratchpads;
  /** The student changed what is on the scratchpad of the task at `place`, or on the exercise's (null). */
  changed(value: string, place: string | null): void;
  /** What of the top of the screen the bar over the card covers, in px. */
  covered(): number;
  /** Of two pages side by side, the one that stays when one shows. */
  stay(index: number): void;
  /** `side` changed: the player's states follow at once. */
  states(): void;
  /** One opened or closed, or its button changed: what else needs the room makes way, and the player renders again. */
  moved(): void;
  announce(message: string): void;
}

export interface Scratchpad {
  /** One is open beside the card. */
  readonly side: boolean;
  /** The button of the exercise's, which opens it and beside the card closes it; null where there is none. */
  button(): TemplateResult | null;
  /** The panel, from its first opening on: closed, it is hidden and the board in it keeps its steps back. */
  render(): TemplateResult | typeof nothing;
  /** Follows a render of the player. */
  rendered(): void;
  /**
   * Closes the whole window, and puts what is being typed for a task on its board: what comes next hands it in. Beside
   * the card a scratchpad stays open.
   */
  leave(): void;
  /** Empties them, a step the student can take back; those at hand only for what was on them go. */
  clear(): void;
  destroy(): void;
}

/** A scratchpad: the exercise's, or a task's. */
interface Sheet {
  /** The exercise has it; one that it does not have is at hand for what is on it, until the student starts over. */
  readonly offered: boolean;
  /** What is on it. */
  value: string;
  /** Its board, once it has loaded: it keeps its steps back while another one is open. */
  pad: AstlScratchpad | null;
  /** The board loads; it did not. */
  busy: boolean;
  failed: boolean;
  /** Null for the exercise's. */
  readonly of: {
    readonly task: HTMLElement;
    readonly place: string;
    /** The task's number, `none` without one. */
    readonly n: string;
    /** What stands at the task's foot. */
    readonly foot: HTMLElement;
    /** The picture on its button, and the drawing it is of. */
    picture: Element | null;
    pictured: string;
  } | null;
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
    rendered() {
      bar.rendered();
      contents.rendered();
    },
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
  const { player, pages, controller, locale } = host;
  const root = player.shadowRoot as ShadowRoot;
  adoptScratchpadSheet(root);
  const t: Translate = createI18n({
    catalogs: [...playerMessages, ...scratchpadMessages, ...runtime.catalogs],
  }).translator(locale, PLAYER_NAMESPACE);
  const find = (selector: string) => root.querySelector<HTMLElement>(selector);
  const card = find('.root > .canvas') as HTMLElement;

  const sheetOf = (offered: boolean, value: string, of: Sheet['of']): Sheet => ({
    offered,
    value,
    pad: null,
    busy: false,
    failed: false,
    of,
  });
  let sheets = host.tasks.flatMap((task, i) => {
    const place = `${i}`;
    const value = host.values[place] ?? '';
    const offered = task.hasAttribute(SCRATCHPAD_ATTRIBUTE);
    // A player of 0.37 gave one to every task with a number.
    if (!offered && value === '') return [];
    const n = task.getAttribute('number') ?? 'none';
    const foot = document.createElement('div');
    foot.className = FOOT;
    foot.setAttribute('part', 'task-scratchpad');
    foot.lang = locale;
    foot.dir = directionOf(locale);
    return [sheetOf(offered, value, { task, place, n, foot, picture: null, pictured: '' })];
  });
  const shared = host.doc.getAttribute(SCRATCHPAD_ATTRIBUTE) !== 'off';
  let common: Sheet | null = shared || host.value !== '' ? sheetOf(shared, host.value, null) : null;
  const all = () => (common === null ? sheets : [...sheets, common]);

  /** The one in the panel, from its opening on; the one asked for last, while its board loads. */
  let current: Sheet | null = null;
  let asked: Sheet | null = null;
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
      // A button stays while what is in it changes, as at a task's foot.
      if (target instanceof Element && target !== card) touched = target.closest('button') ?? target;
    };
    card.addEventListener(type, touch, { signal });
  }

  /** The button that opens a sheet. */
  const buttonOf = (sheet: Sheet | null) =>
    sheet?.of ? sheet.of.foot.querySelector('button') : find('.scratchpad-button');
  /** A task's no longer changes once the answers are handed in; the exercise's is no part of them. */
  const isOver = (sheet: Sheet) => sheet.of !== null && controller.readOnly;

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
    const pad = current?.pad;
    await pad?.updateComplete;
    if (place === 'window') pad?.board.open();
  };
  const close = () => {
    const sheet = current;
    sheet?.pad?.board.close();
    const back = hold();
    move(null, (now) => {
      back();
      // The button may have moved with the contents: the one there now takes the focus.
      if (now || root.activeElement === null) buttonOf(sheet)?.focus({ preventScroll: true });
    });
  };
  /** Closes it where the student went on without it: the focus is where they are. */
  const fold = () => {
    current?.pad?.board.close();
    if (place !== null) move(null, hold());
  };

  const nameOf = ({ of }: Sheet) => (of === null ? t('scratchpad.title') : t('scratchpad.task', { n: of.n }));
  /** The answers of a test are handed in, and with them what is on a task's. */
  const handedIn = `${controller.policy.mode === 'test'}`;

  /** What a task says, for the window that covers it. */
  const textOf = ({ place, n }: NonNullable<Sheet['of']>) => {
    const name = document.createElement('p');
    name.className = `${FOOT}-name`;
    name.lang = locale;
    name.dir = directionOf(locale);
    const said = document.createElement('strong');
    said.textContent = n === 'none' ? t('task.unnumbered') : t('task.name', { n });
    name.append(said, ' ', t('scratchpad.task.note', { handedIn }));
    return taskText(host.view, Number(place), name, (tag) => runtime.elements.get(tag)?.manifest);
  };

  /** The board of a sheet, loaded the first time; null where it did not. */
  const load = async (sheet: Sheet): Promise<AstlScratchpad | null> => {
    if (sheet.pad !== null) return sheet.pad;
    sheet.failed = false;
    sheet.busy = true;
    try {
      const { createScratchpad } = await import('../board/scratchpad.js');
      const { of } = sheet;
      sheet.pad = createScratchpad({
        name: nameOf(sheet),
        about: of === null ? t('scratchpad.note', { handedIn }) : textOf(of),
        value: sheet.value,
        report: (now) => {
          sheet.value = now;
          host.changed(now, of?.place ?? null);
        },
        announce: host.announce,
        t,
        ui: { lang: locale, dir: directionOf(locale) },
        lang: host.lang,
        graphs: host.doc.getAttribute(SCRATCHPAD_GRAPHS_ATTRIBUTE) !== 'off',
        closed: () => {
          // Beside the card it goes on there.
          if (place === 'window' && current === sheet && !signal.aborted) close();
        },
      });
    } catch (error) {
      console.error(error);
      sheet.failed = true;
      host.announce(t('scratchpad.failed'));
    }
    sheet.busy = false;
    return sheet.pad;
  };

  const open = async (sheet: Sheet) => {
    asked = sheet;
    if (sheet.busy) return;
    const loading = load(sheet);
    if (sheet.busy) host.moved();
    const pad = await loading;
    if (signal.aborted) return;
    // It did not load, or the student went on meanwhile: to another task's, or to the hand-in.
    if (pad === null || asked !== sheet || isOver(sheet)) {
      host.moved();
      return;
    }
    // It was handed in before the student started over.
    pad.locked = false;
    // What was being typed on the one that stood here goes on its board.
    if (current !== sheet) current?.pad?.board.close();
    current = sheet;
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
      if (now) pad.board.focus();
      find('.scratchpad')?.scrollIntoView({ block: 'nearest', behavior: 'instant' });
    });
  };
  const press = (sheet: Sheet) => {
    if (side && current === sheet) close();
    else if (!isOver(sheet)) void open(sheet);
  };

  // A frame later, outside the observer's delivery: what moves changes the size it reports. A player hidden for a
  // while keeps it open.
  let resized = 0;
  const resize = new ResizeObserver(() => {
    cancelAnimationFrame(resized);
    resized = requestAnimationFrame(() => {
      if (place !== 'side' || player.clientWidth === 0 || fits()) return;
      // At work on it, or in the whole window already: it goes on there.
      if (current?.pad?.board.whole || find('.scratchpad')?.contains(root.activeElement)) {
        move('window', (now) => {
          if (now) void expand();
        });
      } else move(null, hold());
    });
  });
  resize.observe(player);

  // A task's closes when the answers are handed in, which takes it to its task, and when the task goes with its page.
  const unsubscribe = controller.subscribe(() => {
    if (!current?.of) return;
    const { task } = current.of;
    if (isOver(current)) {
      fold();
      current = null;
    } else if (pages.some((page) => page.hidden && page.contains(task))) fold();
  });

  /** The small picture of a sheet, drawn once its button shows it. */
  const picture = async (sheet: Sheet, of: NonNullable<Sheet['of']>) => {
    const { value } = sheet;
    if (of.pictured === value) return;
    of.pictured = value;
    try {
      const { adoptPictureSheet, smallPicture } = await import('../board/picture.js');
      const drawn = await smallPicture(value, host.lang);
      if (signal.aborted || of.pictured !== value) return;
      adoptPictureSheet(root);
      of.picture = drawn;
    } catch (error) {
      // The button works without it.
      console.error(error);
    }
    drawFoot(sheet, of);
  };
  /** The sheet itself under its task, once it no longer changes. */
  const show = async (sheet: Sheet, of: NonNullable<Sheet['of']>) => {
    if (sheet.busy || sheet.failed) return;
    const pad = await load(sheet);
    if (pad !== null) pad.locked = true;
    if (!signal.aborted) drawFoot(sheet, of);
  };

  const drawFoot = (sheet: Sheet, of: NonNullable<Sheet['of']>) => {
    const { state } = controller;
    const { foot, task, n } = of;
    const { value, pad, busy } = sheet;
    const over = state === 'submitted' || state === 'review';
    const failed = sheet.failed ? html`<p class="scratchpad-failed">${t('scratchpad.failed')}</p>` : nothing;
    if (over && value === '') {
      foot.remove();
      return;
    }
    placeFoot(foot, task, over);
    if (over) {
      if (!pad?.locked) void show(sheet, of);
      render(
        html`<p class="pad-title" part="task-scratchpad-title">${t('scratchpad.yours')}</p>${pad?.locked ? pad : nothing}${failed}`,
        foot,
      );
      return;
    }
    const opened = side && current === sheet;
    const used = value !== '' && !opened;
    if (used) void picture(sheet, of);
    // Its name goes on from the word everybody sees.
    const whose = html`<span class="astl-vh"> ${t('scratchpad.task.of', { n, used: `${used}` })} </span>`;
    render(
      html`<button
          type="button"
          class="pad-button"
          part="task-scratchpad-button"
          aria-expanded=${opened ? 'true' : 'false'}
          aria-controls=${current === sheet ? 'scratchpad' : nothing}
          aria-disabled=${controller.readOnly ? 'true' : nothing}
          ?data-used=${used}
          ?data-busy=${busy}
          @click=${() => press(sheet)}
        >
          ${
            used
              ? html`<span class="pad-picture">${of.picture}</span
                  ><span class="pad-words"
                    ><strong>${t('scratchpad.title')}</strong>${whose}<span>${t('scratchpad.open')}</span></span
                  >`
              : html`${PAD_ICON}<span>${t('scratchpad.title')}${whose}</span>`
          }</button
        >${failed}`,
      foot,
    );
  };

  return {
    get side() {
      return side;
    },
    button() {
      const sheet = common;
      if (sheet === null) return null;
      const opened = side && current === sheet;
      return html`<button
        type="button"
        class="contents-button scratchpad-button"
        part="contents-button scratchpad-button"
        aria-expanded=${opened ? 'true' : 'false'}
        aria-controls=${current === sheet ? 'scratchpad' : nothing}
        ?data-busy=${sheet.busy}
        @click=${() => press(sheet)}
      >
        ${PAD_ICON}<span>${t('scratchpad.title')}</span></button
      >${sheet.failed ? html`<p class="scratchpad-failed">${t('scratchpad.failed')}</p>` : nothing}`;
    },
    render() {
      if (current === null) return nothing;
      const { of, pad } = current;
      const about = t(of === null ? 'scratchpad.about' : 'scratchpad.task.about', { handedIn });
      return html`<div class="scratchpad-place" data-place=${place ?? nothing} ?hidden=${place === null}>
            <section
              class="scratchpad"
              part="scratchpad"
              id="scratchpad"
              aria-labelledby="scratchpad-title"
              data-own-keys
            >
              <div class="scratchpad-head">
                <div class="scratchpad-heading">
                  <h2 class="scratchpad-title" part="scratchpad-title" id="scratchpad-title">${nameOf(current)}</h2>
                  <p>${about}</p>
                </div>
                <button type="button" class="contents-close" aria-label=${t('scratchpad.close')} @click=${close}>
                  ${CLOSE_ICON}
                </button>
              </div>
              ${pad}
            </section>
          </div>`;
    },
    rendered() {
      for (const sheet of sheets) if (sheet.of) drawFoot(sheet, sheet.of);
      const then = settle;
      const now = first;
      first = false;
      then?.(now);
    },
    leave() {
      const board = current?.pad?.board;
      if (current?.of || place === 'window' || board?.whole) board?.close();
    },
    clear() {
      for (const sheet of all()) {
        if (sheet.pad === null) sheet.value = '';
        else sheet.pad.board.clear();
      }
      if (current?.offered === false) {
        fold();
        current = null;
      }
      for (const { offered, of } of sheets) if (!offered) of?.foot.remove();
      sheets = sheets.filter(({ offered }) => offered);
      if (common?.offered === false) common = null;
    },
    destroy() {
      unsubscribe();
      resize.disconnect();
      cancelAnimationFrame(resized);
      cancelAnimationFrame(frame);
      off.abort();
      for (const { of } of sheets) of?.foot.remove();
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
  :is(.scratchpad-button, .pad-button)[data-busy] > * {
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
    :is(.scratchpad-button, .pad-button)[aria-expanded='true'] {
      forced-color-adjust: none;
    }
  }
`;

// At a task's foot: in the row of its Check, closer to it than what stands there else is, or in a row of its own. The
// button is quiet until something is on the sheet, then a small card with a picture of it, whose place has its size
// before the picture comes. Handed in, the sheet stands there itself.
const footStyles = css`
  .canvas .astl-pad {
    min-inline-size: 0;
    max-inline-size: 100%;
    font-family: var(--astl-font-body);
    font-size: var(--astl-size-ui);
    line-height: 1.35;
  }
  .help-actions:has(> .astl-pad) {
    column-gap: var(--astl-space-2);
  }
  .pad-button {
    display: inline-flex;
    align-items: center;
    gap: 9px;
    box-sizing: border-box;
    max-inline-size: 100%;
    min-block-size: var(--astl-target-min);
    margin: 0;
    padding: 0;
    padding-inline: 11px 14px;
    border: var(--astl-outline-width) solid transparent;
    border-radius: var(--astl-radius-m);
    background: none;
    color: var(--astl-accent);
    font: inherit;
    font-weight: 700;
    text-align: start;
    cursor: pointer;
  }
  .pad-button[aria-expanded='true'] {
    border-color: var(--astl-accent);
    background: var(--astl-accent);
    color: var(--astl-on-accent);
  }
  .pad-button[data-used] {
    gap: 12px;
    padding: 4px;
    padding-inline-end: 16px;
    border-color: var(--astl-line);
    background: var(--astl-surface);
    color: var(--astl-ink);
  }
  .pad-button[aria-disabled='true'] {
    cursor: default;
  }
  @media (hover: hover) {
    .pad-button:hover:not([aria-expanded='true'], [aria-disabled='true']) {
      background: color-mix(in srgb, var(--astl-accent-soft) 40%, var(--astl-surface));
    }
  }
  .pad-picture {
    flex: 0 1 5rem;
    display: block;
    box-sizing: border-box;
    min-inline-size: 0;
    min-block-size: 0;
    aspect-ratio: 4 / 3;
    border: 1px solid var(--astl-line);
    border-radius: calc(var(--astl-radius-m) - 4px);
    background: var(--astl-surface);
    overflow: clip;
  }
  .pad-words {
    flex: none;
    display: flex;
    flex-direction: column;
  }
  .pad-words > span {
    color: var(--astl-accent);
    font-size: 0.9375rem;
  }
  .canvas .pad-title {
    margin-block: 0 var(--astl-space-2);
    font-weight: 700;
  }
  .astl-pad > astl-scratchpad {
    --astl-outline: var(--astl-line);
  }
`;

// What a task says, in the strip of the window that covers it (board/window.ts): content with the card's look and none
// of the card, its first pictures small at the side.
const textStyles = css`
  astl-scratchpad > .canvas {
    display: flow-root;
    padding: 0;
    border: 0;
    border-radius: 0;
    background: transparent;
  }
  astl-scratchpad > .canvas astl-task {
    display: block;
    clear: none;
    margin-block: 0;
    padding-inline-start: 0;
  }
  .canvas .astl-pad-name {
    margin-block: 0 var(--astl-space-1);
    color: var(--astl-ink-muted);
    font-size: 0.9375em;
  }
  .canvas .astl-pad-name > strong {
    margin-inline-end: var(--astl-space-1);
    color: var(--astl-ink);
    font-size: calc(1em / 0.9375);
  }
  .canvas .astl-pad-said {
    margin-block-end: var(--astl-space-3);
  }
  astl-scratchpad > .canvas astl-task > .astl-task-head,
  astl-scratchpad > .canvas astl-task > :last-child {
    margin-block-end: 0;
  }
  astl-scratchpad > .canvas .astl-task-head + * {
    margin-block-start: var(--astl-space-2);
  }
  astl-scratchpad > .canvas astl-chart {
    max-inline-size: 26rem;
  }
  .canvas[data-tight] astl-task .astl-subtask-body > .astl-pad-said {
    clear: none;
  }
  astl-scratchpad > .canvas .astl-pad-picture {
    --astl-picture-height: 9rem;
    float: inline-end;
    clear: inline-end;
    max-inline-size: 38%;
    margin-block: 0 var(--astl-space-1);
    margin-inline: var(--astl-space-3) 0;
  }
  astl-scratchpad > .canvas :is(img.astl-pad-picture, .astl-pad-picture img) {
    inline-size: auto;
    max-block-size: var(--astl-picture-height);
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

const scratchpadSheets = [barStyles, buttonStyles, footStyles, textStyles, threeStyles, placeStyles]
  .map((part) => part.styleSheet)
  .filter((sheet): sheet is CSSStyleSheet => sheet !== undefined);

/** Adopts the stylesheets of the scratchpad in a player's root, once. */
function adoptScratchpadSheet(root: ShadowRoot): void {
  const missing = scratchpadSheets.filter((sheet) => !root.adoptedStyleSheets.includes(sheet));
  if (missing.length > 0) root.adoptedStyleSheets = [...root.adoptedStyleSheets, ...missing];
}
