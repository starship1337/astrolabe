import type { Answers, ComponentManifest, MessageCatalog, Units } from '@astl/core';
import { AstlElement, type ElementRegistration } from '@astl/player';
import { arrowDelta } from '@astl/player/interaction';
import {
  type CSSResultGroup,
  css,
  html,
  LitElement,
  nothing,
  type PropertyDeclarations,
  type TemplateResult,
} from 'lit';
import { blockStyles } from '../block-styles.js';
import { altOf } from '../text-of.js';
import { flashCardsManifest } from './manifest.js';
import { flashCardsUiMessages } from './ui-messages.js';

/** What a screen reader reads for light-DOM content: its text, pictures by their alt text. */
const spoken = (node: Node): string => {
  const alt = altOf(node);
  if (alt !== null) return ` ${alt} `;
  return node.nodeType === Node.TEXT_NODE
    ? (node.textContent ?? '')
    : [...node.childNodes].map(spoken).join('');
};

/**
 * `<astl-flash-cards>`: one card at a time, a button that turns it over; previous and next (or the arrow keys) move
 * between cards, round the deck. The n-th `<astl-front>` and the n-th `<astl-back>` of the view make card n, slotted
 * manually and never changed. Nothing is answered or stored: no slots, and the current card is not part of the attempt.
 */
export class FlashCardsElement extends AstlElement {
  static override manifest: ComponentManifest = flashCardsManifest;
  static override messages: readonly MessageCatalog[] = flashCardsUiMessages;
  static override shadowRootOptions: ShadowRootInit = {
    ...LitElement.shadowRootOptions,
    slotAssignment: 'manual',
  };

  static override properties: PropertyDeclarations = {
    current: { state: true },
    back: { state: true },
  };

  static override styles: CSSResultGroup = [
    css`
      .deck {
        display: flex;
        flex-direction: column;
        gap: var(--astl-space-3);
      }
      .hint {
        margin: 0;
        color: var(--astl-ink-muted);
        font-size: var(--astl-size-ui);
      }
      button {
        box-sizing: border-box;
        min-block-size: var(--astl-target-min);
        min-inline-size: var(--astl-target-min);
        margin: 0;
        padding-block: var(--astl-space-2);
        padding-inline: var(--astl-space-4);
        border: var(--astl-outline-width) solid var(--astl-outline);
        border-radius: var(--astl-radius-m);
        background: var(--astl-surface);
        color: var(--astl-ink);
        font: inherit;
        cursor: pointer;
      }
      .nav > button {
        flex: 1 1 auto;
        font-size: var(--astl-size-ui);
        font-weight: 600;
        white-space: nowrap;
      }
      .nav {
        display: flex;
        flex-wrap: wrap;
        justify-content: space-between;
        gap: var(--astl-space-2);
      }
    `,
    // The card: its position and side in a corner, the side's content in the middle, larger, as running text (its
    // formatting and pictures flow inline, centred); a word too long for the card hyphenates in the content's
    // language. The back is told apart by the words and the accent border, and by its fill where the theme has one.
    css`
      .card {
        display: flex;
        flex-direction: column;
        gap: var(--astl-space-3);
        inline-size: 100%;
        min-block-size: 12rem;
        padding: var(--astl-space-4);
        border-radius: var(--astl-radius-l);
      }
      .card[data-side='back'] {
        border-color: var(--astl-accent);
        background: var(--astl-accent-soft);
      }
      .side {
        align-self: flex-start;
        color: var(--astl-ink-muted);
        font-size: var(--astl-size-ui);
        font-weight: 600;
        text-align: start;
      }
      .face {
        flex: 1;
        display: grid;
        place-items: center;
        font-size: 1.5rem;
        overflow-wrap: anywhere;
        hyphens: auto;
      }
    `,
    blockStyles,
  ];

  /** Index of the card shown. */
  declare protected current: number;
  /** Whether its back is shown. */
  declare protected back: boolean;

