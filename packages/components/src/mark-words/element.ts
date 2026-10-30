import {
  type Answers,
  type ComponentManifest,
  FLAG_SELECTED,
  type MessageCatalog,
  type Units,
} from '@astrolabe/core';
import { AstlElement, type ElementRegistration, verdictIcon } from '@astrolabe/player';
import { RovingFocus } from '@astrolabe/player/interaction';
import {
  type CSSResultGroup,
  css,
  html,
  nothing,
  type PropertyDeclarations,
  render,
  type TemplateResult,
} from 'lit';
import { blockStyles } from '../block-styles.js';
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
 * `<astl-mark-words>`: a passage in which the student selects words. The light DOM (the view's rich text with its
 * `<astl-mark-word>` children) is never shown: words sit deep in the text, where no slot reaches them, so the shadow
 * root shows a copy made once (views never change) in which each word is a checkbox, rendered into its place. One tab
 * stop for the passage (`RovingFocus` on the inline axis): a passage holds up to 100 words, and Tab would cross them
 * one by one. Variants change presentation only: `highlight` fills a selected word (and crosses it out once checked
 * wrong), `strike` crosses it out. Slots: one flag per word id (`'true'`).
 */
export class MarkWordsElement extends AstlElement {
  static override manifest: ComponentManifest = markWordsManifest;
  static override messages: readonly MessageCatalog[] = markWordsUiMessages;

  static override properties: PropertyDeclarations = {
    selected: { state: true },
  };

  // Rich text the player styles in its canvas, here in the shadow root, where its copy is shown.
  static override styles: CSSResultGroup = [
    css`
      .hint {
        margin-block: 0 var(--astl-space-3);
        color: var(--astl-ink-muted);
        font-size: var(--astl-size-ui);
      }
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
    // A word is a chip in the text, at least 24 px tall (WCAG 2.5.8, inline targets), lines far enough apart that
    // chips never touch. Selected: the theme's selection fill and a thicker lower edge (its shape in every theme),
    // or crossed out and muted in `strike`; a word checked wrong in `highlight` is crossed out too.
    css`
      .word {
        padding-block: 0.1em;
        padding-inline: var(--astl-space-1);
        border: var(--astl-outline-width) solid var(--astl-line);
        border-radius: var(--astl-radius-s);
        overflow-wrap: anywhere;
        cursor: pointer;
      }
      .word[aria-disabled] {
        cursor: default;
      }
      .word[data-picked] {
        border-color: var(--astl-selected);
        border-block-end-width: calc(2 * var(--astl-outline-width));
        background: var(--astl-selected-soft);
        font-weight: var(--astl-selected-weight);
      }
      :host([variant='strike']) .word[data-picked] {
        background: none;
        color: var(--astl-ink-muted);
      }
      :host([variant='strike']) .word[data-picked],
      .word[data-verdict='incorrect'] {
        text-decoration: line-through var(--astl-outline-width);
      }
      .word[data-solution] {
        border-block-end: calc(2 * var(--astl-outline-width)) solid var(--astl-success);
      }
      .word + .astl-verdict,
      .mark {
        padding-inline-start: var(--astl-space-1);
        vertical-align: middle;
      }
      .mark {
        color: var(--astl-success);
      }
      .group-verdict {
        margin-block: var(--astl-space-3) 0;
      }
    `,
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
    return html`<p class="hint" id="hint" part="hint" lang=${ui.lang} dir=${ui.dir}>
        ${this.t(`ui.hint.${this.stringAttribute('variant')}`)}
      </p>
      ${text}${this.renderGroupVerdict()}`;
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
        places.push(place);
        words.push(Array.from(node.childNodes, (child) => child.cloneNode(true)));
        return place;
      }
      const shell = node.cloneNode(false);
      for (const child of node.childNodes) shell.appendChild(copy(child));
      return shell;
    };
    for (const child of this.childNodes) text.append(copy(child));
    return { text, places, words };
  }

  #renderWord(id: string, i: number, content: readonly Node[]): TemplateResult {
    const picked = this.selected.has(id);
    const verdict = picked ? this.slotVerdict(id) : null;
    // One indicator: a word checked correct needs no solution mark.
    const solution = this.solution?.[id] === FLAG_SELECTED && verdict !== 'correct';
    const described = [verdict === null ? '' : `verdict-${i}`, solution ? `solution-${i}` : '']
      .join(' ')
      .trim();
    const ui = this.uiLanguage;
    return html`<span
        class="word astl-box"
        part="word"
        role="checkbox"
        data-id=${id}
        aria-checked=${picked ? 'true' : 'false'}
        aria-disabled=${this.disabled ? 'true' : nothing}
        aria-describedby=${described === '' ? nothing : described}
        tabindex=${this.disabled ? nothing : this.#roving.tabIndex(i)}
        data-verdict=${verdict ?? nothing}
        ?data-picked=${picked}
        ?data-solution=${solution}
        @click=${() => this.#toggle(id, i)}
        @keydown=${(event: KeyboardEvent) => this.#keydown(event, id, i)}
        >${content}</span
      >${this.renderVerdict(verdict, { hiddenWord: true, id: `verdict-${i}` })}${
        solution
          ? html`<span class="mark" part="solution" id="solution-${i}"
              >${verdictIcon('correct')}<span class="astl-vh" lang=${ui.lang} dir=${ui.dir}
                >${this.t('ui.solutionMark')}</span
              ></span
            >`
          : nothing
      }`;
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
