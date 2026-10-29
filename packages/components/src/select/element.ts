import type { Answers, ComponentManifest, GroupVerdict, MessageCatalog } from '@astrolabe/core';
import {
  type ElementRegistration,
  renderVerdict,
  SingleSlotElement,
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
  type PropertyValues,
  svg,
  type TemplateResult,
} from 'lit';
import { ifDefined } from 'lit/directives/if-defined.js';
import { live } from 'lit/directives/live.js';
import { selectManifest } from './manifest.js';
import { selectMessages } from './messages.js';

/** U+2060: keeps the text right after the select (a full stop, a comma) on its line. */
const WORD_JOINER = String.fromCodePoint(0x2060);

/** One option as the element shows it. */
interface Item {
  readonly id: string;
  /** The text with whitespace runs collapsed, as a control shows it. */
  readonly label: string;
  readonly lang: string | undefined;
  readonly dir: string | undefined;
}

/** What every control of the element carries. */
interface Common {
  readonly label: string;
  readonly verdict: GroupVerdict | null;
  readonly describedBy: string | undefined;
  readonly lang: string | undefined;
}

const MARKS = /\p{M}/gu;
/** Letters that NFD does not decompose (after lower-casing), searched as their base letters. */
const FOLDED: Readonly<Record<string, string>> = {
  ł: 'l',
  ø: 'o',
  đ: 'd',
  ß: 'ss',
  æ: 'ae',
  œ: 'oe',
  ı: 'i',
};
const FOLDABLE = /[łøđßæœı]/gu;

/**
 * The form the search compares: compatibility characters unified (NFKC), lower case in the content language (Turkish
 * İ and I work), diacritics dropped (ż = z, ł = l, é = e), spaces collapsed. Presentation only: grading compares
 * opaque option ids, never text.
 */
function searchForm(text: string, lang: string): string {
  let lower: string;
  try {
    lower = text.normalize('NFKC').toLocaleLowerCase(lang === '' ? undefined : lang);
  } catch {
    // A malformed content language must not break the search.
    lower = text.normalize('NFKC').toLowerCase();
  }
  return lower
    .normalize('NFD')
    .replace(MARKS, '')
    .replace(FOLDABLE, (ch) => FOLDED[ch] ?? ch)
    .replace(/\s+/gu, ' ')
    .trim();
}

const CHEVRON = svg`<path d="M5 8l5 5 5-5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>`;
const MAGNIFIER = svg`<circle cx="8.5" cy="8.5" r="5.5" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12.5 12.5l4.5 4.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>`;
const CHECK = svg`<path d="M4 10.5l4 4 8-9" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>`;

const icon = (className: string, shape: TemplateResult) =>
  html`<svg class=${className} viewBox="0 0 20 20" aria-hidden="true" focusable="false">${shape}</svg>`;

/**
 * `<astl-select>`: a choice inside running text. One slot, the element id; the answer is the picked option's id.
 * - `dropdown`: a native `<select>` (the platform's picker on phones, native screen reader support).
 * - `search`: the WAI-ARIA APG combobox with a listbox popup and list autocomplete: typing filters the options
 *   (case and diacritics ignored), the arrows move through them, Enter picks, Escape closes (or clears).
 * - locked (review, handed in): a read-only text field with the picked option, so a long one wraps and shows in full.
 * Every variant is as wide as the longest option (a hidden sizer in the same grid cell), so the width never tells
 * which option is right. The light-DOM `<astl-option>` children are read, never moved or changed.
 */
export class SelectElement extends SingleSlotElement {
  static override manifest: ComponentManifest = selectManifest;
  static override messages: readonly MessageCatalog[] = selectMessages;
  static override shadowRootOptions: ShadowRootInit = {
    ...LitElement.shadowRootOptions,
    delegatesFocus: true,
  };

  static override properties: PropertyDeclarations = {
    query: { state: true },
    expanded: { state: true },
    active: { state: true },
  };

