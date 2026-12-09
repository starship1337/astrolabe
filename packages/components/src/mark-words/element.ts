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
import { blockStyles } from '../block-styles.js';
import { mathStyles } from '../math-styles.js';
import { markWordsManifest } from './manifest.js';
import { markWordsUiMessages } from './ui-messages.js';

const WORD = 'astl-mark-word';

/** The copy of a passage the shadow root shows: its rich text with an empty place per word, and each word's text. */
interface Copy {
  readonly text: HTMLElement;
  readonly places: readonly HTMLElement[];
  readonly words: readonly (readonly Node[])[];
}

/**
 * `<astl-mark-words>`: a passage in which the student selects words, under its prompt (the optional `<astl-prompt>`,
 * slotted into the legend with the hint, as in the other block types). The rest of the light DOM (the view's rich
 * text with its `<astl-mark-word>` children) is never shown: words sit deep in the text, where no slot reaches them,
 * so the shadow root shows a copy made once (views never change) in which each word is a checkbox, rendered into its place. One tab
 * stop for the passage (`RovingFocus` on the inline axis): a passage holds up to 100 words, and Tab would cross them
 * one by one. Variants change presentation only: `highlight` fills a selected word (and crosses it out once checked
 * wrong), `strike` crosses it out. Slots: one flag per word id (`'true'`).
 */
export class MarkWordsElement extends AstlElement {
  static override manifest: ComponentManifest = markWordsManifest;
  static override messages: readonly MessageCatalog[] = markWordsUiMessages;

  static override shadowRootOptions: ShadowRootInit = {
    ...LitElement.shadowRootOptions,
    slotAssignment: 'manual',
  };

