import type { Answers, ComponentManifest, MessageCatalog, MessageParams, Units } from '@astl/core';
import { AstlElement, type ElementRegistration, renderVerdict, verdictIcon } from '@astl/player';
import { arrowDelta, DRAG_THRESHOLD, ownTouch, RovingFocus } from '@astl/player/interaction';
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
import { ifDefined } from 'lit/directives/if-defined.js';
import { blockStyles } from '../block-styles.js';
import { followScroll, scrollShadowStyles } from '../scroll-shadow.js';
import { textOf } from '../text-of.js';
import { wordSearchManifest } from './manifest.js';
import { type Cell, formatSpan, lineCells, parseSpan } from './span.js';
import { wordSearchUiMessages } from './ui-messages.js';

/** An entry of the list: a word to find (its letters are in the view) or a clue (its word is not). */
interface Entry {
  readonly id: string;
  readonly el: HTMLElement;
  readonly clue: boolean;
  readonly letters: string;
}

/** A press on the grid: a tap while it stays on its first cell, else a drag to `to`. */
interface Press {
  readonly pointer: number;
  readonly from: Cell;
  readonly to: Cell;
  /** Where a finger was set down on a line of letters, until its first move says whether it marks them. */
  readonly down: readonly [x: number, y: number] | null;
}

/** What shows on the letters of a span: a saved line, the line being made, or a solution. */
interface Mark {
  readonly kind: 'found' | 'draft' | 'solution';
  readonly span: string;
  readonly from: Cell;
  readonly to: Cell;
  readonly entry?: string;
  readonly palette?: number;
}

/** What an entry is called in messages: its text, else the alt text of its pictures. */
const nameOf = (el: Element): string =>
  textOf(el) ||
  [...el.querySelectorAll('img')]
    .map((img) => img.alt)
    .join(' ')
    .trim();
const same = (a: Cell, b: Cell): boolean => a[0] === b[0] && a[1] === b[1];
/** Whether two spans cover the same line, either way. */
function sameLine(a: string, b: string): boolean {
  const ends = parseSpan(b);
  return a === b || (ends !== null && a === formatSpan(ends[1], ends[0]));
}

/** A solution is a ring behind each of its letters: a pattern apart from the loops students draw. One letter = 1. */
const DOT = svg`<circle cx="0.5" cy="0.5" r="0.4"/>`;
const MARKED = svg`<path d="M4 10h12" stroke="currentColor" stroke-width="6" stroke-linecap="round"/>`;

/**
 * `<astl-word-search>`: a grid of letters (the view's `grid`) and a list of entries, the light-DOM `<astl-search-word>`
 * children (slotted manually, never moved or changed). Slots: one per entry (its id), answered with the span of a
 * line, `r2c3-r2c5`. With `layout="line"` the grid is one row of letters, which wraps to the width it has: one row to
 * assistive technology and to the answers all the same, so Left and Right, a drag and a line go on across the wrap.
 * - The grid is an ARIA grid with one tab stop (`RovingFocus`); a line goes from a first to a last letter: a drag
 *   (pointer capture: mouse, touch, pen; snapped to the nearest of the 8 directions), two taps, or Enter / Space twice
 *   on the keyboard. Escape cancels.
 *   A finger on a line of letters marks when it sets out along them and scrolls the page when it sets out up or down:
 *   the letters may be taller than a phone's screen.
 * - A line is matched against the listed words not yet found; with a clue pressed first, it is saved for that clue
 *   without a check. Found words and marked clues take a stroke in their palette slot; pressing them releases it.
 * - Messages show in a status line and go to the player's live region.
 */
export class WordSearchElement extends AstlElement {
  static override manifest: ComponentManifest = wordSearchManifest;
  static override messages: readonly MessageCatalog[] = wordSearchUiMessages;
  static override shadowRootOptions: ShadowRootInit = {
    ...LitElement.shadowRootOptions,
    slotAssignment: 'manual',
  };

  static override properties: PropertyDeclarations = {
    lines: { state: true },
    anchor: { state: true },
    clue: { state: true },
    status: { state: true },
  };