  // Notes on the rules are JS comments between css parts: inside a css literal they would ship to every student.
  static override styles: CSSResultGroup = [
    visuallyHidden,
    verdictStyles,
    // Inline, so the select is part of the sentence and a following full stop stays attached. The tail is room for the
    // punctuation after the select, so a full-line select keeps its full stop; the indicator is the chevron or
    // magnifier at the inline end, and the end padding keeps text clear of it.
    css`
      :host {
        --astl-select-icon: 0px;
        --astl-select-tail: 1ch;
        --astl-select-indicator: 1em;
        --astl-select-pad-end: calc(2 * var(--astl-space-2) + var(--astl-select-indicator));
        display: inline;
      }
      :host([hidden]) {
        display: none;
      }
    `,
    // The field and its verdict icon never part.
    css`
      .field {
        white-space: nowrap;
      }
      .field.verdict {
        --astl-select-icon: calc(1.1em + var(--astl-space-1));
      }
    `,
    // One grid cell for the control and the sizer: the cell is as wide as the longest option.
    css`
      .box {
        position: relative;
        display: inline-grid;
        max-inline-size: calc(100% - var(--astl-select-icon) - var(--astl-select-tail));
        vertical-align: baseline;
      }
      .box > :not(.listbox) {
        grid-area: 1 / 1;
      }
    `,
    // Every option on its own line, invisible and without height: only its width counts.
    css`
      .sizer {
        block-size: 0;
        padding-inline: var(--astl-space-2) var(--astl-select-pad-end);
        border-inline: var(--astl-outline-width) solid transparent;
        overflow: hidden;
        visibility: hidden;
        white-space: normal;
        line-height: 1.4;
      }
    `,
    // Size containment: the control takes the cell's width and never widens it, so only the sizer counts.
    css`
      .control {
        box-sizing: border-box;
        contain: inline-size;
        inline-size: 100%;
        min-inline-size: 0;
        min-block-size: 1.75em;
        margin: 0;
        padding-block: 0;
        padding-inline: var(--astl-space-2) var(--astl-select-pad-end);
        border: var(--astl-outline-width) solid var(--astl-outline);
        border-radius: var(--astl-radius-s);
        background: var(--astl-surface);
        color: var(--astl-ink);
        font: inherit;
        line-height: 1.4;
        text-overflow: ellipsis;
        vertical-align: baseline;
      }
      select.control {
        appearance: none;
        cursor: pointer;
      }
      .control:focus-visible {
        outline: var(--astl-focus-width) solid var(--astl-focus);
        outline-offset: var(--astl-focus-offset);
      }
      .indicator {
        justify-self: end;
        align-self: center;
        inline-size: var(--astl-select-indicator);
        block-size: var(--astl-select-indicator);
        margin-inline-end: calc(var(--astl-space-2) + var(--astl-outline-width));
        color: var(--astl-ink);
        pointer-events: none;
      }
    `,
    // Locked: wraps inside the field (the nowrap of .field would otherwise reach it) and is as tall as its lines, so
    // one line sits on the sentence's baseline and the text after it (a full stop) follows the last line, as after a
    // gap. Without field-sizing, a long answer scrolls instead.
    css`
      .box.locked {
        vertical-align: bottom;
      }
      textarea.control {
        min-block-size: 0;
        padding-inline-end: var(--astl-space-2);
        overflow-y: auto;
        resize: none;
        white-space: pre-wrap;
        overflow-wrap: anywhere;
        cursor: default;
      }
      textarea.control.fit {
        field-sizing: content;
        overflow-y: hidden;
      }
    `,
    // Read-only without verdicts (review): an answer written on a line, plainly not a box to pick from.
    css`
      .control[readonly]:not([data-verdict]) {
        border-color: transparent;
        border-block-end-color: var(--astl-outline);
        border-radius: 0;
        background: transparent;
      }
      .control[data-verdict] {
        border-color: var(--astl-verdict-color);
        border-style: var(--astl-verdict-border);
        background: var(--astl-verdict-soft);
      }
    `,
    // The spacing is padding, so the icon's box is exactly the room the field leaves for it.
    css`
      .field > .astl-verdict {
        padding-inline-start: var(--astl-space-1);
        vertical-align: middle;
      }
      .listbox {
        position: absolute;
        z-index: 2;
        inset-block-start: calc(100% + var(--astl-space-1));
        inset-inline: 0;
        box-sizing: border-box;
        max-block-size: calc(6 * var(--astl-target-min) + 2 * var(--astl-outline-width));
        overflow-y: auto;
        border: var(--astl-outline-width) solid var(--astl-outline);
        border-radius: var(--astl-radius-s);
        background: var(--astl-surface-raised);
        color: var(--astl-ink);
        white-space: normal;
        line-height: 1.4;
      }
      .listbox[hidden] {
        display: none;
      }
      .option {
        box-sizing: border-box;
        display: flex;
        align-items: center;
        gap: var(--astl-space-1);
        min-block-size: var(--astl-target-min);
        padding-block: var(--astl-space-1);
        padding-inline: var(--astl-space-2);
        overflow-wrap: anywhere;
        cursor: pointer;
      }
      .option:hover {
        background: var(--astl-accent-soft);
      }
    `,
    // The option with visual focus: a ring (shape) and a fill, never the fill alone.
    css`
      .option[data-active] {
        outline: var(--astl-focus-width) solid var(--astl-focus);
        outline-offset: calc(-1 * var(--astl-focus-width));
        background: var(--astl-selected-soft);
      }
      .option[data-picked] {
        font-weight: 600;
      }
      .check {
        flex: none;
        inline-size: 1em;
        block-size: 1em;
      }
      .option:not([data-picked]) .check {
        visibility: hidden;
      }
    `,
    // No end padding: the full stop after the select follows the solution directly.
    css`
      .solution {
        margin-inline-start: var(--astl-space-1);
        padding-inline: var(--astl-space-1) 0;
        border-block-end: var(--astl-outline-width) solid var(--astl-success);
        color: var(--astl-ink);
        font-weight: 600;
        overflow-wrap: anywhere;
      }
    `,
  ];

