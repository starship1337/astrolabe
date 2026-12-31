import type { Answers, ComponentManifest, GroupVerdict, MessageCatalog } from '@astl/core';
import { type ElementRegistration, verdictIcon } from '@astl/player';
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
import { InlineFieldElement } from '../inline-field.js';
import { inlineStyles } from '../inline-styles.js';
import { followLine } from '../line.js';
import { selectManifest } from './manifest.js';
import { selectUiMessages } from './ui-messages.js';

/** U+2060: keeps the text right after the select (a full stop, a comma) on its line. */
const WORD_JOINER = String.fromCodePoint(0x2060);
/** What a list of short options shows for "Choose...": a sign as narrow as they are (the word stays for screen readers). */
const SHORT_CHOOSE = '\u2026';
/** Options this short or shorter (a letter or two, yes or no) make a short list. */
const SHORT_OPTION = 3;
/** Type-ahead: a key within this many milliseconds of the last one adds to the typed text (as in Chromium). */
const TYPE_AHEAD_MS = 1000;
/** PageUp and PageDown move the visual focus this many options (as in the APG example). */
const PAGE = 10;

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

/** The search form of typed text that keeps a space at its end, so "the " still tells "the end" from "then". */
const typedForm = (text: string, lang: string): string =>
  searchForm(text, lang) + (/\s$/u.test(text) && text.trim() !== '' ? ' ' : '');

const CHEVRON = svg`<path d="M5 8l5 5 5-5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>`;
const MAGNIFIER = svg`<circle cx="8.5" cy="8.5" r="5.5" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12.5 12.5l4.5 4.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>`;
const CHECK = svg`<path d="M4 10.5l4 4 8-9" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>`;

const icon = (className: string, shape: TemplateResult) =>
  html`<svg class=${className} viewBox="0 0 20 20" aria-hidden="true" focusable="false">${shape}</svg>`;

/** Between two buttons: shown only where a look sets `--astl-separator-display` ("mat / hat"). */
const SEPARATOR = html`<span class="separator" part="separator" aria-hidden="true">/</span>`;

/** The brackets and the slashes of `slashes`, printed as on paper; screen readers hear a radio group. */
const OPEN = html`<span class="bracket" aria-hidden="true">(</span>`;
const CLOSE = html`<span class="bracket" aria-hidden="true">)</span>`;
const SLASH = html`<span class="slash" part="separator" aria-hidden="true">/</span>`;

/** Where the first or the last line of a button's text stands: its baseline, by a mark of no size put on it and taken off. */
function baselineOf(chip: HTMLElement | undefined, at: 'afterbegin' | 'beforeend'): number {
  const mark = document.createElement('span');
  mark.style.display = 'inline-block';
  chip?.querySelector('span')?.insertAdjacentElement(at, mark);
  const { bottom } = mark.getBoundingClientRect();
  mark.remove();
  return bottom;
}

/**
 * `<astl-select>`: a choice inside running text. One slot, the element id; the answer is the picked option's id.
 * - `dropdown`: the WAI-ARIA APG select-only combobox, a list in the components' style under the field: the focus
 *   stays on the field (the option with visual focus is its active descendant), typing jumps to the option that starts
 *   with the typed text (case and diacritics ignored), Enter, Space or a click picks, Escape closes, Tab picks and
 *   moves on. With `native`: a native `<select>` (the platform's picker on phones, native screen reader support).
 * - `search`: the WAI-ARIA APG combobox with a listbox popup and list autocomplete: typing filters the options
 *   (case and diacritics ignored), the arrows move through them, Enter picks, Escape closes (or clears). The field
 *   is one line (a long option ends in an ellipsis while it is edited); after a check, out of focus, the picked option
 *   shows whole and wrapped over it.
 * - `buttons`: the options as buttons in a tray (native radios in a radio group): one tab stop (the picked option,
 *   else the first), the arrow keys move and pick (wrapping), Home and End go to the ends. On several rows the tray is
 *   as wide as the widest one, on a line of its own, and the text after it follows the last row.
 * - `slashes`: the same radio group as words in brackets between slashes, the picked one circled.
 * - locked (review, handed in): a read-only text field with the picked option, so a long one wraps and shows in full;
 *   the buttons stay, disabled.
 * The dropdown and the search list are as wide as the longest option (a hidden sizer in the same grid cell), so the
 * width never tells which option is right; the dropdown's list wraps a long option in the field. The two lists share
 * their options: parts `option` plus `option-active` (visual focus) and `option-picked`. The light-DOM
 * `<astl-option>` children are read, never moved or changed.
 */
