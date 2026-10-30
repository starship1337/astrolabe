import type { Answers, ComponentManifest, MessageCatalog, Units } from '@astrolabe/core';
import { AstlElement, type ElementRegistration, renderVerdict, verdictIcon } from '@astrolabe/player';
import { RovingFocus } from '@astrolabe/player/interaction';
import {
  type CSSResultGroup,
  css,
  html,
  LitElement,
  nothing,
  type PropertyDeclarations,
  type TemplateResult,
  unsafeCSS,
} from 'lit';
import { ifDefined } from 'lit/directives/if-defined.js';
import { blockStyles } from '../block-styles.js';
import { memoryManifest } from './manifest.js';
import { memoryMessages } from './messages.js';

type Side = 'a' | 'b';
/** A set A card and the set B card paired with it. */
type Pair = readonly [string, string];
/** The face-up card of each set that is not paired yet. */
type Open = Readonly<Record<Side, string | null>>;

const CLOSED: Open = { a: null, b: null };

const sideOf = (card: Element): Side => (card.localName === 'astl-card-a' ? 'a' : 'b');
const words = (node: Node): string =>
  node instanceof HTMLImageElement
    ? ` ${node.alt} `
    : node.nodeType === Node.TEXT_NODE
      ? (node.textContent ?? '')
      : [...node.childNodes].map(words).join('');
/** What a face says: its text and the alt text of its pictures. */
const labelOf = (card: Element | undefined): string => (card ? words(card) : '').replace(/\s+/g, ' ').trim();

/** `pairs` with `pair` at the smallest free number. */
function placed(pairs: readonly (Pair | null)[], pair: Pair): (Pair | null)[] {
  const free = pairs.indexOf(null);
  return free < 0 ? [...pairs, pair] : pairs.map((p, i) => (i === free ? pair : p));
}

/**
 * `<astl-memory>`: cards lie face down in a grid, each back showing its set (A or B). The student turns one card of
 * each set; while both are face up, "Confirm" pairs them and "Turn back" turns them back. Turning another card of a
 * set replaces that set's face-up card, and pressing a paired card undoes its pair. Pairs are never checked live.
 * Slots: one per set A card (its id), answered with the id of the set B card paired with it.
 *
 * Cards are toggle buttons (pressed = face up) with one tab stop for the grid: the arrow keys move it (RovingFocus,
 * wrapping in reading order). A pair keeps its number and palette colour until it is undone; a new pair takes the
 * smallest free number. The light-DOM `<astl-prompt>` and cards are slotted manually and never moved or changed.
 */
export class MemoryElement extends AstlElement {
  static override manifest: ComponentManifest = memoryManifest;
  static override messages: readonly MessageCatalog[] = memoryMessages;
  static override shadowRootOptions: ShadowRootInit = {
    ...LitElement.shadowRootOptions,
    slotAssignment: 'manual',
  };

  static override properties: PropertyDeclarations = {
    pairs: { state: true },
    open: { state: true },
  };