  /** Search: the text the student is typing; null shows the picked option. */
  declare protected query: string | null;
  /** Search: whether the listbox is open. */
  declare protected expanded: boolean;
  /** Search: index of the option with visual focus in the filtered list; -1 = none. */
  declare protected active: number;

  /** `field-sizing: content` support, checked per element so tests can take the fallback path. */
  readonly #fit: boolean = typeof CSS !== 'undefined' && CSS.supports('field-sizing', 'content');

  constructor() {
    super();
    this.query = null;
    this.expanded = false;
    this.active = -1;
  }

  /** `dropdown` or `search` (the manifest default for an absent or unknown value). */
  get variant(): string {
    return this.stringAttribute('variant') ?? 'dropdown';
  }

  /** `<astl-option>` children in rendered order: view order, or per attempt with `shuffle` and a seed. */
  get options(): readonly Item[] {
    const items = Array.from(this.children)
      .filter((child) => child.localName === 'astl-option' && child.id !== '')
      .map(
        (child): Item => ({
          id: child.id,
          label: (child.textContent ?? '').replace(/\s+/gu, ' ').trim(),
          lang: child.getAttribute('lang') ?? undefined,
          dir: child.getAttribute('dir') ?? undefined,
        }),
      );
    return this.booleanAttribute('shuffle') ? this.shuffled(items) : items;
  }

  override setAnswers(answers: Answers): void {
    const value = answers[this.id];
    if (value === undefined) return;
    // Only option ids can be shown (`''` clears): anything else clears the answer, as in a single choice.
    this.value = this.options.some((option) => option.id === value) ? value : '';
    this.#close();
  }

  protected override willUpdate(changed: PropertyValues<this>): void {
    if (changed.has('disabled') && this.disabled) this.#close();
  }

  protected override updated(): void {
    if (!this.expanded || this.active < 0) return;
    this.renderRoot.querySelector('.option[data-active]')?.scrollIntoView({ block: 'nearest' });
  }

