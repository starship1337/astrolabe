import {
  type Answers,
  type ComponentManifest,
  FLAG_SELECTED,
  type MessageCatalog,
  type Units,
} from '@astl/core';
import { AstlElement, type ElementRegistration, verdictIcon } from '@astl/player';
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
import { repeat } from 'lit/directives/repeat.js';
import { blockStyles } from '../block-styles.js';
import { optionStyles } from '../option-styles.js';
import { rems, WidthWatch } from '../width-watch.js';
import { choiceManifest } from './manifest.js';
import { choiceUiMessages } from './ui-messages.js';

/** The alt texts of an element's pictures. */
const pictureName = (el: Element): string =>
  [...el.querySelectorAll('img')]
    .map((img) => img.alt)
    .join(' ')
    .trim();

/** The variants that letter their options (A, B, C...), as printed tests do. */
const LETTERED: ReadonlySet<string> = new Set(['row', 'grid']);

/** The letter of the option at `index` in rendered order: A to L (at most 12 options). */
const letterOf = (index: number): string => String.fromCharCode(65 + index);

/**
 * `<astl-choice>`: native radios (single) or checkboxes (`multiple`) in one shadow root, so the browser provides
 * the keyboard behaviour. The light-DOM `<astl-prompt>` and `<astl-option>` children are slotted manually and
 * never moved or changed. Variants (`list`, `cards`, `row`, `grid`) change the layout only, in CSS; `row` and `grid`
 * show a letter before each option in place of the painted control, and the letter is part of the option's name.
 * Slots: single = the element id (answer: the picked option id); multiple = one flag per option id (`'true'`). An
 * opinion (`opinion`) keeps the same answers in open slots: no verdict ever reaches it.
 */
export class ChoiceElement extends AstlElement {
  static override manifest: ComponentManifest = choiceManifest;
  static override messages: readonly MessageCatalog[] = choiceUiMessages;
  static override shadowRootOptions: ShadowRootInit = {
    ...LitElement.shadowRootOptions,
    delegatesFocus: true,
    slotAssignment: 'manual',
  };

  static override properties: PropertyDeclarations = {
    selected: { state: true },
    wide: { state: true },
  };

