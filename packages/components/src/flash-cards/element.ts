import type { Answers, ComponentManifest, MessageCatalog, Units } from '@astrolabe/core';
import { AstlElement, type ElementRegistration } from '@astrolabe/player';
import { arrowDelta } from '@astrolabe/player/interaction';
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
import { flashCardsManifest } from './manifest.js';
import { flashCardsMessages } from './messages.js';

interface Card {
  readonly front: Element;
  readonly back: Element;
}

/** What a screen reader reads for light-DOM content: its text, pictures by their alt text. */
const spoken = (node: Node): string =>
  node instanceof HTMLImageElement
    ? ` ${node.alt} `
    : node.nodeType === Node.TEXT_NODE
      ? (node.textContent ?? '')
      : [...node.childNodes].map(spoken).join('');

/**
 * `<astl-flash-cards>`: one card at a time, a button that turns it over; previous and next (or the arrow keys) move
 * between cards, round the deck. The n-th `<astl-front>` and the n-th `<astl-back>` of the view make card n, slotted
 * manually and never changed. Nothing is answered or stored: no slots, and the current card is not part of the attempt.
 */
export class FlashCardsElement extends AstlElement {
  static override manifest: ComponentManifest = flashCardsManifest;
  static override messages: readonly MessageCatalog[] = flashCardsMessages;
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
      .nav {
        display: flex;
        flex-wrap: wrap;
        justify-content: space-between;
        gap: var(--astl-space-2);
      }
    `,
    // The card: its position and side in a corner, the side's content in the middle, larger. The back is told apart by
    // the words and the accent border, and by its fill where the theme has one.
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
      }
      ::slotted(*) {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: var(--astl-space-2);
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

  /** The cards of the view: the n-th front with the n-th back. */
  get #cards(): readonly Card[] {
    const of = (tag: string) => Array.from(this.children).filter((child) => child.localName === tag);
    const backs = of('astl-back');
    return of('astl-front').flatMap((front, i) => {
      const back = backs[i];
      return back === undefined ? [] : [{ front, back }];
    });
  }

  /** The side shown: its position and side (the caption), and the name of the card that says them and its text. */
  #shown(): { readonly element: Element | null; readonly caption: string; readonly name: string } {
    const cards = this.#cards;
    const side = this.back ? 'back' : 'front';
    const element = cards[this.current]?.[side] ?? null;
    const caption = this.t('ui.card', { n: this.current + 1, total: cards.length, side });
    const text = element === null ? '' : spoken(element).replace(/\s+/g, ' ').trim();
    return { element, caption, name: this.t('ui.name', { card: caption, text }) };
  }

  protected override render(): TemplateResult {
    const total = this.#cards.length;
    const { caption, name } = this.#shown();
    const ui = this.uiLanguage;
    // UI text in the UI language; the card's content keeps its own (children of a button are not read one by one:
    // its name says position, side and text).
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
        <span class="face"><slot></slot></span>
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
    this.renderRoot.querySelector('slot')?.assign(...(element === null ? [] : [element]));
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
    const total = this.#cards.length;
    this.current = (this.current + delta + total) % total;
    this.back = false;
    this.announce(this.#shown().name);
  }

  #arrows(event: KeyboardEvent): void {
    const delta = arrowDelta(event, 'inline', this);
    if (delta === 0 || this.#cards.length < 2) return;
    event.preventDefault();
    this.#move(delta);
  }
}

export const flashCardsElement: ElementRegistration = {
  manifest: flashCardsManifest,
  element: FlashCardsElement,
  messages: flashCardsMessages,
};