  protected override render(): TemplateResult {
    const options = this.options;
    const verdict = this.verdict;
    // A correct answer needs no correction: the solution shows for wrong and empty slots only.
    const solutionId = verdict === 'correct' ? null : this.solutionValue;
    const solution = options.find((option) => option.id === solutionId) ?? null;
    const ui = this.uiLanguage;
    const { number } = this.context;
    const describedBy = [verdict === null ? '' : 'verdict', solution === null ? '' : 'solution']
      .filter((id) => id !== '')
      .join(' ');
    const lang = this.contentLang;
    const common: Common = {
      label: number > 0 ? this.t('ui.label', { n: number }) : this.t('ui.labelPlain'),
      verdict,
      describedBy: describedBy === '' ? undefined : describedBy,
      lang: lang === '' ? undefined : lang,
    };
    const choose = this.t('ui.choose');
    const control = this.disabled
      ? this.#locked(options, common)
      : this.variant === 'search'
        ? this.#search(options, common)
        : this.#dropdown(options, common, choose);
    const sizes = [choose, ...options.map((option) => option.label)];
    return html`<span class="select" part="select"
        ><span class=${verdict === null ? 'field' : 'field verdict'}
          ><span class=${this.disabled ? 'box locked' : 'box'}
            >${control}<span class="sizer" aria-hidden="true"
              >${sizes.map((text, i) => html`${i > 0 ? html`<br />` : nothing}<span>${text}</span>`)}</span
            ></span
          >${
            verdict === null
              ? nothing
              : renderVerdict(verdict, (key, params) => this.t(key, params), {
                  hiddenWord: true,
                  id: 'verdict',
                  part: 'verdict',
                  lang: ui.lang,
                  dir: ui.dir,
                })
          }</span
        >${
          solution === null
            ? nothing
            : html`<span class="solution" part="solution" id="solution"
                ><span class="astl-vh" lang=${ui.lang} dir=${ui.dir}
                  >${this.t('ui.solution', { answer: solution.label })}</span
                ><span aria-hidden="true" lang=${ifDefined(solution.lang)} dir=${ifDefined(solution.dir)}
                  >${solution.label}</span
                ></span
              >`
        }</span
      >${WORD_JOINER}`;
  }

