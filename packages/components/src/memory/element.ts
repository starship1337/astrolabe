import { type Answers, type ComponentManifest, type MessageCatalog, PICTURES, type Units } from '@astl/core';
import { AstlElement, type ElementRegistration, verdictIcon } from '@astl/player';
import { RovingFocus } from '@astl/player/interaction';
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
import { altOf } from '../text-of.js';
import { memoryManifest } from './manifest.js';
import { memoryUiMessages } from './ui-messages.js';

type Side = 'a' | 'b';
/** The longest face, in characters, of a game that takes narrower columns (data-short). */
const SHORT_FACE = 14;

/** A set A card and the set B card paired with it. */
type Pair = readonly [string, string];
/** The face-up card of each set that is not paired yet. */
type Open = Readonly<Record<Side, string | null>>;

const CLOSED: Open = { a: null, b: null };

const sideOf = (card: Element): Side => (card.localName === 'astl-card-a' ? 'a' : 'b');
const words = (node: Node): string => {
  const alt = altOf(node);
  if (alt !== null) return ` ${alt} `;
  return node.nodeType === Node.TEXT_NODE
    ? (node.textContent ?? '')
    : [...node.childNodes].map(words).join('');
};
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
  static override messages: readonly MessageCatalog[] = memoryUiMessages;
  static override shadowRootOptions: ShadowRootInit = {
    ...LitElement.shadowRootOptions,
    slotAssignment: 'manual',
  };

  static override properties: PropertyDeclarations = {
    pairs: { state: true },
    open: { state: true },
  };

  static override styles: CSSResultGroup = [
    // Every card the same size (equal rows and columns), so a face-down card never hints at its face or its partner;
    // rows a little apart: the number and the verdict of a card sit on its top edge. Columns at least 8rem, and at
    // least a fifth of the width less the gaps (four columns in the player's column), so long faces keep a few words a
    // line; a game of short faces only (data-short: a number, a word) takes columns from 5.5rem, so twelve cards fit a
    // phone's screen in three columns. With the solution every card is face up: rows take the height of their own
    // cards, so a solution line grows its row only. A card is face down (the back: its set letter on the accent fill),
    // turned (the selected look; in hc also a bar and bold text) or paired: its pair's number and an edge in its pair's
    // palette colour on the surface, never a tint a verdict could be taken for (the verdicts tint only after a check).
    css`
      .cards {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(min(100%, max(8rem, 22%)), 1fr));
        grid-auto-rows: 1fr;
        gap: var(--astl-space-5) var(--astl-space-3);
        padding-block-start: var(--astl-space-3);
        overflow-wrap: anywhere;
        hyphens: auto;
      }
      .cards[data-short] {
        grid-template-columns: repeat(auto-fill, minmax(min(100%, max(5.5rem, 22%)), 1fr));
      }
      .cards[data-solution] {
        grid-auto-rows: auto;
      }
      .card {
        position: relative;
        display: flex;
        flex-direction: column;
        min-inline-size: 0;
        border: var(--astl-outline-width) solid var(--astl-outline);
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
        background: var(--astl-surface);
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
    // The solution line (block-styles.ts) closes a set A card; the buttons that confirm or turn back follow the grid,
    // kept in view.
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
      .card > .astl-solution {
        padding-inline: var(--astl-space-2);
        padding-block-end: var(--astl-space-2);
        text-align: center;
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
    const now = this.getAnswers();
    const given = this.slotIds.filter(
      (slot) => Object.hasOwn(answers, slot) && answers[slot] !== (now[slot] ?? ''),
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
    return html`<fieldset part="memory">
      <legend part="prompt">
        <slot data-tag="astl-prompt"></slot>
        <span class="hint" lang=${ui.lang}><bdi>${this.t('ui.hint')}</bdi></span>
      </legend>
      <div class="cards" part="cards" ?data-short=${this.#short()} ?data-solution=${this.solution !== null}>
        ${this.cards.map((card, i) => this.#renderCard(card, i))}
      </div>
      ${
        open.a === null || open.b === null
          ? nothing
          : html`<div class="actions" part="actions" lang=${ui.lang} dir=${ui.dir}>
              <button type="button" @click=${this.#confirm}>${this.t('ui.confirm')}</button>
              <button type="button" @click=${this.#turnBack}>${this.t('ui.turnBack')}</button>
            </div>`
      }
      ${this.renderGroupVerdict()}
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
    // Where pairs are marked one by one, a card left without a pair shows "no answer" (dotted), as in every type.
    const marked = Object.keys(this.feedback?.slots ?? {}).length > 0;
    const verdict = pair === null ? (marked ? 'empty' : null) : this.slotVerdict(pair[0]);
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
      data-verdict=${ifDefined(verdict ?? undefined)}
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
        <span class="face" part="face"><slot data-card=${id}></slot></span>
        ${pair === null ? nothing : html`<span class="number" part="number" aria-hidden="true">${number}</span>`}
      </button>
      ${this.renderVerdict(verdict, { hiddenWord: true, id: `verdict-${i}` })}
      ${
        answer === undefined
          ? nothing
          : // A UI sentence around a content name: it reads in the UI's direction, the name keeps its language.
            html`<p class="astl-solution" part="solution" id="solution-${i}" data-card=${answer.id} lang=${ui.lang} dir=${ui.dir}>
              ${verdictIcon('correct')}<span class="astl-solution-label">${this.t('ui.solution')}</span>
              <bdi lang=${ifDefined(this.contentLang || undefined)}>${labelOf(answer)}</bdi>
            </p>`
      }
    </div>`;
  }

  // Turning and pairing

  get #root(): ShadowRoot {
    return this.renderRoot as ShadowRoot;
  }

  /** A locked element turns nothing over: only its pairs show. */
  get #open(): Open {
    return this.disabled ? CLOSED : this.open;
  }

  #name(card: Element, i: number): string {
    return this.t('ui.card', { number: i + 1, set: this.t(`ui.set.${sideOf(card)}`) });
  }

  #label(id: string): string {
    return labelOf(this.cards.find((card) => card.id === id));
  }

  /** Every face is short (a number, a word or two, no picture): the game takes narrower columns. */
  #short(): boolean {
    return this.cards.every(
      (card) => card.querySelector(PICTURES) === null && (card.textContent ?? '').trim().length <= SHORT_FACE,
    );
  }

  /** `ui.announce.pair` or `unpair`: the pair's number and faces, and how many pairs there are now. */
  #sayPair(key: 'pair' | 'unpair', number: number, [a, b]: Pair): void {
    const paired = this.pairs.filter((pair) => pair !== null).length;
    const params = { number, a: this.#label(a), b: this.#label(b), paired, total: this.slotIds.length };
    this.announce(this.t(`ui.announce.${key}`, params));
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
      this.#sayPair('unpair', number, pair);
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
    this.#sayPair('pair', this.pairs.findIndex((pair) => pair?.[0] === a) + 1, [a, b]);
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
  messages: memoryUiMessages,
};
