import type {
  Answers,
  ComponentManifest,
  GroupVerdict,
  MessageCatalog,
  SlotVerdict,
  Units,
} from '@astl/core';
import { AstlElement, type ElementRegistration, verdictIcon } from '@astl/player';
import { arrowDelta, RovingFocus } from '@astl/player/interaction';
import {
  type CSSResultGroup,
  css,
  html,
  LitElement,
  nothing,
  type PropertyDeclarations,
  type TemplateResult,
} from 'lit';
import { ifDefined } from 'lit/directives/if-defined.js';
import { live } from 'lit/directives/live.js';
import { blockStyles } from '../block-styles.js';
import { type Direction, squaresOf } from './grid.js';
import { crosswordManifest } from './manifest.js';
import { crosswordUiMessages } from './ui-messages.js';

/** A word of the view: its clue (the light-DOM child) and its squares, by index (row x columns + column). */
interface Word {
  readonly id: string;
  readonly el: HTMLElement;
  readonly number: number;
  readonly direction: Direction;
  readonly squares: readonly number[];
  /** Its first square's column (in rows, how far the engine shifted it). */
  readonly column: number;
  /** The position (from 1) of its keyword letter, or null. */
  readonly key: number | null;
}

interface Layout {
  readonly rows: number;
  readonly columns: number;
  /** In clue order: across, then down, by number. */
  readonly words: readonly Word[];
  /** The slot id of each open square. */
  readonly slots: ReadonlyMap<number, string>;
  readonly through: ReadonlyMap<number, Partial<Record<Direction, Word>>>;
  /** The key squares in keyword order: top to bottom in rows, in reading order in a grid. */
  readonly keys: readonly number[];
  /** The slot ids of the keyword's own boxes (`keyword="type"`), in order. */
  readonly boxes: readonly string[];
}

const LETTER = /^\p{L}$/u;
const other = (d: Direction): Direction => (d === 'across' ? 'down' : 'across');
const ids = (value: string | null): string[] => (value ?? '').split(' ').filter(Boolean);
/** What a clue says: its text, with the alt text of its pictures. */
const said = (el: Element): string =>
  [el.textContent ?? '', ...[...el.querySelectorAll('img')].map((img) => img.alt)]
    .join(' ')
    .replace(/\s+/g, ' ')
    .trim();

/**
 * `<astl-crossword>`: a grid of squares, every open one an `<input>` (one `letter` slot, the view's `cells` in reading
 * order), and the clues, the light-DOM `<astl-crossword-word>` children (slotted manually, never moved).
 * - One tab stop in the grid (`RovingFocus`): a letter moves along the active word, the arrows to the nearest open
 *   square (first turning where two words cross), Space turns, Tab and Enter go to the next clue (Shift back) and Tab
 *   leaves at the ends. The clue list is one more tab stop; pressing a clue goes to its first empty square.
 * - The current clue shows above the grid and goes to the player's live region when it changes.
 * - Verdicts: per word (`feedback.groups`, scoring `word`), per square (`letter`), or for the grid (`whole`).
 * - In rows (`layout="rows"`) each word is a line with its number before it, shifted as the view says so the key
 *   squares stand in one column; where that grid does not fit the field, every line starts at the field's start and
 *   the key squares stay marked in each. A keyword (`keyword`) is a row under the board: boxes that copy the key
 *   squares (`auto`) or that the student fills (`type`, slots `keyword-cells`, one more tab stop).
 */
export class CrosswordElement extends AstlElement {
  static override manifest: ComponentManifest = crosswordManifest;
  static override messages: readonly MessageCatalog[] = crosswordUiMessages;
  static override shadowRootOptions: ShadowRootInit = {
    ...LitElement.shadowRootOptions,
    slotAssignment: 'manual',
  };

  static override properties: PropertyDeclarations = {
    letters: { state: true },
    direction: { state: true },
  };

