import type { Answers, ComponentManifest, MessageCatalog, MessageParams, Units } from '@astrolabe/core';
import { AstlElement, type ElementRegistration, renderVerdict, verdictIcon } from '@astrolabe/player';
import { RovingFocus } from '@astrolabe/player/interaction';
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
}

const textOf = (el: Element): string => (el.textContent ?? '').replace(/\s+/g, ' ').trim();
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

const MARKED = svg`<path d="M4 10h12" stroke="currentColor" stroke-width="6" stroke-linecap="round"/>`;

/**
 * `<astl-word-search>`: a grid of letters (the view's `grid`) and a list of entries, the light-DOM `<astl-search-word>`
 * children (slotted manually, never moved or changed). Slots: one per entry (its id), answered with the span of a
 * line, `r2c3-r2c5`.
 * - The grid is an ARIA grid with one tab stop (`RovingFocus`); a line goes from a first to a last letter: a drag
 *   (pointer capture: mouse, touch, pen; snapped to the nearest of the 8 directions), two taps, or Enter / Space twice
 *   on the keyboard. Escape cancels.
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
        touch-action: none;
        user-select: none;
        -webkit-user-select: none;
        -webkit-touch-callout: none;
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
        border-radius: var(--astl-radius-m);
        box-shadow: inset 0 0 0 var(--astl-focus-width) var(--astl-selected);
        font-weight: 800;
      }
      .status {
        margin-block: var(--astl-space-2) 0;
        color: var(--astl-ink-muted);
        font-size: var(--astl-size-ui);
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
    // Forced colours drop box shadows: the first letter gets an outline there (a focus ring wins over it).
    css`
      @media (forced-colors: active) {
        .cell[data-first] {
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
      .lines circle {
        fill: var(--astl-success-soft);
        stroke: var(--astl-success);
        stroke-width: 0.08;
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
    this.lines = new Map();
    this.anchor = null;
    this.clue = null;
    this.status = '';
    const element = this;
    this.#roving = new RovingFocus(this, {
      count: () => this.#size ** 2,
      item: (i) => this.renderRoot.querySelector<HTMLElement>(`[data-cell="${i}"]`),
      axis: 'grid',
      get columns() {
        return element.#size;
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
      const ends = parseSpan(span);
      const cells = ends === null ? null : lineCells(ends[0], ends[1], this.#size);
      if (cells !== null && (entry.clue || this.#spells(cells, entry.letters))) next.set(entry.id, span);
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
    const size = rows.length;
    const entries = this.#entries;
    const first = this.#press?.from ?? this.anchor;
    const marked = new Set(
      [...this.lines.values()].flatMap((span) => this.#cells(span).map(([r, c]) => r * size + c)),
    );
    const group = this.groupVerdict;
    const say = (key: string, params?: MessageParams) => this.t(key, params);
    return html`<fieldset part="word-search">
      <legend part="prompt">
        <slot class="prompt-slot"></slot>
        <span class="hint" lang=${ui.lang} dir=${ui.dir}>${this.#withClues('ui.hint')}</span>
      </legend>
      <div class="board">
        <div class="field">
          <div class="paper">
            <svg class="lines" part="line" viewBox="0 0 ${size} ${size}" preserveAspectRatio="none" aria-hidden="true" focusable="false">
              ${this.#strokes()}
            </svg>
            <div
              class="grid"
              part="grid"
              role="grid"
              lang=${ui.lang}
              aria-label=${this.t('ui.grid', { size })}
              aria-describedby="instructions"
              aria-disabled=${this.disabled ? 'true' : nothing}
              tabindex=${this.disabled ? '0' : nothing}
              @pointerdown=${this.#down}
              @pointermove=${this.#move}
              @pointerup=${this.#up}
              @pointercancel=${this.#lost}
              @lostpointercapture=${this.#lost}
              @keydown=${this.#keydown}
            >
              ${rows.map(
                (row, r) => html`<div class="row" role="row">
                  ${row.map((letter, c) => {
                    const i = r * size + c;
                    const state =
                      first !== null && same(first, [r, c]) ? 'first' : marked.has(i) ? 'marked' : 'other';
                    return html`<div
                      class="cell"
                      part="cell"
                      role="gridcell"
                      data-cell=${i}
                      tabindex=${this.disabled ? nothing : this.#roving.tabIndex(i)}
                      aria-label=${this.t('ui.cell', { letter, row: r + 1, column: c + 1, state })}
                      ?data-first=${state === 'first'}
                    >${letter}</div>`;
                  })}
                </div>`,
              )}
            </div>
          </div>
          <p class="status" part="status" lang=${ui.lang} dir=${ui.dir} ?hidden=${this.status === ''}>${this.status}</p>
        </div>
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

  /** "Correct answer: KOT, row 2, column 3 to row 2, column 5": where the word is, and for a clue the word itself. */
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
    return html`<p class="astl-solution" part="solution" id="solution-${i}" data-span=${span} lang=${ui.lang} dir=${ui.dir}
      >${verdictIcon('correct')}<span class="astl-solution-label">${this.t('ui.solution', params)}</span></p
    >`;
  }

  /** Saved lines, the solutions not shown by them, then the line being made. */
  #strokes(): TemplateResult {
    const line = (span: string, kind: string, entry?: string, palette?: number) => {
      const ends = parseSpan(span);
      if (ends === null) return nothing;
      const [[r1, c1], [r2, c2]] = ends;
      const ends2 = { x1: c1 + 0.5, y1: r1 + 0.5, x2: c2 + 0.5, y2: r2 + 0.5 };
      // The edge, then the fill over it: a loop round the letters.
      return svg`<line class=${kind} data-span=${span} data-item=${ifDefined(entry)} data-palette=${ifDefined(palette)} x1=${ends2.x1} y1=${ends2.y1} x2=${ends2.x2} y2=${ends2.y2}></line><line class="${kind} fill" data-palette=${ifDefined(palette)} x1=${ends2.x1} y1=${ends2.y1} x2=${ends2.x2} y2=${ends2.y2}></line>`;
    };
    // A solution is a dot behind each of its letters: a pattern apart from the strokes students draw.
    const dots = (span: string) =>
      svg`<g class="solution" data-span=${span}>${this.#cells(span).map(
        ([r, c]) => svg`<circle cx=${c + 0.5} cy=${r + 0.5} r="0.4"></circle>`,
      )}</g>`;
    const entries = this.#entries;
    const press = this.#press;
    const active = this.#cellOf(this.#roving.active);
    const from = press?.from ?? this.anchor;
    const to = press?.to ?? active;
    const draft = from !== null && lineCells(from, to, this.#size) !== null ? formatSpan(from, to) : null;
    return svg`${entries.map((entry, i) => {
      const span = this.lines.get(entry.id);
      return span === undefined ? nothing : line(span, 'found', entry.id, (i % 8) + 1);
    })}${entries.map((entry) => {
      const correct = this.solution?.[entry.id];
      const span = this.lines.get(entry.id);
      return correct === undefined || (span !== undefined && sameLine(span, correct))
        ? nothing
        : dots(correct);
    })}${draft === null ? nothing : line(draft, 'draft')}`;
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
    root.querySelector<HTMLElement>('.board')?.style.setProperty('--astl-ws-size', `${this.#size}`);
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

  get #size(): number {
    return this.#rows.length;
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
    const size = Math.max(1, this.#size);
    return [Math.floor(index / size), index % size];
  }

  #cells(span: string): readonly Cell[] {
    const ends = parseSpan(span);
    return (ends === null ? null : lineCells(ends[0], ends[1], this.#size)) ?? [];
  }

  #letters(cells: readonly Cell[]): string {
    return cells.map(([r, c]) => this.#rows[r]?.[c] ?? '').join('');
  }

  #spells(cells: readonly Cell[], word: string): boolean {
    const letters = this.#letters(cells);
    return word !== '' && (letters === word || [...letters].reverse().join('') === word);
  }

  // Marking lines

  /** The cell under a pointer, or (`clamp`) the nearest one; null outside the grid. */
  #hit(event: PointerEvent, clamp = false): Cell | null {
    const box = (event.currentTarget as HTMLElement).getBoundingClientRect();
    const size = this.#size;
    const row = Math.floor(((event.clientY - box.top) / box.height) * size);
    const column = Math.floor(((event.clientX - box.left) / box.width) * size);
    const inside = (n: number) => n >= 0 && n < size;
    if (!clamp && !(inside(row) && inside(column))) return null;
    const fit = (n: number) => Math.min(Math.max(n, 0), size - 1);
    return [fit(row), fit(column)];
  }

  /** A drag from `from` towards `to`, snapped to the nearest of the 8 directions and kept inside the grid. */
  #snap(from: Cell, to: Cell): Cell {
    const dr = to[0] - from[0];
    const dc = to[1] - from[1];
    const [ar, ac] = [Math.abs(dr), Math.abs(dc)];
    const step: Cell =
      ar * 2 < ac ? [0, Math.sign(dc)] : ac * 2 < ar ? [Math.sign(dr), 0] : [Math.sign(dr), Math.sign(dc)];
    let n = step[0] !== 0 && step[1] !== 0 ? Math.round((ar + ac) / 2) : Math.max(ar, ac);
    const last = this.#size - 1;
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
    this.#press = { pointer: event.pointerId, from: cell, to: cell };
    this.#roving.focus(cell[0] * this.#size + cell[1]);
  }

  #move(event: PointerEvent): void {
    const press = this.#press;
    if (press === null || event.pointerId !== press.pointer) return;
    const to = this.#snap(press.from, this.#hit(event, true) as Cell);
    if (same(to, press.to)) return;
    this.#press = { ...press, to };
    this.requestUpdate();
  }

  #up(event: PointerEvent): void {
    const press = this.#press;
    if (press === null || event.pointerId !== press.pointer) return;
    this.#press = null;
    if (same(press.from, press.to)) this.#tap(press.from);
    else {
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
    } else this.#roving.keydown(event);
  }

  /** A first letter, then a last one; the same letter again cancels. */
  #tap(cell: Cell): void {
    const anchor = this.anchor;
    if (anchor === null) {
      this.anchor = cell;
      const letter = this.#letters([cell]);
      this.#say('first', { letter, row: cell[0] + 1, column: cell[1] + 1 });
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
    const cells = lineCells(from, to, this.#size);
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
