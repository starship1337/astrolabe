import {
  type Answers,
  type ChangeDetail,
  type ComponentManifest,
  type JsonValue,
  type MessageCatalog,
  PlayerEvent,
  type SlotVerdict,
  type Units,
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
import { followScroll, scrollShadowStyles } from '../scroll-shadow.js';
import { arithmeticManifest } from './manifest.js';
import { type Operation, parseRows, placesOf, type Sheet, sheetOf } from './sheet.js';
import { arithmeticUiMessages } from './ui-messages.js';

/** A box for a digit of an answer: its slot, its row (0 the result, 1 and on the partial products) and its place. */
interface Box {
  readonly slot: string;
  readonly row: number;
  readonly place: number;
}

/** The squared paper read from the view. A square's index is line x columns + column. */
interface Paper extends Sheet {
  readonly op: Operation;
  /** The lines from the top: the small boxes (when there are some), the two numbers, then the rows to fill. */
  readonly lines: number;
  /** The line of the first number: 1 under small boxes, else 0. */
  readonly first: number;
  /** The rows to fill, top to bottom, each its number (0 the result) and its boxes' squares, left to right. */
  readonly rows: readonly { readonly row: number; readonly squares: readonly number[] }[];
  readonly boxes: ReadonlyMap<number, Box>;
  /** The place of each square with a small box. */
  readonly small: ReadonlyMap<number, number>;
}

const DIGIT = /^[0-9]$/u;
const lastDigit = (text: string): string | undefined => [...text].reverse().find((ch) => DIGIT.test(ch));

/**
 * `<astl-arithmetic>`: the two numbers printed on squared paper and an `<input>` for each digit to write, one `number`
 * slot each (the view's `cells`, row by row from `rows`): the view says how many there are, so nothing is worked out
 * here.
 * - One tab stop (`RovingFocus`), first at the ones of the first row to fill. A digit fills its box and moves to the
 *   one on its left, after a row's last to the ones of the next row; the arrows go to the nearest box, Enter to the
 *   next row; Backspace clears, or steps back and clears.
 * - `carries`: small boxes above the first number, reached by a press or ArrowUp. What is written there is no answer:
 *   it is kept with the element's own state, and the focus goes back to the digit the student was at.
 * - Verdicts: per box (scoring `per-digit`), or for the calculation (`whole`).
 * The paper runs left to right in every language, as numbers do.
 */
export class ArithmeticElement extends AstlElement {
  static override manifest: ComponentManifest = arithmeticManifest;
  static override messages: readonly MessageCatalog[] = arithmeticUiMessages;
  static override shadowRootOptions: ShadowRootInit = {
    ...LitElement.shadowRootOptions,
    slotAssignment: 'manual',
  };

  static override properties: PropertyDeclarations = {
    digits: { state: true },
    carried: { state: true },
  };

  static override styles: CSSResultGroup = [
    // Squares of 27 to 46 px share the room of the field (a container); more of them than that scroll in it, with a cue
    // (below). Their lines are borders, which show in forced colours too. The paper keeps the room of a focus ring around
    // it, as the field clips.
    css`
      .board {
        --astl-ar-edge: calc(var(--astl-focus-width) + var(--astl-focus-offset));
        display: flex;
      }
      .field {
        flex: 0 1 calc(var(--astl-ar-columns) * 2.875rem + 2 * var(--astl-ar-edge) + 1px);
        min-inline-size: 0;
        max-inline-size: 100%;
        container-type: inline-size;
      }
      .sheet {
        --astl-ar-size: clamp(
          1.6875rem,
          (100cqi - 2 * var(--astl-ar-edge) - 1px) / var(--astl-ar-columns),
          2.875rem
        );
        inline-size: max-content;
        padding: var(--astl-ar-edge);
        color: var(--astl-ink);
        font-size: max(0.875rem, var(--astl-ar-size) * 0.545);
        font-weight: 500;
        font-variant-numeric: lining-nums tabular-nums;
        line-height: 1;
      }
      .paper {
        border-block-start: 1px solid var(--astl-rule);
        border-inline-start: 1px solid var(--astl-rule);
      }
      .line {
        position: relative;
        display: flex;
      }
      .square {
        position: relative;
        box-sizing: border-box;
        flex: none;
        display: grid;
        place-content: center;
        inline-size: var(--astl-ar-size);
        block-size: var(--astl-ar-size);
        border-block-end: 1px solid var(--astl-rule);
        border-inline-end: 1px solid var(--astl-rule);
      }
      .sign {
        font-size: 1.2em;
      }
      .sign[data-dot] {
        font-size: 1.6em;
      }
    `,
    // The line under the numbers, and under the partial products: on the paper's own line, 3 px thick.
    css`
      .rule {
        position: absolute;
        inset-block-start: -2px;
        inset-inline: var(--astl-space-1);
        block-size: 0;
        border-block-start: 3px solid var(--astl-ink);
        border-radius: 2px;
      }
    `,
    // A box stands a little inside its square and its text entry takes the whole square, so a finger has all of it (the
    // smallest, 27 px, with a box of 24 px, the WCAG 2.5.8 minimum). A small box stands at the bottom of its square,
    // over the digit it goes with; its entry takes the square too, its text pushed down into the box.
    css`
      .box {
        --astl-ar-gap: min(3px, (var(--astl-ar-size) - 1px - 1.5rem) / 2);
        --astl-ar-line: var(--astl-outline-width);
        position: absolute;
        inset: var(--astl-ar-gap);
        box-sizing: border-box;
        border: var(--astl-ar-line) solid var(--astl-outline);
        border-radius: var(--astl-radius-s);
        background: var(--astl-surface);
      }
      .box[data-verdict] {
        z-index: 1;
      }
      .box:focus-within {
        z-index: 2;
      }
      .box > input {
        position: absolute;
        inset-block-start: calc(-1 * (var(--astl-ar-gap) + var(--astl-ar-line)));
        inset-inline-start: calc(-1 * (var(--astl-ar-gap) + var(--astl-ar-line)));
        box-sizing: border-box;
        inline-size: calc(var(--astl-ar-size) - 1px);
        block-size: calc(var(--astl-ar-size) - 1px);
        margin: 0;
        padding: 0;
        border: 0;
        background: none;
        color: inherit;
        font: inherit;
        text-align: center;
        caret-color: transparent;
        cursor: pointer;
        scroll-margin: var(--astl-ar-edge);
      }
      .box > input::selection {
        background: none;
      }
      .carry {
        --astl-ar-small: max(1.5rem, var(--astl-ar-size) * 0.565);
        --astl-ar-gap: min(3px, (var(--astl-ar-size) - 1px - var(--astl-ar-small)) / 2);
        --astl-ar-line: max(1px, var(--astl-outline-width) * 0.75);
        --astl-ar-side: calc((var(--astl-ar-size) - 1px - var(--astl-ar-small)) / 2);
        inset: auto;
        inset-block-end: var(--astl-ar-gap);
        inset-inline-start: var(--astl-ar-side);
        inline-size: var(--astl-ar-small);
        block-size: var(--astl-ar-small);
        color: var(--astl-ink-muted);
        font-size: max(0.875rem, var(--astl-ar-size) * 0.326);
      }
      .carry > input {
        inset-block-start: calc(
          var(--astl-ar-gap) + var(--astl-ar-small) + 1px - var(--astl-ar-size) - var(--astl-ar-line)
        );
        inset-inline-start: calc(-1 * (var(--astl-ar-side) + var(--astl-ar-line)));
        padding-block-start: calc(var(--astl-ar-size) - 1px - var(--astl-ar-small) - 2 * var(--astl-ar-gap));
      }
    `,
    // A box's verdict is a badge on its corner, in the room up to the next box.
    css`
      .box > .astl-verdict {
        --astl-ar-badge: clamp(0.875rem, var(--astl-ar-size) * 0.4, 1.125rem);
        position: absolute;
        inset-block-start: -8px;
        inset-inline-end: calc(-1 * (2 * var(--astl-ar-gap) + var(--astl-ar-line)));
        box-sizing: border-box;
        display: grid;
        place-content: center;
        inline-size: var(--astl-ar-badge);
        block-size: var(--astl-ar-badge);
        border: 1.5px solid var(--astl-verdict-color);
        border-radius: 50%;
        background: var(--astl-surface);
        font-size: calc(var(--astl-ar-badge) * 0.65);
        pointer-events: none;
      }
      .group-verdict,
      .astl-solution {
        margin-block: var(--astl-space-3) 0;
      }
    `,
    scrollShadowStyles,
    blockStyles,
  ];

  /** Slot id to its digit. */
  declare protected digits: ReadonlyMap<string, string>;
  /** What the small boxes hold, by place. */
  declare protected carried: ReadonlyMap<number, string>;
  #paper: Paper | null = null;
  /** The answer box the student was at last: where the focus goes back to from a small box. */
  #from = -1;
  readonly #squares: RovingFocus;

  constructor() {
    super();
    followScroll(this);
    this.digits = new Map();
    this.carried = new Map();
    this.#squares = new RovingFocus(this, {
      count: () => this.#now.lines * this.#now.columns,
      item: (i) => this.renderRoot.querySelector<HTMLElement>(`input[data-cell="${i}"]`),
      axis: 'grid',
    });
  }

  get slotIds(): readonly string[] {
    return [...this.#now.boxes.values()].map((box) => box.slot);
  }

  getAnswers(): Answers {
    return Object.fromEntries(this.digits);
  }

  /** One digit a slot; anything else is not shown, so the slot stays empty. All of them cleared, a new try begins. */
  setAnswers(answers: Answers): void {
    const slots = this.slotIds;
    const next = new Map(this.digits);
    for (const slot of slots) {
      const value = answers[slot];
      if (value === undefined) continue;
      next.delete(slot);
      if (DIGIT.test(value.trim())) next.set(slot, value.trim());
    }
    this.digits = next;
    if (slots.every((slot) => answers[slot] === '')) this.carried = new Map();
  }

  /** The calculation is one question, answered once every box holds a digit. */
  units(): Units {
    const slots = this.slotIds;
    const full = slots.length > 0 && slots.every((slot) => this.digits.has(slot));
    return { answered: Number(full), total: 1 };
  }

  /** What the small boxes hold: no answer, but there again after a reload. */
  getUiState(): JsonValue {
    return Object.fromEntries(this.carried);
  }

  setUiState(state: JsonValue): void {
    if (state === null || typeof state !== 'object' || Array.isArray(state)) return;
    const next = new Map<number, string>();
    for (const place of this.#now.carries) {
      const text = (state as Readonly<Record<string, JsonValue>>)[place];
      if (typeof text === 'string' && /^[0-9]{1,2}$/u.test(text)) next.set(place, text);
    }
    this.carried = next;
  }

  protected override willUpdate(): void {
    // The view is read again once per render (a view is immutable, so this is cheap insurance, not a cache miss).
    this.#paper = null;
    const { boxes, small, rows } = this.#now;
    // The tab stop starts at the ones of the first row to fill.
    const start = rows[0]?.squares.at(-1) ?? 0;
    if (!boxes.has(this.#from)) this.#from = start;
    const active = this.#squares.active;
    if (!boxes.has(active) && !small.has(active)) this.#squares.focus(start);
  }

  protected override updated(): void {
    // Through the CSSOM, which a strict Content Security Policy allows (an inline style attribute it blocks).
    this.renderRoot
      .querySelector<HTMLElement>('.board')
      ?.style.setProperty('--astl-ar-columns', `${this.#now.columns}`);
  }

  protected override render(): TemplateResult {
    const ui = this.uiLanguage;
    const { op, lines, rows } = this.#now;
    const [a, b] = this.#numbers;
    return html`<fieldset part="arithmetic">
      <legend part="prompt">
        <slot data-tag="astl-prompt"></slot>
        <span class="hint" lang=${ui.lang} dir=${ui.dir}>${this.t(rows.length > 1 ? 'ui.hintRows' : 'ui.hint')}</span>
      </legend>
      <div class="board">
        <div class="field astl-scroll">
          <div class="astl-width-mark"></div>
          <div
            class="sheet"
            part="grid"
            role="group"
            dir="ltr"
            lang=${ui.lang}
            aria-label=${this.t('ui.name', { op, a, b })}
            aria-describedby="instructions"
            @keydown=${this.#keydown}
            @input=${this.#input}
            @focusin=${this.#focusin}
          >
            <div class="paper">${Array.from({ length: lines }, (_, line) => this.#renderLine(line))}</div>
          </div>
        </div>
      </div>
      <span class="astl-vh" id="instructions" lang=${ui.lang} dir=${ui.dir}>${this.t('ui.instructions')}</span>
      ${this.renderGroupVerdict()} ${this.#renderSolutions()}
    </fieldset>`;
  }

  #renderLine(line: number): TemplateResult {
    const { columns, first, lines, rows } = this.#now;
    // Under the two numbers, and under the partial products.
    const ruled = line === first + 2 || (rows.length > 1 && line === lines - 1);
    return html`<div class="line">
      ${ruled ? html`<span class="rule" part="rule" aria-hidden="true"></span>` : nothing}
      ${Array.from({ length: columns }, (_, column) => this.#renderSquare(line, column))}
    </div>`;
  }

  #renderSquare(line: number, column: number): TemplateResult {
    const { a, b, boxes, columns, first, lines, op, plus, sign, small } = this.#now;
    const square = line * columns + column;
    const place = columns - 1 - column;
    const box = boxes.get(square);
    if (box !== undefined) return this.#renderBox(square, box);
    if (small.has(square)) return this.#renderCarry(square, place);
    const printed = line === first ? a : line === first + 1 ? b : [];
    const digit = printed[printed.length - 1 - place];
    if (digit !== undefined)
      return html`<span class="square" part="digit" aria-hidden="true">${digit}</span>`;
    const mark =
      line === first + 1 && place === sign
        ? op
        : line === lines - 2 && place === plus
          ? ('+' as const)
          : null;
    if (mark === null) return html`<span class="square" aria-hidden="true"></span>`;
    const shown = mark === '*' ? this.t('ui.times') : mark === '-' ? '−' : '+';
    return html`<span class="square sign" part="sign" ?data-dot=${shown === '·'} aria-hidden="true">${shown}</span>`;
  }

  #renderBox(square: number, box: Box): TemplateResult {
    const verdict = this.#verdict(box.slot);
    return html`<span class="square"
      ><span class="box astl-box astl-ring" part="box" data-verdict=${ifDefined(verdict ?? undefined)}>
        <input
          type="text"
          inputmode="numeric"
          data-cell=${square}
          tabindex=${this.#squares.tabIndex(square)}
          autocomplete="off"
          enterkeyhint="next"
          aria-label=${this.t('ui.box', { row: box.row, place: box.place, n: box.place + 1 })}
          aria-invalid=${verdict === 'incorrect' ? 'true' : nothing}
          aria-describedby=${ifDefined(verdict === null ? undefined : `verdict-${square}`)}
          ?readonly=${this.disabled}
          .value=${live(this.digits.get(box.slot) ?? '')}
        />
        ${verdict === null ? nothing : this.renderVerdict(verdict, { hiddenWord: true, id: `verdict-${square}` })}
      </span></span
    >`;
  }

  #renderCarry(square: number, place: number): TemplateResult {
    return html`<span class="square"
      ><span class="box carry astl-ring" part="carry">
        <input
          type="text"
          inputmode="numeric"
          data-cell=${square}
          tabindex=${this.#squares.tabIndex(square)}
          autocomplete="off"
          enterkeyhint="done"
          aria-label=${this.t('ui.box', { row: 'carry', place, n: place + 1 })}
          ?readonly=${this.disabled}
          .value=${live(this.carried.get(place) ?? '')}
        /> </span
    ></span>`;
  }

  /** Handed in: each row whose digits differ from the student's, as it should be. */
  #renderSolutions(): readonly TemplateResult[] | typeof nothing {
    const solution = this.solution;
    if (solution === null) return nothing;
    const ui = this.uiLanguage;
    const { boxes, rows } = this.#now;
    return rows.flatMap(({ row, squares }) => {
      const slots = squares.map((square) => boxes.get(square)?.slot ?? '');
      if (slots.every((slot) => solution[slot] === this.digits.get(slot))) return [];
      return [
        html`<p class="astl-solution" part="solution" lang=${ui.lang} dir=${ui.dir}>
          ${verdictIcon('correct')}<span class="astl-solution-label"
            >${row === 0 ? this.t('ui.solution') : this.t('ui.solutionRow', { row })}</span
          >
          <bdi>${slots.map((slot) => solution[slot] ?? '').join('')}</bdi>
        </p>`,
      ];
    });
  }

  // The paper

  /** The two numbers as the view writes them. */
  get #numbers(): readonly [string, string] {
    return [`${this.numberAttribute('a') ?? ''}`, `${this.numberAttribute('b') ?? ''}`];
  }

  /** Read from the view, once between two renders. */
  get #now(): Paper {
    if (this.#paper !== null) return this.#paper;
    const [a, b] = this.#numbers;
    const op = (this.stringAttribute('op') ?? '+') as Operation;
    const filled = parseRows(this.getAttribute('rows'));
    const sheet = sheetOf(op, a, b, filled, this.booleanAttribute('carries'));
    const { columns, carries } = sheet;
    const at = (line: number, place: number) => line * columns + columns - 1 - place;
    const first = carries.length > 0 ? 1 : 0;
    const slots = (this.getAttribute('cells') ?? '').split(' ').filter(Boolean);
    const boxes = new Map<number, Box>();
    let next = 0;
    const rows = filled.map((row, i) => {
      const number = i === filled.length - 1 ? 0 : i + 1;
      const squares = placesOf(row).map((place) => {
        const square = at(first + 2 + i, place);
        const slot = slots[next++];
        if (slot !== undefined) boxes.set(square, { slot, row: number, place });
        return square;
      });
      return { row: number, squares };
    });
    this.#paper = {
      ...sheet,
      op,
      first,
      lines: first + 2 + rows.length,
      rows,
      boxes,
      small: new Map(carries.map((place) => [at(0, place), place])),
    };
    return this.#paper;
  }

  /** A box's own verdict (`per-digit`); an empty one shows "no answer" once others are marked, as in every type. */
  #verdict(slot: string): SlotVerdict | 'empty' | null {
    const marked = Object.keys(this.feedback?.slots ?? {}).length > 0;
    if (!this.digits.has(slot)) return marked ? 'empty' : null;
    return this.slotVerdict(slot);
  }

  // Moving and typing

  #squareOf(event: Event): number | null {
    const cell = (event.target as HTMLElement).dataset.cell;
    return cell === undefined ? null : Number(cell);
  }

  /** The row to fill a square is in, or -1. */
  #rowOf(square: number): number {
    return this.#now.rows.findIndex((row) => row.squares.includes(square));
  }

  /** The box after `square` as a calculation is written: on its left, then the ones of the next row; or null. */
  #after(square: number): number | null {
    const { rows } = this.#now;
    const row = this.#rowOf(square);
    const squares = rows[row]?.squares ?? [];
    return squares[squares.indexOf(square) - 1] ?? rows[row + 1]?.squares.at(-1) ?? null;
  }

  /** The box before `square`, as written; or null. */
  #before(square: number): number | null {
    const { rows } = this.#now;
    const row = this.#rowOf(square);
    const squares = rows[row]?.squares ?? [];
    return squares[squares.indexOf(square) + 1] ?? rows[row - 1]?.squares[0] ?? null;
  }

  #set(square: number, digit: string): void {
    const slot = this.#now.boxes.get(square)?.slot;
    if (slot === undefined || (this.digits.get(slot) ?? '') === digit) return;
    const next = new Map(this.digits);
    if (digit === '') next.delete(slot);
    else next.set(slot, digit);
    this.digits = next;
    this.emitChange({ [slot]: digit });
  }

  /** No answer changes, nor a verdict: the player keeps what the element's own state says. */
  #carry(place: number, text: string): void {
    if ((this.carried.get(place) ?? '') === text) return;
    const next = new Map(this.carried);
    if (text === '') next.delete(place);
    else next.set(place, text);
    this.carried = next;
    this.dispatchEvent(
      new CustomEvent<ChangeDetail>(PlayerEvent.change, {
        detail: { answers: {} },
        bubbles: true,
        composed: true,
      }),
    );
  }

  #focusin(event: FocusEvent): void {
    const square = this.#squareOf(event);
    if (square === null) return;
    (event.target as HTMLInputElement).select();
    if (this.#now.boxes.has(square)) this.#from = square;
    if (square !== this.#squares.active) this.#squares.focus(square);
  }

  /** A digit fills the box and moves on; other characters are ignored; deleting clears it. */
  #input(event: InputEvent): void {
    const square = this.#squareOf(event);
    if (square === null || this.disabled) return;
    const input = event.target as HTMLInputElement;
    const place = this.#now.small.get(square);
    if (place !== undefined) {
      this.#carryTyped(place, input, event);
      return;
    }
    const slot = this.#now.boxes.get(square)?.slot ?? '';
    if (event.inputType.startsWith('delete')) {
      this.#set(square, '');
      return;
    }
    const typed = lastDigit(event.data ?? input.value);
    if (typed !== undefined) this.#set(square, typed);
    input.value = this.digits.get(slot) ?? '';
    const next = typed === undefined ? null : this.#after(square);
    if (next !== null) this.#squares.focus(next);
  }

  /**
   * A small box takes one digit; in a subtraction two, as ten more stands over the digit it was borrowed for (13): a
   * first digit 1 waits for the second. Then the focus goes back to where the student writes the result.
   */
  #carryTyped(place: number, input: HTMLInputElement, event: InputEvent): void {
    const deleted = event.inputType.startsWith('delete');
    const typed = deleted ? undefined : lastDigit(event.data ?? input.value);
    const two = this.#now.op === '-';
    const digits = input.value.replace(/[^0-9]/gu, '');
    const fits = digits.length <= (two ? 2 : 1);
    const text = deleted || (typed !== undefined && fits) ? digits : (typed ?? this.carried.get(place) ?? '');
    this.#carry(place, text);
    input.value = text;
    if (typed !== undefined && !(two && text === '1')) this.#squares.focus(this.#from);
  }

  #keydown(event: KeyboardEvent): void {
    const square = this.#squareOf(event);
    if (square === null || event.altKey || event.ctrlKey || event.metaKey) return;
    const { rows, small } = this.#now;
    const row = this.#rowOf(square);
    if (event.key === 'Enter') {
      event.preventDefault();
      const next = small.has(square) ? this.#from : rows[row + (event.shiftKey ? -1 : 1)]?.squares.at(-1);
      if (next !== undefined) this.#squares.focus(next);
    } else if (event.key === 'Home' || event.key === 'End') {
      const squares = small.has(square) ? [...small.keys()] : (rows[row]?.squares ?? []);
      const end = event.key === 'Home' ? squares[0] : squares.at(-1);
      event.preventDefault();
      if (end !== undefined) this.#squares.focus(end);
    } else if (event.key === 'Backspace' && !small.has(square)) {
      event.preventDefault();
      if (this.disabled) return;
      const back = this.#before(square);
      const filled = this.digits.has(this.#now.boxes.get(square)?.slot ?? '');
      if (filled || back === null) this.#set(square, '');
      else {
        this.#set(back, '');
        this.#squares.focus(back);
      }
    } else this.#arrow(event, square);
  }

  /** An arrow goes to the nearest box that way, over printed digits and empty squares. */
  #arrow(event: KeyboardEvent, square: number): void {
    // The paper runs left to right, whatever the host's direction.
    const across = arrowDelta(event, 'inline', event.currentTarget as Element);
    const down = arrowDelta(event, 'block', this);
    if (across === 0 && down === 0) return;
    event.preventDefault();
    const { boxes, columns, lines, small } = this.#now;
    let line = Math.floor(square / columns);
    let column = square % columns;
    for (;;) {
      line += down;
      column += across;
      if (line < 0 || line >= lines || column < 0 || column >= columns) return;
      const at = line * columns + column;
      if (boxes.has(at) || small.has(at)) {
        this.#squares.focus(at);
        return;
      }
    }
  }
}

export const arithmeticElement: ElementRegistration = {
  manifest: arithmeticManifest,
  element: ArithmeticElement,
  messages: arithmeticUiMessages,
};
