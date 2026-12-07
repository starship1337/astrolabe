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
}

interface Layout {
  readonly rows: number;
  readonly columns: number;
  /** In clue order: across, then down, by number. */
  readonly words: readonly Word[];
  /** The slot id of each open square. */
  readonly slots: ReadonlyMap<number, string>;
  readonly through: ReadonlyMap<number, Partial<Record<Direction, Word>>>;
}

const LETTER = /^\p{L}$/u;
const other = (d: Direction): Direction => (d === 'across' ? 'down' : 'across');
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
  }

  get slotIds(): readonly string[] {
    return [...this.#layoutNow.slots.values()];
  }

  get groupIds(): readonly string[] {
    return this.#words.map((w) => w.id);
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

  /** One unit per word, answered when every square of it holds a letter. */
  units(): Units {
    const words = this.#words;
    const full = words.filter((w) => w.squares.every((sq) => this.letters.has(this.#slot(sq))));
    return { answered: full.length, total: words.length };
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
    this.renderRoot
      .querySelector<HTMLElement>('.board')
      ?.style.setProperty('--astl-cw-columns', `${this.#columns}`);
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
      <div class="board">
        <div class="field">
          <div
            class="grid"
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
            ${Array.from({ length: rows * columns }, (_, i) => this.#renderSquare(i, word))}
          </div>
        </div>
        <div class="clues" part="clues" role="group" aria-label=${this.t('ui.clues')} lang=${ui.lang} dir=${ui.dir}>
          ${(['across', 'down'] as const).map((d) => {
            const list = words.filter((w) => w.direction === d);
            return list.length === 0
              ? nothing
              : html`<p class="title" id="title-${d}">${this.t(`ui.${d}`)}</p>
                  <ol role="list" aria-labelledby="title-${d}">
                    ${list.map((w) => this.#renderClue(w, w === word, w === crossing))}
                  </ol>`;
          })}
        </div>
      </div>
      <span class="astl-vh" id="instructions" lang=${ui.lang} dir=${ui.dir}>${this.t('ui.instructions')}</span>
      ${this.renderGroupVerdict()}
    </fieldset>`;
  }

  #renderSquare(i: number, active: Word | null): TemplateResult {
    const slot = this.#layoutNow.slots.get(i);
    if (slot === undefined) return html`<span aria-hidden="true"></span>`;
    const ways = this.#layoutNow.through.get(i) ?? {};
    const word = ways[this.direction] ?? ways[other(this.direction)];
    const start = [ways.across, ways.down].find((w) => w?.squares[0] === i);
    const verdict = this.#squareVerdict(i);
    const name = word === undefined ? '' : this.#squareName(word, i);
    return html`<span
      class="cell astl-box astl-ring"
      part="cell"
      data-verdict=${ifDefined(verdict ?? undefined)}
      ?data-word=${active?.squares.includes(i) ?? false}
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
      return {
        id: el.id,
        el,
        number: Number(el.getAttribute('number')),
        direction: placed.direction,
        squares,
      };
    });
    const through = new Map<number, Partial<Record<Direction, Word>>>();
    for (const w of words)
      for (const sq of w.squares) through.set(sq, { ...through.get(sq), [w.direction]: w });
    const ids = (this.getAttribute('cells') ?? '').split(' ').filter(Boolean);
    const open = [...through.keys()].sort((a, b) => a - b);
    const slots = new Map(open.flatMap((sq, k) => (ids[k] === undefined ? [] : [[sq, ids[k]] as const])));
    this.#layout = { rows, columns, words, slots, through };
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

  #clueText(word: Word): string {
    const { number, direction } = word;
    return this.t('ui.current', { number, direction, length: word.squares.length, clue: said(word.el) });
  }

  #squareName(word: Word, square: number): string {
    const { number, direction, squares } = word;
    return this.t('ui.cell', {
      number,
      direction,
      position: squares.indexOf(square) + 1,
      length: squares.length,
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
    const slot = this.#slot(square);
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
}

export const crosswordElement: ElementRegistration = {
  manifest: crosswordManifest,
  element: CrosswordElement,
  messages: crosswordUiMessages,
};