  static override properties: PropertyDeclarations = {
    selected: { state: true },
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
      .text figure img {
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
    // A word is a chip that moves to the next line whole (a long one wraps inside it), with its verdict icon, at
    // least 24 px tall (WCAG 2.5.8, inline targets), on lines far enough apart that chips never touch, also in the line
    // height of an author's style: their margin stays in the line's height. Selected: the
    // theme's selection fill and a thicker lower edge (in hc the selected bar: its shape in every theme), or crossed
    // out and muted in `strike`; a word checked wrong in `highlight` is crossed out too.
    css`
      .place {
        white-space: nowrap;
      }
      .word {
        display: inline-block;
        box-sizing: border-box;
        max-inline-size: 100%;
        margin-block: 1px;
        padding-block: 0.1em;
        padding-inline: var(--astl-space-1);
        border: var(--astl-outline-width) solid var(--astl-outline);
        border-radius: var(--astl-radius-s);
        line-height: 1.4;
        white-space: normal;
        overflow-wrap: anywhere;
        hyphens: auto;
        cursor: pointer;
      }
      .word[aria-disabled] {
        cursor: default;
      }
      .word[data-picked] {
        border-color: var(--astl-selected);
        border-block-end-width: max(calc(2 * var(--astl-outline-width)), var(--astl-selected-bar));
        background: var(--astl-selected-soft);
        font-weight: var(--astl-selected-weight);
      }
      :host([variant='strike']) .word[data-picked]:not([data-verdict]) {
        background: none;
        color: var(--astl-ink-muted);
      }
      :host([variant='strike']) .word[data-picked],
      .word[data-verdict='incorrect'] {
        text-decoration: line-through var(--astl-outline-width);
      }
      .word + .astl-verdict {
        padding-inline-start: var(--astl-space-1);
        vertical-align: middle;
      }
      .group-verdict,
      .solution {
        margin-block: var(--astl-space-3) 0;
      }
      .solution {
        padding-block: var(--astl-space-2);
        padding-inline: var(--astl-space-3);
        border: var(--astl-outline-width) solid var(--astl-line);
        border-radius: var(--astl-radius-m);
      }
    `,
    mathStyles,
    blockStyles,
  ];

  /** Selected word ids. */
  declare protected selected: ReadonlySet<string>;
  readonly #roving: RovingFocus;
  #copy: Copy | null = null;

  constructor() {
    super();
    this.selected = new Set();
    this.#roving = new RovingFocus(this, {
      axis: 'inline',
      count: () => this.slotIds.length,
      item: (i) => this.renderRoot.querySelectorAll<HTMLElement>('[part~="word"]')[i] ?? null,
    });
  }

  /** The `<astl-mark-word>` children with an id, in reading order. */
  get words(): HTMLElement[] {
    return [...this.querySelectorAll<HTMLElement>(WORD)].filter((word) => word.id !== '');
  }

  get slotIds(): readonly string[] {
    return this.id === '' ? [] : this.words.map((word) => word.id);
  }

  getAnswers(): Answers {
    return Object.fromEntries([...this.selected].map((id) => [id, FLAG_SELECTED]));
  }

  setAnswers(answers: Answers): void {
    const known = new Set(this.slotIds);
    const next = new Set(this.selected);
    for (const [id, value] of Object.entries(answers)) {
      if (!known.has(id)) continue;
      if (value === FLAG_SELECTED) next.add(id);
      else next.delete(id);
    }
    this.selected = next;
  }

  units(): Units {
    return { answered: this.selected.size > 0 ? 1 : 0, total: 1 };
  }

  protected override render(): TemplateResult {
    this.#copy ??= this.#build();
    const { text, places, words } = this.#copy;
    const ids = this.slotIds;
    places.forEach((place, i) => {
      render(this.#renderWord(ids[i] ?? '', i, words[i] ?? []), place, { host: this });
    });
    const ui = this.uiLanguage;
    const variant = this.stringAttribute('variant');
    return html`<fieldset>
      <legend part="prompt">
        <slot data-tag="astl-prompt"></slot>
        <span class="hint" id="hint" part="hint" lang=${ui.lang} dir=${ui.dir}>${this.t(`ui.hint.${variant}`)}</span>
      </legend>
      ${text}${this.renderGroupVerdict()}${this.solution === null ? nothing : this.#renderSolution(variant)}
    </fieldset>`;
  }

  /**
   * The words to select, under the text: a mark next to each word in the text would read like the verdict of a
   * word checked correct.
   */
  #renderSolution(variant: string | null): TemplateResult {
    const right = this.words
      .filter((word) => this.solution?.[word.id] === FLAG_SELECTED)
      .map((word) => (word.textContent ?? '').replace(/\s+/g, ' ').trim());
    const ui = this.uiLanguage;
    return html`<p class="solution astl-solution" part="solution">
      ${verdictIcon('correct')}<span class="astl-solution-label" lang=${ui.lang} dir=${ui.dir}
        >${this.t(`ui.solution.${variant}`)}</span
      >
      <bdi lang=${this.contentLang || nothing}>${right.join(', ')}</bdi>
    </p>`;
  }

  /** The copy of the light DOM, each word replaced by an empty place, as a group named by the hint. */
  #build(): Copy {
    const text = document.createElement('div');
    text.className = 'text';
    text.setAttribute('part', 'mark-words');
    text.setAttribute('role', 'group');
    text.setAttribute('aria-labelledby', 'hint');
    if (this.contentLang !== '') text.lang = this.contentLang;
    const places: HTMLElement[] = [];
    const words: Node[][] = [];
    const copy = (node: Node): Node => {
      if (node instanceof Element && node.localName === WORD && node.id !== '') {
        const place = document.createElement('span');
        place.className = 'place';
        places.push(place);
        words.push(Array.from(node.childNodes, (child) => child.cloneNode(true)));
        return place;
      }
      const shell = node.cloneNode(false);
      for (const child of node.childNodes) shell.appendChild(copy(child));
      return shell;
    };
    // The prompt leads the passage: shown in the legend (slotted), never in the copy.
    for (const child of this.childNodes) {
      if (!(child instanceof Element && child.localName === 'astl-prompt')) text.append(copy(child));
    }
    return { text, places, words };
  }

  #renderWord(id: string, i: number, content: readonly Node[]): TemplateResult {
    const picked = this.selected.has(id);
    const verdict = picked ? this.slotVerdict(id) : null;
    return html`<span
        class="word astl-box"
        part="word"
        role="checkbox"
        data-id=${id}
        aria-checked=${picked ? 'true' : 'false'}
        aria-disabled=${this.disabled ? 'true' : nothing}
        aria-describedby=${verdict === null ? nothing : `verdict-${i}`}
        tabindex=${this.disabled ? nothing : this.#roving.tabIndex(i)}
        data-verdict=${verdict ?? nothing}
        ?data-picked=${picked}
        @click=${() => this.#toggle(id, i)}
        @keydown=${(event: KeyboardEvent) => this.#keydown(event, id, i)}
        >${content}</span
      >${this.renderVerdict(verdict, { hiddenWord: true, id: `verdict-${i}` })}`;
  }

  #toggle(id: string, i: number): void {
    if (this.disabled) return;
    this.#roving.focus(i);
    const next = new Set(this.selected);
    const picked = !next.delete(id);
    if (picked) next.add(id);
    this.selected = next;
    this.emitChange({ [id]: picked ? FLAG_SELECTED : '' });
  }

  #keydown(event: KeyboardEvent, id: string, i: number): void {
    if (event.key !== ' ' && event.key !== 'Enter') {
      this.#roving.keydown(event, i);
      return;
    }
    event.preventDefault();
    if (!event.repeat) this.#toggle(id, i);
  }
}

export const markWordsElement: ElementRegistration = {
  manifest: markWordsManifest,
  element: MarkWordsElement,
  messages: markWordsUiMessages,
};
