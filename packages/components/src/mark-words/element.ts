import {
  type Answers,
  type ComponentManifest,
  FLAG_SELECTED,
  type MessageCatalog,
  type Units,
} from '@astl/core';
import { AstlElement, type ElementRegistration, verdictIcon } from '@astl/player';
import { RovingFocus } from '@astl/player/interaction';
import { badgeCss } from '@astl/tokens';
import {
  type CSSResultGroup,
  css,
  html,
  LitElement,
  nothing,
  type PropertyDeclarations,
  render,
  type TemplateResult,
  unsafeCSS,
} from 'lit';
import { live } from 'lit/directives/live.js';
import { blockStyles } from '../block-styles.js';
import { mathStyles } from '../math-styles.js';
import { textOf } from '../text-of.js';
import { markWordsManifest } from './manifest.js';
import { type Copy, copyOf, type MarkedWord } from './passage.js';
import { markWordsUiMessages } from './ui-messages.js';

const CATEGORY = 'astl-mark-category';

/** A colour words are marked in. */
interface Category {
  readonly id: string;
  /** Its number from 1: its style of line and the ids of its name. */
  readonly n: number;
  /** Its slot of the group palette. */
  readonly palette: number;
  readonly name: string;
}

/**
 * `<astl-mark-words>`: a passage in which the student selects words, under its prompt (the optional `<astl-prompt>`,
 * slotted into the legend with the hint, as in the other block types). The rest of the light DOM (the view's rich
 * text with its `<astl-mark-word>` children) is never shown: words sit deep in the text, where no slot reaches them,
 * so the shadow root shows a copy made once (views never change; passage.ts) in which each word is a checkbox, rendered
 * into its place. One tab stop for the passage (`RovingFocus` on the inline axis): a passage holds up to 100 words, and
 * Tab would cross them one by one. Variants change presentation only: `highlight` fills a selected word (and crosses it
 * out once checked wrong), `strike` crosses it out. Slots: one flag per word id (`'true'`).
 *
 * With `<astl-mark-category>` children the student picks a colour first, in a radio group above the text, and a word
 * takes the colour picked last: its slot holds that category's id. Colour is never the only cue: each category draws a
 * line of its own style under its words and under its name, and names them for screen readers.
 *
 * A mark inside a word (a letter, a syllable) has no box, so the word reads as one: a line under it, as every letter to
 * choose has, thicker once selected.
 */
export class MarkWordsElement extends AstlElement {
  static override manifest: ComponentManifest = markWordsManifest;
  static override messages: readonly MessageCatalog[] = markWordsUiMessages;

  static override shadowRootOptions: ShadowRootInit = {
    ...LitElement.shadowRootOptions,
    slotAssignment: 'manual',
  };

  static override properties: PropertyDeclarations = {
    marks: { state: true },
    colour: { state: true },
  };