  static override styles: CSSResultGroup = [
    // Rows a little apart: the number and the verdict of a card sit on its top edge. A card is face down (the back:
    // its set letter on the accent fill), turned (the selected look; in hc also a bar and bold text) or paired (its
    // pair's palette colour and number).
    css`
      .cards {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(min(100%, 8rem), 1fr));
        gap: var(--astl-space-5) var(--astl-space-3);
        padding-block-start: var(--astl-space-3);
        overflow-wrap: anywhere;
        hyphens: auto;
      }
      .card {
        position: relative;
        display: flex;
        flex-direction: column;
        min-inline-size: 0;
        border: var(--astl-outline-width) solid var(--astl-line);
        border-radius: var(--astl-radius-m);
        background: var(--astl-accent-soft);
      }
      .card[data-up] {
        background: var(--astl-surface);
      }
      .card[data-open] {
        border-color: var(--astl-selected);
        background: var(--astl-selected-soft);
        font-weight: var(--astl-selected-weight);
      }
      .card[data-open]::before {
        content: '';
        position: absolute;
        inset-block: 0;
        inset-inline-start: 0;
        inline-size: var(--astl-selected-bar);
        background: var(--astl-selected);
      }
      .card[data-palette] {
        border-color: var(--astl-memory-ink);
        background: var(--astl-memory-soft);
      }
      .card > button {
        flex: 1 1 auto;
        display: grid;
        min-block-size: 5.5rem;
        margin: 0;
        padding: var(--astl-space-3);
        border: 0;
        background: none;
        color: inherit;
        font: inherit;
        cursor: pointer;
        touch-action: manipulation;
      }
      .card > button:disabled {
        cursor: default;
      }
      .back,
      .face {
        grid-area: 1 / 1;
        display: grid;
        place-content: center;
        min-inline-size: 0;
        text-align: center;
      }
      .back {
        color: var(--astl-accent);
        font-size: 1.75rem;
        font-weight: 700;
      }
      .face,
      [aria-pressed='true'] > .back {
        visibility: hidden;
      }
      [aria-pressed='true'] > .face {
        visibility: visible;
        animation: turn var(--astl-duration-normal) ease-out;
      }
      @keyframes turn {
        from {
          transform: rotateY(90deg);
        }
      }
      @media (prefers-reduced-motion: reduce) {
        [aria-pressed='true'] > .face {
          animation: none;
        }
      }
    `,
    // Stickers on the top edge of a card: its pair number at the inline start, its verdict icon at the inline end.
    // The solution line closes a set A card; the buttons that confirm or turn back follow the grid, kept in view.
    css`
      .number,
      .card > .astl-verdict {
        position: absolute;
        inset-block-start: 0;
        translate: 0 -50%;
        border-radius: var(--astl-radius-pill);
        background: var(--astl-surface);
        font-size: var(--astl-size-small);
      }
      .number {
        inset-inline-start: var(--astl-space-2);
        min-inline-size: 1.5rem;
        padding-inline: var(--astl-space-1);
        border: var(--astl-outline-width) solid var(--astl-memory-ink);
        background: var(--astl-memory-soft);
        color: var(--astl-memory-ink);
        font-weight: 700;
        line-height: 1.4;
      }
      .card > .astl-verdict {
        inset-inline-end: var(--astl-space-2);
        padding: 0.125rem;
      }
      .mark {
        padding-inline: var(--astl-space-2);
        padding-block-end: var(--astl-space-2);
        color: var(--astl-success);
        font-size: var(--astl-size-small);
        font-weight: 600;
        text-align: center;
      }
      .mark > svg {
        margin-inline-end: var(--astl-space-1);
        vertical-align: text-bottom;
      }
      .mark bdi {
        color: var(--astl-ink);
      }
      .actions {
        position: sticky;
        inset-block-end: 0;
        display: flex;
        flex-wrap: wrap;
        gap: var(--astl-space-2);
        margin-block-start: var(--astl-space-3);
        padding-block: var(--astl-space-2);
        background: var(--astl-surface);
      }
      .actions > button {
        min-inline-size: var(--astl-target-min);
        min-block-size: var(--astl-target-min);
        padding-inline: var(--astl-space-4);
        border: var(--astl-outline-width) solid var(--astl-outline);
        border-radius: var(--astl-radius-m);
        background: var(--astl-surface);
        color: var(--astl-ink);
        font: inherit;
        font-weight: 600;
        cursor: pointer;
      }
      .group-verdict {
        margin-block: var(--astl-space-3) 0;
      }
    `,
    // Palette slots of pairs, through an attribute: a strict Content Security Policy blocks inline style attributes.
    unsafeCSS(
      Array.from(
        { length: 8 },
        (_, i) =>
          `[data-palette='${i + 1}']{--astl-memory-ink:var(--astl-palette-${i + 1});--astl-memory-soft:var(--astl-palette-${i + 1}-soft)}`,
      ).join(''),
    ),
    blockStyles,
  ];

  /** Pair n at index n - 1 (its number and palette slot); null where a pair was undone, so the others keep theirs. */
  declare protected pairs: readonly (Pair | null)[];
  declare protected open: Open;

  /** One tab stop for the grid; the arrow keys follow the columns as laid out now, which change with the width. */
  readonly #roving: RovingFocus;

