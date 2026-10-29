import {
  type Answers,
  type ComponentManifest,
  FLAG_SELECTED,
  type MessageCatalog,
  type Units,
} from '@astrolabe/core';
import {
  AstlElement,
  type ElementRegistration,
  renderVerdict,
  verdictIcon,
  verdictStyles,
  visuallyHidden,
} from '@astrolabe/player';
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
import { choiceManifest } from './manifest.js';
import { choiceMessages } from './messages.js';

/**
 * `<astl-choice>`: native radios (single) or checkboxes (`multiple`) in one shadow root, so the browser provides
 * the keyboard behaviour. The light-DOM `<astl-prompt>` and `<astl-option>` children are slotted manually and
 * never moved or changed. Variants (`list`, `cards`) change the layout only, in CSS.
 * Slots: single = the element id (answer: the picked option id); multiple = one flag per option id (`'true'`).
 */
export class ChoiceElement extends AstlElement {
  static override manifest: ComponentManifest = choiceManifest;
  static override messages: readonly MessageCatalog[] = choiceMessages;
  static override shadowRootOptions: ShadowRootInit = {
    ...LitElement.shadowRootOptions,
    delegatesFocus: true,
    slotAssignment: 'manual',
  };

  static override properties: PropertyDeclarations = {
    selected: { state: true },
  };