  constructor() {
    super();
    this.current = 0;
    this.back = false;
  }

  get slotIds(): readonly string[] {
    return [];
  }

  getAnswers(): Answers {
    return {};
  }

  setAnswers(): void {}

  units(): Units {
    return { answered: 0, total: 0 };
  }

  /** The fronts, or the backs, of the view in order: the n-th of each make card n. */
  #sides(back: boolean): Element[] {
    const tag = back ? 'astl-back' : 'astl-front';
    return Array.from(this.children).filter((child) => child.localName === tag);
  }

  /** The number of cards, the side shown, its caption (position and side), and the card's name: caption and text. */
  #shown(): {
    readonly total: number;
    readonly element: Element | undefined;
    readonly caption: string;
    readonly name: string;
  } {
    const total = this.#sides(false).length;
    const element = this.#sides(this.back)[this.current];
    const caption = this.t('ui.card', { n: this.current + 1, total, side: this.back ? 'back' : 'front' });
    const text = element === undefined ? '' : spoken(element).replace(/\s+/g, ' ').trim();
    return { total, element, caption, name: this.t('ui.name', { card: caption, text }) };
  }

  protected override render(): TemplateResult {
    const { total, caption, name } = this.#shown();
    const ui = this.uiLanguage;
    // UI text in the UI language; the card's content keeps its own (children of a button are not read one by one:
    // its name says position, side and text). The face restates it: Chromium lays slotted content out in the language
    // of the shadow tree around the slot (the button's), so it would hyphenate English in a Polish UI as Polish.
    return html`<div class="deck" part="flash-cards" @keydown=${this.#arrows}>
      <p class="hint" id="hint" lang=${ui.lang} dir=${ui.dir}>${this.t('ui.hint', { total })}</p>
      <button
        type="button"
        class="card"
        part="card"
        data-side=${this.back ? 'back' : 'front'}
        lang=${ui.lang}
        aria-label=${name}
        aria-describedby="hint"
        @click=${this.#turn}
      >
        <span class="side" part="side" dir=${ui.dir}>${caption}</span>
        <span class="face" lang=${this.contentLang || nothing}><slot></slot></span>
      </button>
      ${
        total > 1
          ? html`<div class="nav" part="nav" lang=${ui.lang} dir=${ui.dir}>
              <button type="button" part="previous" @click=${() => this.#move(-1)}>${this.t('ui.previous')}</button>
              <button type="button" part="next" @click=${() => this.#move(1)}>${this.t('ui.next')}</button>
            </div>`
          : nothing
      }
    </div>`;
  }

  protected override updated(): void {
    const { element } = this.#shown();
    this.renderRoot.querySelector('slot')?.assign(...(element === undefined ? [] : [element]));
  }

  #turn(): void {
    this.back = !this.back;
    // A quarter turn in, as long as the theme's normal duration (0 under reduced motion).
    const duration = Number.parseFloat(getComputedStyle(this).getPropertyValue('--astl-duration-normal'));
    if (duration > 0) {
      this.renderRoot
        .querySelector('.card')
        ?.animate(
          { transform: ['perspective(60rem) rotateY(90deg)', 'none'] },
          { duration, easing: 'ease-out' },
        );
    }
    this.announce(this.#shown().name);
  }

  #move(delta: number): void {
    const total = this.#sides(false).length;
    this.current = (this.current + delta + total) % total;
    this.back = false;
    this.announce(this.#shown().name);
  }

  #arrows(event: KeyboardEvent): void {
    const delta = arrowDelta(event, 'inline', this);
    if (delta === 0 || this.#sides(false).length < 2) return;
    event.preventDefault();
    this.#move(delta);
  }
}

export const flashCardsElement: ElementRegistration = {
  manifest: flashCardsManifest,
  element: FlashCardsElement,
  messages: flashCardsUiMessages,
};
