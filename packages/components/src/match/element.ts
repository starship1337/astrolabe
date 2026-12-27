import {
  type Answers,
  type ComponentManifest,
  FLAG_SELECTED,
  type GroupVerdict,
  type MessageCatalog,
  PICTURES,
  tokensOf,
  type Units,
} from '@astl/core';
import { AstlElement, type ElementRegistration, renderVerdict, verdictIcon } from '@astl/player';
import { PickAndPlace, type PickMoment, RovingFocus } from '@astl/player/interaction';
import { nativeSelectCss } from '@astl/tokens';
import {
  type CSSResultGroup,
  css,
  html,
  LitElement,
  nothing,
  type PropertyDeclarations,
  svg,
  type TemplateResult,
  unsafeCSS,
} from 'lit';
import { guard } from 'lit/directives/guard.js';
import { ifDefined } from 'lit/directives/if-defined.js';
import { blockStyles } from '../block-styles.js';
import { optionStyles } from '../option-styles.js';
import { textOf } from '../text-of.js';
import { rems, WidthWatch } from '../width-watch.js';
import { matchManifest } from './manifest.js';
import { matchUiMessages } from './ui-messages.js';

/** The answer of a row without a partner, and the first destination of a picked item (Enter there: no line). */
const NONE = '';

/** A touch held this long (ms) without moving starts a drag; a touch that moves sooner scrolls the page. */
const LONG_PRESS = 250;
/** At most this many rem wide, the lines' board gives each side the room its names need. */
const NARROW = 30;

/** The boxes of the names: a row's label, a column's head, a tile's text. */
const NAMES = '.label, .column, .text';

/** What a row or a column says: its text, with each picture by its alt text. */
const spoken = (el: Element | undefined): string => textOf(el, true);

/** With `multiple`: the slot ids of a row's cells, in the order of the columns. */
const cellsOf = (row: Element): string[] => tokensOf(row.getAttribute('cells'));

/**
 * The box a name's words have for a line: the nearest box around it that is no inline (a tile's button, a row's
 * header), as a name is inline text. A ResizeObserver follows no inline box either.
 */
function holderOf(box: HTMLElement): HTMLElement {
  for (let at: HTMLElement | null = box; at !== null; at = at.parentElement) {
    const display = getComputedStyle(at).display;
    if (display !== 'inline' && display !== 'contents') return at;
  }
  return box;
}

/**
 * The fewest letters of a word a name's box shows that does not fit in `room` px with a pixel to spare, as laid out (a
 * word broken over two lines counts whole); 0 when every word fits. A word a fraction too wide broke anywhere: its
 * name did not hyphenate.
 */
function shortestTooWide(box: Element, room: number): number {
  let fewest = 0;
  const range = document.createRange();
  for (const slot of box.querySelectorAll('slot')) {
    for (const node of slot.assignedNodes({ flatten: true })) {
      const texts: Text[] = [];
      if (node instanceof Text) texts.push(node);
      else {
        const walker = document.createTreeWalker(node, NodeFilter.SHOW_TEXT);
        while (walker.nextNode()) texts.push(walker.currentNode as Text);
      }
      for (const text of texts) {
        for (const word of text.data.matchAll(/\S+/g)) {
          range.setStart(text, word.index);
          range.setEnd(text, word.index + word[0].length);
          let width = 0;
          for (const rect of range.getClientRects()) width += rect.width;
          if (width <= room - 1) continue;
          const letters = word[0].replace(/[^\p{L}\p{N}]/gu, '').length;
          if (letters > 0 && (fewest === 0 || letters < fewest)) fewest = letters;
        }
      }
    }
  }
  return fewest;
}

/** Palette slot 1 to 8 of the row at `index`, starting again after the eighth. */
const slotOf = (index: number): number => (index % 8) + 1;

/**
 * `<astl-match>`: every row gets one partner from the columns. Slots: one per row (its id), answered with the id of
 * a column. The light-DOM `<astl-prompt>`, `<astl-row>` and `<astl-column>` children are slotted manually and never
 * moved or changed; where a name repeats (option buttons, lists, announcements) it is the child's text, a picture by
 * its alt text.
 * - `grid`: a table whose rows each hold a native radio group named by the row, one radio per column, each named
 *   "row: column"; the browser gives the keyboard. Narrower than 34rem, each row is a card of option buttons, each
 *   with its column's name, or with a copy of it when it holds a picture.
 * - `grid` with `multiple`: a row may match several columns, or none. A grid of native checkboxes, named the same, with
 *   one tab stop: the arrow keys move, Space ticks. Slots: one flag per cell (a row's `cells`). Scored by the row, a
 *   row shows the verdict of all its cells; by the cell, each ticked one its own.
 * - `lines`: rows and columns as two sides of toggle buttons with dots. Press an item, then its partner (either side
 *   first), or choose the partner with the arrow keys and press Enter; or drag from one to the other (a touch after
 *   a long press). Tapping a line, pressing a picked row again, or Delete and Backspace on a row remove its line.
 *   Lines are for the eye only: the buttons say what they are joined to, and a disclosure offers one native select
 *   per row. Narrower than 30rem, each side takes the room its names need and the other the rest.
 */
export class MatchElement extends AstlElement {
  static override manifest: ComponentManifest = matchManifest;
  static override messages: readonly MessageCatalog[] = matchUiMessages;
  static override shadowRootOptions: ShadowRootInit = {
    ...LitElement.shadowRootOptions,
    slotAssignment: 'manual',
  };

