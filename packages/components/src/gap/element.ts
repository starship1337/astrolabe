import type { ComponentManifest, MessageCatalog, Units } from '@astl/core';
import { type ElementRegistration, verdictIcon } from '@astl/player';
import type * as FormulaField from '@astl/player/formula-field';
import {
  type CSSResultGroup,
  css,
  html,
  LitElement,
  nothing,
  type PropertyValues,
  type TemplateResult,
  unsafeCSS,
} from 'lit';
import { ifDefined } from 'lit/directives/if-defined.js';
import { live } from 'lit/directives/live.js';
import { InlineFieldElement } from '../inline-field.js';
import { inlineStyles } from '../inline-styles.js';
import {
  answerOf,
  type BoxEdit,
  backspace,
  boxCount,
  cellsOf,
  clear,
  deleteForward,
  endOf,
  fieldText,
  indexAt,
  offsetOf,
  parseRuns,
  runStarts,
  typeInto,
} from './boxes.js';
import { cleanBox, type FractionBoxes, joinFraction, NO_FRACTION, splitFraction } from './fraction.js';
import { gapManifest } from './manifest.js';
import { gapUiMessages } from './ui-messages.js';

/** Widest `inline` gap, in characters: the field grows with the answer up to this, and never past the line. */
const MAX_CHARS = 40;

/** Longest answer the field takes. */
const MAX_LENGTH = 500;

/** Default width when a view has no `size` (views always write it). */
const DEFAULT_CHARS = 8;

/** `:host([size="n"])` rules: the rest width comes from the view's attribute, so the host is never written to. */
const SIZE_RULES = unsafeCSS(
  Array.from(
    { length: MAX_CHARS },
    (_, i) => `:host([size="${i + 1}"]) { --astl-gap-chars: ${i + 1}; }`,
  ).join('\n'),
);

/** U+2060: keeps the text right after the gap (a full stop, a comma) on the gap's line. */
const WORD_JOINER = '⁠';

/** Boxes of `variant="boxes"`, in ems: their width at most, the room between two, between two runs, before the text after. */
const BOX = { width: 1.6, gap: 0.15, run: 0.5, tail: 0.6 } as const;

/** The smallest box, in CSS pixels: the WCAG 2.5.8 target size, or a little more than a letter of larger text. */
const MIN_BOX_PX = 24;

/** Edits a box gap takes from `beforeinput`; any other (formatting, undo) is refused, as boxes keep no history. */
const INSERTS = new Set([
  'insertText',
  'insertReplacementText',
  'insertFromPaste',
  'insertFromDrop',
  'insertFromYank',
]);

/** The decimal separator of a language, the one number boxes take. */
function decimalOf(lang: string): string {
  try {
    return (
      new Intl.NumberFormat(lang || 'en').formatToParts(1.5).find((p) => p.type === 'decimal')?.value ?? '.'
    );
  } catch {
    return '.';
  }
}

/** The nearest block around an element, across shadow roots: the box whose width the line of boxes shares. */
function blockOf(element: Element): Element | null {
  let node: Element = element;
  for (;;) {
    const parent: Element | null = node.parentElement ?? ((node.getRootNode() as ShadowRoot).host || null);
    if (parent === null) return null;
    const display = getComputedStyle(parent).display;
    if (display !== 'inline' && display !== 'contents') return parent;
    node = parent;
  }
}

/** Whether a block is as wide as its content, unless it has a width: a box in a line of text (a speech bubble) or a float. */
const isFitted = (block: CSSStyleDeclaration): boolean =>
  block.display === 'inline-block' || block.float !== 'none';

/**
 * `<astl-gap>`: a text field inside running text. One slot, the element id. Editable it is an `<input>`; read-only
 * (review, handed in) it is a `<textarea readonly>` so a long answer wraps and shows in full. Variants: `inline` grows
 * with the answer up to 40 characters, `resizable` up to the whole line; neither gets narrower than `size`.
 */
export class GapElement extends InlineFieldElement {
  static override manifest: ComponentManifest = gapManifest;
  static override messages: readonly MessageCatalog[] = gapUiMessages;
  static override shadowRootOptions: ShadowRootInit = {
    ...LitElement.shadowRootOptions,
    delegatesFocus: true,
  };