  // Notes on the rules are JS comments between css parts: inside a css literal they would ship to every student.
  static override styles: CSSResultGroup = [
    // The indent is where the option text starts (label padding, control, gap): the solution mark lines up with it.
    css`
      :host {
        --astl-choice-indent: calc(2 * var(--astl-space-3) + 1.25rem);
      }
      .options {
        display: flex;
        flex-direction: column;
        gap: var(--astl-space-2);
      }
    `,
    // Row 1: the label (control + text) and the option's verdict icon, on the first line of the text. Row 2: the
    // solution line (block-styles.ts), under the text; a lettered option shows its solution as a tick in the verdict's
    // place instead (`mark-end`), so the option keeps its height. Nothing wraps against the border.
    css`
      .option {
        position: relative;
        box-sizing: border-box;
        display: grid;
        grid-template-columns: minmax(0, 1fr) auto;
        grid-template-areas: 'label verdict' 'mark mark';
        align-items: start;
        column-gap: var(--astl-space-2);
        padding-inline-end: var(--astl-space-3);
        border: var(--astl-outline-width) solid var(--astl-outline);
        border-radius: var(--astl-radius-m);
        background: var(--astl-surface);
        overflow: clip;
      }
    `,
    // Cards: the same options as a grid of cards, as many columns as fit, equal heights per row. Same controls,
    // keyboard and verdict cues as the list. Tall tiles only where two or more fit side by side: in one column (a
    // phone) they keep the list's height, so a question does not grow to several screens. A picture takes a line of
    // its own, above the label written after it (the player's --astl-picture-display).
    css`
      :host([variant='cards']) .options {
        container-type: inline-size;
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(min(100%, 13rem), 1fr));
        gap: var(--astl-space-3);
      }
      :host([variant='cards']) ::slotted(astl-option) {
        --astl-picture-display: block;
      }
      :host([variant='cards']) .option {
        grid-template-rows: 1fr auto;
        border-radius: var(--astl-radius-l);
      }
      :host([variant='cards']) label {
        align-self: stretch;
        padding-block: var(--astl-space-3);
      }
      :host([variant='cards']) .option > .astl-verdict {
        margin-block-start: var(--astl-space-3);
      }
      @container (inline-size >= 26.75rem) {
        :host([variant='cards']) label {
          min-block-size: calc(2 * var(--astl-target-min));
        }
      }
    `,
    // Row and grid, as printed tests: a row is as wide as its options and wraps between them; a grid is two equal
    // columns read down (A and B on the left, C and D on the right: as many rows as half the options, `data-rows`), in
    // a block 30rem wide or more (`data-wide`, measured), else one column. Pictures as in cards: a line of their own.
    css`
      :host([variant='row']) .options {
        flex-flow: row wrap;
        gap: var(--astl-space-3);
      }
      :host([variant='row']) .option {
        flex: 0 1 auto;
        max-inline-size: 100%;
      }
      :host([variant='grid']) .options[data-wide] {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        grid-auto-flow: column;
        column-gap: var(--astl-space-3);
      }
      .options[data-wide][data-rows='2'] {
        grid-template-rows: repeat(2, auto);
      }
      .options[data-wide][data-rows='3'] {
        grid-template-rows: repeat(3, auto);
      }
      .options[data-wide][data-rows='4'] {
        grid-template-rows: repeat(4, auto);
      }
      .options[data-wide][data-rows='5'] {
        grid-template-rows: repeat(5, auto);
      }
      .options[data-wide][data-rows='6'] {
        grid-template-rows: repeat(6, auto);
      }
      :host([variant='row']),
      :host([variant='grid']) {
        --astl-choice-indent: calc(2 * var(--astl-space-3) + 1.6em);
      }
      :host([variant='row']) ::slotted(astl-option),
      :host([variant='grid']) ::slotted(astl-option) {
        --astl-picture-display: block;
      }
    `,
    // The letter takes the painted control's place (the native one stays, visually hidden, for the keyboard): round
    // for one answer and square for several, as radios and checkboxes; filled in the selected colour when picked, kept
    // in forced colours, which drop fills. Sized in em from one expression, so larger text keeps it round, and set on
    // the first line of the option's text like the control.
    css`
      .letter {
        flex: none;
        display: inline-grid;
        place-items: center;
        box-sizing: border-box;
        inline-size: 1.6em;
        block-size: 1.6em;
        margin-block-start: calc((1lh - 1.6em) / 2);
        border: var(--astl-outline-width) solid var(--astl-outline);
        border-radius: 50%;
        background: var(--astl-surface);
        font-weight: 700;
      }
      :host([multiple]) .letter {
        border-radius: min(var(--astl-radius-s), 0.375rem);
      }
      input:checked + .letter {
        border-color: var(--astl-selected);
        background: var(--astl-selected);
        color: var(--astl-on-accent);
      }
      @media (forced-colors: active) {
        input:checked + .letter {
          forced-color-adjust: none;
        }
      }
    `,
    // Selected: the fill and the bar of optionStyles; in hc also bold text (selected-weight).
    css`
      .option[data-selected] .text {
        font-weight: var(--astl-selected-weight);
      }
      label {
        grid-area: label;
        box-sizing: border-box;
        display: flex;
        align-items: flex-start;
        gap: var(--astl-space-3);
        min-block-size: var(--astl-target-min);
        padding-block: var(--astl-space-2);
        padding-inline-start: var(--astl-space-3);
        cursor: pointer;
      }
    `,
    // The painted controls of optionStyles, centred on the first line of the option text, not on the whole text, and
    // checkboxes. Their radius is capped: however round a theme or template makes corners, a checkbox never turns into
    // a radio's circle.
    css`
      .option input {
        margin-block-start: calc((1lh - 1.25rem) / 2);
      }
      input[type='checkbox'] {
        border-radius: min(var(--astl-radius-s), 0.375rem);
      }
      input[type='checkbox']:checked::before {
        content: '';
        inline-size: 0.8rem;
        block-size: 0.8rem;
        background: currentColor;
        clip-path: polygon(12% 50%, 0 63%, 38% 100%, 100% 22%, 86% 9%, 38% 72%);
      }
      input:disabled,
      input:disabled + .text {
        cursor: default;
      }
      .text {
        flex: 1;
        min-inline-size: 0;
      }
      .option > .astl-verdict {
        grid-area: verdict;
        block-size: 1lh;
        margin-block-start: var(--astl-space-2);
      }
      .mark-row {
        grid-area: mark;
        padding-block-end: var(--astl-space-2);
        padding-inline-start: var(--astl-choice-indent);
      }
      .mark-end {
        grid-area: verdict;
        align-self: center;
        display: inline-flex;
      }
      .mark-end > .astl-verdict-icon {
        margin-inline-end: 0;
      }
      .group-verdict {
        margin-block: var(--astl-space-3) 0;
      }
    `,
    optionStyles,
    blockStyles,
  ];