  // Rich text the player styles in its canvas, here in the shadow root, where its copy is shown.
  static override styles: CSSResultGroup = [
    css`
      .text {
        line-height: 2.2;
      }
      .text :where(p, ul, ol, blockquote, figure) {
        margin-block: 0 var(--astl-space-3);
      }
      .text :where(h2, h3, h4) {
        margin-block: var(--astl-space-4) var(--astl-space-2);
        font-family: var(--astl-font-display);
        line-height: 1.25;
      }
      .text > :first-child {
        margin-block-start: 0;
      }
      .text > :last-child {
        margin-block-end: 0;
      }
      .text :where(ul, ol) {
        padding-inline-start: var(--astl-space-5);
      }
      .text blockquote {
        margin-inline: 0;
        padding-inline-start: var(--astl-space-4);
        border-inline-start: var(--astl-outline-width) solid var(--astl-line);
      }
      .text hr {
        margin-block: 0 var(--astl-space-3);
        border: 0;
        border-block-start: 1px solid;
        color: var(--astl-ink-muted);
      }
      .text img {
        max-inline-size: 100%;
        block-size: auto;
        vertical-align: middle;
      }
      .text figure {
        margin-inline: 0;
        line-height: var(--astl-line-height-content);
      }
      .text figure :is(img, astl-figure, astl-music) {
        display: block;
      }
      .text figcaption {
        margin-block-start: var(--astl-space-2);
        color: var(--astl-ink-muted);
        font-size: var(--astl-size-small);
      }
      .text a[href] {
        color: var(--astl-accent);
      }
      .text code {
        font-family: var(--astl-font-mono);
        font-size: 0.9em;
      }
      .text mark {
        background: var(--astl-warning-soft);
        color: var(--astl-ink);
      }
    `,
    // Badges in the passage, as the player draws them in its canvas.
    unsafeCSS(badgeCss('.text astl-badge')),
    // A word is a chip that moves to the next line whole (a long one wraps inside it), at least 24 px tall (WCAG
    // 2.5.8, inline targets), on lines far enough apart that chips never touch, also in the line height of an author's
    // style: their margin stays in the line's height. Selected: the theme's selection fill and a thicker lower edge (in
    // hc the selected bar: its shape in every theme), or crossed out and muted in `strike`; a word checked wrong in
    // `highlight` is crossed out too. Its verdict icon stands at the end of the chip, in the room the chip then makes.
    css`
      .place {
        text-indent: 0;
        white-space: nowrap;
      }
      .word {
        display: inline-block;
        box-sizing: border-box;
        max-inline-size: 100%;
        line-height: 1.4;
        white-space: normal;
        overflow-wrap: anywhere;
        cursor: pointer;
      }
      .word[aria-disabled] {
        cursor: default;
      }
      .boxed {
        margin-block: 1px;
        padding-block: 0.1em;
        padding-inline: var(--astl-space-1);
        border: var(--astl-outline-width) solid var(--astl-outline);
        border-radius: var(--astl-radius-s);
        hyphens: auto;
      }
      .boxed[data-picked] {
        border-color: var(--astl-selected);
        border-block-end-width: max(calc(2 * var(--astl-outline-width)), var(--astl-selected-bar));
        background: var(--astl-selected-soft);
        font-weight: var(--astl-selected-weight);
      }
      :host([variant='strike']) .word[data-picked]:not([data-verdict], [data-line]) {
        background: none;
        color: var(--astl-ink-muted);
      }
      :host([variant='strike']) .boxed[data-picked]:not([data-line]),
      .boxed[data-verdict='incorrect'] {
        text-decoration: line-through var(--astl-outline-width);
      }
      .boxed[data-verdict] {
        padding-inline-end: calc(2 * var(--astl-space-1) + 1.1em);
      }
      .boxed + .astl-verdict {
        margin-inline: calc(-1.1em - var(--astl-space-1) - var(--astl-outline-width))
          calc(var(--astl-space-1) + var(--astl-outline-width));
        vertical-align: middle;
        pointer-events: none;
      }
    `,
    // A letter or a part of a word has no box, so the word around it stays one: only a line under it, as wide as the
    // letter's place, thicker on a fill once it is selected (`strike`: across it). It is the underline of letters no one
    // sees, laid over the place: only a text's line can be wavy, and that of a narrow letter would show no style. In a
    // word split into such parts each is at least 24 px wide; between plain letters it keeps their spacing, and the room
    // that takes a tap is that wide, under its neighbours. Its verdict icon stands above it, between the lines. Neither
    // the room nor the icon goes past the end of the word, where it could make a line too wide.
    css`
      .place.inside {
        position: relative;
        display: inline-block;
        line-height: 1.4;
      }
      .place.inside::before {
        content: '';
        position: absolute;
        inset-block: 0;
        inset-inline: min(0px, calc((100% - 24px) / 2));
        cursor: pointer;
      }
      .place.inside:last-child::before {
        inset-inline: min(0px, calc(100% - 24px)) 0;
      }
      .inner {
        position: relative;
        z-index: 1;
        min-inline-size: 0.4em;
        padding-block-end: 0.1em;
        text-align: center;
        --astl-mark-line: solid;
        --astl-mark-color: var(--astl-outline);
        --astl-mark-width: var(--astl-outline-width);
      }
      .split > .inner {
        min-inline-size: 24px;
        padding-inline: 1px;
      }
      .inner::after {
        content: 'xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx' / '';
        position: absolute;
        inset-block: 0;
        inset-inline: 1px;
        overflow-x: clip;
        color: transparent;
        letter-spacing: 0;
        text-align: start;
        text-decoration: underline var(--astl-mark-line) var(--astl-mark-width) var(--astl-mark-color);
        text-decoration-skip-ink: none;
        text-underline-offset: 0.15em;
        white-space: nowrap;
        pointer-events: none;
        forced-color-adjust: none;
      }
      .split > .inner::after {
        inset-inline: 2px;
      }
      .inner[data-picked] {
        background: var(--astl-selected-soft);
        --astl-mark-color: var(--astl-selected);
        --astl-mark-width: max(calc(2 * var(--astl-outline-width)), var(--astl-selected-bar));
      }
      .inner[data-verdict] {
        background: var(--astl-verdict-soft);
      }
      .inner[data-verdict]:not([data-line]) {
        --astl-mark-line: var(--astl-verdict-border);
        --astl-mark-color: var(--astl-verdict-color);
      }
      :host([variant='strike']) .inner[data-picked]::after {
        text-decoration-line: line-through;
      }
      .split > .inner:focus-visible {
        outline-offset: calc(-1 * var(--astl-focus-width));
      }
      .inner + .astl-verdict {
        position: absolute;
        inset-block-end: 100%;
        inset-inline: 0;
        justify-content: center;
        font-size: var(--astl-size-small);
        pointer-events: none;
      }
      .place.inside:last-child > .astl-verdict {
        inset-inline: min(0px, calc(100% - 1.1em)) 0;
      }
    `,
    // A word around such letters moves to the next line whole, and breaks inside only where it is wider than the line;
    // one split into parts has more room after it, as its letters do. A passage of letters or parts is larger.
    css`
      .whole {
        display: inline-block;
        max-inline-size: 100%;
        text-indent: 0;
      }
      .apart {
        margin-inline-end: 0.4em;
      }
      .text:not([data-marks='words']) {
        font-size: 1.5em;
        line-height: 2.1;
      }
      .text:not([data-marks='words']) :where(ul, ol) {
        padding-inline-start: 1.4em;
      }
    `,
    // The colours: pills with their names, one of them chosen (a doubled edge, its fill and a tick in its dot), 44 px
    // tall. Read only, they are the key to the marks: no choice, a quieter edge.
    css`
      .categories {
        display: flex;
        flex-wrap: wrap;
        gap: var(--astl-space-2);
        margin-block-end: var(--astl-space-3);
        font-size: var(--astl-size-ui);
      }
      .category {
        box-sizing: border-box;
        display: inline-flex;
        align-items: center;
        gap: var(--astl-space-2);
        max-inline-size: 100%;
        min-block-size: var(--astl-target-min);
        padding-block: var(--astl-space-1);
        padding-inline: var(--astl-space-3) var(--astl-space-4);
        border: var(--astl-outline-width) solid var(--astl-line);
        border-radius: calc(var(--astl-target-min) / 2);
        font-weight: 600;
        line-height: 1.4;
      }
      label.category {
        border-color: var(--astl-outline);
        background: var(--astl-surface);
        cursor: pointer;
      }
      .category[data-chosen] {
        border-color: var(--astl-group);
        background: var(--astl-group-soft);
        box-shadow: inset 0 0 0 var(--astl-outline-width) var(--astl-group);
      }
      .dot {
        appearance: none;
        flex: none;
        box-sizing: border-box;
        display: grid;
        place-content: center;
        inline-size: 1.25rem;
        block-size: 1.25rem;
        margin: 0;
        border: var(--astl-outline-width) solid var(--astl-group);
        border-radius: 50%;
        background: var(--astl-group);
        color: var(--astl-surface);
        cursor: inherit;
      }
      .dot:checked::before {
        content: '';
        inline-size: 0.8rem;
        block-size: 0.8rem;
        background: currentColor;
        clip-path: polygon(12% 50%, 0 63%, 38% 100%, 100% 22%, 86% 9%, 38% 72%);
      }
      .name {
        min-inline-size: 0;
        overflow-wrap: anywhere;
        hyphens: auto;
      }
      @media (forced-colors: active) {
        input.dot {
          appearance: auto;
        }
      }
    `,
    // A mark in a colour: that colour's edge, fill and line, each line in a style of its own, as under the colour's name,
    // so the colours differ without being seen as colours; chips have room for it below their text. The line stays when
    // the word is checked, as the verdict takes the edge and the fill. In `strike` it crosses the word out.
    css`
      .text[data-colours] .boxed {
        padding-block-end: 0.25em;
      }
      .name,
      .boxed[data-line] {
        text-decoration: underline var(--astl-group-line) var(--astl-group-width) var(--astl-group);
        text-decoration-skip-ink: none;
        text-underline-offset: 0.2em;
      }
      .boxed[data-line] {
        border-block-end-width: var(--astl-outline-width);
        border-color: var(--astl-group);
        background: var(--astl-group-soft);
      }
      .inner[data-line] {
        --astl-mark-color: var(--astl-group);
        --astl-mark-line: var(--astl-group-line);
      }
      .inner[data-line]:not([data-verdict]) {
        background: var(--astl-group-soft);
      }
      :host([variant='strike']) .boxed[data-line] {
        text-decoration-line: line-through;
      }
      [data-line] {
        --astl-group-line: solid;
        --astl-group-width: calc(1.5 * var(--astl-outline-width));
      }
      [data-line='2'] {
        --astl-group-line: double;
      }
      [data-line='3'] {
        --astl-group-line: dotted;
      }
      [data-line='4'] {
        --astl-group-line: wavy;
      }
      :is([data-line='2'], [data-line='4']) {
        --astl-group-width: var(--astl-outline-width);
      }
      .inner:is([data-line='2'], [data-line='4']) {
        --astl-mark-width: calc(1.5 * var(--astl-outline-width));
      }
    `,
    unsafeCSS(
      Array.from(
        { length: 8 },
        (_, i) =>
          `[data-palette='${i + 1}']{--astl-group:var(--astl-palette-${i + 1});--astl-group-soft:var(--astl-palette-${i + 1}-soft)}`,
      ).join(''),
    ),
    css`
      .group-verdict,
      .solution {
        margin-block: var(--astl-space-3) 0;
      }
      .solution {
        display: grid;
        gap: var(--astl-space-1);
        font-size: var(--astl-size-ui);
        padding-block: var(--astl-space-2);
        padding-inline: var(--astl-space-3);
        border: var(--astl-outline-width) solid var(--astl-line);
        border-radius: var(--astl-radius-m);
      }
      .letters {
        font-weight: 400;
      }
      .letters b {
        font-weight: 700;
        text-decoration: underline var(--astl-outline-width);
        text-decoration-skip-ink: none;
      }
    `,
    mathStyles,
    blockStyles,
  ];