  // Notes on the rules are JS comments between css parts: inside a css literal they would ship to every student.
  static override styles: CSSResultGroup = [
    // The tail is room for the punctuation after the gap, so a full-line gap keeps its full stop; the icon is the room
    // the verdict icon takes in the field. `--astl-gap-most` is the widest the field may be on its line, which is the
    // host's to say (`--astl-inline-line`), or the element's own, in pixels, where it measured it (`#fitField`).
    css`
      :host {
        --astl-gap-chars: ${DEFAULT_CHARS};
        --astl-gap-edges: calc(2 * var(--astl-space-2, 0px) + 2 * var(--astl-outline-width, 0px));
        --astl-gap-icon: 0px;
        --astl-gap-tail: 1ch;
      }
      .field.verdict {
        --astl-gap-icon: calc(1.1em + var(--astl-space-1));
      }
      .field {
        --astl-gap-most: calc(
          var(--astl-gap-line, var(--astl-inline-line, 100%)) - var(--astl-gap-icon) - var(--astl-gap-tail)
        );
      }
    `,
    // A scratch field (`scratch`): the student's own working, never graded, so it looks lighter than an answer field:
    // no fill, its text muted. Its edge stays solid and as dark (dashed and dotted edges are the verdicts').
    css`
      :host([scratch]) {
        --astl-field-fill: transparent;
      }
      :host([scratch]) .box,
      :host([scratch]) .control {
        color: var(--astl-ink-muted);
        font-weight: 500;
      }
    `,
    // At rest: size characters, also next to a solution. Grows with the answer (field-sizing) up to 40, never past the
    // line; browsers without field-sizing keep the width of the size and cols attributes.
    css`
      .control {
        min-inline-size: min(calc(var(--astl-gap-chars) * 1ch + var(--astl-gap-edges)), var(--astl-gap-most));
        max-inline-size: min(calc(${MAX_CHARS}ch + var(--astl-gap-edges)), var(--astl-gap-most));
        padding-inline: var(--astl-space-2);
        field-sizing: content;
      }
    `,
    // Resizable: no 40-character cap, the line is the limit.
    css`
      :host([variant='resizable']) .control {
        max-inline-size: var(--astl-gap-most);
      }
    `,
    // The text after the gap (a full stop) follows the answer's last line. Partial (a double border) takes the focus
    // width, so both of its lines show.
    css`
      textarea.control {
        overflow: hidden;
        vertical-align: bottom;
      }
      .control[data-verdict='partial'] {
        border-width: var(--astl-focus-width);
      }
    `,
    // Boxes: one per character on the text's baseline, as tall as a field, a little more apart between two runs. They
    // stay together on a line (data-keep, from the width the element measures); too long for one, they break between
    // runs, and a run too long for a line alone between its boxes (data-break), starting a line if it is the first. A
    // run that breaks is a block in the line that shares its boxes evenly between its lines (--astl-gap-run, the most
    // a line takes, set by the element), so it never leaves a box alone on a line, which read as a word of its own. In a
    // table's cell (`--astl-inline-field-wrap: wrap`) a zero-width space after them is where the verdict may go on under
    // them.
    // The field screen readers use sits, transparent, over the box at the caret, so its focus ring marks that box: .at
    // wraps the two, as tall as the box alone, and the field is placed from its corner (from the line's top, the ring
    // rose off the box wherever a picture or larger text makes the line taller). The caret never leaves the boxes (the
    // last box keeps it), so the ring never covers the text after the gap and the focus never changes the gap's size: a
    // table's columns, sized by their content, stay put while a student types.
    css`
      .field.has-boxes {
        position: relative;
      }
      .boxes,
      .run[data-break] {
        white-space: normal;
      }
      .run[data-break] {
        display: inline-block;
        max-inline-size: var(--astl-gap-run, none);
      }
      .boxes[data-keep],
      .run {
        white-space: nowrap;
      }
      .at {
        display: inline-flex;
        position: relative;
      }
      .boxes::after {
        content: '\\200b';
        text-wrap-mode: var(--astl-inline-field-wrap, nowrap);
      }
      .run:not(:last-child) {
        margin-inline-end: ${BOX.run}em;
      }
      .boxes[data-lead]::before {
        content: '';
        display: block;
      }
      .box,
      .boxes-input {
        box-sizing: border-box;
        inline-size: var(--astl-gap-box, ${BOX.width}em);
        block-size: 1.75em;
        margin-block: 0.125em;
        border-radius: var(--astl-field-radius, var(--astl-radius-s));
      }
      .box {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        margin-inline: 0 ${BOX.gap}em;
        border: var(--astl-outline-width) solid var(--astl-outline);
        border-block-width: var(--astl-field-edge, var(--astl-outline-width)) var(--astl-field-line, var(--astl-outline-width));
        border-inline-width: var(--astl-field-edge, var(--astl-outline-width));
        background: var(--astl-field-fill, var(--astl-surface));
        color: var(--astl-ink);
        font-weight: 600;
        line-height: 1;
        vertical-align: baseline;
        cursor: text;
      }
      .box:empty::before {
        content: '\\200b';
      }
      .box[data-run-end] {
        margin-inline-end: 0;
      }
      .box[data-selected] {
        background: var(--astl-accent-soft);
      }
      .box[data-verdict] {
        border-color: var(--astl-verdict-color);
        border-style: var(--astl-verdict-border);
        border-block-end-width: var(--astl-field-verdict-line, var(--astl-field-line, var(--astl-outline-width)));
        background: var(--astl-verdict-soft);
      }
      .box[data-verdict='empty'] {
        background: var(--astl-field-fill, var(--astl-verdict-soft));
      }
      .boxes-input {
        position: absolute;
        inset-block-start: 0;
        inset-inline-start: 0;
        margin-inline: 0;
        padding: 0;
        border: 0;
        background: transparent;
        color: transparent;
        caret-color: transparent;
        font: inherit;
        cursor: text;
      }
      .boxes-input::selection {
        background: transparent;
      }
      .boxes-input[readonly] {
        cursor: default;
      }
    `,
    // A worked example: the answer written in by hand, in the example ink, on a line (or in its boxes). The line ends a
    // hair after the last letter and the text right after it follows at once ("rowerze."): a full stop never stands a
    // space away from the word, as it did with a field's room after the line.
    css`
      .example {
        display: inline-block;
        min-inline-size: 4ch;
        padding-inline: 0.3em 0.1em;
        border-block-end: var(--astl-outline-width) solid var(--astl-outline);
        color: var(--astl-example-ink);
        font-family: var(--astl-font-hand);
        font-size: 1.08em;
        line-height: 1.4;
        text-align: center;
      }
      .box[data-example] {
        color: var(--astl-example-ink);
        font-family: var(--astl-font-hand);
        font-weight: 400;
        cursor: default;
      }
    `,
    // A fraction: the numerator's box over the denominator's, a bar between them, the whole part's box before them
    // (`mixed`). The boxes are as wide as the widest part the gap takes (`size`) and at least the WCAG 2.5.8 target
    // tall; the group sits on the text's middle, so its bar is where a printed fraction's would be. A solution is drawn
    // the same way, in the solution's ink.
    css`
      .fraction-field {
        display: inline-flex;
        align-items: center;
        gap: var(--astl-space-1);
        vertical-align: middle;
      }
      .fraction,
      .frac {
        display: inline-flex;
        flex-direction: column;
        align-items: stretch;
        vertical-align: middle;
      }
      .fraction {
        gap: 0.15em;
      }
      .fraction-field .control {
        inline-size: calc(var(--astl-gap-chars) * 1ch + 1ch + var(--astl-gap-edges));
        min-inline-size: 0;
        max-inline-size: none;
        field-sizing: fixed;
        min-block-size: max(24px, 1.5em);
        margin-block: 0;
        padding-inline: var(--astl-space-1);
        text-align: center;
      }
      .bar,
      .frac-bar {
        border-block-start: max(2px, 0.08em) solid currentColor;
      }
      .frac {
        line-height: 1.15;
        text-align: center;
      }
      .frac > span:not(.frac-bar) {
        padding-inline: 0.15em;
      }
      .mixed-whole {
        margin-inline-end: 0.1em;
      }
    `,
    // A formula: the field's box holds its text (what the student types) and the formula drawn, in one cell, so it
    // keeps the size of the larger and never jumps when the focus comes or goes. With the focus, or empty, the text
    // shows; else the formula drawn, over the text, which stays the field screen readers and the keyboard use. The
    // focus ring is the box's: the text field inside has none of its own. A formula wider than the line scrolls in
    // the box, with no bar: with the focus, its text scrolls as any field's.
    css`
      .formula-box {
        display: inline-grid;
        grid-template-columns: minmax(0, 1fr);
        align-items: center;
        justify-items: start;
        min-inline-size: min(calc(var(--astl-gap-chars) * 1ch + var(--astl-gap-edges)), var(--astl-gap-most));
        max-inline-size: var(--astl-gap-most);
        padding-inline: var(--astl-space-2);
        overflow: hidden;
        anchor-name: --astl-formula;
        cursor: text;
        vertical-align: middle;
      }
      .formula-box > * {
        grid-area: 1 / 1;
      }
      .formula-input {
        box-sizing: border-box;
        inline-size: 100%;
        min-inline-size: 2ch;
        max-inline-size: 100%;
        margin: 0;
        padding: 0;
        border: 0;
        background: transparent;
        color: inherit;
        font: inherit;
        line-height: 1.4;
        field-sizing: content;
      }
      .formula-input:focus-visible {
        outline: none;
      }
      .formula-box:has(.formula-input:focus-visible) {
        outline: var(--astl-focus-width) solid var(--astl-focus);
        outline-offset: calc(-1px - var(--astl-focus-width));
      }
      .formula-shown {
        max-inline-size: 100%;
        overflow-x: auto;
        scrollbar-width: none;
        pointer-events: none;
        white-space: nowrap;
      }
      .formula-box[data-drawn] .formula-input {
        color: transparent;
        caret-color: transparent;
      }
      .formula-box:not([data-drawn]) .formula-shown {
        visibility: hidden;
      }
      .formula-box[data-verdict] {
        border-color: var(--astl-verdict-color);
        border-style: var(--astl-verdict-border);
        background: var(--astl-verdict-soft);
      }
    `,
    SIZE_RULES,
    inlineStyles,
  ];