  static override styles: CSSResultGroup = [
    // Squares of 32 to 44 px share the room of the field (a container); a grid wider than that scrolls in it, with a
    // cue (below). A row is never under 32 px: a square holds its number at the smallest text size (14 px, as all text
    // young students read) above its letter, at least 14 px too, each on its own line so they never meet; the letter
    // grows with the row and keeps that line. A column gives way first, down to 26 px, so a square is taller than wide
    // only where the room is short (a phone): its text entry, a border inside it, is still 24 px wide, the WCAG 2.5.8
    // minimum (squares touch, so its spacing exception cannot apply and each square must reach it itself), and its top
    // line holds a two-digit number. A phone's 258 px column holds 9 columns (7 at 32 px); a 20-column grid fits a
    // 560 px player. The field clips, so the grid's padding (the edge) is as wide as a focus ring reaches past a
    // square, plus a border: squares share borders, so the last column and row hang a border past their tracks. A
    // square scrolled into view keeps the same room by its input's scroll margin (the input sits a border inside its
    // square, which draws the ring). A square's verdict (scoring `letter`) stands in its number's place until the next
    // edit: a two-digit number and the icon do not both fit the top line of a narrow square.
    css`
      .board {
        --astl-cw-edge: calc(var(--astl-focus-width) + var(--astl-focus-offset) + var(--astl-outline-width));
        display: flex;
        flex-wrap: wrap;
        align-items: flex-start;
        gap: var(--astl-space-4);
      }
      .field {
        flex: 0 1 calc(var(--astl-cw-columns) * 2.75rem + 2 * var(--astl-cw-edge));
        min-inline-size: 0;
        max-inline-size: 100%;
        container-type: inline-size;
      }
      .grid {
        --astl-cw-cell: clamp(1.625rem, (100cqi - 2 * var(--astl-cw-edge)) / var(--astl-cw-columns), 2.75rem);
        --astl-cw-row: max(var(--astl-cw-cell), 2rem);
        display: grid;
        grid-template-columns: repeat(var(--astl-cw-columns), var(--astl-cw-cell));
        grid-auto-rows: var(--astl-cw-row);
        inline-size: max-content;
        padding: var(--astl-cw-edge);
      }
      .cell {
        position: relative;
        box-sizing: border-box;
        margin-block-end: calc(-1 * var(--astl-outline-width));
        margin-inline-end: calc(-1 * var(--astl-outline-width));
        border: var(--astl-outline-width) solid var(--astl-outline);
        background: var(--astl-surface);
      }
      .cell[data-word] {
        background: var(--astl-selected-soft);
        box-shadow: inset 0 0 0 calc(var(--astl-selected-bar) / 2) var(--astl-selected);
      }
      .cell[data-verdict] {
        z-index: 1;
      }
      .cell:focus-within {
        z-index: 2;
      }
      .cell > input {
        box-sizing: border-box;
        inline-size: 100%;
        block-size: 100%;
        margin: 0;
        padding: calc(var(--astl-size-small) + 1px) 0 0;
        border: 0;
        background: none;
        color: var(--astl-ink);
        font: inherit;
        font-size: min(var(--astl-cw-row) * 0.5, var(--astl-cw-row) - var(--astl-size-small) - 4px);
        font-weight: 600;
        line-height: 1;
        text-align: center;
        caret-color: transparent;
        cursor: pointer;
        scroll-margin: var(--astl-cw-edge);
      }
      .cell > input::selection {
        background: none;
      }
      .number,
      .cell > .astl-verdict {
        position: absolute;
        inset-block-start: 1px;
        inset-inline-start: 2px;
        line-height: 1;
        pointer-events: none;
      }
      .number {
        color: var(--astl-ink-muted);
        font-size: var(--astl-size-small);
      }
      .cell > .astl-verdict {
        font-size: min(0.875rem, var(--astl-cw-cell) * 0.4);
      }
      .cell[data-verdict] > .number {
        visibility: hidden;
      }
    `,
    // A key square, in the grid and in the keyword's row, is marked by a tint and a thicker line in the accent (never
    // dashed, dotted or double: those are the verdicts'); in high contrast the line alone, black. A verdict takes its
    // place until the next edit, so a checked square looks like any other with that verdict.
    css`
      .cell[data-key]:not([data-verdict]) {
        border-color: var(--astl-accent);
        background: var(--astl-accent-soft);
        box-shadow: inset 0 0 0 max(1px, calc(var(--astl-selected-bar) / 2)) var(--astl-accent);
      }
      .cell[data-key][data-word]:not([data-verdict]) {
        background: color-mix(in srgb, var(--astl-selected-soft) 50%, var(--astl-accent-soft));
      }
    `,
    // In rows each word is a line: its number in a column of its own, then its squares (each a border wider than its
    // column, which it shares with the next, as in the grid), the first one shifted by the word's column, so the key
    // squares stand in one column, its letters in the middle of their squares. Where that grid does not fit the field
    // even at 26 px columns (`data-left`, from the field's width, set before the first paint: `#fit`), the shift and the
    // column of numbers go: every line starts at the field's start, its number in its first square above the letter
    // as in a grid, and squares share the room of the widest word.
    css`
      .board[data-rows] .field {
        flex-basis: calc(var(--astl-cw-columns) * 2.75rem + var(--astl-cw-num) + 2 * var(--astl-cw-edge));
      }
      .board[data-rows] {
        --astl-cw-num: 1.5rem;
      }
      .board[data-rows][data-many] {
        --astl-cw-num: 2rem;
      }
      .grid.rows {
        --astl-cw-cell: clamp(
          1.625rem,
          (100cqi - 2 * var(--astl-cw-edge) - var(--astl-cw-num)) / var(--astl-cw-columns),
          2.75rem
        );
        display: flex;
        flex-direction: column;
      }
      .grid.rows[data-left] {
        --astl-cw-cell: clamp(1.625rem, (100cqi - 2 * var(--astl-cw-edge)) / var(--astl-cw-widest), 2.75rem);
      }
      .line {
        display: flex;
        block-size: var(--astl-cw-row);
      }
      .line > .cell {
        flex: none;
        inline-size: calc(var(--astl-cw-cell) + var(--astl-outline-width));
      }
      .grid.rows:not([data-left]) .cell > input {
        padding: 0;
        font-size: min(var(--astl-cw-row) * 0.55, 1.5rem);
      }
      .grid.rows:not([data-left]) .number,
      .grid.rows[data-left] .row-number {
        display: none;
      }
      .row-number {
        flex: none;
        box-sizing: border-box;
        inline-size: var(--astl-cw-num);
        align-self: center;
        padding-inline-end: var(--astl-space-1);
        font-size: var(--astl-size-small);
        font-weight: 700;
        text-align: end;
      }
      .grid.rows:not([data-left]) .row-number + .cell {
        margin-inline-start: calc(var(--astl-cw-shift) * var(--astl-cw-cell));
      }
    `,
    // The keyword's row: its label, its boxes (as large as a square at most, a line of their own when they need it),
    // a note that it fills itself, its verdict and, handed in, its solution.
    css`
      .keyword {
        --astl-cw-edge: calc(var(--astl-focus-width) + var(--astl-focus-offset) + var(--astl-outline-width));
        --astl-cw-cell: 2.25rem;
        --astl-cw-row: 2.25rem;
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: var(--astl-space-2) var(--astl-space-3);
        margin-block: var(--astl-space-4) 0;
      }
      .keyword-label {
        font-weight: 700;
      }
      .keyword-boxes {
        display: flex;
        flex-wrap: wrap;
        padding: var(--astl-cw-edge);
      }
      .keyword-boxes > .cell {
        inline-size: var(--astl-cw-cell);
        block-size: var(--astl-cw-row);
      }
      .keyword-box:not(:has(input)) {
        display: grid;
        place-items: center;
        font-size: 1.125rem;
        font-weight: 600;
        line-height: 1;
      }
      .keyword .cell > input {
        padding: 0;
      }
      .keyword-note {
        color: var(--astl-ink-muted);
        font-size: var(--astl-size-small);
      }
      .keyword > .astl-solution {
        flex-basis: 100%;
        margin: 0;
      }
    `,
    // A grid wider than its field scrolls sideways, and shows it: a shadow at each edge that has more to scroll to
    // (scroll shadows: covers that move with the content over shadows that stay with the field).
    css`
      .field {
        overflow-x: auto;
        background:
          linear-gradient(to right, var(--astl-surface) 40%, transparent) left / 2rem 100% no-repeat local,
          linear-gradient(to left, var(--astl-surface) 40%, transparent) right / 2rem 100% no-repeat local,
          radial-gradient(farthest-side at 0 50%, color-mix(in srgb, var(--astl-ink) 35%, transparent), transparent)
            left / 0.75rem 100% no-repeat scroll,
          radial-gradient(farthest-side at 100% 50%, color-mix(in srgb, var(--astl-ink) 35%, transparent), transparent)
            right / 0.75rem 100% no-repeat scroll;
        scrollbar-color: var(--astl-outline) transparent;
      }
    `,
    // The current clue sits above the grid; in the list the current clue is marked like a picked item (a bar and a
    // weight where the theme has them, never colour alone), the crossing one with a quiet border.
    css`
      .current {
        margin-block: 0 var(--astl-space-3);
        padding-block: var(--astl-space-2);
        padding-inline: var(--astl-space-3);
        border-inline-start: var(--astl-focus-width) solid var(--astl-selected);
        border-radius: var(--astl-radius-m);
        background: var(--astl-selected-soft);
        font-weight: 600;
      }
      .clues {
        flex: 1 1 16rem;
        display: flex;
        flex-direction: column;
        gap: var(--astl-space-2);
      }
      .title {
        margin: 0;
        font-weight: 600;
      }
      ol {
        display: flex;
        flex-direction: column;
        gap: var(--astl-space-1);
        margin: 0;
        padding: 0;
        list-style: none;
      }
      .entry {
        position: relative;
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        border: var(--astl-outline-width) solid transparent;
        border-radius: var(--astl-radius-m);
      }
      .entry[data-current] {
        border-color: var(--astl-selected);
        background: var(--astl-selected-soft);
        font-weight: var(--astl-selected-weight);
      }
      .entry[data-current]::before {
        content: '';
        position: absolute;
        inset-block: 0;
        inset-inline-start: 0;
        inline-size: var(--astl-selected-bar);
        background: var(--astl-selected);
      }
      .entry[data-crossing] {
        border-color: var(--astl-outline);
      }
      .entry > button {
        flex: 1 1 12rem;
        display: flex;
        align-items: baseline;
        gap: var(--astl-space-2);
        min-block-size: var(--astl-target-min);
        margin: 0;
        padding-block: var(--astl-space-1);
        padding-inline: var(--astl-space-3);
        border: 0;
        background: none;
        color: inherit;
        font: inherit;
        text-align: start;
        cursor: pointer;
      }
      .entry .num {
        flex: none;
        min-inline-size: 1.5em;
        font-weight: 700;
      }
      .entry .text {
        min-inline-size: 0;
        overflow-wrap: anywhere;
        hyphens: auto;
      }
      .entry .length {
        color: var(--astl-ink-muted);
        white-space: nowrap;
      }
      .entry > .astl-verdict {
        padding-inline-end: var(--astl-space-3);
      }
      .entry > .astl-solution {
        flex-basis: 100%;
        padding-inline: var(--astl-space-3);
        padding-block-end: var(--astl-space-2);
      }
      .group-verdict {
        margin-block: var(--astl-space-3) 0;
      }
    `,
    blockStyles,
  ];

