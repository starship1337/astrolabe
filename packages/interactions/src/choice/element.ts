import {
  type Answers,
  FLAG_SELECTED,
  type InteractionManifest,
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
 * never moved or changed.
 * Slots: single = the element id (answer: the picked option id); multiple = one flag per option id (`'true'`).
 */
export class ChoiceElement extends AstlElement {
  static override manifest: InteractionManifest = choiceManifest;
  static override messages: readonly MessageCatalog[] = choiceMessages;
  static override shadowRootOptions: ShadowRootInit = {
    ...LitElement.shadowRootOptions,
    delegatesFocus: true,
    slotAssignment: 'manual',
  };

  static override properties: PropertyDeclarations = {
    selected: { state: true },
  };

  static override styles: CSSResultGroup = [
    visuallyHidden,
    verdictStyles,
    css`
      :host {
        display: block;
        margin-block: 0 var(--astl-space-5);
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
      /* Read by young students: UI size, never smaller. */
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
      .option {
        box-sizing: border-box;
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: var(--astl-space-2);
        padding-inline-end: var(--astl-space-3);
        border: var(--astl-outline-width) solid var(--astl-line);
        border-radius: var(--astl-radius-m);
        background: var(--astl-surface);
      }
      /*
       * Selected: the theme's fill, plus (hc) a gap and an inner ring and bold text from the selected-* tokens, so
       * selection shows without the native mark and without colour.
       */
      .option[data-selected] {
        border-color: var(--astl-selected);
        background: var(--astl-selected-soft);
        box-shadow:
          inset 0 0 0 var(--astl-selected-ring) var(--astl-selected-soft),
          inset 0 0 0 calc(2 * var(--astl-selected-ring)) var(--astl-selected);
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
        flex: 1 1 12rem;
        display: flex;
        align-items: center;
        gap: var(--astl-space-3);
        min-block-size: var(--astl-target-min);
        padding-block: var(--astl-space-2);
        padding-inline-start: var(--astl-space-3);
        cursor: pointer;
      }
      input {
        flex: none;
        inline-size: 1.25rem;
        block-size: 1.25rem;
        margin: 0;
        accent-color: var(--astl-accent);
        cursor: inherit;
      }
      input:focus-visible {
        outline: none;
      }
      input:disabled,
      input:disabled + .text {
        cursor: default;
      }
      .text {
        flex: 1;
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
    return html`<fieldset part="choice">
      <legend part="prompt">
        <slot class="prompt-slot"></slot>
        <span class="hint">${this.t(multiple ? 'ui.multiple' : 'ui.single')}</span>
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
              ${renderVerdict(group, (key, params) => this.t(key, params))}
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
    const describedBy = [verdict === null ? '' : `verdict-${index}`, correct ? `solution-${index}` : '']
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
        correct
          ? html`<span class="mark" part="solution" id="solution-${index}"
              >${verdictIcon('correct')}<span>${this.t('ui.solutionMark')}</span></span
            >`
          : nothing
      }
      ${
        verdict === null
          ? nothing
          : renderVerdict(verdict, (key, params) => this.t(key, params), {
              hiddenWord: true,
              id: `verdict-${index}`,
              part: 'verdict',
            })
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