  /** A formula gap's field, once its module is loaded (it brings the notation's reader); null before. */
  #formula: FormulaField.FormulaField | null = null;
  #formulaLoading: Promise<void> | null = null;

  /** A fraction gap's boxes as typed. */
  #boxes: FractionBoxes = NO_FRACTION;
  /** The answer the fraction boxes last made or were given: a new value from outside (restored) refills them. */
  #fractionValue = '';

  /** `variant="boxes"`: the box at the caret, the one the next character goes into; never past the last box. */
  #caret = 0;
  /** A box was pressed: the focus that follows keeps the caret there. */
  #pressed = false;
  /** Boxes selected in the field (select all), as box indexes from and to; null when none are. */
  #selection: readonly [number, number] | null = null;
  /** An input method's composition under way: the boxes it started from, the field's text and selection then. */
  #composition: {
    readonly edit: BoxEdit;
    readonly text: string;
    readonly from: number;
    readonly to: number;
  } | null = null;
  /** The boxes as the composition so far would leave them, shown until it ends. */
  #preview: BoxEdit | null = null;
  #resize: ResizeObserver | null = null;
  /** The last fit's inputs (line, font size, verdict icon, boxes): an unchanged one changes nothing. */
  #fitted = '';
  /** Runs too long for a line even of the smallest boxes: they alone break between boxes. */
  #breaks: ReadonlySet<number> = new Set();
  /** How wide a line of each run that breaks (`#breaks`) may be, in pixels, so its lines share its boxes evenly. */
  #perLine: ReadonlyMap<number, number> = new Map();

  /** Whether this gap shows boxes. */
  get #boxed(): boolean {
    return this.stringAttribute('variant') === 'boxes';
  }

  /** A scratch field (`scratch`): the student's own working, never graded. */
  get #scratch(): boolean {
    return this.booleanAttribute('scratch');
  }

  /** A scratch field counts for nothing: neither answered nor to answer, so a page is done without it. */
  override units(): Units {
    return this.#scratch ? { answered: 0, total: 0 } : super.units();
  }

  /** The runs of boxes: the view's `boxes`, else `size` boxes in one run. */
  get #runs(): number[] {
    return parseRuns(this.stringAttribute('boxes')) ?? [this.numberAttribute('size') ?? DEFAULT_CHARS];
  }

  /** The boxes and caret now: the answer's, or the composition's while one is under way. */
  get #edit(): BoxEdit {
    if (this.#preview !== null) return this.#preview;
    const runs = this.#runs;
    return {
      cells: cellsOf(this.value, runs),
      caret: Math.max(0, Math.min(this.#caret, boxCount(runs) - 1)),
    };
  }

  get #input(): HTMLInputElement | null {
    return this.renderRoot.querySelector<HTMLInputElement>('.boxes-input');
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    this.#resize?.disconnect();
    this.#resize = null;
  }

  protected override updated(changed: PropertyValues): void {
    super.updated(changed);
    if (this.#resize === null && typeof ResizeObserver === 'function') {
      // A frame later: a fit changes the block's height, which a fit inside the observer's callback would report again.
      this.#resize = new ResizeObserver(() => requestAnimationFrame(() => this.#fit()));
      // With the block around one that is as wide as its content: that one may stay as wide while its line gets wider.
      for (let block = blockOf(this); block !== null; ) {
        this.#resize.observe(block);
        block = isFitted(getComputedStyle(block)) ? blockOf(block) : null;
      }
      // The field is a box wide: it follows the text size, which the block's width may not.
      const input = this.#input;
      if (input !== null) this.#resize.observe(input);
    }
    this.#fit();
    if (!this.#boxed) return;
    this.#shareRuns();
    this.#syncInput();
  }

  /** Fits the gap to its line. The block that gives it is looked up each time: a float is one only while at a side. */
  #fit(): void {
    const block = this.isConnected ? blockOf(this) : null;
    if (block === null) return;
    if (this.#boxed) this.#fitBoxes(block);
    else this.#fitField(block);
  }

  /**
   * The line `block` gives the gap: the width of its content. A block as wide as its content is as wide as this gap
   * makes it: its line is the widest it may get, which it is while `within`, a part of the gap, asks for a whole page. A
   * block with a width of its own stays as it is.
   */
  #lineOf(block: Element, within: HTMLElement): number {
    const style = getComputedStyle(block);
    if (isFitted(style)) within.style.setProperty('padding-inline-end', '100vw');
    const line =
      block.clientWidth -
      Number.parseFloat(style.paddingInlineStart) -
      Number.parseFloat(style.paddingInlineEnd);
    within.style.removeProperty('padding-inline-end');
    return line;
  }

  /**
   * The room the line keeps after the gap: its own end margin (a player's, for its "?"), with a pixel to spare: the
   * boxes took it, and nine boxes on a phone's line sent the "?" alone onto the next one. Or, where the field draws its
   * verdict at the end of its word (`wordEnd`: letters or a full stop after it), what the host puts right after that end
   * (a player's "?").
   */
  #endRoom(own: CSSStyleDeclaration): number {
    const margin = Number.parseFloat(own.marginInlineEnd) || 0;
    const next = this.wordEnd?.nextElementSibling;
    const after =
      next instanceof HTMLElement && !next.hidden
        ? next.getBoundingClientRect().width +
          (Number.parseFloat(getComputedStyle(next).marginInlineStart) || 0)
        : 0;
    return margin > 0 ? margin + 1 : after > 0 ? after + 1 : 0;
  }

  /**
   * A field of text or a formula has its size from the styles, up to its line. In a block as wide as its content (a
   * speech bubble, a label) that line is a share of a width the field itself makes: a browser counts it as nothing while
   * it works that width out, so the block was as wide as its words, and the field squeezed into what they left. There it
   * is told the line in pixels.
   */
  #fitField(block: Element): void {
    const field = this.renderRoot.querySelector<HTMLElement>('.field');
    if (field === null) return;
    if (!isFitted(getComputedStyle(block))) {
      field.style.removeProperty('--astl-gap-line');
      return;
    }
    // On a page not shown there is no line to measure: the observer tells when there is.
    const line = this.#lineOf(block, field);
    if (line > 0)
      field.style.setProperty('--astl-gap-line', `${line - this.#endRoom(getComputedStyle(this))}px`);
  }

  /** Gives each run that breaks the width of its share of boxes per line (through the CSSOM, which a strict CSP allows). */
  #shareRuns(): void {
    for (const run of this.renderRoot.querySelectorAll<HTMLElement>('.run')) {
      const most = this.#perLine.get(Number(run.dataset.run));
      if (most === undefined) run.style.removeProperty('--astl-gap-run');
      else run.style.setProperty('--astl-gap-run', `${most}px`);
    }
  }

  /**
   * Sizes the boxes to the line: as wide as BOX.width while they fit, narrower down to the smallest box, and past that
   * they break between boxes. The line is the content width of the nearest block; the text after the gap keeps room,
   * and so does what follows it on its last line (`#endRoom`). Where lines break between whole words only
   * (`--astl-inline-wrap: normal`: a table's cell, whose width comes from what it holds, so a fit to it would feed on
   * itself), the boxes are the smallest and keep together, as a word.
   */
  #fitBoxes(around: Element): void {
    const boxes = this.renderRoot.querySelector<HTMLElement>('.boxes');
    if (boxes === null) return;
    const own = getComputedStyle(this);
    const line = this.#lineOf(around, boxes);
    const end = this.#endRoom(own);
    const em = Number.parseFloat(own.fontSize);
    const runs = this.#runs;
    const count = boxCount(runs);
    const drawn = this.wordEnd?.shadowRoot ?? this.renderRoot;
    const icon = drawn.querySelector('.field > .astl-verdict')?.getBoundingClientRect().width ?? 0;
    const room =
      line -
      icon -
      BOX.tail * em -
      end -
      (count - 1) * BOX.gap * em -
      (runs.length - 1) * (BOX.run - BOX.gap) * em;
    const whole = own.getPropertyValue('--astl-inline-wrap').trim() === 'normal';
    const key = [line, end, em, icon, whole, runs.join(' ')].join(',');
    if (key === this.#fitted && boxes.dataset.fit === key) return;
    this.#fitted = key;
    boxes.dataset.fit = key;
    const smallest = Math.max(MIN_BOX_PX, 1.1 * em);
    const width = whole ? smallest : Math.min(BOX.width * em, room / count);
    const keep = whole || width >= smallest;
    boxes.toggleAttribute('data-keep', keep);
    // At a small font (a carry's row) a box of its own size would be under the smallest a finger hits: it keeps that.
    if (width >= BOX.width * em && BOX.width * em >= MIN_BOX_PX) boxes.style.removeProperty('--astl-gap-box');
    else boxes.style.setProperty('--astl-gap-box', `${Math.max(width, smallest)}px`);
    // Too long for a line, the boxes break between runs; a run too long for a line alone breaks between its boxes.
    const last = runs.length - 1;
    const breaks = new Set(
      keep
        ? []
        : runs
            .map((n, k) => [
              k,
              n * smallest + (n - 1) * BOX.gap * em + (k === last ? icon + BOX.tail * em + end : 0),
            ])
            .filter(([, needs]) => (needs ?? 0) > line)
            .map(([k]) => k ?? 0),
    );
    // A run that breaks shares its boxes evenly between the fewest lines that hold them (six and five, never ten and
    // one): its boxes are the smallest then, and a line takes `per` of them with their gaps, and a pixel to spare. The
    // last run's lines leave its last line the "?"'s room, where there is one.
    const step = smallest + BOX.gap * em;
    const fits = (k: number) =>
      Math.max(
        1,
        Math.floor((line - (k === last && end > 0 ? icon + BOX.tail * em + end : 0) + BOX.gap * em) / step),
      );
    this.#perLine = new Map(
      [...breaks].map((k) => {
        const n = runs[k] ?? 0;
        const per = Math.ceil(n / Math.ceil(n / fits(k)));
        return [k, Math.ceil(per * step) + 1];
      }),
    );
    this.#shareRuns();
    // A first run that breaks anyway starts a line of its own, rather than leave a box or two at the end of one.
    boxes.toggleAttribute('data-lead', breaks.has(0));
    if ([...breaks].join() !== [...this.#breaks].join()) {
      this.#breaks = breaks;
      this.requestUpdate();
    }
  }

  /** Puts the boxes' text and caret into the field screen readers use; never during a composition. */
  #syncInput(): void {
    const input = this.#input;
    if (input === null || this.#composition !== null) return;
    const runs = this.#runs;
    const edit = this.#edit;
    const value = fieldText(edit.cells, runs);
    if (input.value !== value) input.value = value;
    if (
      this.renderRoot instanceof ShadowRoot &&
      this.renderRoot.activeElement === input &&
      this.#selection === null
    ) {
      const at = offsetOf(edit.caret, runs);
      input.setSelectionRange(at, at);
    }
  }

  /** Applies an edit: the caret moves, the answer is reported, the selection goes. */
  #apply(edit: BoxEdit): void {
    this.#caret = edit.caret;
    this.#selection = null;
    this.updateValue(answerOf(edit.cells, this.#runs));
    this.requestUpdate();
  }

  /** The boxes the field's selection covers, when it covers any. */
  #selected(input: HTMLInputElement): readonly [number, number] | null {
    const runs = this.#runs;
    const from = indexAt(input.selectionStart ?? 0, runs);
    const to = indexAt(input.selectionEnd ?? 0, runs);
    return to > from ? [from, to] : null;
  }

  #onBeforeInput = (event: InputEvent): void => {
    if (event.isComposing || event.inputType === 'insertCompositionText') return;
    event.preventDefault();
    if (this.disabled) return;
    const input = event.target as HTMLInputElement;
    const runs = this.#runs;
    const range = this.#selected(input);
    let edit = this.#edit;
    if (INSERTS.has(event.inputType)) {
      if (range !== null) edit = clear(edit, range[0], range[1]);
      const data = event.data ?? event.dataTransfer?.getData('text/plain') ?? '';
      edit = typeInto(edit, data, runs, this.#number, decimalOf(this.contentLang));
    } else if (event.inputType.startsWith('delete')) {
      if (range !== null) edit = clear(edit, range[0], range[1]);
      else if (event.inputType.endsWith('Backward')) edit = backspace(edit);
      else if (event.inputType.endsWith('Forward')) edit = deleteForward(edit);
    } else return;
    this.#apply(edit);
  };

  get #number(): boolean {
    return this.stringAttribute('type') === 'number';
  }

  #onKeyDown = (event: KeyboardEvent): void => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey || event.isComposing) return;
    const edit = this.#edit;
    const back = getComputedStyle(this).direction === 'rtl' ? 'ArrowRight' : 'ArrowLeft';
    const ahead = back === 'ArrowLeft' ? 'ArrowRight' : 'ArrowLeft';
    const caret =
      event.key === back
        ? edit.caret - 1
        : event.key === ahead
          ? edit.caret + 1
          : event.key === 'Home' || event.key === 'ArrowUp'
            ? 0
            : event.key === 'End' || event.key === 'ArrowDown'
              ? endOf(edit.cells)
              : null;
    if (caret === null) return;
    event.preventDefault();
    this.#caret = Math.max(0, Math.min(caret, boxCount(this.#runs) - 1));
    this.#selection = null;
    this.requestUpdate();
  };

  /** A box pressed: the caret goes to it before the field takes the focus (which keeps it there). */
  #onPointerDown = (event: PointerEvent): void => {
    const box = (event.target as Element).closest<HTMLElement>('.box');
    if (this.disabled || box === null) return;
    this.#caret = Number(box.dataset.index);
    this.#pressed = true;
    this.#selection = null;
    this.requestUpdate();
  };

  #onClick = (): void => {
    if (!this.disabled) this.#input?.focus();
  };

  /** Focus from the keyboard: the caret on the box after the last that holds a character (on the last box when all do). */
  #onFocus = (): void => {
    if (!this.#pressed) this.#caret = endOf(this.#edit.cells);
    this.#pressed = false;
    this.#selection = null;
    this.requestUpdate();
  };

  /** Select all (or a selection screen readers make): its boxes show it until the next edit. */
  #onSelect = (event: Event): void => {
    this.#selection = this.#selected(event.target as HTMLInputElement);
    this.requestUpdate();
  };

  #onCompositionStart = (event: CompositionEvent): void => {
    const input = event.target as HTMLInputElement;
    const range = this.#selected(input);
    const edit = range === null ? this.#edit : clear(this.#edit, range[0], range[1]);
    this.#composition = {
      edit,
      text: input.value,
      from: input.selectionStart ?? 0,
      to: input.selectionEnd ?? 0,
    };
  };

  /** While a composition runs, the boxes show what it has typed so far; the field is left alone until it ends. */
  #onInput = (event: Event): void => {
    const composition = this.#composition;
    if (composition === null) return;
    const now = (event.target as HTMLInputElement).value;
    const before = composition.text.slice(0, composition.from);
    const after = composition.text.slice(composition.to);
    const typed =
      now.startsWith(before) && now.endsWith(after) && now.length >= before.length + after.length
        ? now.slice(before.length, now.length - after.length)
        : '';
    this.#preview = typeInto(composition.edit, typed, this.#runs, this.#number, decimalOf(this.contentLang));
    this.requestUpdate();
  };

  #onCompositionEnd = (): void => {
    const edit = this.#preview ?? this.#composition?.edit ?? this.#edit;
    this.#composition = null;
    this.#preview = null;
    this.#apply(edit);
  };

  /**
   * A worked example: its answer written in, by hand, read-only and never a stop of the keyboard; screen readers read
   * "Example: <answer>". In boxes, one letter in each box, as the student will write them.
   */
  #renderExample(example: string): TemplateResult {
    const ui = this.uiLanguage;
    const said = html`<span class="astl-vh" lang=${ui.lang} dir=${ui.dir}
      >${this.t('example.label', { answer: example })}</span
    >`;
    if (!this.#boxed) {
      return html`<span class="gap" part="gap"
          >${said}<span class="example" part="example" aria-hidden="true">${example}</span></span
        >${WORD_JOINER}`;
    }
    const runs = this.#runs;
    const cells = cellsOf(example, runs);
    const starts = runStarts(runs);
    const run = (k: number) => {
      const from = starts[k] ?? 0;
      const n = runs[k] ?? 0;
      return html`<span class="run" data-run=${k} ?data-break=${this.#breaks.has(k)}
        >${cells
          .slice(from, from + n)
          .map(
            (cell, i) =>
              html`<span class="box" part="box" data-example ?data-run-end=${i === n - 1}>${cell}</span>`,
          )}</span
      >`;
    };
    return html`<span class="gap" part="gap"
        >${said}<span class="boxes" part="boxes example" aria-hidden="true">${runs.map((_, k) => run(k))}</span></span
      >${WORD_JOINER}`;
  }

  /** The boxes, the field screen readers use, the verdict and the solution: `variant="boxes"`. */
  #renderBoxes(label: string, solution: string | null, describedBy: string): TemplateResult {
    const verdict = this.verdict ?? undefined;
    const runs = this.#runs;
    const edit = this.#edit;
    const count = boxCount(runs);
    const starts = runStarts(runs);
    const ends = new Set([...starts.slice(1).map((start) => start - 1), count - 1]);
    const [from, to] = this.#selection ?? [0, 0];
    const ui = this.uiLanguage;
    const described = ['boxes', describedBy].filter((id) => id !== '').join(' ');
    const box = (cell: string, i: number) =>
      html`<span
        class="box"
        part="box"
        aria-hidden="true"
        data-index=${i}
        data-verdict=${ifDefined(verdict)}
        ?data-run-end=${ends.has(i)}
        ?data-selected=${i >= from && i < to}
        >${cell}</span
      >`;
    const caret = Math.max(0, Math.min(edit.caret, count - 1));
    // The run the caret is in holds the field; the others are runs of boxes alone.
    const here = starts.findLastIndex((start) => start <= caret);
    const boxesOf = (start: number, end: number) =>
      edit.cells.slice(start, end).map((cell, k) => box(cell, start + k));
    const run = (k: number) =>
      html`<span class="run" data-run=${k} ?data-break=${this.#breaks.has(k)}
        >${boxesOf(starts[k] ?? 0, (starts[k] ?? 0) + (runs[k] ?? 0))}</span
      >`;
    const before = runs.slice(0, here).map((_, k) => run(k));
    const after = runs.slice(here + 1).map((_, k) => run(here + 1 + k));
    const hereStart = starts[here] ?? 0;
    const hereEnd = hereStart + (runs[here] ?? 0);
    const current = box(edit.cells[caret] ?? '', caret);
    const [inField, afterField] = this.#after(solution);
    return html`<span class="gap" part="gap"
        ><span class=${verdict === undefined ? 'field has-boxes' : 'field has-boxes verdict'}
          ><span class="boxes" part="boxes" @pointerdown=${this.#onPointerDown} @click=${this.#onClick}
            >${before}<span class="run" data-run=${here} ?data-break=${this.#breaks.has(here)}
              >${boxesOf(hereStart, caret)}<span class="at"
                ><input
                part="input"
                class="boxes-input"
                type="text"
                inputmode=${this.#number ? 'decimal' : 'text'}
                lang=${ifDefined(this.contentLang || undefined)}
                spellcheck="false"
                autocomplete="off"
                autocapitalize="off"
                autocorrect="off"
                ?readonly=${this.disabled}
                aria-label=${label}
                aria-invalid=${verdict === 'incorrect' ? 'true' : nothing}
                aria-describedby=${described}
                @beforeinput=${this.#onBeforeInput}
                @keydown=${this.#onKeyDown}
                @focus=${this.#onFocus}
                @select=${this.#onSelect}
                @compositionstart=${this.#onCompositionStart}
                @input=${this.#onInput}
                @compositionend=${this.#onCompositionEnd}
              />${current}</span
              >${boxesOf(Math.min(caret + 1, hereEnd), hereEnd)}</span
            >${after}</span
          ><span class="astl-vh" id="boxes" lang=${ui.lang} dir=${ui.dir}
            >${this.t('ui.boxes', { runs: runs.join(' + ') })}</span
          >${inField}</span
        >${afterField}</span
      >${WORD_JOINER}`;
  }

  /** Its verdict and solution after its control: here, or at the end of its word (`afterControl`). */
  #after(
    solution: string | null,
  ): readonly [TemplateResult | typeof nothing, TemplateResult | typeof nothing] {
    const ui = this.uiLanguage;
    return this.afterControl(
      this.renderVerdict(this.verdict, { hiddenWord: true, id: 'verdict' }),
      solution === null
        ? nothing
        : html`<span class="solution" part="solution" id="solution"
            >${verdictIcon('correct')}<span class="astl-vh" lang=${ui.lang} dir=${ui.dir}
              >${this.t('ui.solution', { answer: solution })}</span
            ><span aria-hidden="true">${solution}</span></span
          >`,
    );
  }

  /** What the gap takes: text, number, fraction, math or chemistry. */
  get #type(): string {
    return this.stringAttribute('type') ?? 'text';
  }

  /** The notation of a formula gap; null for the other types. */
  get #notation(): 'maths' | 'chemistry' | null {
    const type = this.#type;
    return type === 'math' ? 'maths' : type === 'chemistry' ? 'chemistry' : null;
  }

  /** Whether the content language writes a decimal comma (3,5): the number boxes' rule, read from Intl. */
  get #decimalComma(): boolean {
    return decimalOf(this.contentLang) === ',';
  }

  /** Loads the formula field's module once and makes the field; the gap renders as a text gap until then. */
  #loadField(notation: 'maths' | 'chemistry'): void {
    if (this.#formulaLoading !== null) return;
    this.#formulaLoading = import('@astl/player/formula-field').then(
      async (field) => {
        const root = this.renderRoot;
        if (root instanceof ShadowRoot) {
          const sheets = field.formulaFieldStyles
            .map((sheet) => sheet.styleSheet)
            .filter((s) => s !== undefined);
          root.adoptedStyleSheets = [...root.adoptedStyleSheets, ...sheets];
        }
        const gap = this;
        this.#formula = new field.FormulaField(
          {
            renderRoot: this.renderRoot,
            addController: (controller) => this.addController(controller),
            requestUpdate: () => this.requestUpdate(),
            report: (value) => this.updateValue(value),
            t: (key, params) => this.t(key, params),
            get ui() {
              return gap.uiLanguage;
            },
          },
          notation,
          this.#decimalComma,
        );
        this.requestUpdate();
        const plain = root instanceof ShadowRoot ? root.activeElement : null;
        if (plain instanceof HTMLInputElement) await this.#goOn(plain, this.#formula);
      },
      () => {
        // A chunk that failed (offline, a new deployment) may load on the next update.
        this.#formulaLoading = null;
      },
    );
  }

  /** The student types in the plain field: the formula field goes on with the text as typed, the focus and caret. */
  async #goOn(plain: HTMLInputElement, formula: FormulaField.FormulaField): Promise<void> {
    const { value, selectionStart, selectionEnd } = plain;
    formula.setText(value);
    this.updateValue(value.trim() === '' ? '' : formula.read(value).latex);
    await super.getUpdateComplete();
    const input = this.renderRoot.querySelector<HTMLInputElement>('.formula-input');
    input?.focus();
    input?.setSelectionRange(selectionStart, selectionEnd);
  }

  protected override async getUpdateComplete(): Promise<boolean> {
    const done = await super.getUpdateComplete();
    if (this.#formulaLoading === null) return done;
    await this.#formulaLoading;
    return super.getUpdateComplete();
  }

  protected override willUpdate(changed: PropertyValues): void {
    super.willUpdate(changed);
    const notation = this.#notation;
    if (notation !== null) {
      this.#loadField(notation);
      // A restored answer (LaTeX) is shown as students type it.
      this.#formula?.restore(this.value);
    }
    if (this.#type === 'fraction' && this.value !== this.#fractionValue) {
      // A restored answer: its parts into the boxes. Without a whole box, a whole number is the numerator.
      const boxes = splitFraction(this.value);
      this.#boxes =
        this.booleanAttribute('mixed') || boxes.numerator !== '' || boxes.denominator !== ''
          ? boxes
          : { ...NO_FRACTION, numerator: boxes.whole };
      this.#fractionValue = this.value;
    }
  }

  /** A fraction gap's box typed into: its text cleaned (digits, a minus first), the answer made of all three. */
  #onFractionInput = (event: Event): void => {
    const input = event.target as HTMLInputElement;
    const part = input.dataset.part as keyof FractionBoxes;
    const first = part === 'whole' || (part === 'numerator' && !this.booleanAttribute('mixed'));
    const clean = cleanBox(input.value, first);
    if (clean !== input.value) input.value = clean;
    this.#boxes = { ...this.#boxes, [part]: clean };
    this.#fractionValue = joinFraction(this.#boxes);
    this.updateValue(this.#fractionValue);
  };

  /**
   * Keys between a fraction's boxes, as on paper: `/` from the numerator and the down arrow go to the denominator,
   * the up arrow back, a space from the whole part to the numerator. Tab moves through them too.
   */
  #onFractionKey = (event: KeyboardEvent): void => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.isComposing) return;
    const part = (event.target as HTMLElement).dataset.part;
    const next =
      part === 'numerator' && (event.key === '/' || event.key === 'ArrowDown')
        ? 'denominator'
        : part === 'denominator' && event.key === 'ArrowUp'
          ? 'numerator'
          : part === 'whole' && event.key === ' '
            ? 'numerator'
            : null;
    if (next === null) return;
    event.preventDefault();
    this.renderRoot.querySelector<HTMLInputElement>(`input[data-part="${next}"]`)?.focus();
  };

  /** One box of a fraction gap: whole part, numerator or denominator. */
  #fractionBox(part: keyof FractionBoxes, label: string, describedBy: string): TemplateResult {
    const verdict = this.verdict ?? undefined;
    return html`<input
      part=${`input ${part}`}
      class=${part === 'whole' ? 'control whole' : 'control'}
      data-part=${part}
      data-verdict=${ifDefined(verdict)}
      type="text"
      inputmode="numeric"
      maxlength="20"
      lang=${ifDefined(this.contentLang || undefined)}
      spellcheck="false"
      autocomplete="off"
      ?readonly=${this.disabled}
      aria-label=${label}
      aria-invalid=${verdict === 'incorrect' ? 'true' : nothing}
      aria-describedby=${ifDefined(describedBy || undefined)}
      .value=${live(this.#boxes[part])}
      @input=${this.#onFractionInput}
      @keydown=${this.#onFractionKey}
    />`;
  }

  /** A fraction drawn as on paper: the numerator over a bar over the denominator, a whole part before them. */
  #drawFraction(value: string): TemplateResult {
    const { whole, numerator, denominator } = splitFraction(value);
    const stacked =
      numerator === '' && denominator === ''
        ? nothing
        : html`<span class="frac"
            ><span>${numerator}</span><span class="frac-bar"></span><span>${denominator}</span></span
          >`;
    return html`${whole === '' ? nothing : html`<span class="mixed-whole">${whole}</span>`}${stacked}`;
  }

  /** A fraction gap: its boxes in one group named for the gap, its verdict and solution as any gap's. */
  #renderFraction(solution: string | null, describedBy: string): TemplateResult {
    const verdict = this.verdict;
    const { number } = this.context;
    const label = number > 0 ? this.t('ui.fraction', { n: number }) : this.t('ui.fractionPlain');
    const ui = this.uiLanguage;
    const [inField, afterField] = this.afterControl(
      this.renderVerdict(verdict, { hiddenWord: true, id: 'verdict' }),
      solution === null
        ? nothing
        : html`<span class="solution" part="solution" id="solution"
            >${verdictIcon('correct')}<span class="astl-vh" lang=${ui.lang} dir=${ui.dir}
              >${this.t('ui.solution', { answer: solution })}</span
            ><span aria-hidden="true">${this.#drawFraction(solution)}</span></span
          >`,
    );
    const whole = this.booleanAttribute('mixed')
      ? this.#fractionBox('whole', this.t('ui.whole'), describedBy)
      : nothing;
    return html`<span class="gap" part="gap"
        ><span
          class=${verdict === null ? 'field fraction-field' : 'field fraction-field verdict'}
          role="group"
          aria-label=${label}
          >${whole}<span class="fraction" part="fraction"
            >${this.#fractionBox('numerator', this.t('ui.numerator'), describedBy)}<span
              class="bar"
              part="bar"
            ></span
            >${this.#fractionBox('denominator', this.t('ui.denominator'), describedBy)}</span
          >${inField}</span
        >${afterField}</span
      >${WORD_JOINER}`;
  }

  /** A worked example of a fraction gap: the fraction written in by hand, read as "Example: 3/8". */
  #renderFractionExample(example: string): TemplateResult {
    const ui = this.uiLanguage;
    return html`<span class="gap" part="gap"
        ><span class="astl-vh" lang=${ui.lang} dir=${ui.dir}>${this.t('example.label', { answer: example })}</span
        ><span class="example" part="example" aria-hidden="true">${this.#drawFraction(example)}</span></span
      >${WORD_JOINER}`;
  }

  /** A formula gap: the field (its module draws it), with this gap's verdict and solution after it. */
  #renderFormula(field: FormulaField.FormulaField, solution: string | null): TemplateResult {
    if (this.example !== null) return html`${field.renderExample(this.example)}${WORD_JOINER}`;
    const verdict = this.verdict;
    const { number } = this.context;
    const kind = this.#notation === 'chemistry' ? 'chemistry' : 'formula';
    const [inField, afterField] = this.afterControl(
      this.renderVerdict(verdict, { hiddenWord: true, id: 'verdict' }),
      solution === null ? nothing : field.renderSolution(solution),
    );
    return html`${field.render({
      label: number > 0 ? this.t(`ui.${kind}`, { n: number }) : this.t(`ui.${kind}Plain`),
      verdict,
      disabled: this.disabled,
      size: this.numberAttribute('size') ?? DEFAULT_CHARS,
      lang: this.contentLang,
      describedBy: [verdict === null ? '' : 'verdict', solution === null ? '' : 'solution'],
      inField,
      afterField,
    })}${WORD_JOINER}`;
  }

  protected override render(): TemplateResult {
    const verdict = this.verdict;
    // A correct answer needs no correction: the solution shows for wrong and empty slots only.
    const solution = verdict === 'correct' ? null : this.solutionValue;
    const { number } = this.context;
    const label = this.#scratch
      ? this.t('ui.scratch')
      : number > 0
        ? this.t('ui.label', { n: number })
        : this.t('ui.labelPlain');
    const describedBy = [verdict === null ? '' : 'verdict', solution === null ? '' : 'solution']
      .filter((id) => id !== '')
      .join(' ');
    if (this.#type === 'fraction') {
      if (this.example !== null) return this.#renderFractionExample(this.example);
      return this.#renderFraction(solution, describedBy);
    }
    if (this.#formula !== null) return this.#renderFormula(this.#formula, solution);
    if (this.example !== null) return this.#renderExample(this.example);
    if (this.#boxed) return this.#renderBoxes(label, solution, describedBy);
    // What both controls carry (no attribute for an empty value).
    const common = { lang: this.contentLang || undefined, describedBy: describedBy || undefined };
    const chars = this.numberAttribute('size') ?? DEFAULT_CHARS;
    const control = this.disabled
      ? html`<textarea
          part="input"
          class="control"
          data-verdict=${ifDefined(verdict ?? undefined)}
          rows="1"
          cols=${chars}
          maxlength=${MAX_LENGTH}
          lang=${ifDefined(common.lang)}
          spellcheck="false"
          readonly
          aria-label=${label}
          aria-invalid=${verdict === 'incorrect' ? 'true' : nothing}
          aria-describedby=${ifDefined(common.describedBy)}
          .value=${live(this.value)}
        ></textarea>`
      : html`<input
          part="input"
          class="control"
          data-verdict=${ifDefined(verdict ?? undefined)}
          type="text"
          inputmode=${ifDefined(this.stringAttribute('type') === 'number' ? 'decimal' : undefined)}
          size=${chars}
          maxlength=${MAX_LENGTH}
          lang=${ifDefined(common.lang)}
          spellcheck="false"
          autocomplete="off"
          autocapitalize="off"
          autocorrect="off"
          aria-label=${label}
          aria-invalid=${verdict === 'incorrect' ? 'true' : nothing}
          aria-describedby=${ifDefined(common.describedBy)}
          .value=${live(this.value)}
          @input=${(event: Event) => this.updateValue((event.target as HTMLInputElement).value)}
        />`;
    const [inField, afterField] = this.#after(solution);
    return html`<span class="gap" part="gap"
        ><span class=${verdict === null ? 'field' : 'field verdict'}>${control}${inField}</span
        >${afterField}</span
      >${WORD_JOINER}`;
  }
}

export const gapElement: ElementRegistration = {
  manifest: gapManifest,
  element: GapElement,
  messages: gapUiMessages,
};