  constructor() {
    super();
    this.pairs = [];
    this.open = CLOSED;
    const element = this;
    this.#roving = new RovingFocus(this, {
      count: () => this.cards.length,
      item: (i) => this.#root.querySelector<HTMLButtonElement>(`button[data-index="${i}"]`),
      axis: 'grid',
      wrap: true,
      get columns() {
        const grid = element.#root.querySelector('.cards');
        return grid === null ? 1 : getComputedStyle(grid).gridTemplateColumns.split(' ').length;
      },
    });
  }

  /** Both sets' cards in rendered order: view order, or shuffled per attempt with a seed. */
  get cards(): readonly HTMLElement[] {
    return this.shuffled(
      Array.from(this.children).filter(
        (child): child is HTMLElement =>
          (child.localName === 'astl-card-a' || child.localName === 'astl-card-b') && child.id !== '',
      ),
    );
  }

  get slotIds(): readonly string[] {
    return this.cards.filter((card) => sideOf(card) === 'a').map((card) => card.id);
  }

  getAnswers(): Answers {
    return Object.fromEntries(this.pairs.filter((pair) => pair !== null));
  }

  /**
   * Pairs set from outside, in reading order: '' or an unknown card leaves a set A card unpaired, and a set B card
   * that is paired already keeps its first pair (a restored attempt cannot use a card twice).
   */
  setAnswers(answers: Answers): void {
    const rights = new Set(this.cards.filter((card) => sideOf(card) === 'b').map((card) => card.id));
    const given = this.slotIds.filter(
      (slot) => Object.hasOwn(answers, slot) && answers[slot] !== this.#pairOf(slot)?.[1],
    );
    let pairs = this.pairs.map((pair) => (pair !== null && given.includes(pair[0]) ? null : pair));
    for (const slot of given) {
      const card = answers[slot] ?? '';
      if (rights.has(card) && !pairs.some((pair) => pair?.[1] === card)) pairs = placed(pairs, [slot, card]);
    }
    this.pairs = pairs;
    this.open = CLOSED;
  }

  units(): Units {
    return { answered: this.pairs.filter((pair) => pair !== null).length, total: this.slotIds.length };
  }

  protected override render(): TemplateResult {
    const ui = this.uiLanguage;
    const open = this.#open;
    const group = this.groupVerdict;
    return html`<fieldset part="memory">
      <legend part="prompt">
        <slot class="prompt-slot"></slot>
        <span class="hint" lang=${ui.lang}><bdi>${this.t('ui.hint')}</bdi></span>
      </legend>
      <div class="cards" part="cards">${this.cards.map((card, i) => this.#renderCard(card, i))}</div>
      ${
        open.a === null || open.b === null
          ? nothing
          : html`<div class="actions" part="actions" lang=${ui.lang} dir=${ui.dir}>
              <button type="button" @click=${this.#confirm}>${this.t('ui.confirm')}</button>
              <button type="button" @click=${this.#turnBack}>${this.t('ui.turnBack')}</button>
            </div>`
      }
      ${
        group === null
          ? nothing
          : html`<p class="group-verdict" part="verdict" data-verdict=${group}>
              ${renderVerdict(group, (key, params) => this.t(key, params), ui)}
            </p>`
      }
    </fieldset>`;
  }

  /**
   * A card: named by its number and set; face up, also by its face and whether it is paired. A paired card shows its
   * pair's verdict; a set A card with a solution that differs from its pair shows the set B card it belongs with.
   */
  #renderCard(card: HTMLElement, i: number): TemplateResult {
    const ui = this.uiLanguage;
    const id = card.id;
    const side = sideOf(card);
    const number = this.pairs.findIndex((pair) => pair?.includes(id)) + 1;
    const pair = this.pairs[number - 1] ?? null;
    const turned = pair === null && this.#open[side] === id;
    const up = pair !== null || turned || this.solution !== null;
    const verdict = (pair === null ? null : this.slotVerdict(pair[0])) ?? undefined;
    const correct = side === 'a' ? this.solution?.[id] : undefined;
    const answer = correct === pair?.[1] ? undefined : this.cards.find((c) => c.id === correct);
    const refs = [verdict && `verdict-${i}`, answer && `solution-${i}`].filter(Boolean).join(' ');
    // Face up, the face follows the name: "Card 3, set A, pair 1:" then what the card shows.
    const name = up
      ? this.t('ui.cardUp', {
          number: i + 1,
          set: this.t(`ui.set.${side}`),
          state: pair === null ? this.t('ui.notPaired') : this.t('ui.paired', { number }),
        })
      : this.#name(card, i);
    return html`<div
      class="card astl-box astl-ring"
      part="card"
      data-palette=${ifDefined(pair === null ? undefined : ((number - 1) % 8) + 1)}
      data-verdict=${ifDefined(verdict)}
      ?data-up=${up}
      ?data-open=${turned}
    >
      <button
        type="button"
        data-item=${id}
        data-index=${i}
        aria-pressed=${up ? 'true' : 'false'}
        aria-describedby=${refs || nothing}
        tabindex=${this.disabled ? -1 : this.#roving.tabIndex(i)}
        ?disabled=${this.disabled}
        @click=${() => this.#press(card, i)}
        @keydown=${(event: KeyboardEvent) => this.#roving.keydown(event, i)}
      >
        <span class="astl-vh" lang=${ui.lang} dir=${ui.dir}>${name}</span>
        <span class="back" part="back" aria-hidden="true" lang=${ui.lang}>${this.t(`ui.set.${side}`)}</span>
        <span class="face" part="face"><slot data-item=${id}></slot></span>
        ${pair === null ? nothing : html`<span class="number" part="number" aria-hidden="true">${number}</span>`}
      </button>
      ${
        verdict === undefined
          ? nothing
          : renderVerdict(verdict, (key, params) => this.t(key, params), {
              hiddenWord: true,
              id: `verdict-${i}`,
              part: 'verdict',
              ...ui,
            })
      }
      ${
        answer === undefined
          ? nothing
          : // A UI sentence around a content name: it reads in the UI's direction, the name keeps its language.
            html`<span class="mark" part="solution" id="solution-${i}" data-card=${answer.id} lang=${ui.lang} dir=${ui.dir}
              >${verdictIcon('correct')}<span>${this.t('ui.solution')}</span>
              <bdi lang=${ifDefined(this.contentLang || undefined)}>${labelOf(answer)}</bdi></span
            >`
      }
    </div>`;
  }

  protected override updated(): void {
    // Manual slot assignment: the view's light DOM is projected as is, never moved or rewritten.
    const prompt = Array.from(this.children).find((child) => child.localName === 'astl-prompt');
    this.#root.querySelector<HTMLSlotElement>('slot.prompt-slot')?.assign(...(prompt ? [prompt] : []));
    const cards = new Map(this.cards.map((card) => [card.id, card]));
    for (const slot of this.#root.querySelectorAll<HTMLSlotElement>('slot[data-item]')) {
      const card = cards.get(slot.dataset.item ?? '');
      slot.assign(...(card ? [card] : []));
    }
  }

  // Turning and pairing

  get #root(): ShadowRoot {
    return this.renderRoot as ShadowRoot;
  }

  /** A locked element turns nothing over: only its pairs show. */
  get #open(): Open {
    return this.disabled ? CLOSED : this.open;
  }

  #pairOf(id: string): Pair | undefined {
    return this.pairs.find((pair) => pair?.includes(id)) ?? undefined;
  }

  #name(card: Element, i: number): string {
    return this.t('ui.card', { number: i + 1, set: this.t(`ui.set.${sideOf(card)}`) });
  }

  #label(id: string): string {
    return labelOf(this.cards.find((card) => card.id === id));
  }

  #count(): Record<string, number> {
    return { paired: this.pairs.filter((pair) => pair !== null).length, total: this.slotIds.length };
  }

  /** A press on a card: a paired one undoes its pair; else it turns over (back down when it was face up). */
  #press(card: HTMLElement, i: number): void {
    if (this.disabled) return;
    this.#roving.focus(i);
    const number = this.pairs.findIndex((pair) => pair?.includes(card.id)) + 1;
    const pair = this.pairs[number - 1];
    if (pair) {
      this.pairs = this.pairs.map((p) => (p === pair ? null : p));
      this.emitChange({ [pair[0]]: '' });
      const [a, b] = pair;
      this.announce(
        this.t('ui.announce.unpair', { number, a: this.#label(a), b: this.#label(b), ...this.#count() }),
      );
      return;
    }
    const side = sideOf(card);
    const open = { ...this.open, [side]: this.open[side] === card.id ? null : card.id };
    this.open = open;
    const said = { card: this.#name(card, i), label: labelOf(card) };
    const key = open[side] === null ? 'down' : open.a !== null && open.b !== null ? 'decide' : 'turn';
    this.announce(this.t(`ui.announce.${key}`, said));
  }

  /** Pairs the two face-up cards; the focus goes back to the grid. */
  #confirm = (): void => {
    const { a, b } = this.#open;
    if (a === null || b === null) return;
    this.pairs = placed(this.pairs, [a, b]);
    this.open = CLOSED;
    this.emitChange({ [a]: b });
    const number = this.pairs.findIndex((pair) => pair?.[0] === a) + 1;
    this.announce(
      this.t('ui.announce.pair', { number, a: this.#label(a), b: this.#label(b), ...this.#count() }),
    );
    this.#roving.focus(this.#roving.active);
  };

  #turnBack = (): void => {
    this.open = CLOSED;
    this.announce(this.t('ui.announce.back'));
    this.#roving.focus(this.#roving.active);
  };
}

export const memoryElement: ElementRegistration = {
  manifest: memoryManifest,
  element: MemoryElement,
  messages: memoryMessages,
};