  // Notes on the rules are JS comments between css parts: inside a css literal they would ship to every student.
  static override styles: CSSResultGroup = [
    visuallyHidden,
    verdictStyles,
    // The indent is where the option text starts (label padding, control, gap): the solution mark lines up with it.
    css`
      :host {
        display: block;
        margin-block: 0 var(--astl-space-5);
        --astl-choice-indent: calc(2 * var(--astl-space-3) + 1.25rem);
      }
      :host([hidden]) {
        display: none;
      }
      fieldset {
        min-inline-size: 0;
        margin: 0;
        padding: 0;
        border: 0;
      }
      legend {
        margin-block-end: var(--astl-space-3);
        padding: 0;
        font-weight: 600;
      }
    `,
    // Read by young students: UI size, never smaller.
    css`
      .hint {
        display: block;
        margin-block-start: var(--astl-space-1);
        color: var(--astl-ink-muted);
        font-size: var(--astl-size-ui);
        font-weight: 400;
      }
      .options {
        display: flex;
        flex-direction: column;
        gap: var(--astl-space-2);
      }
    `,
    // Row 1: the label (control + text) and the option's verdict icon, on the first line of the text. Row 2: the
    // solution mark, under the text. Nothing wraps against the border.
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
        border: var(--astl-outline-width) solid var(--astl-line);
        border-radius: var(--astl-radius-m);
        background: var(--astl-surface);
        overflow: clip;
      }
    `,
    // Cards: the same options as a grid of cards, as many columns as fit, equal heights per row. Same controls,
    // keyboard and verdict cues as the list. Tall tiles only where two or more fit side by side: in one column (a
    // phone) they keep the list's height, so a question does not grow to several screens.
    css`
      :host([variant='cards']) .options {
        container-type: inline-size;
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(min(100%, 13rem), 1fr));
        gap: var(--astl-space-3);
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
    // Selected: the theme's fill; in hc also a bar at the inline start and bold text (selected-* tokens), so selection
    // shows without the control mark and without colour, and never looks like a verdict border.
    css`
      .option[data-selected] {
        border-color: var(--astl-selected);
        background: var(--astl-selected-soft);
      }
      .option[data-selected]::before {
        content: '';
        position: absolute;
        inset-block: 0;
        inset-inline-start: 0;
        inline-size: var(--astl-selected-bar);
        background: var(--astl-selected);
      }
      .option[data-selected] .text {
        font-weight: var(--astl-selected-weight);
      }
      .option[data-verdict] {
        border-color: var(--astl-verdict-color);
        border-style: var(--astl-verdict-border);
      }
      .option:has(input:focus-visible) {
        outline: var(--astl-focus-width) solid var(--astl-focus);
        outline-offset: var(--astl-focus-offset);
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
    // Painted controls: crisp in every theme, also when locked (a disabled native control fades out), and centred on
    // the first line of the option text, not on the whole text. The radius is capped: however round a theme or
    // template makes corners, a checkbox never turns into a radio's circle.
    css`
      input {
        appearance: none;
        flex: none;
        box-sizing: border-box;
        display: grid;
        place-content: center;
        inline-size: 1.25rem;
        block-size: 1.25rem;
        margin: 0;
        margin-block-start: calc((1lh - 1.25rem) / 2);
        border: var(--astl-outline-width) solid var(--astl-outline);
        border-radius: min(var(--astl-radius-s), 0.375rem);
        background: var(--astl-surface);
        color: var(--astl-on-accent);
        font: inherit;
        line-height: inherit;
        cursor: inherit;
      }
      input[type='radio'] {
        border-radius: 50%;
      }
      input:checked {
        border-color: var(--astl-accent);
        background: var(--astl-accent);
      }
      input[type='checkbox']:checked::before {
        content: '';
        inline-size: 0.8rem;
        block-size: 0.8rem;
        background: currentColor;
        clip-path: polygon(12% 50%, 0 63%, 38% 100%, 100% 22%, 86% 9%, 38% 72%);
      }
      input[type='radio']:checked::before {
        content: '';
        inline-size: 0.5rem;
        block-size: 0.5rem;
        border-radius: 50%;
        background: currentColor;
      }
      input:focus-visible {
        outline: none;
      }
      input:disabled,
      input:disabled + .text {
        cursor: default;
      }
      @media (forced-colors: active) {
        input {
          appearance: auto;
        }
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
      .mark {
        display: inline-flex;
        align-items: center;
        gap: var(--astl-space-1);
        color: var(--astl-success);
        font-size: var(--astl-size-small);
        font-weight: 600;
      }
      .group-verdict {
        margin-block: var(--astl-space-3) 0;
        padding-block: var(--astl-space-1);
        padding-inline: var(--astl-space-3);
        border-inline-start: var(--astl-focus-width) var(--astl-verdict-border) var(--astl-verdict-color);
      }
    `,
  ];

  /** Picked option ids. */
  declare protected selected: ReadonlySet<string>;

  constructor() {
    super();
    this.selected = new Set();
  }

  get multiple(): boolean {
    return this.booleanAttribute('multiple');
  }

  /** `<astl-option>` children in rendered order: view order, or per attempt with `shuffle` and a seed. */
  get options(): readonly HTMLElement[] {
    const options = Array.from(this.children).filter(
      (child): child is HTMLElement => child.localName === 'astl-option' && child.id !== '',
    );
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
    const group = this.groupVerdict;
    const ui = this.uiLanguage;
    return html`<fieldset part="choice">
      <legend part="prompt">
        <slot class="prompt-slot"></slot>
        <span class="hint" lang=${ui.lang}><bdi>${this.t(multiple ? 'ui.multiple' : 'ui.single')}</bdi></span>
      </legend>
      <div class="options">
        ${repeat(
          this.options,
          (option) => option.id,
          (option, index) => this.#renderOption(option.id, index, multiple),
        )}
      </div>
      ${
        group === null
          ? nothing
          : html`<p class="group-verdict" part="verdict" data-verdict=${group}>
              ${renderVerdict(group, (key, params) => this.t(key, params), ui)}
            </p>`
      }
    </fieldset>`;
  }

  #renderOption(id: string, index: number, multiple: boolean): TemplateResult {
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
    return html`<div
      class="option"
      part="option"
      data-verdict=${ifDefined(verdict ?? undefined)}
      ?data-selected=${checked}
      ?data-solution=${correct}
    >
      <label>
        <input
          part="control"
          type=${multiple ? 'checkbox' : 'radio'}
          name="choice"
          value=${id}
          .checked=${live(checked)}
          ?disabled=${this.disabled}
          aria-describedby=${describedBy === '' ? nothing : describedBy}
          @change=${(event: Event) => this.#pick(id, (event.target as HTMLInputElement).checked)}
        />
        <span class="text"><slot data-option=${id}></slot></span>
      </label>
      ${
        verdict === null
          ? nothing
          : renderVerdict(verdict, (key, params) => this.t(key, params), {
              hiddenWord: true,
              id: `verdict-${index}`,
              part: 'verdict',
              ...ui,
            })
      }
      ${
        mark
          ? html`<div class="mark-row">
              <span class="mark" part="solution" id="solution-${index}" lang=${ui.lang} dir=${ui.dir}
                >${verdictIcon('correct')}<span>${this.t('ui.solutionMark')}</span></span
              >
            </div>`
          : nothing
      }
    </div>`;
  }

  protected override updated(): void {
    // Manual slot assignment: the view's light DOM is projected as is, never moved or rewritten.
    const root = this.renderRoot;
    const prompt = Array.from(this.children).find((child) => child.localName === 'astl-prompt');
    root.querySelector<HTMLSlotElement>('slot.prompt-slot')?.assign(...(prompt ? [prompt] : []));
    const options = new Map(this.options.map((option) => [option.id, option]));
    for (const slot of root.querySelectorAll<HTMLSlotElement>('slot[data-option]')) {
      const option = options.get(slot.dataset.option ?? '');
      slot.assign(...(option ? [option] : []));
    }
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
  messages: choiceMessages,
};