  /** Slot id to its letter. */
  declare protected letters: ReadonlyMap<string, string>;
  /** The direction of the active word where two words cross. */
  declare protected direction: Direction;
  #layout: Layout | null = null;
  /** The active word announced last, so moving inside it says nothing. */
  #said: string | null = null;
  /** A press on the square that already had the focus turns the direction. */
  #again = false;
  readonly #grid: RovingFocus;
  readonly #list: RovingFocus;
  readonly #boxes: RovingFocus;
  /** Watches the field in rows, whose width says whether the aligned grid fits (`#fit`). */
  #fields: ResizeObserver | null = null;

  constructor() {
    super();
    this.letters = new Map();
    this.direction = 'across';
    const element = this;
    this.#grid = new RovingFocus(this, {
      count: () => this.#rows * this.#columns,
      item: (i) => this.renderRoot.querySelector<HTMLElement>(`input[data-cell="${i}"]`),
      axis: 'grid',
      get columns() {
        return element.#columns;
      },
    });
    this.#list = new RovingFocus(this, {
      count: () => this.#words.length,
      item: (i) => this.renderRoot.querySelector<HTMLElement>(`button[data-index="${i}"]`),
      axis: 'block',
    });
    this.#boxes = new RovingFocus(this, {
      count: () => this.#layoutNow.boxes.length,
      item: (i) => this.renderRoot.querySelector<HTMLElement>(`input[data-box="${i}"]`),
      axis: 'inline',
    });
  }

  get slotIds(): readonly string[] {
    return [...this.#layoutNow.slots.values(), ...this.#layoutNow.boxes];
  }

  get groupIds(): readonly string[] {
    const keyword = this.getAttribute('keyword-group');
    return [...this.#words.map((w) => w.id), ...(keyword === null ? [] : [keyword])];
  }

  getAnswers(): Answers {
    return Object.fromEntries(this.letters);
  }

  /** One letter per slot, in capitals; anything else is not shown, so the slot stays empty. */
  setAnswers(answers: Answers): void {
    const next = new Map(this.letters);
    for (const id of this.slotIds) {
      const value = answers[id];
      if (value === undefined) continue;
      next.delete(id);
      const letter = this.#upper(value.trim().normalize('NFC'));
      if (LETTER.test(letter)) next.set(id, letter);
    }
    this.letters = next;
  }

  /** One unit per word, answered when every square of it holds a letter; a keyword the student types is one more. */
  units(): Units {
    const words = this.#words;
    const full = words.filter((w) => w.squares.every((sq) => this.letters.has(this.#slot(sq))));
    const boxes = this.#layoutNow.boxes;
    const typed = boxes.length > 0 && boxes.every((id) => this.letters.has(id));
    return { answered: full.length + Number(typed), total: words.length + Number(boxes.length > 0) };
  }

  protected override willUpdate(): void {
    // The view is read again once per render (a view is immutable, so this is cheap insurance, not a cache miss).
    this.#layout = null;
    // The tab stop starts on the first square of the first clue.
    const first = this.#words[0];
    if (first !== undefined && !this.#layoutNow.slots.has(this.#grid.active)) {
      this.#grid.focus(first.squares[0] ?? 0);
      this.direction = first.direction;
    }
  }

  protected override updated(): void {
    // Through the CSSOM, which a strict Content Security Policy allows (an inline style attribute it blocks).
    const board = this.renderRoot.querySelector<HTMLElement>('.board');
    board?.style.setProperty('--astl-cw-columns', `${this.#columns}`);
    if (!this.#inRows) return;
    const words = this.#words;
    board?.style.setProperty('--astl-cw-widest', `${Math.max(1, ...words.map((w) => w.squares.length))}`);
    for (const line of this.renderRoot.querySelectorAll<HTMLElement>('.line'))
      line.style.setProperty('--astl-cw-shift', `${words[Number(line.dataset.word)]?.column ?? 0}`);
    const field = this.renderRoot.querySelector('.field');
    if (field !== null && this.#fields === null) {
      // A resize is delivered after layout and before paint: the first paint already has the lines as they fit.
      this.#fields = new ResizeObserver(() => this.#fit());
      this.#fields.observe(field);
    }
    this.#fit();
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    this.#fields?.disconnect();
    this.#fields = null;
  }

  /**
   * In rows, whether the aligned grid fits its field at 26 px columns, after the column of numbers and the edges:
   * where it does not, `data-left` starts every line at the field's start. Read from the shadow root, as an observer
   * may run on a copy that never rendered.
   */
  #fit(): void {
    const root = this.shadowRoot;
    const field = root?.querySelector<HTMLElement>('.field');
    const grid = root?.querySelector<HTMLElement>('.grid.rows');
    if (field == null || grid == null) return;
    const rem = Number.parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
    const style = getComputedStyle(grid);
    const edges = Number.parseFloat(style.paddingInlineStart) + Number.parseFloat(style.paddingInlineEnd);
    const numbers = (this.#words.length > 9 ? 2 : 1.5) * rem;
    const border = Number.parseFloat(style.getPropertyValue('--astl-outline-width')) || 0;
    const needed = this.#columns * 1.625 * rem + numbers + edges + border;
    grid.toggleAttribute('data-left', field.clientWidth + 0.5 < needed);
  }

  protected override render(): TemplateResult {
    const ui = this.uiLanguage;
    const { rows, columns, words } = this.#layoutNow;
    const word = this.#activeWord;
    const crossing = this.#crossing;
    return html`<fieldset part="crossword">
      <legend part="prompt">
        <slot data-tag="astl-prompt"></slot>
        <span class="hint" lang=${ui.lang} dir=${ui.dir}>${this.t('ui.hint')}</span>
      </legend>
      <p class="current" part="current" lang=${ui.lang} dir=${ui.dir}>${word === null ? nothing : this.#clueText(word)}</p>
      <div class="board" ?data-rows=${this.#inRows} ?data-many=${this.#inRows && words.length > 9}>
        <div class="field">
          <div
            class=${this.#inRows ? 'grid rows' : 'grid'}
            part="grid"
            role="group"
            aria-label=${this.t('ui.grid', { rows, columns })}
            aria-describedby="instructions"
            @keydown=${this.#keydown}
            @input=${this.#input}
            @focusin=${this.#focusin}
            @pointerdown=${this.#pointerdown}
            @click=${this.#click}
          >
            ${
              this.#inRows
                ? words.map((w, n) => this.#renderLine(w, n, word))
                : Array.from({ length: rows * columns }, (_, i) => this.#renderSquare(i, word))
            }
          </div>
        </div>
        <div class="clues" part="clues" role="group" aria-label=${this.t('ui.clues')} lang=${ui.lang} dir=${ui.dir}>
          ${(['across', 'down'] as const).map((d) => {
            const list = words.filter((w) => w.direction === d);
            // In rows every word runs across: the list is just the words.
            const title = this.#inRows ? this.t('ui.words') : this.t(`ui.${d}`);
            return list.length === 0
              ? nothing
              : html`<p class="title" id="title-${d}">${title}</p>
                  <ol role="list" aria-labelledby="title-${d}">
                    ${list.map((w) => this.#renderClue(w, w === word, w === crossing))}
                  </ol>`;
          })}
        </div>
      </div>
      ${this.#renderKeyword()}
      <span class="astl-vh" id="instructions" lang=${ui.lang} dir=${ui.dir}>${this.t('ui.instructions')}</span>
      ${this.renderGroupVerdict()}
    </fieldset>`;
  }

  /** A word in rows: its number, then its squares, the line shifted by `--astl-cw-shift` columns (`updated`). */
  #renderLine(word: Word, n: number, active: Word | null): TemplateResult {
    return html`<div class="line" data-word=${n}>
      <span class="row-number" part="row-number" aria-hidden="true">${word.number}.</span
      >${word.squares.map((sq) => this.#renderSquare(sq, active))}
    </div>`;
  }

  #renderSquare(i: number, active: Word | null): TemplateResult {
    const slot = this.#layoutNow.slots.get(i);
    if (slot === undefined) return html`<span aria-hidden="true"></span>`;
    const ways = this.#layoutNow.through.get(i) ?? {};
    const word = ways[this.direction] ?? ways[other(this.direction)];
    // In rows the number stands before the line too: which one shows, the stylesheet says (`data-left`).
    const start = [ways.across, ways.down].find((w) => w?.squares[0] === i);
    const verdict = this.#squareVerdict(i);
    const name = word === undefined ? '' : this.#squareName(word, i);
    return html`<span
      class="cell astl-box astl-ring"
      part="cell"
      data-verdict=${ifDefined(verdict ?? undefined)}
      ?data-word=${active?.squares.includes(i) ?? false}
      ?data-key=${this.#layoutNow.keys.includes(i)}
    >
      ${start === undefined ? nothing : html`<span class="number" part="number" aria-hidden="true">${start.number}</span>`}
      <input
        type="text"
        data-cell=${i}
        tabindex=${this.#grid.tabIndex(i)}
        lang=${ifDefined(this.contentLang || undefined)}
        autocomplete="off"
        autocapitalize="characters"
        autocorrect="off"
        spellcheck="false"
        enterkeyhint="next"
        aria-label=${name}
        aria-invalid=${verdict === 'incorrect' ? 'true' : nothing}
        aria-describedby=${ifDefined(verdict === null ? undefined : `verdict-${i}`)}
        ?readonly=${this.disabled}
        .value=${live(this.letters.get(slot) ?? '')}
      />
      ${verdict === null ? nothing : this.renderVerdict(verdict, { hiddenWord: true, id: `verdict-${i}` })}
    </span>`;
  }

  /** The keyword's row under the board: its label, a box per key letter, its verdict and, handed in, its solution. */
  #renderKeyword(): TemplateResult | typeof nothing {
    const { keys, boxes } = this.#layoutNow;
    const typed = this.#keyword === 'type';
    if (this.#keyword === 'none' || keys.length === 0) return nothing;
    const ui = this.uiLanguage;
    const length = typed ? boxes.length : keys.length;
    const verdict = this.#keywordVerdict();
    const solution = typed ? this.#keywordSolution() : null;
    // Its group's id, as a word's clue has its word's: where a host or a test finds the keyword's verdict.
    const group = this.getAttribute('keyword-group') ?? undefined;
    return html`<div class="keyword" part="keyword" id=${ifDefined(group)} lang=${ui.lang} dir=${ui.dir}>
      <span class="keyword-label" aria-hidden="true">${this.t('ui.keyword')}</span>
      <span
        class="keyword-boxes"
        role="group"
        aria-label=${this.t('ui.keywordName', { length })}
        @keydown=${this.#boxKeydown}
        @input=${this.#boxInput}
        @focusin=${this.#boxFocusin}
      >
        ${typed ? boxes.map((slot, n) => this.#renderBox(slot, n, length)) : keys.map((sq) => this.#renderCopy(sq))}
      </span>
      ${typed ? nothing : html`<span class="keyword-note">${this.t('ui.keywordFills')}</span>`}
      ${verdict === null ? nothing : this.renderVerdict(verdict, { hiddenWord: true, id: 'keyword-verdict' })}
      ${
        solution === null
          ? nothing
          : html`<p class="astl-solution" part="solution">
              ${verdictIcon('correct')}<span class="astl-solution-label">${this.t('ui.solution')}</span>
              <bdi lang=${ifDefined(this.contentLang || undefined)}>${solution}</bdi>
            </p>`
      }
    </div>`;
  }

  /** A box that copies the letter of a key square as it is typed (`keyword="auto"`). */
  #renderCopy(square: number): TemplateResult {
    const slot = this.#slot(square);
    const verdict = this.#boxVerdict(slot);
    return html`<span
      class="cell astl-box keyword-box"
      part="keyword-box"
      data-key
      data-verdict=${ifDefined(verdict ?? undefined)}
      lang=${ifDefined(this.contentLang || undefined)}
      >${this.letters.get(slot) ?? ''}</span
    >`;
  }

  /** A box of a keyword the student writes (`keyword="type"`): a text field of its own, in one tab stop with the rest. */
  #renderBox(slot: string, n: number, length: number): TemplateResult {
    const verdict = this.#boxVerdict(slot);
    return html`<span
      class="cell astl-box astl-ring keyword-box"
      part="keyword-box"
      data-key
      data-verdict=${ifDefined(verdict ?? undefined)}
    >
      <input
        type="text"
        data-box=${n}
        tabindex=${this.#boxes.tabIndex(n)}
        lang=${ifDefined(this.contentLang || undefined)}
        autocomplete="off"
        autocapitalize="characters"
        autocorrect="off"
        spellcheck="false"
        enterkeyhint="next"
        aria-label=${this.t('ui.keywordBox', { position: n + 1, length })}
        aria-invalid=${verdict === 'incorrect' ? 'true' : nothing}
        aria-describedby=${ifDefined(verdict === null ? undefined : `box-verdict-${n}`)}
        ?readonly=${this.disabled}
        .value=${live(this.letters.get(slot) ?? '')}
      />
      ${verdict === null ? nothing : this.renderVerdict(verdict, { hiddenWord: true, id: `box-verdict-${n}` })}
    </span>`;
  }

  #renderClue(word: Word, current: boolean, crossing: boolean): TemplateResult {
    const ui = this.uiLanguage;
    const index = this.#words.indexOf(word);
    const verdict = this.#wordVerdict(word);
    const solution = this.#wordSolution(word);
    const refs = [
      verdict === null ? '' : `clue-verdict-${index}`,
      solution === null ? '' : `solution-${index}`,
    ];
    return html`<li
      class="entry astl-box astl-ring"
      part="clue"
      id=${word.id}
      data-verdict=${ifDefined(verdict ?? undefined)}
      ?data-current=${current}
      ?data-crossing=${crossing}
    >
      <button
        type="button"
        data-index=${index}
        tabindex=${this.#list.tabIndex(index)}
        aria-current=${current ? 'true' : nothing}
        aria-describedby=${refs.filter(Boolean).join(' ') || nothing}
        @click=${() => this.#goTo(word)}
        @keydown=${(event: KeyboardEvent) => this.#list.keydown(event)}
      >
        <span class="num">${word.number}</span>
        <span class="text"
          ><span lang=${ifDefined(this.contentLang || undefined)}><slot data-word=${word.id}></slot></span>
          <span class="length">${this.t('ui.length', { length: word.squares.length })}</span></span
        >
        ${crossing ? html`<span class="astl-vh">, ${this.t('ui.crossing')}</span>` : nothing}
      </button>
      ${verdict === null ? nothing : this.renderVerdict(verdict, { hiddenWord: true, id: `clue-verdict-${index}` })}
      ${
        solution === null
          ? nothing
          : html`<p class="astl-solution" part="solution" id="solution-${index}" lang=${ui.lang} dir=${ui.dir}>
              ${verdictIcon('correct')}<span class="astl-solution-label">${this.t('ui.solution')}</span>
              <bdi lang=${ifDefined(this.contentLang || undefined)}>${solution}</bdi>
            </p>`
      }
    </li>`;
  }

  // The layout

  get #rows(): number {
    return this.numberAttribute('rows') ?? 0;
  }

  get #inRows(): boolean {
    return this.getAttribute('layout') === 'rows';
  }

  get #keyword(): 'none' | 'auto' | 'type' {
    const value = this.getAttribute('keyword');
    return value === 'auto' || value === 'type' ? value : 'none';
  }

  get #columns(): number {
    return this.numberAttribute('columns') ?? 0;
  }

  get #words(): readonly Word[] {
    return this.#layoutNow.words;
  }

  /** Read from the view, once between two renders: the words and where they lie, the slot of each open square. */
  get #layoutNow(): Layout {
    if (this.#layout !== null) return this.#layout;
    const rows = this.#rows;
    const columns = this.#columns;
    const words = this.childElements('astl-crossword-word').map((el): Word => {
      const placed = {
        row: Number(el.getAttribute('row')),
        column: Number(el.getAttribute('column')),
        direction: el.getAttribute('direction') === 'down' ? ('down' as const) : ('across' as const),
        length: Number(el.getAttribute('length')),
      };
      const squares = squaresOf(placed)
        .filter(([r, c]) => r >= 0 && r < rows && c >= 0 && c < columns)
        .map(([r, c]) => r * columns + c);
      const key = Number(el.getAttribute('key'));
      return {
        id: el.id,
        el,
        number: Number(el.getAttribute('number')),
        direction: placed.direction,
        squares,
        column: placed.column,
        key: Number.isInteger(key) && key >= 1 && key <= squares.length ? key : null,
      };
    });
    const through = new Map<number, Partial<Record<Direction, Word>>>();
    for (const w of words)
      for (const sq of w.squares) through.set(sq, { ...through.get(sq), [w.direction]: w });
    const cells = ids(this.getAttribute('cells'));
    const open = [...through.keys()].sort((a, b) => a - b);
    const slots = new Map(open.flatMap((sq, k) => (cells[k] === undefined ? [] : [[sq, cells[k]] as const])));
    // Rows list their words top to bottom; a grid reads its key squares in reading order, each once.
    const keyed = words.flatMap((w) => (w.key === null ? [] : [w.squares[w.key - 1] as number]));
    const keys = this.#inRows ? keyed : [...new Set(keyed)].sort((a, b) => a - b);
    const boxes = this.#keyword === 'type' ? ids(this.getAttribute('keyword-cells')) : [];
    this.#layout = { rows, columns, words, slots, through, keys, boxes };
    return this.#layout;
  }

  #slot(square: number): string {
    return this.#layoutNow.slots.get(square) ?? '';
  }

  /** The word the active square belongs to in the active direction, else its other one. */
  get #activeWord(): Word | null {
    const ways = this.#layoutNow.through.get(this.#grid.active) ?? {};
    return ways[this.direction] ?? ways[other(this.direction)] ?? null;
  }

  /** The other word through the active square, if two cross there. */
  get #crossing(): Word | null {
    const ways = this.#layoutNow.through.get(this.#grid.active) ?? {};
    const word = this.#activeWord;
    return word === null ? null : (ways[other(word.direction)] ?? null);
  }

  /** The direction a name says: none in rows, where every word is a row. */
  #way(word: Word): string {
    return this.#inRows ? 'row' : word.direction;
  }

  #clueText(word: Word): string {
    const { number } = word;
    return this.t('ui.current', {
      number,
      direction: this.#way(word),
      length: word.squares.length,
      clue: said(word.el),
    });
  }

  #squareName(word: Word, square: number): string {
    const { number, squares } = word;
    return this.t('ui.cell', {
      number,
      direction: this.#way(word),
      position: squares.indexOf(square) + 1,
      length: squares.length,
      key: this.#layoutNow.keys.includes(square) ? 'yes' : 'no',
    });
  }

  #upper(value: string): string {
    try {
      return value.toLocaleUpperCase(this.contentLang || undefined);
    } catch {
      return value.toUpperCase();
    }
  }

  // Verdicts and solutions

  /**
   * A word's verdict after a check, until the next edit: its group's (scoring `word`); else, under the element's
   * verdict, "no answer" for a word without a letter and, with square verdicts (`letter`), right when every square is.
   */
  #wordVerdict(word: Word): GroupVerdict | null {
    const feedback = this.feedback;
    if (feedback === null) return null;
    const own = feedback.groups?.[word.id];
    if (own !== undefined) return own;
    if (feedback.group === null) return null;
    if (word.squares.every((sq) => !this.letters.has(this.#slot(sq)))) return 'empty';
    if (Object.keys(feedback.slots).length === 0) return null;
    return word.squares.every((sq) => feedback.slots[this.#slot(sq)] === 'correct') ? 'correct' : 'incorrect';
  }

  /**
   * A filled square's own verdict (`letter`); a word's verdict (`word`) shows at its clue only, so a wrong word never
   * marks its right letters, nor a crossing square, wrong.
   */
  #squareVerdict(square: number): SlotVerdict | null {
    const slot = this.#slot(square);
    if (!this.letters.has(slot)) return null;
    return this.slotVerdict(slot);
  }

  /** The correct word when the student's letters differ from it. */
  #wordSolution(word: Word): string | null {
    const solution = this.solution;
    if (solution === null) return null;
    const letters = word.squares.map((sq) => solution[this.#slot(sq)] ?? '');
    if (letters.every((l, k) => l === this.letters.get(this.#slot(word.squares[k] ?? -1)))) return null;
    return letters.join('');
  }

  /** The keyword's verdict after a check (scoring `word`): its group's. */
  #keywordVerdict(): GroupVerdict | null {
    const group = this.getAttribute('keyword-group');
    return group === null ? null : (this.feedback?.groups?.[group] ?? null);
  }

  /** A keyword box holding a letter: its slot's verdict (`letter`), else the keyword's (`word`). */
  #boxVerdict(slot: string): GroupVerdict | null {
    if (!this.letters.has(slot)) return null;
    const keyword = this.#keywordVerdict();
    return this.slotVerdict(slot) ?? (keyword === 'empty' ? null : keyword);
  }

  /** Handed in: the keyword the student had to write, when their boxes differ from it. */
  #keywordSolution(): string | null {
    const solution = this.solution;
    if (solution === null) return null;
    const boxes = this.#layoutNow.boxes;
    const letters = boxes.map((id) => solution[id] ?? '');
    return letters.every((l, n) => l === this.letters.get(boxes[n] ?? '')) ? null : letters.join('');
  }

  // Moving and typing

  /** Makes `square` active, in `direction` when a word runs that way there, and says the clue when it changes. */
  #activate(square: number, direction: Direction = this.direction): void {
    const ways = this.#layoutNow.through.get(square) ?? {};
    this.direction = ways[direction] === undefined ? other(direction) : direction;
    this.#grid.focus(square);
    const word = this.#activeWord;
    if (word !== null && word.id !== this.#said) {
      this.#said = word.id;
      this.announce(this.#clueText(word));
    }
  }

  /** A word's first empty square, else its first (the focus follows when it is in the element). */
  #goTo(word: Word): void {
    const empty = word.squares.find((sq) => !this.letters.has(this.#slot(sq)));
    this.#activate(empty ?? word.squares[0] ?? 0, word.direction);
  }

  /** The square `steps` along the active word from the active one, or null past its ends. */
  #along(steps: number): number | null {
    const squares = this.#activeWord?.squares ?? [];
    return squares[squares.indexOf(this.#grid.active) + steps] ?? null;
  }

  #set(square: number, letter: string): void {
    this.#setSlot(this.#slot(square), letter);
  }

  #setSlot(slot: string, letter: string): void {
    if ((this.letters.get(slot) ?? '') === letter) return;
    const next = new Map(this.letters);
    if (letter === '') next.delete(slot);
    else next.set(slot, letter);
    this.letters = next;
    this.emitChange({ [slot]: letter });
  }

  #squareOf(event: Event): number | null {
    const cell = (event.target as HTMLElement).dataset.cell;
    return cell === undefined ? null : Number(cell);
  }

  #focusin(event: FocusEvent): void {
    const square = this.#squareOf(event);
    if (square === null) return;
    (event.target as HTMLInputElement).select();
    if (square !== this.#grid.active || this.#activeWord?.id !== this.#said) this.#activate(square);
  }

  #pointerdown(event: PointerEvent): void {
    const square = this.#squareOf(event);
    this.#again = square === this.#grid.active && this.shadowRoot?.activeElement === event.target;
  }

  /** Pressing the active square again turns to the other word there. */
  #click(event: MouseEvent): void {
    const square = this.#squareOf(event);
    if (square === null || !this.#again) return;
    this.#again = false;
    this.#activate(square, other(this.direction));
  }

  /** A letter fills the square and moves on along the word; other characters are ignored; deleting clears it. */
  #input(event: InputEvent): void {
    const square = this.#squareOf(event);
    if (square === null || this.disabled) return;
    const input = event.target as HTMLInputElement;
    if (event.inputType.startsWith('delete')) {
      this.#set(square, '');
      return;
    }
    const typed = [...(event.data ?? input.value).normalize('NFC')].reverse().find((ch) => LETTER.test(ch));
    if (typed !== undefined) this.#set(square, this.#upper(typed));
    input.value = this.letters.get(this.#slot(square)) ?? '';
    const next = typed === undefined ? null : this.#along(1);
    if (next !== null) this.#activate(next, this.#activeWord?.direction);
  }

  #keydown(event: KeyboardEvent): void {
    const square = this.#squareOf(event);
    if (square === null || event.altKey || event.ctrlKey || event.metaKey) return;
    const key = event.key;
    if (key === 'Tab' || key === 'Enter') {
      const word = this.#activeWord;
      const next = this.#words[(word === null ? -1 : this.#words.indexOf(word)) + (event.shiftKey ? -1 : 1)];
      // Tab past the first or the last clue leaves the grid.
      if (next === undefined && key === 'Tab') return;
      event.preventDefault();
      if (next !== undefined) this.#goTo(next);
    } else if (key === ' ') {
      event.preventDefault();
      this.#activate(square, other(this.direction));
    } else if (key === 'Backspace') {
      event.preventDefault();
      if (this.disabled) return;
      const back = this.#along(-1);
      if (this.letters.has(this.#slot(square)) || back === null) this.#set(square, '');
      else {
        this.#set(back, '');
        this.#activate(back, this.#activeWord?.direction);
      }
    } else this.#arrow(event, square);
  }

  /** An arrow: the first press turns where a word runs that way, else it moves to the nearest open square. */
  #arrow(event: KeyboardEvent, square: number): void {
    const across = arrowDelta(event, 'inline', this);
    const down = arrowDelta(event, 'block', this);
    if (across === 0 && down === 0) return;
    event.preventDefault();
    const way: Direction = across === 0 ? 'down' : 'across';
    const ways = this.#layoutNow.through.get(square) ?? {};
    if (way !== this.direction && ways[way] !== undefined) {
      this.#activate(square, way);
      return;
    }
    const { rows, columns, slots } = this.#layoutNow;
    let [r, c] = [Math.floor(square / columns), square % columns];
    for (;;) {
      r += down;
      c += across;
      if (r < 0 || r >= rows || c < 0 || c >= columns) return;
      if (slots.has(r * columns + c)) break;
    }
    this.#activate(r * columns + c, way);
  }

  // The keyword's boxes (`keyword="type"`)

  #boxOf(event: Event): number | null {
    const box = (event.target as HTMLElement).dataset.box;
    return box === undefined ? null : Number(box);
  }

  #boxFocusin(event: FocusEvent): void {
    const n = this.#boxOf(event);
    if (n === null) return;
    (event.target as HTMLInputElement).select();
    this.#boxes.focus(n);
  }

  /** A letter fills the box and moves on to the next; other characters are ignored; deleting clears it. */
  #boxInput(event: InputEvent): void {
    const n = this.#boxOf(event);
    if (n === null || this.disabled) return;
    const boxes = this.#layoutNow.boxes;
    const slot = boxes[n] ?? '';
    const input = event.target as HTMLInputElement;
    if (event.inputType.startsWith('delete')) {
      this.#setSlot(slot, '');
      return;
    }
    const typed = [...(event.data ?? input.value).normalize('NFC')].reverse().find((ch) => LETTER.test(ch));
    if (typed !== undefined) this.#setSlot(slot, this.#upper(typed));
    input.value = this.letters.get(slot) ?? '';
    if (typed !== undefined && n + 1 < boxes.length) this.#boxes.focus(n + 1);
  }

  /** Backspace clears the box, or steps back and clears the one before; the arrow keys, Home and End move. */
  #boxKeydown(event: KeyboardEvent): void {
    const n = this.#boxOf(event);
    if (n === null || event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.key !== 'Backspace') {
      this.#boxes.keydown(event);
      return;
    }
    event.preventDefault();
    if (this.disabled) return;
    const boxes = this.#layoutNow.boxes;
    if (this.letters.has(boxes[n] ?? '') || n === 0) this.#setSlot(boxes[n] ?? '', '');
    else {
      this.#setSlot(boxes[n - 1] ?? '', '');
      this.#boxes.focus(n - 1);
    }
  }
}

export const crosswordElement: ElementRegistration = {
  manifest: crosswordManifest,
  element: CrosswordElement,
  messages: crosswordUiMessages,
};