  /** Selected word ids, each with what its slot holds: `'true'`, or the id of its category. */
  declare protected marks: ReadonlyMap<string, string>;
  /** The id of the category picked last; none yet: the first one. */
  declare protected colour: string;
  readonly #roving: RovingFocus;
  #copy: Copy | null = null;

  constructor() {
    super();
    this.marks = new Map();
    this.colour = '';
    this.#roving = new RovingFocus(this, {
      axis: 'inline',
      count: () => this.slotIds.length,
      item: (i) => this.renderRoot.querySelectorAll<HTMLElement>('[part~="word"]')[i] ?? null,
    });
  }

  /** The `<astl-mark-word>` children with an id, in reading order. */
  get words(): HTMLElement[] {
    return [...this.querySelectorAll<HTMLElement>('astl-mark-word')].filter((word) => word.id !== '');
  }

  /** The colours words are marked in, in view order; none in a passage where a word is selected or not. */
  get #categories(): readonly Category[] {
    const elements = this.childElements(CATEGORY);
    const named = elements.map((el) => Number(el.getAttribute('palette')) || null);
    const free = [1, 2, 3, 4, 5, 6, 7, 8].filter((slot) => !named.includes(slot));
    return elements.map((el, i) => ({
      id: el.id,
      n: i + 1,
      palette: named[i] ?? free.shift() ?? 1,
      name: textOf(el),
    }));
  }

  get slotIds(): readonly string[] {
    return this.id === '' ? [] : this.words.map((word) => word.id);
  }

  getAnswers(): Answers {
    return Object.fromEntries(this.marks);
  }

  setAnswers(answers: Answers): void {
    const known = new Set(this.slotIds);
    const categories = this.childElements(CATEGORY).map((el) => el.id);
    const values = new Set(categories.length === 0 ? [FLAG_SELECTED] : categories);
    const next = new Map(this.marks);
    for (const [id, value] of Object.entries(answers)) {
      if (!known.has(id)) continue;
      if (values.has(value)) next.set(id, value);
      else next.delete(id);
    }
    this.marks = next;
  }

  units(): Units {
    return { answered: this.marks.size > 0 ? 1 : 0, total: 1 };
  }

  protected override render(): TemplateResult {
    this.#copy ??= this.#build();
    const { text, words, marks } = this.#copy;
    const categories = this.#categories;
    words.forEach((word, i) => {
      const category = categories.find(({ id }) => id === this.marks.get(word.id));
      render(this.#renderWord(word, i, category), word.place, { host: this });
    });
    const ui = this.uiLanguage;
    const variant = this.stringAttribute('variant') ?? '';
    const hint = categories.length > 0 ? 'ui.hint.categories' : `ui.hint.${variant}`;
    return html`<fieldset>
      <legend part="prompt">
        <slot data-tag="astl-prompt"></slot>
        <span class="hint" id="hint" part="hint" lang=${ui.lang} dir=${ui.dir}>${this.t(hint, { variant, marks })}</span>
      </legend>
      ${categories.length === 0 ? nothing : this.#renderCategories(categories)}
      ${text}${this.#renderAround(this.#copy)}${this.renderGroupVerdict()}${this.solution === null ? nothing : this.#renderSolution(this.#copy, categories)}
    </fieldset>`;
  }

  /** The words around the letters to select, which describe them: said alone, a letter could be from any word. */
  #renderAround({ words, plain }: Copy): TemplateResult[] {
    const around = new Map(
      words.flatMap((word) => (word.around === null ? [] : [[word.around.from, word.around.to]])),
    );
    return [...around].map(
      ([from, to]) =>
        html`<span id="around-${from}" lang=${this.contentLang || nothing} hidden>${plain.slice(from, to)}</span>`,
    );
  }

  /** The passage's copy, as a group named by the hint. */
  #build(): Copy {
    const copy = copyOf(this);
    const { text, words, marks } = copy;
    // On the place, as the room that takes a tap may be wider than a letter.
    words.forEach((word, i) => {
      word.place.addEventListener('click', () => this.#toggle(word, i));
    });
    text.className = 'text';
    text.dataset.marks = marks;
    text.toggleAttribute('data-colours', this.childElements(CATEGORY).length > 0);
    text.setAttribute('part', 'mark-words');
    text.setAttribute('role', 'group');
    text.setAttribute('aria-labelledby', 'hint');
    if (this.contentLang !== '') text.lang = this.contentLang;
    return copy;
  }

  /** The category the next word is marked in. */
  #chosen(categories: readonly Category[]): Category | undefined {
    return categories.find(({ id }) => id === this.colour) ?? categories[0];
  }

  /** The colours to choose from: a radio group; once nothing can change, only the key to them. */
  #renderCategories(categories: readonly Category[]): TemplateResult {
    const ui = this.uiLanguage;
    const chosen = this.#chosen(categories);
    const name = ({ id, n }: Category) =>
      html`<span class="name" id="category-${n}" lang=${this.contentLang || nothing}
        ><slot data-category=${id}></slot
      ></span>`;
    return html`<div
      class="categories"
      part="categories"
      role=${this.disabled ? 'group' : 'radiogroup'}
      aria-label=${this.t('ui.categories')}
      lang=${ui.lang}
      dir=${ui.dir}
    >
      ${categories.map((category) =>
        this.disabled
          ? html`<span class="category" part="category" data-palette=${category.palette} data-line=${category.n}
              ><span class="dot"></span>${name(category)}</span
            >`
          : html`<label
              class="category astl-ring"
              part="category"
              data-palette=${category.palette}
              data-line=${category.n}
              ?data-chosen=${category === chosen}
              ><input
                class="dot"
                type="radio"
                name="category"
                .value=${category.id}
                .checked=${live(category === chosen)}
                @change=${() => {
                  this.colour = category.id;
                }}
              />${name(category)}</label
            >`,
      )}
    </div>`;
  }

  /**
   * The words to select, under the text, one line per category where there are any: a mark next to each word in the
   * text would read like the verdict of a word checked correct.
   */
  #renderSolution({ words, marks, plain }: Copy, categories: readonly Category[]): TemplateResult {
    const ui = this.uiLanguage;
    const line = (label: TemplateResult, value: string) => {
      const right = words.filter((word) => this.solution?.[word.id] === value);
      return right.length === 0
        ? nothing
        : html`<p class="astl-solution">${verdictIcon('correct')}${label} ${this.#renderWords(right, plain)}</p>`;
    };
    const key = `ui.solution.${this.stringAttribute('variant')}`;
    return html`<div class="solution" part="solution">
      ${
        categories.length === 0
          ? line(
              html`<span class="astl-solution-label" lang=${ui.lang} dir=${ui.dir}>${this.t(key, { marks })}</span>`,
              FLAG_SELECTED,
            )
          : categories.map(({ id, name }) =>
              line(
                html`<span class="astl-solution-label"><bdi lang=${this.contentLang || nothing}>${name}</bdi>:</span>`,
                id,
              ),
            )
      }
    </div>`;
  }

  /**
   * The right words of a line of the solution. Letters and parts are shown in their words, underlined, and read after
   * them ("rower: o, e").
   */
  #renderWords(right: readonly MarkedWord[], plain: string): TemplateResult {
    const lang = this.contentLang || nothing;
    const said = ({ start, end }: MarkedWord) => plain.slice(start, end).replace(/\s+/g, ' ').trim();
    if (right.every((word) => word.around === null))
      return html`<bdi lang=${lang}>${right.map(said).join(', ')}</bdi>`;
    const shown: TemplateResult[] = [];
    const read: string[] = [];
    for (const word of right) {
      const { from, to } = word.around ?? { from: word.start, to: word.end };
      const parts = right.filter(({ start, end }) => start >= from && end <= to);
      if (parts[0] !== word) continue;
      const ends = [from, ...parts.map((part) => part.end)];
      const letters = parts.map(
        (part, i) => html`${plain.slice(ends[i], part.start)}<b>${plain.slice(part.start, part.end)}</b>`,
      );
      shown.push(html`${shown.length === 0 ? '' : ', '}${letters}${plain.slice(ends.at(-1), to)}`);
      read.push(
        word.around === null ? said(word) : `${plain.slice(from, to)}: ${parts.map(said).join(', ')}`,
      );
    }
    return html`<bdi class="letters" lang=${lang} aria-hidden="true">${shown}</bdi
      ><bdi class="astl-vh" lang=${lang}>${read.join('; ')}</bdi>`;
  }

  #renderWord(word: MarkedWord, i: number, category: Category | undefined): TemplateResult {
    const picked = this.marks.has(word.id);
    const verdict = picked ? this.slotVerdict(word.id) : null;
    const about = [
      ...(word.around === null ? [] : [`around-${word.around.from}`]),
      ...(category === undefined ? [] : [`category-${category.n}`]),
      ...(verdict === null ? [] : [`verdict-${i}`]),
    ];
    return html`<span
        class=${word.around === null ? 'word boxed astl-box' : 'word inner'}
        part="word"
        role="checkbox"
        data-id=${word.id}
        data-palette=${category?.palette ?? nothing}
        data-line=${category?.n ?? nothing}
        aria-checked=${picked ? 'true' : 'false'}
        aria-disabled=${this.disabled ? 'true' : nothing}
        aria-describedby=${about.join(' ') || nothing}
        tabindex=${this.disabled ? nothing : this.#roving.tabIndex(i)}
        data-verdict=${verdict ?? nothing}
        ?data-picked=${picked}
        @keydown=${(event: KeyboardEvent) => this.#keydown(event, word, i)}
        >${word.content}</span
      >${this.renderVerdict(verdict, { hiddenWord: true, id: `verdict-${i}` })}`;
  }

  /** Marks the word, in the colour chosen last where there are any; a second time in the same one takes the mark off. */
  #toggle({ id, place }: MarkedWord, i: number): void {
    if (this.disabled) return;
    this.#roving.focus(i);
    const category = this.#chosen(this.#categories);
    const mark = category?.id ?? FLAG_SELECTED;
    const next = new Map(this.marks);
    const picked = next.get(id) !== mark;
    if (picked) next.set(id, mark);
    else next.delete(id);
    this.marks = next;
    this.emitChange({ [id]: picked ? mark : '' });
    // A change of colour changes no state a screen reader says by itself.
    if (picked && category !== undefined)
      this.announce(
        this.t('ui.marked', { word: textOf(place.querySelector('.word')), category: category.name }),
      );
  }

  #keydown(event: KeyboardEvent, word: MarkedWord, i: number): void {
    if (event.key !== ' ' && event.key !== 'Enter') {
      this.#roving.keydown(event, i);
      return;
    }
    event.preventDefault();
    if (!event.repeat) this.#toggle(word, i);
  }
}

export const markWordsElement: ElementRegistration = {
  manifest: markWordsManifest,
  element: MarkWordsElement,
  messages: markWordsUiMessages,
};