  static override properties: PropertyDeclarations = {
    joined: { state: true },
    ticked: { state: true },
    narrow: { state: true },
  };

  static override styles: CSSResultGroup = [
    // Narrow first: each row a card, its options as buttons. The layout follows the width the block gets, through a
    // container that is that width divided by max(1, columns / 5): from six columns on, the table needs more room
    // before it replaces the cards. The table inside takes the full width back.
    css`
      .fit {
        --astl-match-k: max(1, var(--astl-match-columns) / 5);
        container-type: inline-size;
        inline-size: calc(100% / var(--astl-match-k));
      }
      .table {
        display: flex;
        flex-direction: column;
        gap: var(--astl-space-2);
        inline-size: calc(100% * var(--astl-match-k));
      }
      .head {
        display: none;
      }
      .row,
      .tile {
        position: relative;
        border: var(--astl-outline-width) solid var(--astl-line);
        border-radius: var(--astl-radius-m);
        background: var(--astl-surface);
      }
      .row {
        display: grid;
        gap: var(--astl-space-2);
        padding: var(--astl-space-3);
      }
      .tile {
        border-color: var(--astl-outline);
      }
      .options {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: var(--astl-space-2);
      }
    `,
    // Names wrap between words, and a word goes to the next line whole: only a name with a word wider than its room
    // hyphenates, in the content's language (`data-hyphens`, measured: `#hyphenate`), with the browser's own limits;
    // else a word is broken where it must be (an address). Hyphenated everywhere, the browser split any word at a
    // line's end that a part of fitted, words that fit whole on the next line too ("gospodar-skie" on a desktop);
    // breaking anywhere split ordinary words without a hyphen wherever a side was short of room; limits by a word's
    // length (no part under three letters) left a long word too wide for its side with no break, broken without one.
    css`
      .label,
      .column,
      .text {
        min-inline-size: 0;
        overflow-wrap: break-word;
        hyphens: manual;
      }
      :is(.label, .column, .text)[data-hyphens] {
        hyphens: auto;
      }
    `,
    // Selected: an option takes the fill and the bar of optionStyles, a picked tile the same here; in hc also bold text
    // (selected-weight), so a pick shows without the radio mark and without colour.
    css`
      .option {
        position: relative;
        box-sizing: border-box;
        display: flex;
        align-items: center;
        gap: var(--astl-space-2);
        min-block-size: var(--astl-target-min);
        padding-block: var(--astl-space-1);
        padding-inline: var(--astl-space-3);
        border: var(--astl-outline-width) solid var(--astl-outline);
        border-radius: var(--astl-radius-m);
        font-size: var(--astl-size-ui);
        cursor: pointer;
        overflow: clip;
      }
      .option:has(input:disabled) {
        cursor: default;
      }
      .name img {
        max-inline-size: 100%;
        block-size: auto;
        vertical-align: middle;
      }
      .option[data-selected],
      .tile[data-picked] {
        font-weight: var(--astl-selected-weight);
      }
      .tile[data-picked] {
        border-color: var(--astl-selected);
        background: var(--astl-selected-soft);
      }
      .tile[data-picked]::before {
        content: '';
        position: absolute;
        inset-block: 0;
        inset-inline-start: 0;
        inline-size: var(--astl-selected-bar);
        background: var(--astl-selected);
      }
    `,
    // The solution line (block-styles.ts) closes its row or tile; the verdict line sits under the task. In the cards,
    // a row's verdict icon stands by the row's label, at the end of its first line (the label keeps room for it), so
    // it never reads as the verdict of the option before it. The box around both takes no part in the layout: it makes
    // them a cell of the grid.
    css`
      .notes {
        display: contents;
      }
      .notes > .astl-solution {
        flex-basis: 100%;
      }
      .notes > .astl-verdict {
        position: absolute;
        inset-block-start: var(--astl-space-3);
        inset-inline-end: var(--astl-space-3);
        block-size: 1lh;
      }
      .row:has(.notes > .astl-verdict) > .label {
        margin-inline-end: calc(1.1em + var(--astl-space-2));
      }
      .box {
        display: grid;
        min-inline-size: 0;
      }
      .group-verdict {
        margin-block: var(--astl-space-3) 0;
      }
    `,
    // Wide: one table. Rows, their answer cell and its radio group share the table's columns (subgrids): the row
    // label, one column per option under its header (each half the label's share), then the verdict; the solution
    // line runs under the options. Option names move to the headers, and the checked radio alone shows the pick (by
    // its shape, also in hc). The radio sits at the inline start of its cell, like every radio, so the cell keeps
    // more room after it than before. A cell is no option box, so no look's box shadow (a ::part() rule from outside)
    // draws one: only an important rule inside wins over it. A checked cell that has a verdict of its own is a box, no
    // wider than its control and icon; it starts in the gap before its column, so the control stays where it was.
    css`
      @container (min-inline-size: 34rem) {
        .table {
          display: grid;
          grid-template-columns:
            minmax(0, 1fr) repeat(var(--astl-match-columns), minmax(var(--astl-target-min), 0.5fr))
            auto;
          column-gap: var(--astl-space-1);
        }
        .head,
        .row,
        .cell,
        .options {
          display: grid;
          grid-column: 1 / -1;
          grid-template-columns: subgrid;
          align-items: center;
        }
        .head {
          align-items: end;
          padding-inline: calc(var(--astl-space-3) + var(--astl-outline-width));
          font-size: var(--astl-size-ui);
          font-weight: 600;
        }
        .cell {
          grid-column: 2 / -1;
        }
        .notes > .astl-verdict {
          position: static;
          grid-column: -2;
        }
        .row:has(.notes > .astl-verdict) > .label {
          margin-inline-end: 0;
        }
        .notes > .astl-solution {
          grid-column: 1 / -1;
        }
        .option,
        .cell .option[data-selected]:not([data-verdict]) {
          padding-inline: var(--astl-space-1) var(--astl-space-3);
          border-color: transparent;
          background: none;
          box-shadow: none !important;
        }
        .option[data-verdict] {
          justify-self: start;
          margin-inline-start: calc(-1 * var(--astl-space-1));
          padding-inline: var(--astl-space-2);
        }
        .cell .option[data-selected]::before {
          content: none;
        }
        .name {
          display: none;
        }
      }
    `,
    // Lines: rows on the inline-start side, columns on the inline-end side, the lines between them. The SVG lies
    // under the tiles, so a press near a dot reaches the tile; only the wide, invisible stroke of a line takes taps.
    // The sides share the board evenly; on a narrow one (`data-narrow`: 30rem or less, the room the block gets: a phone)
    // each side takes the room its names need, while both need more each as much as the other, so short names keep their
    // line and long ones take the rest, and the lines keep 2rem between the dots.
    css`
      .board {
        position: relative;
        display: grid;
        grid-template-columns: minmax(0, 1fr) minmax(var(--astl-space-7), 0.4fr) minmax(0, 1fr);
        align-items: center;
      }
      .board[data-narrow] {
        grid-template-columns: minmax(0, max-content) var(--astl-space-6) minmax(0, max-content);
        justify-content: space-between;
      }
      .side {
        display: flex;
        flex-direction: column;
        gap: var(--astl-space-3);
      }
      .side + .side {
        grid-column: 3;
      }
      .lines {
        position: absolute;
        inset: 0;
        inline-size: 100%;
        block-size: 100%;
        overflow: visible;
        pointer-events: none;
      }
      .lines line {
        stroke: var(--astl-match-ink);
        stroke-width: 3px;
        stroke-linecap: round;
      }
      .lines .hit {
        stroke: transparent;
        stroke-width: 24px;
        pointer-events: stroke;
        cursor: pointer;
      }
      .lines .draft {
        stroke: var(--astl-selected);
        opacity: 0.6;
      }
    `,
    // A tile: its button, the verdict icon (at the end, on a line of its own when the text needs the room) and a dot
    // on the edge facing the other side: a ring in the row's palette colour, filled once joined (also under forced
    // colours). The solution line wraps under them, at their width: it never widens its side after a check.
    css`
      .tile {
        --astl-match-ink: var(--astl-outline);
        display: flex;
        flex-wrap: wrap;
        align-items: center;
      }
      .tile[data-target] {
        border-color: var(--astl-accent);
        outline: var(--astl-outline-width) solid var(--astl-accent);
        outline-offset: calc(-2 * var(--astl-outline-width));
      }
      .tile > button {
        flex: 1 1 auto;
        min-inline-size: var(--astl-target-min);
        min-block-size: var(--astl-target-min);
        margin: 0;
        padding-block: var(--astl-space-2);
        padding-inline: var(--astl-space-3);
        border: 0;
        background: none;
        color: inherit;
        font: inherit;
        text-align: start;
        cursor: pointer;
        touch-action: manipulation;
        user-select: none;
        -webkit-user-select: none;
        -webkit-touch-callout: none;
      }
      .tile > .astl-verdict {
        margin-inline-start: auto;
        padding-inline-end: var(--astl-space-3);
      }
      .tile > .astl-solution {
        flex-basis: 100%;
        padding-inline: var(--astl-space-3);
        padding-block-end: var(--astl-space-2);
        contain: inline-size;
      }
      .dot {
        position: absolute;
        inset-block-start: calc(50% - 0.5rem);
        inset-inline-end: -0.5rem;
        box-sizing: border-box;
        inline-size: 1rem;
        block-size: 1rem;
        border: 3px solid var(--astl-match-ink);
        border-radius: 50%;
        background: var(--astl-surface);
        forced-color-adjust: none;
      }
      .side + .side .dot {
        inset-inline: -0.5rem auto;
      }
      [data-joined] > .dot {
        background: var(--astl-match-ink);
      }
    `,
    // The disclosure with one native select per row: another way to answer, so it stays quiet under the board, in the
    // muted ink, never the accent. A select is no wider than its row: a long partner shows cut in it on a phone, and
    // whole in its list.
    css`
      .fallback {
        margin-block-start: var(--astl-space-4);
        font-size: var(--astl-size-ui);
      }
      summary {
        min-block-size: var(--astl-target-min);
        align-content: center;
        color: var(--astl-ink-muted);
        cursor: pointer;
      }
      .pick {
        display: grid;
        grid-template-columns: minmax(0, 1fr);
        gap: var(--astl-space-1);
        margin-block-start: var(--astl-space-3);
      }
      select {
        box-sizing: border-box;
        min-block-size: var(--astl-target-min);
        max-inline-size: 100%;
        margin: 0;
        padding-block: 0;
        padding-inline-start: var(--astl-space-2);
        border: var(--astl-outline-width) solid var(--astl-outline);
        border-radius: var(--astl-radius-s);
        background-color: var(--astl-surface);
        color: var(--astl-ink);
        font: inherit;
      }
    `,
    // A chevron of its own, inset from the end like the dropdown's.
    unsafeCSS(nativeSelectCss('.fallback select')),
    // Palette slots of rows and their lines, through an attribute: a strict Content Security Policy blocks inline
    // style attributes.
    unsafeCSS(
      Array.from(
        { length: 8 },
        (_, i) => `[data-palette='${i + 1}']{--astl-match-ink:var(--astl-palette-${i + 1})}`,
      ).join(''),
    ),
    optionStyles,
    blockStyles,
  ];