  /** Picked option ids. */
  declare protected selected: ReadonlySet<string>;
  /**
   * A grid's block is 30rem wide or more: two columns. Measured, not queried: as a size container the element took no
   * width in a float or in any other box sized by its content.
   */
  declare protected wide: boolean;
  readonly #width = new WidthWatch((width) => {
    this.wide = rems(width) >= 30;
  });

  constructor() {
    super();
    this.selected = new Set();
    this.wide = false;
  }

  override connectedCallback(): void {
    super.connectedCallback();
    if (this.hasUpdated) this.#watch();
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    this.#width.stop();
  }

  protected override updated(): void {
    this.#watch();
  }

  /** Only a grid follows its width. */
  #watch(): void {
    this.#width.watch(this.variant === 'grid' ? this.renderRoot.querySelector('.astl-width-mark') : null);
  }

  get multiple(): boolean {
    return this.booleanAttribute('multiple');
  }

  /** The variant written (the layout only); a value the manifest does not know reads as the default, `list`. */
  get variant(): string {
    const variant = this.stringAttribute('variant') ?? 'list';
    return choiceManifest.variants?.values.includes(variant) === true ? variant : 'list';
  }

  /** `<astl-option>` children in rendered order: view order, or per attempt with `shuffle` and a seed. */
  get options(): readonly HTMLElement[] {
    const options = this.childElements('astl-option');
    return this.booleanAttribute('shuffle') ? this.shuffled(options) : options;
  }

  get slotIds(): readonly string[] {
    if (this.id === '') return [];
    return this.multiple ? this.options.map((option) => option.id) : [this.id];
  }

  getAnswers(): Answers {
    if (this.id === '') return {};
    if (this.multiple) return Object.fromEntries([...this.selected].map((id) => [id, FLAG_SELECTED]));
    const [picked] = this.selected;
    return picked === undefined ? {} : { [this.id]: picked };
  }

  setAnswers(answers: Answers): void {
    const known = new Set(this.options.map((option) => option.id));
    const next = new Set(this.selected);
    if (this.multiple) {
      for (const [id, value] of Object.entries(answers)) {
        if (!known.has(id)) continue;
        if (value === FLAG_SELECTED) next.add(id);
        else next.delete(id);
      }
    } else {
      const value = answers[this.id];
      if (value === undefined) return;
      next.clear();
      if (known.has(value)) next.add(value);
    }
    this.selected = next;
  }

  units(): Units {
    return { answered: this.selected.size > 0 ? 1 : 0, total: 1 };
  }

  protected override render(): TemplateResult {
    const multiple = this.multiple;
    const ui = this.uiLanguage;
    const options = this.options;
    const variant = this.variant;
    const lettered = LETTERED.has(variant);
    const hint = this.booleanAttribute('opinion')
      ? multiple
        ? 'ui.opinionMultiple'
        : 'ui.opinion'
      : multiple
        ? 'ui.multiple'
        : 'ui.single';
    const grid = variant === 'grid';
    return html`<div class="astl-width-mark"></div><fieldset part="choice">
      <legend part="prompt">
        <slot data-tag="astl-prompt"></slot>
        <span class="hint" lang=${ui.lang}><bdi>${this.t(hint)}</bdi></span>
      </legend>
      <div
        class="options"
        ?data-wide=${grid && this.wide}
        data-rows=${ifDefined(grid ? String(Math.ceil(options.length / 2)) : undefined)}
      >
        ${repeat(
          options,
          (option) => option.id,
          (option, index) => this.#renderOption(option, index, multiple, lettered),
        )}
      </div>
      ${this.renderGroupVerdict()}
    </fieldset>`;
  }

  #renderOption(option: HTMLElement, index: number, multiple: boolean, lettered: boolean): TemplateResult {
    const id = option.id;
    const checked = this.selected.has(id);
    const verdict = checked ? this.slotVerdict(multiple ? id : this.id) : null;
    const solution = this.solution;
    const correct =
      solution !== null && (multiple ? solution[id] === FLAG_SELECTED : solution[this.id] === id);
    // One clear indicator: a correct pick already shows its "correct" verdict, so it needs no solution mark.
    const mark = correct && verdict !== 'correct';
    const ui = this.uiLanguage;
    const describedBy = [verdict === null ? '' : `verdict-${index}`, mark ? `solution-${index}` : '']
      .filter((ref) => ref !== '')
      .join(' ');
    // An option that shows only a picture is named by its alt text, as its label names it for screen readers:
    // checks that count only visible text in a label (axe's label-title-only) would miss it. Its letter leads it.
    const letter = lettered ? letterOf(index) : '';
    const picture = (option.textContent ?? '').trim() === '' ? pictureName(option) : '';
    const name = picture === '' ? '' : `${letter} ${picture}`.trim();
    return html`<div
      class="option astl-box astl-ring"
      part="option"
      data-verdict=${ifDefined(verdict ?? undefined)}
      ?data-selected=${checked}
      ?data-solution=${correct}
    >
      <label>
        <input
          part="control"
          class=${ifDefined(lettered ? 'astl-vh' : undefined)}
          type=${multiple ? 'checkbox' : 'radio'}
          name="choice"
          value=${id}
          .checked=${live(checked)}
          ?disabled=${this.disabled}
          aria-label=${name === '' ? nothing : name}
          aria-describedby=${describedBy === '' ? nothing : describedBy}
          @change=${(event: Event) => this.#pick(id, (event.target as HTMLInputElement).checked)}
        />${lettered ? html`<span class="letter" part="letter">${letter}</span>` : nothing}
        <span class="text"><slot data-option=${id}></slot></span>
      </label>
      ${this.renderVerdict(verdict, { hiddenWord: true, id: `verdict-${index}` })}
      ${
        !mark
          ? nothing
          : lettered
            ? // Lettered: the tick where a verdict would stand, its words for screen readers, no line of its own.
              html`<span class="mark-end astl-solution" part="solution" id="solution-${index}" lang=${ui.lang} dir=${ui.dir}
                >${verdictIcon('correct')}<span class="astl-vh astl-solution-label">${this.t('ui.solutionMark')}</span></span
              >`
            : html`<p class="mark-row astl-solution" part="solution" id="solution-${index}" lang=${ui.lang} dir=${ui.dir}>
                ${verdictIcon('correct')}<span class="astl-solution-label">${this.t('ui.solutionMark')}</span>
              </p>`
      }
    </div>`;
  }

  #pick(id: string, checked: boolean): void {
    if (this.disabled) return;
    if (this.multiple) {
      const next = new Set(this.selected);
      if (checked) next.add(id);
      else next.delete(id);
      this.selected = next;
      this.emitChange({ [id]: checked ? FLAG_SELECTED : '' });
    } else if (checked) {
      this.selected = new Set([id]);
      this.emitChange({ [this.id]: id });
    }
  }
}

export const choiceElement: ElementRegistration = {
  manifest: choiceManifest,
  element: ChoiceElement,
  messages: choiceUiMessages,
};