  static override styles: CSSResultGroup = [
    // The grid gets up to 44px a letter and shrinks with the room it has (a container), down to 24 px a letter (the
    // WCAG 2.5.8 minimum target: letters touch, so each must be the minimum itself); a wider grid scrolls sideways in
    // its field, with a cue (below). The list sits beside it when there is room, else below. The field clips what it
    // scrolls, so a letter keeps room around it as wide as a focus ring reaches: the paper's padding at the edges of
    // the grid, its scroll margin when it is scrolled into view (the ring shows whole, and the next letter in part, so
    // a step scrolls one column: focus() centres a letter it finds wholly hidden).
    css`
      .board {
        --astl-ws-edge: calc(var(--astl-focus-width) + var(--astl-focus-offset));
        display: flex;
        flex-wrap: wrap;
        align-items: flex-start;
        gap: var(--astl-space-4);
      }
      .field {
        flex: 0 1 calc(var(--astl-ws-size) * var(--astl-target-min) + 2 * var(--astl-ws-edge));
        min-inline-size: 0;
        container-type: inline-size;
      }
      .paper {
        --astl-ws-cell: clamp(1.5rem, (100cqi - 2 * var(--astl-ws-edge)) / var(--astl-ws-size), var(--astl-target-min));
        position: relative;
        inline-size: calc(var(--astl-ws-cell) * var(--astl-ws-size));
        padding: var(--astl-ws-edge);
      }
      .grid {
        display: flex;
        flex-direction: column;
        user-select: none;
        -webkit-user-select: none;
        -webkit-touch-callout: none;
      }
      .grid:not([aria-disabled]) {
        touch-action: none;
      }
      .row {
        display: flex;
      }
      .cell {
        box-sizing: border-box;
        display: grid;
        place-items: center;
        flex: none;
        inline-size: var(--astl-ws-cell);
        block-size: var(--astl-ws-cell);
        font-family: var(--astl-font-mono);
        font-size: max(var(--astl-size-small), calc(var(--astl-ws-cell) * 0.55));
        font-weight: 600;
        line-height: 1;
        cursor: pointer;
        scroll-margin: var(--astl-ws-edge);
      }
      .grid[aria-disabled] .cell {
        cursor: default;
      }
      .cell[data-first] {
        font-weight: 800;
      }
      :where(.field) .cell[data-first] {
        border-radius: var(--astl-radius-m);
        box-shadow: inset 0 0 0 var(--astl-focus-width) var(--astl-selected);
      }
      .status {
        margin-block: var(--astl-space-2) 0;
        color: var(--astl-ink-muted);
        font-size: var(--astl-size-ui);
      }
    `,
    // A grid wider than its field scrolls sideways in it, with a shadow at a side with more to see.
    scrollShadowStyles,
    // Forced colours drop box shadows: the first letter gets an outline there (a focus ring wins over it).
    css`
      @media (forced-colors: active) {
        :where(.field) .cell[data-first] {
          outline: var(--astl-focus-width) solid var(--astl-selected);
          outline-offset: calc(-1 * var(--astl-focus-width));
        }
      }
    `,
    // Strokes lie on the grid (inside the paper's padding) and under the letters, in grid units (one cell = 1): a found
    // word or a marked clue is a loop around its letters, an edge in its palette slot (3:1 on the page in every theme)
    // round a fill of that slot's soft colour (the letters read on it); the line being made the same in the selection
    // colour; a solution a ring in the success colour behind each letter. Under, because the grid is positioned too and
    // comes after them: positioned boxes paint after in-flow ones, and among themselves in tree order (CSS 2.1,
    // appendix E). The cells have no fill, so the strokes show through.
    css`
      .grid {
        position: relative;
      }
      .lines {
        position: absolute;
        inset: var(--astl-ws-edge);
        inline-size: calc(100% - 2 * var(--astl-ws-edge));
        block-size: calc(100% - 2 * var(--astl-ws-edge));
        overflow: visible;
        pointer-events: none;
        forced-color-adjust: none;
      }
      .lines line {
        stroke: var(--astl-ws-ink);
        stroke-width: 0.76;
        stroke-linecap: round;
      }
      .lines .fill {
        stroke: var(--astl-ws-soft);
        stroke-width: 0.6;
      }
      .lines .draft {
        stroke: var(--astl-selected);
      }
      .lines .draft.fill {
        stroke: var(--astl-selected-soft);
      }
      [part='line'] circle {
        fill: var(--astl-success-soft);
        stroke: var(--astl-success);
        stroke-width: 0.08;
      }
    `,
    // A line of letters is a ribbon: each letter as wide as a target, wrapped where the room ends, so no script measures
    // it, and paper wraps it anew. The ribbon is the letters' own fill, so a row of it ends where its letters do, round
    // only where the line starts and ends. What a stroke is to a grid, a loop is here, of a band behind each letter: an
    // edge above and below, and a round end at the first and the last; it stays open at a wrap. Each letter stacks what
    // is behind it (`z-index`), so that lies under the letter and under its focus ring, which is drawn inside: the
    // letters touch, and the next one's fill would cover it.
    css`
      .run {
        display: block;
      }
      .run .grid:not([aria-disabled]) {
        touch-action: pan-y pinch-zoom;
      }
      .run .row {
        flex-wrap: wrap;
        row-gap: var(--astl-space-2);
        padding-inline-end: 1.75rem;
      }
      .run .cell {
        position: relative;
        z-index: 0;
        inline-size: var(--astl-target-min);
        block-size: 3.25rem;
        background: var(--astl-canvas);
        font-size: 1.5rem;
      }
      .run .cell:first-child {
        border-start-start-radius: 1.625rem;
        border-end-start-radius: 1.625rem;
      }
      .run .cell:last-child {
        border-start-end-radius: 1.625rem;
        border-end-end-radius: 1.625rem;
      }
      .run .cell:focus-visible {
        outline-offset: calc(-1 * var(--astl-focus-width));
      }
      .band {
        position: absolute;
        z-index: -1;
        inset-block: 0.4375rem;
        inset-inline: 0;
        box-sizing: border-box;
        border: 0 solid var(--astl-ws-ink);
        border-block-width: 3px;
        background: var(--astl-ws-soft);
      }
      .band[data-from] {
        inset-inline-start: 0.25rem;
        border-inline-start-width: 3px;
        border-start-start-radius: 1.25rem;
        border-end-start-radius: 1.25rem;
      }
      .band[data-to] {
        inset-inline-end: 0.25rem;
        border-inline-end-width: 3px;
        border-start-end-radius: 1.25rem;
        border-end-end-radius: 1.25rem;
      }
      .band.draft {
        --astl-ws-ink: var(--astl-selected);
        --astl-ws-soft: var(--astl-selected-soft);
      }
      .dot {
        position: absolute;
        z-index: -1;
        inset: 0;
        inline-size: 100%;
        block-size: 100%;
      }
    `,
    // Where a row of the ribbon ends and the next goes on: a hooked arrow in the row's padding. It stands after every
    // letter, in no room of its own, and the next letter in the row covers it with its fill, on paper too: only a row's
    // last has none.
    css`
      .run .cell {
        print-color-adjust: exact;
      }
      .turn {
        position: relative;
        inline-size: 0;
      }
      .turn::before,
      .turn::after {
        content: '';
        position: absolute;
        box-sizing: border-box;
        border: 0 solid var(--astl-ink-muted);
      }
      .turn::before {
        inset-block-start: 1rem;
        inset-inline-start: 0.5rem;
        inline-size: 0.75rem;
        block-size: 0.75rem;
        border-inline-end-width: 2px;
        border-block-end-width: 2px;
        border-end-end-radius: 0.25rem;
      }
      .turn::after {
        inset-block-start: 1.4375rem;
        inset-inline-start: 0.5625rem;
        inline-size: 0.5rem;
        block-size: 0.5rem;
        border-inline-start-width: 2px;
        border-block-end-width: 2px;
        rotate: 45deg;
      }
      .turn:dir(rtl)::after {
        rotate: -45deg;
      }
    `,
    css`
      .words {
        flex: 1 1 12rem;
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(min(100%, 11rem), 1fr));
        gap: var(--astl-space-2);
        margin: 0;
        padding: 0;
        list-style: none;
      }
      .entry {
        position: relative;
        box-sizing: border-box;
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        border: var(--astl-outline-width) solid var(--astl-outline);
        border-radius: var(--astl-radius-m);
        background: var(--astl-surface);
        overflow: clip;
      }
      .entry:has(> [data-clue], > .astl-solution) {
        grid-column: 1 / -1;
        flex-basis: 100%;
      }
      .run .words {
        display: flex;
        flex-wrap: wrap;
        margin-block-start: var(--astl-space-4);
      }
      .entry > button {
        flex: 1 1 auto;
        display: flex;
        align-items: center;
        gap: var(--astl-space-2);
        min-inline-size: var(--astl-target-min);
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
      .entry > button:disabled {
        cursor: default;
      }
      .text {
        min-inline-size: 0;
        overflow-wrap: anywhere;
        hyphens: auto;
      }
      .sign {
        flex: none;
        display: inline-flex;
        inline-size: 1.1em;
        color: var(--astl-ws-ink);
      }
      .sign > svg {
        inline-size: 1.1em;
        block-size: 1.1em;
      }
      .entry[data-marked] {
        background: var(--astl-ws-soft);
      }
      .entry[data-picked] {
        border-color: var(--astl-selected);
        background: var(--astl-selected-soft);
        font-weight: var(--astl-selected-weight);
      }
      .entry[data-picked]::before {
        content: '';
        position: absolute;
        inset-block: 0;
        inset-inline-start: 0;
        inline-size: var(--astl-selected-bar);
        background: var(--astl-selected);
      }
      .entry > .astl-verdict {
        margin-inline-start: auto;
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
    // Palette slots through an attribute: a strict Content Security Policy blocks inline style attributes.
    unsafeCSS(
      Array.from(
        { length: 8 },
        (_, i) =>
          `[data-palette='${i + 1}']{--astl-ws-ink:var(--astl-palette-${i + 1});--astl-ws-soft:var(--astl-palette-${i + 1}-soft)}`,
      ).join(''),
    ),
    blockStyles,
  ];

  /** Entry id to the span of its line. */
  declare protected lines: ReadonlyMap<string, string>;
  /** The first letter of a line being made with taps or the keyboard. */
  declare protected anchor: Cell | null;
  /** The clue pressed: the next line is saved for it. */
  declare protected clue: string | null;
  declare protected status: string;
  #press: Press | null = null;
  #grid: { readonly value: string; readonly rows: readonly (readonly string[])[] } = { value: '', rows: [] };
  readonly #roving: RovingFocus;

  constructor() {
    super();
    followScroll(this);
    this.lines = new Map();
    this.anchor = null;
    this.clue = null;
    this.status = '';
    const element = this;
    this.#roving = new RovingFocus(this, {
      count: () => this.#rows.length * this.#columns,
      item: (i) => this.renderRoot.querySelector<HTMLElement>(`[data-cell="${i}"]`),
      // A line is one row, however it wraps: Left and Right go on across the wrap, Home and End to its ends.
      get axis() {
        return element.#line ? 'inline' : 'grid';
      },
      get columns() {
        return element.#columns;
      },
    });
  }

  get slotIds(): readonly string[] {
    return this.#entries.map((entry) => entry.id);
  }

  getAnswers(): Answers {
    return Object.fromEntries(this.lines);
  }

  /** Spans the element can show: a straight line in the grid, for a listed word one that spells it. */
  setAnswers(answers: Answers): void {
    const next = new Map(this.lines);
    for (const entry of this.#entries) {
      const span = answers[entry.id];
      if (span === undefined) continue;
      next.delete(entry.id);
      const cells = this.#cells(span);
      if (cells.length > 0 && (entry.clue || this.#spells(cells, entry.letters))) next.set(entry.id, span);
    }
    this.lines = next;
    this.anchor = null;
    this.clue = null;
    this.status = '';
  }

  units(): Units {
    return { answered: this.lines.size, total: this.#entries.length };
  }

  protected override render(): TemplateResult {
    const ui = this.uiLanguage;
    const rows = this.#rows;
    const columns = this.#columns;
    const line = this.#line;
    const entries = this.#entries;
    const marks = this.#marks();
    const first = this.#drag?.from ?? this.anchor;
    const marked = new Set(
      [...this.lines.values()].flatMap((span) => this.#cells(span).map(([r, c]) => r * columns + c)),
    );
    const group = this.groupVerdict;
    const say = (key: string, params?: MessageParams) => this.t(key, params);
    const cell = (letter: string, r: number, c: number) => {
      const i = r * columns + c;
      const state = first !== null && same(first, [r, c]) ? 'first' : marked.has(i) ? 'marked' : 'other';
      const name = line
        ? this.t('ui.lineCell', { letter, n: c + 1, count: columns, state })
        : this.t('ui.cell', { letter, row: r + 1, column: c + 1, state });
      return html`<div
        class="cell"
        part="cell"
        role="gridcell"
        data-cell=${i}
        tabindex=${this.disabled ? nothing : this.#roving.tabIndex(i)}
        aria-label=${name}
        ?data-first=${state === 'first'}
      >${line ? this.#bands(marks, c) : nothing}${letter}</div>${
        line && c < columns - 1 ? html`<span class="turn" aria-hidden="true"></span>` : nothing
      }`;
    };
    const grid = html`<div
      class="grid"
      part="grid"
      role="grid"
      lang=${ui.lang}
      aria-label=${line ? this.t('ui.line', { count: columns }) : this.t('ui.grid', { size: columns })}
      aria-describedby="instructions"
      aria-disabled=${this.disabled ? 'true' : nothing}
      tabindex=${this.disabled ? '0' : nothing}
      @pointerdown=${this.#down}
      @pointermove=${this.#move}
      @pointerup=${this.#up}
      @pointercancel=${this.#lost}
      @lostpointercapture=${this.#lost}
      @touchmove=${this.disabled ? null : line ? this.#lineTouch : ownTouch}
      @keydown=${this.#keydown}
    >
      ${rows.map(
        (row, r) => html`<div class="row" role="row">${row.map((letter, c) => cell(letter, r, c))}</div>`,
      )}
    </div>`;
    const status = html`<p
      class="status"
      part="status"
      lang=${ui.lang}
      dir=${ui.dir}
      ?hidden=${this.status === ''}
    >${this.status}</p>`;
    return html`<fieldset part="word-search">
      <legend part="prompt">
        <slot class="prompt-slot"></slot>
        <span class="hint" lang=${ui.lang} dir=${ui.dir}>${this.#withClues('ui.hint')}</span>
      </legend>
      <div class=${line ? 'board run' : 'board'}>
        ${
          line
            ? html`<div>${grid}${status}</div>`
            : html`<div class="field astl-scroll">
                <div class="astl-width-mark"></div>
                <div class="paper">
                  <svg class="lines" part="line" viewBox="0 0 ${columns} ${columns}" preserveAspectRatio="none" aria-hidden="true" focusable="false">
                    ${this.#strokes(marks)}
                  </svg>
                  ${grid}
                </div>
                ${status}
              </div>`
        }
        <ul class="words" part="words" role="list" aria-label=${this.t('ui.words')}>
          ${entries.map((entry, i) => this.#renderEntry(entry, i))}
        </ul>
      </div>
      <span class="astl-vh" id="instructions" lang=${ui.lang} dir=${ui.dir}>${this.t('ui.instructions')}</span>
      <span class="astl-vh" id="list-help" lang=${ui.lang} dir=${ui.dir}>${this.t('ui.listHelp')}</span>
      ${
        group === null
          ? nothing
          : html`<p class="group-verdict" part="verdict" data-verdict=${group}>${renderVerdict(group, say, ui)}</p>`
      }
    </fieldset>`;
  }

  #renderEntry(entry: Entry, i: number): TemplateResult {
    const ui = this.uiLanguage;
    const line = this.lines.get(entry.id);
    // Marked one by one, a word not found shows "no answer" (dotted), as in every type.
    const marked = Object.keys(this.feedback?.slots ?? {}).length > 0;
    const verdict =
      (line === undefined ? (marked ? 'empty' : null) : this.slotVerdict(entry.id)) ?? undefined;
    const correct = this.solution?.[entry.id];
    const solution =
      correct === undefined || (line !== undefined && sameLine(line, correct)) ? null : correct;
    const state = entry.clue ? (line ? 'ui.marked' : 'ui.notMarked') : line ? 'ui.found' : 'ui.notFound';
    const refs = [verdict && `verdict-${i}`, solution && `solution-${i}`, this.disabled ? '' : 'list-help'];
    return html`<li
      class="entry astl-box astl-ring"
      part="word"
      data-item=${entry.id}
      data-palette=${ifDefined(line === undefined ? undefined : (i % 8) + 1)}
      data-verdict=${ifDefined(verdict)}
      ?data-marked=${line !== undefined}
      ?data-picked=${this.clue === entry.id}
    >
      <button
        type="button"
        data-item=${entry.id}
        ?data-clue=${entry.clue}
        aria-pressed=${entry.clue ? String(this.clue === entry.id) : nothing}
        aria-describedby=${refs.filter(Boolean).join(' ') || nothing}
        ?disabled=${this.disabled}
        @click=${() => this.#pressEntry(entry)}
      >
        <span class="sign" aria-hidden="true"
          >${line === undefined ? nothing : html`<svg viewBox="0 0 20 20">${MARKED}</svg>`}</span
        ><span class="text"><slot data-item=${entry.id}></slot></span
        ><span class="astl-vh" lang=${ui.lang} dir=${ui.dir}>, ${this.t(state)}</span>
      </button>
      ${
        verdict === undefined
          ? nothing
          : renderVerdict(verdict, (key, params) => this.t(key, params), {
              hiddenWord: true,
              id: `verdict-${i}`,
              part: 'verdict',
              ...ui,
            })
      }
      ${solution === null ? nothing : this.#renderSolution(solution, i, entry.clue)}
    </li>`;
  }

  /**
   * "Correct answer: KOT, row 2, column 3 to row 2, column 5" (in a line "letters 12 to 14"): where the word is, and for
   * a clue the word itself.
   */
  #renderSolution(span: string, i: number, clue: boolean): TemplateResult {
    const ui = this.uiLanguage;
    const [[fromRow, fromColumn], [toRow, toColumn]] = parseSpan(span) as readonly [Cell, Cell];
    const params = {
      clue: clue ? 'yes' : 'no',
      word: this.#letters(this.#cells(span)),
      fromRow: fromRow + 1,
      fromColumn: fromColumn + 1,
      toRow: toRow + 1,
      toColumn: toColumn + 1,
    };
    const label = this.t(this.#line ? 'ui.lineSolution' : 'ui.solution', params);
    return html`<p class="astl-solution" part="solution" id="solution-${i}" data-span=${span} lang=${ui.lang} dir=${ui.dir}
      >${verdictIcon('correct')}<span class="astl-solution-label">${label}</span></p
    >`;
  }

  /** Saved lines, the solutions not shown by them, then the line being made. */
  #marks(): readonly Mark[] {
    const mark = (kind: Mark['kind'], span: string, more?: Partial<Mark>): Mark[] => {
      const ends = parseSpan(span);
      return ends === null ? [] : [{ kind, span, from: ends[0], to: ends[1], ...more }];
    };
    const entries = this.#entries;
    const from = this.#drag?.from ?? this.anchor;
    const to = this.#drag?.to ?? this.#cellOf(this.#roving.active);
    return [
      ...entries.flatMap((entry, i) =>
        mark('found', this.lines.get(entry.id) ?? '', { entry: entry.id, palette: (i % 8) + 1 }),
      ),
      ...entries.flatMap((entry) => {
        const correct = this.solution?.[entry.id] ?? '';
        const span = this.lines.get(entry.id);
        return span !== undefined && sameLine(span, correct) ? [] : mark('solution', correct);
      }),
      // In a line, a first letter alone is a loop too; in a grid it has a frame.
      ...(from !== null && (this.#line || this.#between(from, to) !== null)
        ? mark('draft', formatSpan(from, to))
        : []),
    ];
  }

  /** The marks on a grid. */
  #strokes(marks: readonly Mark[]): TemplateResult {
    return svg`${marks.map(({ kind, span, from, to, entry, palette }) => {
      if (kind === 'solution')
        return svg`<g class="solution" data-span=${span}>${this.#cells(span).map(
          ([r, c]) => svg`<g transform="translate(${c} ${r})">${DOT}</g>`,
        )}</g>`;
      const [x1, y1, x2, y2] = [from[1] + 0.5, from[0] + 0.5, to[1] + 0.5, to[0] + 0.5];
      // The edge, then the fill over it: a loop round the letters.
      return svg`<line class=${kind} data-span=${span} data-item=${ifDefined(entry)} data-palette=${ifDefined(palette)} x1=${x1} y1=${y1} x2=${x2} y2=${y2}></line><line class="${kind} fill" data-palette=${ifDefined(palette)} x1=${x1} y1=${y1} x2=${x2} y2=${y2}></line>`;
    })}`;
  }

  /** The marks on letter `c` of a line, each its own part of them. */
  #bands(marks: readonly Mark[], c: number): (TemplateResult | typeof nothing)[] {
    return marks.map(({ kind, span, from: [, a], to: [, b], entry, palette }) => {
      const [from, to] = [Math.min(a, b), Math.max(a, b)];
      if (c < from || c > to) return nothing;
      if (kind === 'solution')
        return html`<svg class="dot" part="line" data-span=${span} viewBox="0 0 1 1" aria-hidden="true" focusable="false">${DOT}</svg>`;
      return html`<span
        class="band ${kind}"
        part="line"
        data-span=${span}
        data-item=${ifDefined(entry)}
        data-palette=${ifDefined(palette)}
        ?data-from=${c === from}
        ?data-to=${c === to}
      ></span>`;
    });
  }

  protected override updated(): void {
    // Manual slot assignment: the view's light DOM is projected as is, never moved or rewritten.
    const root = this.renderRoot as ShadowRoot;
    const prompt = Array.from(this.children).find((child) => child.localName === 'astl-prompt');
    root.querySelector<HTMLSlotElement>('slot.prompt-slot')?.assign(...(prompt ? [prompt] : []));
    const items = new Map(this.#entries.map((entry) => [entry.id, entry.el]));
    for (const slot of root.querySelectorAll<HTMLSlotElement>('slot[data-item]')) {
      const item = items.get(slot.dataset.item ?? '');
      slot.assign(...(item ? [item] : []));
    }
    // Through the CSSOM, which a strict Content Security Policy allows (an inline style attribute it blocks).
    root.querySelector<HTMLElement>('.field')?.style.setProperty('--astl-ws-size', `${this.#columns}`);
  }

  // The grid and the list

  get #rows(): readonly (readonly string[])[] {
    const value = this.getAttribute('grid') ?? '';
    if (value !== this.#grid.value) {
      this.#grid = {
        value,
        rows: value
          .split(' ')
          .filter((row) => row !== '')
          .map((row) => [...row]),
      };
    }
    return this.#grid.rows;
  }

  /** Letters in a row: as many as there are rows, or all of them in a line. */
  get #columns(): number {
    return this.#rows[0]?.length ?? 0;
  }

  get #line(): boolean {
    return this.getAttribute('layout') === 'line';
  }

  get #letterCells(): HTMLElement[] {
    return [...this.renderRoot.querySelectorAll<HTMLElement>('.cell')];
  }

  get #entries(): readonly Entry[] {
    return Array.from(this.children)
      .filter((child): child is HTMLElement => child.localName === 'astl-search-word' && child.id !== '')
      .map((el) => {
        const clue = el.hasAttribute('clue');
        return { id: el.id, el, clue, letters: clue ? '' : textOf(el) };
      });
  }

  #cellOf(index: number): Cell {
    const columns = Math.max(1, this.#columns);
    return [Math.floor(index / columns), index % columns];
  }

  /** The cells of the line from one cell to another; null when they make none. */
  #between(from: Cell, to: Cell): readonly Cell[] | null {
    return lineCells(from, to, this.#rows.length, this.#columns);
  }

  #cells(span: string): readonly Cell[] {
    const ends = parseSpan(span);
    return (ends === null ? null : this.#between(ends[0], ends[1])) ?? [];
  }

  #letters(cells: readonly Cell[]): string {
    return cells.map(([r, c]) => this.#rows[r]?.[c] ?? '').join('');
  }

  #spells(cells: readonly Cell[], word: string): boolean {
    const letters = this.#letters(cells);
    return word !== '' && (letters === word || [...letters].reverse().join('') === word);
  }

  // Marking lines

  /** The press that marks letters: a finger's on a line of letters only once it goes along them. */
  get #drag(): Press | null {
    return this.#press?.down === null ? this.#press : null;
  }

  #focusCell([row, column]: Cell): void {
    this.#roving.focus(row * this.#columns + column);
  }

  /** The cell under a pointer, or (`clamp`) the nearest one; null outside the grid. */
  #hit(event: PointerEvent, clamp = false): Cell | null {
    if (this.#line) return this.#hitLine(event, clamp);
    const box = (event.currentTarget as HTMLElement).getBoundingClientRect();
    const size = this.#columns;
    const row = Math.floor(((event.clientY - box.top) / box.height) * size);
    const column = Math.floor(((event.clientX - box.left) / box.width) * size);
    const inside = (n: number) => n >= 0 && n < size;
    if (!clamp && !(inside(row) && inside(column))) return null;
    const fit = (n: number) => Math.min(Math.max(n, 0), size - 1);
    return [fit(row), fit(column)];
  }

  /** The same in a line: where it wraps is up to the browser, so its letters are measured, the nearest row first. */
  #hitLine({ clientX: x, clientY: y }: PointerEvent, clamp: boolean): Cell | null {
    const off = (at: number, from: number, to: number) => Math.max(from - at, at - to, 0);
    let [down, across, column] = [Number.POSITIVE_INFINITY, 0, -1];
    for (const [c, cell] of this.#letterCells.entries()) {
      const box = cell.getBoundingClientRect();
      const [dy, dx] = [off(y, box.top, box.bottom), off(x, box.left, box.right)];
      if (dy < down || (dy === down && dx < across)) [down, across, column] = [dy, dx, c];
    }
    return column < 0 || (!clamp && down + across > 0) ? null : [0, column];
  }

  /** A drag from `from` towards `to`, snapped to the nearest of the 8 directions and kept inside the grid. */
  #snap(from: Cell, to: Cell): Cell {
    if (this.#line) return to;
    const dr = to[0] - from[0];
    const dc = to[1] - from[1];
    const [ar, ac] = [Math.abs(dr), Math.abs(dc)];
    const step: Cell =
      ar * 2 < ac ? [0, Math.sign(dc)] : ac * 2 < ar ? [Math.sign(dr), 0] : [Math.sign(dr), Math.sign(dc)];
    let n = step[0] !== 0 && step[1] !== 0 ? Math.round((ar + ac) / 2) : Math.max(ar, ac);
    const last = this.#columns - 1;
    const inside = (k: number) =>
      [from[0] + step[0] * k, from[1] + step[1] * k].every((v) => v >= 0 && v <= last);
    while (n > 0 && !inside(n)) n--;
    return [from[0] + step[0] * n, from[1] + step[1] * n];
  }

  #down(event: PointerEvent): void {
    if (this.disabled || event.button !== 0 || !event.isPrimary) return;
    const cell = this.#hit(event);
    if (cell === null) return;
    (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
    const finger = this.#line && event.pointerType === 'touch';
    this.#press = {
      pointer: event.pointerId,
      from: cell,
      to: cell,
      down: finger ? [event.clientX, event.clientY] : null,
    };
    if (!finger) this.#focusCell(cell);
  }

  #move(event: PointerEvent): void {
    let press = this.#press;
    if (press === null || event.pointerId !== press.pointer) return;
    if (press.down !== null) {
      // A finger on a line of letters: along them it marks, up or down it scrolls the page.
      const dx = Math.abs(event.clientX - press.down[0]);
      const dy = Math.abs(event.clientY - press.down[1]);
      if (Math.max(dx, dy) < DRAG_THRESHOLD) return;
      if (dx < dy) {
        this.#press = null;
        return;
      }
      press = { ...press, down: null };
      this.#press = press;
      this.#focusCell(press.from);
    }
    const to = this.#snap(press.from, this.#hit(event, true) as Cell);
    if (same(to, press.to)) return;
    this.#press = { ...press, to };
    this.requestUpdate();
  }

  /** Takes a finger's moves from the browser once they mark letters of a line, as `ownTouch` does on a grid. */
  readonly #lineTouch: AddEventListenerOptions & EventListenerObject = {
    handleEvent: (event: Event): void => {
      if (this.#drag !== null && event.cancelable) event.preventDefault();
    },
    passive: false,
  };

  #up(event: PointerEvent): void {
    const press = this.#press;
    if (press === null || event.pointerId !== press.pointer) return;
    this.#press = null;
    if (same(press.from, press.to)) {
      this.#focusCell(press.from);
      this.#tap(press.from);
    } else {
      this.anchor = null;
      this.#complete(press.from, press.to);
    }
    this.requestUpdate();
  }

  #lost(event: PointerEvent): void {
    if (this.#press?.pointer !== event.pointerId) return;
    this.#press = null;
    this.requestUpdate();
  }

  #keydown(event: KeyboardEvent): void {
    if (this.disabled) return;
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      if (!event.repeat) this.#tap(this.#cellOf(this.#roving.active));
    } else if (event.key === 'Escape' && (this.anchor !== null || this.clue !== null)) {
      // The first letter goes first, then the clue chosen.
      event.preventDefault();
      if (this.anchor !== null) this.anchor = null;
      else this.clue = null;
      this.#say('cancel');
    } else if (!this.#turnRow(event)) this.#roving.keydown(event);
  }