  #dropdown(options: readonly Item[], common: Common, choose: string): TemplateResult {
    const value = this.value;
    const ui = this.uiLanguage;
    // `.selected` per option, not `.value` on the select: on the first render the options do not exist yet.
    return html`<select
        part="control"
        class="control"
        data-verdict=${ifDefined(common.verdict ?? undefined)}
        lang=${ifDefined(common.lang)}
        aria-label=${common.label}
        aria-invalid=${common.verdict === 'incorrect' ? 'true' : nothing}
        aria-describedby=${ifDefined(common.describedBy)}
        @change=${(event: Event) => this.updateValue((event.target as HTMLSelectElement).value)}
      ><option value="" lang=${ui.lang} dir=${ui.dir} .selected=${live(value === '')}>${choose}</option
      >${options.map(
        (option) =>
          html`<option
            value=${option.id}
            lang=${ifDefined(option.lang)}
            dir=${ifDefined(option.dir)}
            .selected=${live(option.id === value)}
          >${option.label}</option>`,
      )}</select
      >${icon('indicator', CHEVRON)}`;
  }

  #search(options: readonly Item[], common: Common): TemplateResult {
    const list = this.#filtered(options);
    const active = this.expanded ? list[this.active] : undefined;
    const picked = options.find((option) => option.id === this.value);
    const optionId = (item: Item) => `option-${options.indexOf(item)}`;
    return html`<input
        part="control"
        class="control"
        type="text"
        role="combobox"
        size="1"
        data-verdict=${ifDefined(common.verdict ?? undefined)}
        lang=${ifDefined(common.lang)}
        aria-label=${common.label}
        aria-autocomplete="list"
        aria-expanded=${this.expanded ? 'true' : 'false'}
        aria-controls="listbox"
        aria-activedescendant=${active === undefined ? nothing : optionId(active)}
        aria-invalid=${common.verdict === 'incorrect' ? 'true' : nothing}
        aria-describedby=${ifDefined(common.describedBy)}
        autocomplete="off"
        autocapitalize="off"
        autocorrect="off"
        spellcheck="false"
        .value=${live(this.query ?? picked?.label ?? '')}
        @input=${(event: Event) => this.#type((event.target as HTMLInputElement).value)}
        @keydown=${(event: KeyboardEvent) => this.#key(event)}
        @click=${() => (this.expanded ? this.#collapse() : this.#open(-1))}
        @blur=${() => this.#close()}
      />${icon('indicator', MAGNIFIER)}<div
        class="listbox"
        part="listbox"
        role="listbox"
        id="listbox"
        lang=${ifDefined(common.lang)}
        aria-label=${common.label}
        ?hidden=${!this.expanded}
        @mousedown=${(event: Event) => event.preventDefault()}
      >${list.map(
        (item, i) =>
          html`<div
            class="option"
            part="option"
            role="option"
            id=${optionId(item)}
            lang=${ifDefined(item.lang)}
            dir=${ifDefined(item.dir)}
            aria-selected=${i === this.active ? 'true' : 'false'}
            ?data-active=${i === this.active}
            ?data-picked=${item.id === this.value}
            @click=${() => this.#pick(item)}
          >${icon('check', CHECK)}<span>${item.label}</span></div>`,
      )}</div>`;
  }

  #locked(options: readonly Item[], common: Common): TemplateResult {
    const picked = options.find((option) => option.id === this.value);
    return html`<textarea
      part="control"
      class=${this.#fit ? 'control fit' : 'control'}
      data-verdict=${ifDefined(common.verdict ?? undefined)}
      rows="1"
      cols="1"
      lang=${ifDefined(picked?.lang ?? common.lang)}
      spellcheck="false"
      readonly
      aria-label=${common.label}
      aria-invalid=${common.verdict === 'incorrect' ? 'true' : nothing}
      aria-describedby=${ifDefined(common.describedBy)}
      .value=${live(picked?.label ?? '')}
    ></textarea>`;
  }

  /** Options whose search form contains the typed text's; every option while nothing is typed. */
  #filtered(options: readonly Item[]): readonly Item[] {
    const lang = this.contentLang;
    const query = searchForm(this.query ?? '', lang);
    return query === '' ? options : options.filter((o) => searchForm(o.label, lang).includes(query));
  }

  /** Opens the list (announcing how many options it shows) with visual focus on `index` (-1 = none). */
  #open(index: number): void {
    const count = this.#filtered(this.options).length;
    this.expanded = count > 0;
    this.active = this.expanded ? Math.min(index, count - 1) : -1;
    this.announce(this.t('ui.results', { count }));
  }

  /** Hides the list; what the student typed stays. */
  #collapse(): void {
    this.expanded = false;
    this.active = -1;
  }

  /** Hides the list and shows the picked option again (leaving the field, picking, a new answer). */
  #close(): void {
    this.query = null;
    this.#collapse();
  }

  /**
   * Typing filters the list. Text that equals one option (in the search form) answers with it, any other text
   * clears the answer: what the field shows is always what is graded once the student leaves it.
   */
  #type(text: string): void {
    this.query = text;
    this.#open(-1);
    const lang = this.contentLang;
    const typed = searchForm(text, lang);
    const exact = this.options.filter((o) => typed !== '' && searchForm(o.label, lang) === typed);
    this.updateValue(exact.length === 1 ? (exact[0]?.id ?? '') : '');
  }

  #pick(item: Item): void {
    this.#close();
    this.updateValue(item.id);
  }

  #key(event: KeyboardEvent): void {
    const list = this.#filtered(this.options);
    const last = list.length - 1;
    const handled = (): void => event.preventDefault();
    switch (event.key) {
      case 'ArrowDown':
        handled();
        if (event.altKey) this.#open(-1);
        else if (!this.expanded) this.#open(0);
        else this.active = Math.min(this.active + 1, last);
        break;
      case 'ArrowUp':
        handled();
        if (event.altKey) this.#collapse();
        else if (!this.expanded) this.#open(last);
        else this.active = Math.max(this.active - 1, 0);
        break;
      case 'Home':
      case 'End':
        // With visual focus in the list they move it there; otherwise they move the caret as usual.
        if (!this.expanded || this.active < 0) break;
        handled();
        this.active = event.key === 'Home' ? 0 : last;
        break;
      case 'Enter': {
        const item = this.expanded ? list[this.active] : undefined;
        if (item !== undefined) {
          handled();
          this.#pick(item);
        } else if (this.expanded) {
          handled();
          this.#collapse();
        }
        break;
      }
      case 'Escape':
        if (this.expanded) {
          handled();
          event.stopPropagation();
          this.#collapse();
        } else if ((this.query ?? '') !== '' || this.value !== '') {
          // Closed: Escape clears the field and the answer (the APG's optional behaviour).
          handled();
          this.query = '';
          this.updateValue('');
        }
        break;
    }
  }
}

export const selectElement: ElementRegistration = {
  manifest: selectManifest,
  element: SelectElement,
  messages: selectMessages,
};