export class SelectElement extends InlineFieldElement {
  static override manifest: ComponentManifest = selectManifest;
  static override messages: readonly MessageCatalog[] = selectUiMessages;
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
    // The tail is room for the punctuation after the select, so a full-line select keeps its full stop; the indicator
    // is the chevron or magnifier at the inline end, and the end padding keeps text clear of it.
    css`
      :host {
        --astl-select-icon: 0px;
        --astl-select-tail: 1ch;
        --astl-select-indicator: 1em;
        --astl-select-pad-end: calc(2 * var(--astl-space-2) + var(--astl-select-indicator));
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
        max-inline-size: calc(var(--astl-inline-line, 100%) - var(--astl-select-icon) - var(--astl-select-tail));
        vertical-align: baseline;
      }
      .box > :not(.listbox) {
        grid-area: 1 / 1;
      }
    `,
    // Every option on its own line, invisible and without height: only its width counts. Clipped, it would count for
    // nothing where the select is sized to its content's least width (a table cell): there `--astl-inline-min` says.
    css`
      .sizer {
        min-inline-size: var(--astl-inline-min, auto);
        block-size: 0;
        padding-inline: var(--astl-space-2) var(--astl-select-pad-end);
        border-inline: var(--astl-outline-width) solid transparent;
        overflow: hidden;
        visibility: hidden;
        white-space: normal;
        line-height: 1.4;
      }
    `,
    // The control in the box takes the cell's width and never widens it, so only the sizer counts: no width of its
    // own, at least the whole cell. Not `contain: inline-size`: Chromium still sizes a native select to its widest
    // option, rounded up to a whole pixel, so the dropdown came out up to 1px wider than the search field.
    // By element name (not `.box > .control`), so the locked textarea's own padding below still wins.
    css`
      :is(select, input, textarea, div, .shown).control {
        inline-size: 0;
        min-inline-size: 100%;
        padding-inline: var(--astl-space-2) var(--astl-select-pad-end);
        text-overflow: ellipsis;
      }
      select.control {
        appearance: none;
        cursor: pointer;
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
    // The dropdown's list: the field shows the picked option (else "Choose..." in the muted ink) and wraps a long one,
    // its last line on the sentence's baseline, so the text after it (a full stop) follows that line; one line sits
    // where a native select's text would. It wraps anywhere, hyphenated, in running text; in a table cell, which sets
    // `--astl-inline-wrap` and `--astl-inline-hyphens`, between whole words, so a narrow table scrolls instead.
    css`
      div.control {
        display: flex;
        align-items: center;
        align-self: last baseline;
        white-space: normal;
        overflow-wrap: var(--astl-inline-wrap, anywhere);
        hyphens: var(--astl-inline-hyphens, auto);
        cursor: pointer;
      }
      .placeholder {
        color: var(--astl-ink-muted);
      }
    `,
    // Search after a check: the picked option shown whole over the field, wrapped as in the dropdown's list, its last
    // line on the sentence's baseline; the field under it keeps the height and hides its one-line copy. While the field
    // has the focus the student types as before (one line, an ellipsis), and the box keeps its height.
    css`
      span.control.shown {
        display: flex;
        align-items: center;
        align-self: last baseline;
        border-color: transparent;
        background: transparent;
        white-space: normal;
        overflow-wrap: var(--astl-inline-wrap, anywhere);
        hyphens: var(--astl-inline-hyphens, auto);
        pointer-events: none;
      }
      .box:has(> .shown) > input.control:not(:focus) {
        color: transparent;
      }
      .box:has(> input.control:focus) > .shown {
        visibility: hidden;
      }
    `,
    // Locked: as tall as its lines (field-sizing), so one line sits on the sentence's baseline and the text after it
    // (a full stop) follows the last line, as after a gap.
    css`
      .box.locked {
        vertical-align: bottom;
      }
      textarea.control {
        padding-inline-end: var(--astl-space-2);
        overflow-y: hidden;
        field-sizing: content;
      }
    `,
    // Both lists: the options under the field.
    css`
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
        hyphens: auto;
        cursor: pointer;
      }
      .option:hover {
        background: var(--astl-accent-soft);
      }
    `,
    // The option with visual focus: a ring (shape) and a fill, never the fill alone. The picked option: the check and
    // bold text, in hc also a bar at the inline start (as a picked button), which forced colours keep too.
    css`
      .option[data-active] {
        outline: var(--astl-focus-width) solid var(--astl-focus);
        outline-offset: calc(-1 * var(--astl-focus-width));
        background: var(--astl-selected-soft);
      }
      .option[data-picked] {
        position: relative;
        font-weight: 600;
      }
      .option[data-picked]::before {
        content: '';
        position: absolute;
        inset-block: 0;
        inset-inline-start: 0;
        inline-size: var(--astl-selected-bar);
        background: var(--astl-selected);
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
    // Buttons: a tinted tray (the control, so it shows the verdict) of buttons that wrap, at most as wide as the line.
    // Its edge shows only a verdict: a frame around framed buttons would read as a double border. The buttons are
    // labels around visually hidden radios; their text wraps (the field's nowrap stops at the tray). In a table's cell
    // with a "?" after it, the player asks for its whole width (`--astl-inline-min`): the column takes it with the "?".
    // On several rows (`#fitTray`) it is as wide as the widest, on a line of its own (`data-own`), and its last row
    // stands on the sentence's baseline, so the text after it (a full stop) follows that row.
    css`
      .field[data-own]::before {
        content: '\\A';
        white-space: pre;
      }
      .control.tray {
        display: inline-flex;
        flex-wrap: wrap;
        align-items: center;
        gap: var(--astl-space-1);
        min-inline-size: var(--astl-inline-min, auto);
        max-inline-size: calc(var(--astl-inline-line, 100%) - var(--astl-select-icon) - var(--astl-select-tail));
        padding: var(--astl-space-1);
        border-color: transparent;
        background: var(--astl-canvas);
        white-space: normal;
      }
      .chip {
        position: relative;
        box-sizing: border-box;
        display: inline-flex;
        align-items: center;
        min-inline-size: var(--astl-target-min);
        min-block-size: var(--astl-target-min);
        padding-inline: var(--astl-space-3);
        border: var(--astl-outline-width) solid var(--astl-outline);
        border-radius: var(--astl-radius-m);
        background: var(--astl-surface);
        overflow: clip;
        overflow-wrap: var(--astl-inline-wrap, anywhere);
        hyphens: var(--astl-inline-hyphens, auto);
        cursor: pointer;
      }
      .chip:has(:enabled):hover {
        background: var(--astl-accent-soft);
      }
      .chip:has(:disabled) {
        cursor: default;
      }
      .chip:has(:focus-visible) {
        outline: var(--astl-focus-width) solid var(--astl-focus);
        outline-offset: var(--astl-focus-offset);
      }
      .separator {
        display: var(--astl-separator-display, none);
        color: var(--astl-ink-muted);
      }
    `,
    // Picked: the theme's fill and a doubled edge (an inset ring), so the pick never shows by colour alone (the radio
    // is hidden); in hc also a bar at the inline start. No bold: a word in a heading or in strong text keeps its weight,
    // and a pick never reflows the sentence.
    css`
      .chip:has(:checked) {
        border-color: var(--astl-selected);
        background: var(--astl-selected-soft);
        box-shadow: inset 0 0 0 var(--astl-outline-width) var(--astl-selected);
      }
      .chip:has(:checked)::before {
        content: '';
        position: absolute;
        inset-block: 0;
        inset-inline-start: 0;
        inline-size: var(--astl-selected-bar);
        background: var(--astl-selected);
      }
    `,
    // System colours draw no fills: the picked button takes the highlight pair instead.
    css`
      @media (forced-colors: active) {
        .chip:has(:checked) {
          forced-color-adjust: none;
          background: var(--astl-selected);
          color: var(--astl-on-accent);
        }
      }
    `,
    // Slashes: the options printed in brackets in the text, as on paper, "(Mars / Saturn / Venus)". The group is text
    // (inline, no frame of its own until it shows a verdict, as tall as its text, so that two lines' frames never
    // meet) and wraps between options, never inside one that fits its line: each option keeps what is glued to it, the
    // brackets and the slash after it (`end`, a break before or after a box follows the text around it), so an option
    // leaves room for them beside it. An option is a word to circle, at least 24 px wide and as tall as a field; the
    // picked one is circled in the selected colour (a circle only it has, so the pick does not show by colour alone; in
    // hc an inset ring too, as every pick there); the focus ring inside its edge, never over the words beside it;
    // brackets and slashes in the muted ink, a space away from a circle (a picked first option never reads as "((").
    // An option wider than its line wraps inside its circle, and what is glued to it stands on its last line (an
    // inline block's baseline).
    css`
      .control.slashes {
        display: inline;
        padding-inline: 0.15em;
        border-color: transparent;
        background: transparent;
        white-space: normal;
      }
      .end {
        white-space: nowrap;
      }
      .pick {
        position: relative;
        box-sizing: border-box;
        display: inline-block;
        min-inline-size: 1.5em;
        max-inline-size: calc(100% - 1.5em);
        padding-inline: 0.3em;
        border: var(--astl-outline-width) solid transparent;
        border-radius: var(--astl-radius-pill);
        white-space: normal;
        overflow-wrap: var(--astl-inline-wrap, anywhere);
        cursor: pointer;
      }
      .pick:has(:enabled):hover {
        background: var(--astl-accent-soft);
      }
      .pick:has(:disabled) {
        cursor: default;
      }
      .pick:has(:focus-visible) {
        outline: var(--astl-focus-width) solid var(--astl-focus);
        outline-offset: calc(-1px - var(--astl-focus-width));
      }
      .pick:has(:checked) {
        border-color: var(--astl-selected);
        background: var(--astl-selected-soft);
        box-shadow: inset 0 0 0 calc(var(--astl-selected-bar) / 2) var(--astl-selected);
      }
      .bracket,
      .slash {
        color: var(--astl-ink-muted);
      }
      .bracket:first-child {
        margin-inline-end: 0.25em;
      }
      .bracket:last-child {
        margin-inline-start: 0.25em;
      }
      @media (forced-colors: active) {
        .pick:has(:checked) {
          forced-color-adjust: none;
          background: var(--astl-selected);
          color: var(--astl-on-accent);
        }
      }
    `,
    // A worked example: the option shown as chosen, written in by hand in the example ink on a line, read-only; the line
    // ends a hair after it and the text right after it follows at once, as after a gap's example.
    css`
      .example {
        display: inline-block;
        padding-inline: 0.3em 0.1em;
        border-block-end: var(--astl-outline-width) solid var(--astl-outline);
        color: var(--astl-example-ink);
        font-family: var(--astl-font-hand);
        font-size: 1.08em;
        line-height: 1.4;
      }
    `,
    inlineStyles,
  ];

  /** A worked example: the option it names, as chosen, by hand; screen readers read "Example: <option>". */
  #renderExample(options: readonly Item[]): TemplateResult {
    const option = options.find((item) => item.id === this.example);
    const text = option?.label ?? '';
    const ui = this.uiLanguage;
    return html`<span class="select" part="select"
        ><span class="astl-vh" lang=${ui.lang} dir=${ui.dir}>${this.t('example.label', { answer: text })}</span
        ><span class="example" part="example" aria-hidden="true" lang=${option?.lang ?? nothing}>${text}</span></span
      >${WORD_JOINER}`;
  }

  /** Search: the text the student is typing; null shows the picked option. */
  declare protected query: string | null;
  /** Dropdown list and search: whether the listbox is open. */
  declare protected expanded: boolean;
  /** Index of the option with visual focus, among the options (dropdown list) or the filtered ones (search); -1 = none. */
  declare protected active: number;
  /** Dropdown list: the type-ahead text so far, and when its last key came (an event time stamp). */
  #typed = '';
  #typedAt = Number.NEGATIVE_INFINITY;
  /** Buttons: what follows the line their tray stands in. */
  #resize: ResizeObserver | null = null;

  constructor() {
    super();
    this.query = null;
    this.expanded = false;
    this.active = -1;
  }

  /** `dropdown`, `search`, `buttons` or `slashes` (the manifest default for an absent or unknown value). */
  get variant(): string {
    return this.stringAttribute('variant') ?? 'dropdown';
  }

  /** `<astl-option>` children in rendered order: view order, or per attempt with `shuffle` and a seed. */
  get options(): readonly Item[] {
    const items = this.childElements('astl-option').map(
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

  override connectedCallback(): void {
    super.connectedCallback();
    // Put elsewhere in the page: its tray follows the line there.
    if (this.hasUpdated) this.requestUpdate();
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    this.#resize?.disconnect();
    this.#resize = null;
  }

  protected override updated(): void {
    if (this.variant === 'buttons') this.#fitTray();
    if (!this.expanded || this.active < 0) return;
    this.renderRoot.querySelector('.option[data-active]')?.scrollIntoView({ block: 'nearest' });
  }

  protected override render(): TemplateResult {
    const options = this.options;
    if (this.example !== null) return this.#renderExample(options);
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
    const variant = this.variant;
    const control =
      variant === 'buttons' || variant === 'slashes'
        ? this.#buttons(options, common, variant === 'slashes')
        : this.#box(options, common, variant);
    const [inField, afterField] = this.afterControl(
      this.renderVerdict(verdict, { hiddenWord: true, id: 'verdict' }),
      solution === null
        ? nothing
        : html`<span class="solution" part="solution" id="solution"
            >${verdictIcon('correct')}<span class="astl-vh" lang=${ui.lang} dir=${ui.dir}
              >${this.t('ui.solution', { answer: solution.label })}</span
            ><span aria-hidden="true" lang=${ifDefined(solution.lang)} dir=${ifDefined(solution.dir)}
              >${solution.label}</span
            ></span
          >`,
    );
    return html`<span class="select" part="select"
        ><span class=${verdict === null ? 'field' : 'field verdict'}>${control}${inField}</span
        >${afterField}</span
      >${WORD_JOINER}`;
  }

  /**
   * The dropdown (a list, or with `native` a native select), the search list or the locked field, in one grid cell with
   * the sizer. A list whose options are all short (a letter or two, yes or no) is as wide as its longest option: it
   * shows a short sign for "Choose..." (`short`), unless the host asks for the whole word (`--astl-select-choose: full`,
   * as wide as it was).
   */
  #box(options: readonly Item[], common: Common, variant: string): TemplateResult {
    const choose = this.t('ui.choose');
    const native = this.booleanAttribute('native');
    const short =
      variant === 'dropdown' &&
      !native &&
      options.length > 0 &&
      options.every((option) => [...option.label].length <= SHORT_OPTION) &&
      getComputedStyle(this).getPropertyValue('--astl-select-choose').trim() !== 'full';
    const control = this.disabled
      ? this.#locked(options, common)
      : variant === 'search'
        ? this.#search(options, common)
        : native
          ? this.#dropdown(options, common, choose)
          : this.#list(options, common, choose, short);
    const sizes = [short ? SHORT_CHOOSE : choose, ...options.map((option) => option.label)];
    return html`<span class=${this.disabled ? 'box locked' : 'box'}
      >${control}<span class="sizer" aria-hidden="true"
        >${sizes.map((text, i) => html`${i > 0 ? html`<br />` : nothing}<span>${text}</span>`)}</span
      ></span
    >`;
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
        placeholder=${this.t('ui.choose')}
        .value=${live(this.query ?? picked?.label ?? '')}
        @input=${(event: Event) => this.#type((event.target as HTMLInputElement).value)}
        @keydown=${(event: KeyboardEvent) => this.#key(event)}
        @click=${() => (this.expanded ? this.#collapse() : this.#open(-1))}
        @blur=${() => this.#close()}
      />${
        common.verdict !== null && this.query === null && picked !== undefined
          ? html`<span class="control shown" aria-hidden="true" lang=${ifDefined(picked.lang)} dir=${ifDefined(picked.dir)}
              >${picked.label}</span
            >`
          : nothing
      }${icon('indicator', MAGNIFIER)}${this.#listbox(options, list, common, 'active')}`;
  }

  /**
   * The dropdown's list: the WAI-ARIA APG select-only combobox. The focus stays on this field; the option with visual
   * focus is its active descendant, and aria-selected marks the picked one.
   */
  #list(options: readonly Item[], common: Common, choose: string, short: boolean): TemplateResult {
    const picked = options.find((option) => option.id === this.value);
    const ui = this.uiLanguage;
    return html`<div
        part="control"
        class="control"
        role="combobox"
        tabindex="0"
        data-verdict=${ifDefined(common.verdict ?? undefined)}
        lang=${ifDefined(common.lang)}
        aria-label=${common.label}
        aria-expanded=${this.expanded ? 'true' : 'false'}
        aria-controls="listbox"
        aria-activedescendant=${this.expanded && this.active >= 0 ? `option-${this.active}` : nothing}
        aria-invalid=${common.verdict === 'incorrect' ? 'true' : nothing}
        aria-describedby=${ifDefined(common.describedBy)}
        @keydown=${this.#listKey}
        @click=${() => (this.expanded ? this.#collapse() : this.#show(this.#pickedIndex()))}
        @blur=${() => this.#collapse()}
      >${
        picked === undefined
          ? html`<span class="placeholder" part="placeholder" lang=${ui.lang} dir=${ui.dir}
              >${short ? html`<span aria-hidden="true">${SHORT_CHOOSE}</span><span class="astl-vh">${choose}</span>` : choose}</span
            >`
          : html`<span lang=${ifDefined(picked.lang)} dir=${ifDefined(picked.dir)}>${picked.label}</span>`
      }</div
      >${icon('indicator', CHEVRON)}${this.#listbox(options, options, common, 'picked')}`;
  }

  /**
   * The options under the field, shared by both lists: `items` (the search list's filtered ones), each with the id of
   * its place among `options`. aria-selected marks the picked option (dropdown list) or the active one (search, the
   * APG's list autocomplete); the parts name both states, so a host styles both lists alike.
   */
  #listbox(
    options: readonly Item[],
    items: readonly Item[],
    common: Common,
    selected: 'picked' | 'active',
  ): TemplateResult {
    return html`<div
        class="listbox"
        part="listbox"
        role="listbox"
        id="listbox"
        lang=${ifDefined(common.lang)}
        aria-label=${common.label}
        ?hidden=${!this.expanded}
        @mousedown=${(event: Event) => event.preventDefault()}
      >${items.map((item, i) => {
        const active = i === this.active;
        const picked = item.id === this.value;
        const part = `option${active ? ' option-active' : ''}${picked ? ' option-picked' : ''}`;
        return html`<div
            class="option"
            part=${part}
            role="option"
            id="option-${options.indexOf(item)}"
            lang=${ifDefined(item.lang)}
            dir=${ifDefined(item.dir)}
            aria-selected=${(selected === 'picked' ? picked : active) ? 'true' : 'false'}
            ?data-active=${active}
            ?data-picked=${picked}
            @click=${() => this.#pick(item)}
          >${icon('check', CHECK)}<span>${item.label}</span></div>`;
      })}</div>`;
  }

  /**
   * One native radio per option in a labelled radio group: the arrow keys move and pick, wrapping (the platform's own
   * radio group). Only the picked option (else the first) is a tab stop, so Shift+Tab lands there too.
   */
  #buttons(options: readonly Item[], common: Common, slashes = false): TemplateResult {
    const picked = options.findIndex((option) => option.id === this.value);
    // Locked: no tab stop (disabled radios take no focus).
    const stop = this.disabled ? -1 : Math.max(0, picked);
    const last = options.length - 1;
    const label = (option: Item, i: number) =>
      html`<label class=${slashes ? 'pick' : 'chip'} part="option"
        ><input
          class="astl-vh"
          type="radio"
          name="option"
          value=${option.id}
          tabindex=${i === stop ? 0 : -1}
          .checked=${live(option.id === this.value)}
          ?disabled=${this.disabled}
          aria-describedby=${ifDefined(common.describedBy)}
          @change=${() => this.updateValue(option.id)}
        /><span lang=${ifDefined(option.lang)} dir=${ifDefined(option.dir)}>${option.label}</span></label
      >`;
    // Slashes: each option with what is glued to it, "(" before the first, " /" after every one but the last, ")" after
    // the last; the text wraps only at the space after a slash.
    const item = (option: Item, i: number) =>
      !slashes
        ? html`${i > 0 ? SEPARATOR : nothing}${label(option, i)}`
        : html`${i > 0 ? ' ' : nothing}<span class="end"
              >${i === 0 ? OPEN : nothing}${label(option, i)}${i === last ? CLOSE : html` ${SLASH}`}</span
            >`;
    return html`<span
      part="control"
      class=${slashes ? 'control slashes' : 'control tray'}
      role="radiogroup"
      data-verdict=${ifDefined(common.verdict ?? undefined)}
      lang=${ifDefined(common.lang)}
      aria-label=${common.label}
      aria-invalid=${common.verdict === 'incorrect' ? 'true' : nothing}
      @keydown=${this.#keydown}
      >${options.map(item)}</span
    >`;
  }

  /**
   * Buttons on several rows make a box as wide as its line, whatever its rows take, on the baseline of its first row, so
   * the text after it (a full stop) stood at the line's end, far from them. The tray gets the width of its widest row, on
   * a line of its own as before (beside the words before it, its rows would stand over them), and its last row the
   * sentence's baseline: measured, since Safari puts a box of rows on its first one whatever the styles ask.
   */
  #fitTray(): void {
    const tray = this.renderRoot.querySelector<HTMLElement>('.tray');
    if (tray === null || !this.isConnected) return;
    const chips = [...tray.querySelectorAll<HTMLElement>('.chip')];
    this.#resize ??= followLine(this, [tray, ...chips], () => this.#fitTray());
    // On a page not shown there is nothing to measure: the observer tells when there is.
    if (tray.offsetWidth === 0) return;
    const field = tray.parentElement as HTMLElement;
    for (const name of ['inline-size', 'max-inline-size', 'vertical-align']) tray.style.removeProperty(name);
    field.removeAttribute('data-own');
    const box = tray.getBoundingClientRect();
    const rects = chips.map((chip) => chip.getBoundingClientRect());
    const [first, last] = [rects[0], rects.at(-1)];
    if (!first || !last || last.top < first.bottom) return;
    // Rectangles are in the screen's px, a size in the page's own.
    const px = tray.offsetWidth / box.width;
    const rise = baselineOf(chips.at(-1), 'beforeend') - baselineOf(chips[0], 'afterbegin');
    tray.style.setProperty('vertical-align', `${rise * px}px`);
    // Not in a table's cell, where lines break between whole words only (`--astl-inline-wrap: normal`): the cell's width
    // comes from what it holds, so a fit would feed on itself.
    if (getComputedStyle(this).getPropertyValue('--astl-inline-wrap').trim() === 'normal') return;
    // The rows start at one side of it: what the widest leaves at the other is the difference of the two.
    const left = Math.min(...rects.map((rect) => rect.left)) - box.left;
    const right = box.right - Math.max(...rects.map((rect) => rect.right));
    const spare = Math.abs(right - left);
    if (spare < 2) return;
    // A px more, for what the rectangles round off.
    tray.style.setProperty('inline-size', `${(box.width - spare) * px + 1}px`);
    // That width keeps the punctuation's room already. In a box as wide as its content (a speech bubble) the line is
    // now as wide as the tray: less that room, the rows no longer fitted.
    tray.style.setProperty('max-inline-size', '100%');
    // A line break before it moves it only where words stand before it on its line.
    const at = tray.offsetLeft;
    field.toggleAttribute('data-own', true);
    if (tray.offsetLeft === at) field.removeAttribute('data-own');
  }

  /** Buttons: Home and End pick the first and the last option, which radio groups do not do by themselves. */
  #keydown = (event: KeyboardEvent): void => {
    if ((event.key !== 'Home' && event.key !== 'End') || event.altKey || event.ctrlKey || event.metaKey)
      return;
    const radios = this.renderRoot.querySelectorAll('input');
    const radio = radios[event.key === 'Home' ? 0 : radios.length - 1];
    event.preventDefault();
    radio?.focus();
    radio?.click();
  };

  #locked(options: readonly Item[], common: Common): TemplateResult {
    const picked = options.find((option) => option.id === this.value);
    return html`<textarea
      part="control"
      class="control"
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

  /** Dropdown list: the index of the picked option, -1 when none is. */
  #pickedIndex(): number {
    return this.options.findIndex((option) => option.id === this.value);
  }

  /** Dropdown list: opens it (when it has options) with visual focus on `index` (-1 = none). */
  #show(index: number): void {
    this.expanded = this.options.length > 0;
    this.active = this.expanded ? index : -1;
  }

  /** Dropdown list: picks the option with visual focus, if one has it, and closes the list. */
  #commit(): void {
    const item = this.options[this.active];
    this.#collapse();
    if (item !== undefined) this.updateValue(item.id);
  }

  /** Dropdown list: a key within the type-ahead time of the last typed one. */
  #typing(time: number): boolean {
    return this.#typed !== '' && time - this.#typedAt <= TYPE_AHEAD_MS;
  }

  /**
   * Dropdown list type-ahead, as a native select's: a key within a second of the last one adds to the typed text, and
   * the visual focus goes to the first option from the active one on that starts with it, ignoring case and
   * diacritics in the content language (as the search does); one letter typed again moves on to the next option with
   * that letter. Text no option starts with starts over from the last key. Returns whether an option matched.
   */
  #typeAhead(key: string, time: number): boolean {
    const lang = this.contentLang;
    const forms = this.options.map((option) => searchForm(option.label, lang));
    const find = (typed: string): number => {
      const chars = [...typed];
      const again = chars.every((ch) => ch === chars[0]);
      const prefix = typedForm(again ? (chars[0] ?? '') : typed, lang);
      const from = again ? this.active + 1 : Math.max(this.active, 0);
      for (let i = 0; i < forms.length; i++) {
        const index = (from + i) % forms.length;
        if (prefix !== '' && forms[index]?.startsWith(prefix)) return index;
      }
      return -1;
    };
    const before = this.#typing(time) ? this.#typed : '';
    let typed = before + key;
    let index = find(typed);
    if (index < 0 && before !== '') {
      typed = key;
      index = find(typed);
    }
    this.#typed = index < 0 ? '' : typed;
    this.#typedAt = time;
    if (index >= 0) this.active = index;
    return index >= 0;
  }

  /**
   * Dropdown list keys (the APG select-only combobox): closed, Enter, Space and the arrows open it (Home and End on
   * the first and the last option); open, the arrows, Home, End, PageUp and PageDown move, Enter, Space and
   * Alt+ArrowUp pick and close, Escape closes, Tab picks and moves on. Typing opens it and jumps (type-ahead); Space
   * goes on typing while the typed text and a space start an option ("the p...").
   */
  #listKey = (event: KeyboardEvent): void => {
    if (event.ctrlKey || event.metaKey || event.isComposing) return;
    const { key } = event;
    const last = this.options.length - 1;
    const open = this.expanded;
    const handled = (): void => event.preventDefault();
    if (key === 'Tab') {
      if (open) this.#commit();
      return;
    }
    if (key === 'Escape') {
      if (!open) return;
      handled();
      event.stopPropagation();
      this.#collapse();
      return;
    }
    if (key === 'ArrowDown' || key === 'ArrowUp') {
      handled();
      if (!open) this.#show(this.#pickedIndex());
      else if (event.altKey) {
        if (key === 'ArrowUp') this.#commit();
      } else if (key === 'ArrowDown') this.active = this.active < 0 ? 0 : Math.min(this.active + 1, last);
      else this.active = this.active < 0 ? last : Math.max(this.active - 1, 0);
      return;
    }
    if (key === 'Home' || key === 'End') {
      handled();
      this.#show(key === 'Home' ? 0 : last);
      return;
    }
    if (key === 'PageUp' || key === 'PageDown') {
      if (!open) return;
      handled();
      this.active = key === 'PageDown' ? Math.min(this.active + PAGE, last) : Math.max(this.active - PAGE, 0);
      return;
    }
    if (key === ' ' && open && this.#typing(event.timeStamp) && this.#typeAhead(key, event.timeStamp)) {
      handled();
      return;
    }
    if (key === 'Enter' || key === ' ') {
      handled();
      if (open) this.#commit();
      else this.#show(this.#pickedIndex());
      return;
    }
    if ([...key].length === 1 && !event.altKey) {
      handled();
      if (!open) this.#show(this.#pickedIndex());
      this.#typeAhead(key, event.timeStamp);
    }
  };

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
  messages: selectUiMessages,
};