  /** Up and Down in a line go to the letter above or below, as it is wrapped now; true for those keys. */
  #turnRow(event: KeyboardEvent): boolean {
    const plain = !(event.altKey || event.ctrlKey || event.metaKey);
    const rows = this.#line && plain ? arrowDelta(event, 'block', this) : 0;
    if (rows === 0) return false;
    event.preventDefault();
    const cells = this.#letterCells;
    const wrap = cells.findIndex((cell) => cell.offsetTop !== cells[0]?.offsetTop);
    const to = this.#roving.active + rows * wrap;
    if (wrap > 0 && to >= 0 && to < cells.length) this.#roving.focus(to);
    return true;
  }

  /** A first letter, then a last one; the same letter again cancels. */
  #tap(cell: Cell): void {
    const anchor = this.anchor;
    if (anchor === null) {
      this.anchor = cell;
      const letter = this.#letters([cell]);
      if (this.#line) this.#say('firstInLine', { letter, n: cell[1] + 1, count: this.#columns });
      else this.#say('first', { letter, row: cell[0] + 1, column: cell[1] + 1 });
    } else if (same(anchor, cell)) {
      this.anchor = null;
      this.#say('cancel');
    } else {
      this.anchor = null;
      this.#complete(anchor, cell);
    }
  }

  /** A line from `from` to `to`: saved for the pressed clue, else matched against the listed words not found yet. */
  #complete(from: Cell, to: Cell): void {
    const cells = this.#between(from, to);
    if (cells === null) {
      this.#say('notStraight');
      return;
    }
    const span = formatSpan(from, to);
    const entries = this.#entries;
    const clue = entries.find((entry) => entry.id === this.clue);
    if (clue !== undefined) {
      this.clue = null;
      this.#set(clue.id, span);
      this.#say('saved', { clue: nameOf(clue.el), ...this.#progress() });
      return;
    }
    const word = entries.find((entry) => !entry.clue && this.#spells(cells, entry.letters));
    if (word === undefined) {
      this.#say('none', { letters: this.#letters(cells) });
    } else if (this.lines.has(word.id)) {
      this.#say('again', { word: word.letters });
    } else {
      this.#set(word.id, span);
      this.#say('found', { word: word.letters, ...this.#progress() });
    }
  }

  /** A found word or a marked clue is released; a clue is pressed or let go; a word not found yet gets a hint. */
  #pressEntry(entry: Entry): void {
    if (this.disabled) return;
    if (this.lines.has(entry.id)) {
      this.#set(entry.id, '');
      this.#say('released', { word: entry.clue ? nameOf(entry.el) : entry.letters, ...this.#progress() });
    } else if (!entry.clue) {
      this.#say('find', { word: entry.letters });
    } else if (this.clue === entry.id) {
      this.clue = null;
      this.#say('cancel');
    } else {
      this.clue = entry.id;
      this.anchor = null;
      this.#say('clue', { clue: nameOf(entry.el) });
      // On to the letters: keyboard users mark the word next.
      this.#roving.focus(this.#roving.active);
    }
  }

  /** Sets (or with '' clears) the line of an entry and reports it. */
  #set(id: string, span: string): void {
    const next = new Map(this.lines);
    if (span === '') next.delete(id);
    else next.set(id, span);
    this.lines = next;
    this.emitChange({ [id]: span });
  }

  #progress(): { readonly count: number; readonly total: number } {
    return { count: this.lines.size, total: this.#entries.length };
  }

  /** A message, followed by how to mark a clue's word when the list has clues. */
  #withClues(key: string, params?: MessageParams): string {
    const message = this.t(key, params);
    return this.#entries.some((entry) => entry.clue) ? `${message} ${this.t('ui.hintClues')}` : message;
  }

  /** Shows a message in the status line and announces it; a line that spells no word also says how clues work. */
  #say(key: string, params?: MessageParams): void {
    this.status =
      key === 'none' ? this.#withClues('ui.status.none', params) : this.t(`ui.status.${key}`, params);
    this.announce(this.status);
  }
}

export const wordSearchElement: ElementRegistration = {
  manifest: wordSearchManifest,
  element: WordSearchElement,
  messages: wordSearchUiMessages,
};