  /** Row id to column id, in the order they were joined: a column's dot takes the colour of its first row. */
  declare protected joined: ReadonlyMap<string, string>;
  /** With `multiple`: the ticked cells, by their slot ids. */
  declare protected ticked: ReadonlySet<string>;
  /**
   * The host is 30rem wide or less (in the page's root font size). Measured, not queried: a size container takes no
   * width in a float or in any other box that sizes to its content, and the board would get none there.
   */
  declare protected narrow: boolean;
  /** Where a drag points (viewport) and the partner under it: the end of the line being drawn. */
  #pointer: readonly [number, number] | null = null;
  #aim: string | null = null;
  /** A press turned into a drag: the click after its release is not a tap. */
  #dragged = false;
  /** The lines follow the board's size. */
  #observer: ResizeObserver | null = null;
  #board: Element | null = null;
  /** The names follow their own sizes (`#hyphenate`), a frame later; and that frame. */
  #names: ResizeObserver | null = null;
  #namesFrame = 0;
  /**
   * A face loaded (a late web font) changes the words' widths, not always their names' boxes, which the observer
   * follows: the names are measured again then too.
   */
  readonly #fontsLoaded = (): void => this.#hyphenateSoon();
  /** The board's layout follows the host's width (`WidthWatch`): narrow at 30rem or less. */
  readonly #width = new WidthWatch((width) => {
    this.narrow = rems(width) <= NARROW;
  });

  /**
   * Joining with the keyboard, taps or a drag: an item (a row or a column) is picked; its destinations are "no
   * partner", then the items of the other side, in arrow key order with wrap-around. A touch drags after a long press.
   */
  readonly #pick: PickAndPlace<string> = new PickAndPlace<string>(this, {
    destinations: (item) => [NONE, ...this.#facing(item).map((el) => el.id)],
    // A row is where its line goes; a column is never anywhere (it may have many lines).
    current: (item) => this.joined.get(item) ?? NONE,
    at: (x, y, item) => {
      this.#dragged = true;
      this.#pointer = [x, y];
      this.#aim =
        this.#facing(item).find((el) => {
          const box = this.#tile(el.id)?.getBoundingClientRect();
          return box !== undefined && x >= box.left && x <= box.right && y >= box.top && y <= box.bottom;
        })?.id ?? null;
      this.#draw();
      return this.#aim;
    },
    commit: (item, to) => (this.#isRow(item) ? this.#join(item, to) : this.#join(to, item)),
    say: (moment, item, to) => this.#message(moment, item, to),
    wrap: true,
    hold: LONG_PRESS,
  });
  /** The one tab stop of a grid of checkboxes, its cells in reading order. */
  readonly #cells: RovingFocus;

  constructor() {
    super();
    this.joined = new Map();
    this.ticked = new Set();
    this.narrow = false;
    const element = this;
    this.#cells = new RovingFocus(this, {
      count: () => this.slotIds.length,
      item: (i) => this.renderRoot.querySelectorAll<HTMLElement>('input[type="checkbox"]')[i] ?? null,
      axis: 'grid',
      get columns() {
        return element.columns.length;
      },
    });
  }

  /** `<astl-row>` children in rendered order: view order, or shuffled per attempt with a seed. */
  get rows(): readonly HTMLElement[] {
    return this.shuffled(this.#children('astl-row'));
  }

  /** `<astl-column>` children, always in view order (the authored order). */
  get columns(): readonly HTMLElement[] {
    return this.#children('astl-column');
  }

  get slotIds(): readonly string[] {
    return this.#multiple ? this.rows.flatMap(cellsOf) : this.rows.map((row) => row.id);
  }

  getAnswers(): Answers {
    return this.#multiple
      ? Object.fromEntries([...this.ticked].map((id) => [id, FLAG_SELECTED]))
      : Object.fromEntries(this.joined);
  }

  setAnswers(answers: Answers): void {
    if (this.#multiple) {
      const cells = new Set(this.slotIds);
      const next = new Set(this.ticked);
      for (const [id, value] of Object.entries(answers)) {
        if (!cells.has(id)) continue;
        if (value === FLAG_SELECTED) next.add(id);
        else next.delete(id);
      }
      this.ticked = next;
      return;
    }
    const rows = new Set(this.slotIds);
    const columns = new Set(this.columns.map((column) => column.id));
    const next = new Map(this.joined);
    for (const [id, value] of Object.entries(answers)) {
      if (!rows.has(id) || next.get(id) === value) continue;
      next.delete(id);
      // '' removes the line; an unknown column cannot be shown, so the row is unanswered, as the player sends it.
      if (columns.has(value)) next.set(id, value);
    }
    this.joined = next;
    this.#pick.reset();
  }

  /** A row may be left blank rightly, so with `multiple` the whole grid is one thing to answer. */
  units(): Units {
    return this.#multiple
      ? { answered: this.ticked.size > 0 ? 1 : 0, total: 1 }
      : { answered: this.joined.size, total: this.rows.length };
  }

  override connectedCallback(): void {
    super.connectedCallback();
    // Measured again where it is now.
    this.#board = null;
    if (this.hasUpdated && this.#lines) this.#watch();
    if (this.hasUpdated) this.#watchNames();
    document.fonts?.addEventListener('loadingdone', this.#fontsLoaded);
    void document.fonts?.ready.then(this.#fontsLoaded);
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    this.#observer?.disconnect();
    this.#names?.disconnect();
    document.fonts?.removeEventListener('loadingdone', this.#fontsLoaded);
    cancelAnimationFrame(this.#namesFrame);
    this.#width.stop();
  }

  protected override render(): TemplateResult {
    const ui = this.uiLanguage;
    const lines = this.#lines;
    const group = this.groupVerdict;
    const hint = lines ? 'lines' : this.#multiple ? 'multiple' : 'grid';
    return html`${lines ? html`<div class="astl-width-mark"></div>` : nothing}<fieldset part="match">
      <legend part="prompt">
        <slot class="prompt-slot"></slot>
        <span class="hint" lang=${ui.lang}><bdi>${this.t(`ui.hint.${hint}`)}</bdi></span>
      </legend>
      ${lines ? this.#renderLines() : this.#renderGrid()}
      ${
        group === null
          ? nothing
          : html`<p class="group-verdict" part="verdict" data-verdict=${group}>
              ${renderVerdict(group, (key, params) => this.t(key, params), ui)}
            </p>`
      }
    </fieldset>`;
  }

  /**
   * Radios: a table whose rows each hold a group. Checkboxes (`multiple`): a grid with a cell for each, and for what a
   * check says of the row.
   */
  #renderGrid(): TemplateResult {
    const columns = this.columns;
    const names = columns.map(spoken);
    const multiple = this.#multiple;
    const content = this.contentLang || undefined;
    return html`<div class="fit"><div class="table" role=${multiple ? 'grid' : 'table'}>
      <div class="head" role="row">
        <span role=${multiple ? 'gridcell' : 'cell'}></span>
        ${columns.map(
          (column) =>
            html`<span class="column" part="column" role="columnheader"><slot data-item=${column.id}></slot></span>`,
        )}
      </div>
      ${this.rows.map((row, i) => {
        const picked = this.joined.get(row.id);
        const cells = cellsOf(row);
        const { verdict, refs, notes } = this.#feedback(row, i);
        const label = spoken(row);
        const options = columns.map((column, j) => {
          const option = this.t('ui.option', { row: label, column: names[j] ?? '' });
          const name = html`<span class="name" lang=${ifDefined(content)} aria-hidden="true">${
            column.querySelector(PICTURES) === null ? names[j] : this.#copyOf(column)
          }</span>`;
          if (multiple)
            return this.#renderCell(row.id, cells[j] ?? '', i * columns.length + j, option, name, refs);
          return html`<label class="option astl-ring" part="option" ?data-selected=${picked === column.id}>
            <input
              part="control"
              type="radio"
              name=${row.id}
              value=${column.id}
              .checked=${picked === column.id}
              ?disabled=${this.disabled}
              aria-label=${option}
              aria-describedby=${refs || nothing}
              @change=${() => this.#join(row.id, column.id)}
            />${name}
          </label>`;
        });
        return html`<div class="row astl-box" part="row" role="row" data-verdict=${ifDefined(verdict)}>
          <span class="label" role="rowheader" id="row-${i}"><slot data-item=${row.id}></slot></span>
          ${
            multiple
              ? html`<div class="cell"><div class="options">
                  ${options}${notes === nothing ? nothing : html`<span class="notes" role="gridcell">${notes}</span>`}
                </div></div>`
              : html`<div class="cell" role="cell" aria-colspan=${columns.length}>
                  <div class="options" role="radiogroup" aria-labelledby="row-${i}">
                    ${options}<span class="notes">${notes}</span>
                  </div>
                </div>`
          }
        </div>`;
      })}
    </div></div>`;
  }

  /** The cell `id` of a grid of checkboxes, the `index`th in reading order: ticked, it shows a verdict of its own. */
  #renderCell(
    row: string,
    id: string,
    index: number,
    label: string,
    name: TemplateResult,
    refs: string,
  ): TemplateResult {
    const ticked = this.ticked.has(id);
    const verdict = ticked ? this.slotVerdict(id) : null;
    const described = verdict === null ? refs : `cell-${index} ${refs}`.trim();
    return html`<span class="box" role="gridcell">
      <label class="option astl-box astl-ring" part="option" data-verdict=${verdict ?? nothing} ?data-selected=${ticked}>
        <input
          part="control"
          type="checkbox"
          name=${row}
          value=${id}
          .checked=${ticked}
          ?disabled=${this.disabled}
          tabindex=${this.#cells.tabIndex(index)}
          aria-label=${label}
          aria-describedby=${described || nothing}
          @change=${(event: Event) => this.#tick(row, id, index, (event.target as HTMLInputElement).checked)}
          @keydown=${(event: KeyboardEvent) => this.#cells.keydown(event, index)}
        />${name}${this.renderVerdict(verdict, { hiddenWord: true, id: `cell-${index}` })}
      </label>
    </span>`;
  }

  /**
   * What a column holds, copied into an option button: a light-DOM node is slotted once, in the column's head, which a
   * card hides. Copied once for each button: a picture put in anew at every answer would load again.
   */
  #copyOf(column: HTMLElement) {
    return guard([column], () => Array.from(column.childNodes, (node) => node.cloneNode(true)));
  }

  #renderLines(): TemplateResult {
    const ui = this.uiLanguage;
    const rows = this.rows;
    const columns = this.columns;
    const pick = this.#pick;
    const from = pick.dragging ?? pick.picked;
    const drafting = from !== null && (pick.dragging !== null || (pick.target ?? NONE) !== NONE);
    const content = this.contentLang || undefined;
    return html`<span class="astl-vh" id="instructions" lang=${ui.lang} dir=${ui.dir}>${this.t('ui.instructions')}</span>
      <div class="board" ?data-narrow=${this.narrow}>
        <svg class="lines" part="line" aria-hidden="true" focusable="false">
          ${[...this.joined].map(
            ([row, column]) =>
              svg`<g data-palette=${this.#palette(row)} data-from=${row} data-to=${column}><line></line>${
                this.disabled ? nothing : svg`<line class="hit" @click=${() => this.#remove(row)}></line>`
              }</g>`,
          )}
          ${drafting ? svg`<g data-from=${from}><line class="draft"></line></g>` : nothing}
        </svg>
        <div class="side">${rows.map((row) => this.#renderTile(row, true))}</div>
        <div class="side">${columns.map((column) => this.#renderTile(column, false))}</div>
      </div>
      <details class="fallback" part="fallback">
        <summary lang=${ui.lang} dir=${ui.dir}>${this.t('ui.fallback')}</summary>
        ${rows.map((row, i) => {
          const picked = this.joined.get(row.id) ?? NONE;
          return html`<label class="pick">
            <span lang=${ifDefined(content)}>${spoken(row)}</span>
            <select
              part="control"
              lang=${ifDefined(content)}
              ?disabled=${this.disabled}
              aria-describedby=${this.#feedback(row, i).refs || nothing}
              @change=${(event: Event) => this.#join(row.id, (event.target as HTMLSelectElement).value)}
            >
              <option value="" lang=${ui.lang} .selected=${picked === NONE}>${this.t('ui.choose')}</option>
              ${columns.map(
                (column) =>
                  html`<option value=${column.id} .selected=${picked === column.id}>${spoken(column)}</option>`,
              )}
            </select>
          </label>`;
        })}
      </details>`;
  }

  #renderTile(item: HTMLElement, row: boolean): TemplateResult {
    const id = item.id;
    const pick = this.#pick;
    const i = this.rows.indexOf(item);
    const partners = row
      ? this.columns.filter((column) => column.id === this.joined.get(id))
      : this.rows.filter((r) => this.joined.get(r.id) === id);
    const first = row ? id : [...this.joined].find(([, column]) => column === id)?.[0];
    const { verdict, refs, notes } = row
      ? this.#feedback(item, i)
      : { verdict: undefined, refs: '', notes: nothing };
    const ui = this.uiLanguage;
    const names = new Intl.ListFormat(ui.lang).format(partners.map(spoken));
    return html`<div
      class="tile astl-box astl-ring"
      part=${row ? 'row' : 'column'}
      data-item=${id}
      data-palette=${ifDefined(first === undefined ? undefined : this.#palette(first))}
      data-verdict=${ifDefined(verdict)}
      ?data-joined=${partners.length > 0}
      ?data-picked=${pick.picked === id || pick.dragging === id}
      ?data-target=${pick.target === id || (pick.dragging !== null && pick.over === id)}
    >
      <button
        type="button"
        data-item=${id}
        aria-pressed=${pick.picked === id ? 'true' : 'false'}
        aria-describedby=${this.disabled ? refs || nothing : `instructions ${refs}`.trim()}
        ?disabled=${this.disabled}
        @click=${(event: MouseEvent) => this.#press(event, id)}
        @keydown=${(event: KeyboardEvent) => this.#keydown(event, id)}
        @pointerdown=${(event: PointerEvent) => {
          this.#dragged = false;
          this.#pointer = null;
          pick.pointerdown(event, id);
        }}
        @touchmove=${pick.touchmove}
      >
        <span class="text"><slot data-item=${id}></slot></span
        ><span class="astl-vh" lang=${ui.lang} dir=${ui.dir}
          >, ${partners.length > 0 ? this.t('ui.joined', { names }) : this.t('ui.notJoined')}</span
        >
      </button>
      <span class="dot" part="dot"></span>
      ${notes}
    </div>`;
  }

  /**
   * What a check says of a row, and the ids of its parts: its verdict and its solution line, unless the answer is the
   * right one. A row with one answer shows a verdict once it has it (where rows are marked one by one, an unanswered
   * one shows "no answer"); with `multiple`, a row scored whole shows one, also when it is left blank, and one that is
   * left blank rightly without a verdict to say so has a solution line that does.
   */
  #feedback(row: HTMLElement, i: number) {
    const solution = this.solution;
    let verdict: GroupVerdict | null;
    let right: readonly HTMLElement[] | null = null;
    if (this.#multiple) {
      const cells = cellsOf(row);
      const fits = cells.map((cell) => solution?.[cell] === FLAG_SELECTED);
      verdict = this.itemVerdict(row.id);
      const wrong = cells.some((cell, j) => this.ticked.has(cell) !== fits[j]);
      if (solution !== null && (wrong || (verdict === null && !fits.includes(true))))
        right = this.columns.filter((_, j) => fits[j]);
    } else {
      const picked = this.joined.get(row.id);
      const marked = Object.keys(this.feedback?.slots ?? {}).length > 0;
      const correct = solution?.[row.id];
      verdict = picked === undefined ? (marked ? 'empty' : null) : this.slotVerdict(row.id);
      if (correct !== undefined && correct !== picked)
        right = this.columns.filter((column) => column.id === correct);
    }
    const ui = this.uiLanguage;
    const refs = [verdict && `verdict-${i}`, right && `solution-${i}`].filter(Boolean).join(' ');
    // A UI sentence around content names: it reads in the UI's direction, the names keep their language.
    const notes =
      refs === ''
        ? nothing
        : html`${this.renderVerdict(verdict, { hiddenWord: true, id: `verdict-${i}` })}${
            right === null
              ? nothing
              : html`<p class="astl-solution" part="solution" id="solution-${i}" data-column=${right.map((column) => column.id).join(' ')} lang=${ui.lang} dir=${ui.dir}>
                  ${verdictIcon('correct')}<span class="astl-solution-label">${this.t('ui.solution')}</span>
                  ${
                    right.length === 0
                      ? this.t('ui.solution.none')
                      : html`<bdi lang=${this.contentLang || nothing}>${right.map(spoken).join(', ')}</bdi>`
                  }
                </p>`
          }`;
    return { verdict: verdict ?? undefined, refs, notes };
  }

  protected override updated(): void {
    // Manual slot assignment: the view's light DOM is projected as is, never moved or rewritten.
    const root = this.renderRoot as ShadowRoot;
    const prompt = Array.from(this.children).find((child) => child.localName === 'astl-prompt');
    root.querySelector<HTMLSlotElement>('slot.prompt-slot')?.assign(...(prompt ? [prompt] : []));
    const items = new Map([...this.rows, ...this.columns].map((el) => [el.id, el]));
    for (const slot of root.querySelectorAll<HTMLSlotElement>('slot[data-item]')) {
      const item = items.get(slot.dataset.item ?? '');
      slot.assign(...(item ? [item] : []));
    }
    // Through the CSSOM, which a strict Content Security Policy allows (an inline style attribute it blocks).
    root
      .querySelector<HTMLElement>('.fit')
      ?.style.setProperty('--astl-match-columns', `${this.columns.length}`);
    if (this.#lines) this.#watch();
    this.#watchNames();
    this.#draw();
  }

  /**
   * Follows the box around each name (a tile's button, a row's header, a column's head): a new size, a new font or a
   * hidden page shown, measures the words again, a frame later, outside the observer's delivery: hyphenation changes
   * a name's height, which the board's own observer would report again.
   */
  #watchNames(): void {
    if (typeof ResizeObserver !== 'function') return;
    this.#names ??= new ResizeObserver(() => this.#hyphenateSoon());
    this.#names.disconnect();
    for (const box of (this.renderRoot as ShadowRoot).querySelectorAll<HTMLElement>(NAMES))
      this.#names.observe(holderOf(box));
    this.#hyphenateSoon();
  }

  #hyphenateSoon(): void {
    // A source copy inside a player never renders: nothing to measure there (a face loading still calls).
    if (!this.hasUpdated) return;
    cancelAnimationFrame(this.#namesFrame);
    this.#namesFrame = requestAnimationFrame(() => this.#hyphenate());
  }

  /**
   * Lets a name hyphenate (`data-hyphens`) only while one of its words is wider than its room, and in it only words
   * as long as the shortest of those (`hyphenate-limit-chars`, through the CSSOM, which a strict CSP allows): the
   * others go to the next line whole. The words' widths do not follow the breaks, so the choice never flips back and
   * forth; a name not laid out (a hidden page) keeps the one it had.
   */
  #hyphenate(): void {
    for (const box of (this.renderRoot as ShadowRoot).querySelectorAll<HTMLElement>(NAMES)) {
      // In fractions of a pixel, in the units the words' boxes come in: a whole clientWidth rounded 113.9 px up to 114.
      const holder = holderOf(box);
      const style = getComputedStyle(holder);
      const px = (value: string) => Number.parseFloat(value) || 0;
      const room =
        holder.getBoundingClientRect().width -
        px(style.borderInlineStartWidth) -
        px(style.borderInlineEndWidth) -
        px(style.paddingInlineStart) -
        px(style.paddingInlineEnd);
      if (room <= 0) continue;
      const letters = shortestTooWide(box, room);
      box.toggleAttribute('data-hyphens', letters > 0);
      if (letters > 0) box.style.setProperty('hyphenate-limit-chars', `${letters} auto auto`);
      else box.style.removeProperty('hyphenate-limit-chars');
    }
  }

  /** The board's layout follows the host's width (on its mark), and the lines its size and the fonts once loaded. */
  #watch(): void {
    const root = this.renderRoot as ShadowRoot;
    this.#width.watch(root.querySelector('.astl-width-mark'));
    const board = root.querySelector('.board');
    if (board === this.#board) return;
    this.#board = board;
    this.#observer?.disconnect();
    if (board === null || typeof ResizeObserver !== 'function') return;
    this.#observer ??= new ResizeObserver(() => this.#draw());
    this.#observer.observe(board);
    void document.fonts.ready.then(() => this.#draw());
  }

  // Joining

  get #lines(): boolean {
    return this.stringAttribute('variant') === 'lines';
  }

  get #multiple(): boolean {
    return this.hasAttribute('multiple');
  }

  #children(tag: string): HTMLElement[] {
    return Array.from(this.children).filter(
      (child): child is HTMLElement => child.localName === tag && child.id !== '',
    );
  }

  #isRow(id: string): boolean {
    return this.rows.some((row) => row.id === id);
  }

  /** The items on the other side from `id`. */
  #facing(id: string): readonly HTMLElement[] {
    return this.#isRow(id) ? this.columns : this.rows;
  }

  #palette(row: string): number {
    return slotOf(this.rows.findIndex((r) => r.id === row));
  }

  #tile(id: string): HTMLElement | undefined {
    return [...(this.renderRoot as ShadowRoot).querySelectorAll<HTMLElement>('.tile')].find(
      (tile) => tile.dataset.item === id,
    );
  }

  /** Gives `row` the partner `column` (NONE: none) and reports it. */
  #join(row: string, column: string): void {
    if (this.disabled || (this.joined.get(row) ?? NONE) === column) return;
    const next = new Map(this.joined);
    next.delete(row);
    if (column !== NONE) next.set(row, column);
    this.joined = next;
    this.emitChange({ [row]: column });
  }

  /** Ticks or clears the cell `id` of `row`, the `index`th of the grid, and reports it. */
  #tick(row: string, id: string, index: number, ticked: boolean): void {
    this.#cells.focus(index);
    const next = new Set(this.ticked);
    if (ticked) next.add(id);
    else next.delete(id);
    this.ticked = next;
    this.emitChange({ [id]: ticked ? FLAG_SELECTED : '' }, row);
  }

  /** Removes the line of `row` (a tap on the line, Delete or Backspace, a second press), announced. */
  #remove(row: string): void {
    if (this.disabled || !this.joined.has(row)) return;
    this.#pick.reset();
    this.#join(row, NONE);
    this.announce(this.#message('put', row, NONE));
  }

  /**
   * A press on an item (a tap, Space or Enter). A picked row pressed again, with no other partner chosen, loses its
   * line ("tap the row again"); else PickAndPlace picks, and a press on the other side puts the picked item there.
   */
  #press(event: MouseEvent, id: string): void {
    const pick = this.#pick;
    const picked = pick.picked;
    const dragged = this.#dragged && event.detail !== 0;
    this.#dragged = false;
    if (!dragged && picked === id && pick.target === null && this.joined.has(id)) this.#remove(id);
    else pick.click(event, id, picked !== null && this.#isRow(picked) !== this.#isRow(id) ? id : undefined);
  }

  #keydown(event: KeyboardEvent, id: string): void {
    if ((event.key === 'Delete' || event.key === 'Backspace') && this.joined.has(id)) {
      event.preventDefault();
      this.#remove(id);
    } else this.#pick.keydown(event, id);
  }

  /** `ui.announce.pick`, `target` (or `none`), `cancel`, and for a put `join` (or `unjoin`: no partner). */
  #message(moment: PickMoment, item: string, to: string): string {
    const name = (id: string) => spoken([...this.rows, ...this.columns].find((el) => el.id === id));
    const [row, column] = this.#isRow(item) ? [item, to] : [to, item];
    const key =
      moment === 'put'
        ? column === NONE
          ? 'unjoin'
          : 'join'
        : moment === 'target' && to === NONE
          ? 'none'
          : moment;
    return this.t(`ui.announce.${key}`, {
      item: name(moment === 'target' ? to : item),
      row: name(row),
      column: name(column),
      joined: this.joined.size,
      total: this.rows.length,
    });
  }

  /** Puts every line between the centres of its dots, and the line being made towards its partner or the pointer. */
  #draw(): void {
    const canvas = (this.renderRoot as ShadowRoot).querySelector('svg.lines');
    if (canvas === null) return;
    // The viewBox is the box on screen: no correction needed for CSS zoom or scaling.
    const box = canvas.getBoundingClientRect();
    canvas.setAttribute('viewBox', `0 0 ${box.width} ${box.height}`);
    const centre = (id: string | null | undefined): readonly [number, number] | null => {
      const dot = id ? this.#tile(id)?.querySelector('.dot')?.getBoundingClientRect() : undefined;
      return dot ? [dot.x + dot.width / 2, dot.y + dot.height / 2] : null;
    };
    const pick = this.#pick;
    const aim = centre(pick.dragging === null ? pick.target : this.#aim) ?? this.#pointer;
    for (const g of canvas.querySelectorAll('g')) {
      const a = centre(g.dataset.from);
      // A line without an end yet stays a point under its own dot.
      const b = (g.dataset.to === undefined ? aim : centre(g.dataset.to)) ?? a;
      const [x1, y1, x2, y2] =
        a && b ? [a[0] - box.x, a[1] - box.y, b[0] - box.x, b[1] - box.y] : [0, 0, 0, 0];
      for (const line of g.querySelectorAll('line')) {
        line.setAttribute('x1', `${x1}`);
        line.setAttribute('y1', `${y1}`);
        line.setAttribute('x2', `${x2}`);
        line.setAttribute('y2', `${y2}`);
      }
    }
  }
}

export const matchElement: ElementRegistration = {
  manifest: matchManifest,
  element: MatchElement,
  messages: matchUiMessages,
};
