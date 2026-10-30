import type { Answers, ComponentManifest, MessageCatalog, Units } from '@astrolabe/core';
import { AstlElement, type ElementRegistration } from '@astrolabe/player';
import { PickAndPlace, type PickMoment } from '@astrolabe/player/interaction';
import { type CSSResultGroup, css, html, LitElement, nothing, svg, type TemplateResult } from 'lit';
import { repeat } from 'lit/directives/repeat.js';
import { blockStyles } from '../block-styles.js';
import { chipStyles } from '../chip-styles.js';
import { wordBankManifest } from './manifest.js';
import { wordBankUiMessages } from './ui-messages.js';

/** Where a word is when no gap holds it, as a destination: back in the bank. */
const BANK = '';

/** A touch held this long (ms) without moving starts a drag; a touch that moves sooner scrolls, a short one taps. */
const LONG_PRESS = 250;

/**
 * Marks the picked word next to its other cues (lift, fill, `aria-pressed`), also where forced colours drop fills and
 * shadows: four arrows, "this word moves", as on a picked card of `astl-categorise`.
 */
const MOVE_ICON = svg`<path d="M10 2.5v15M2.5 10h15M10 2.5 7.5 5M10 2.5 12.5 5M10 17.5 7.5 15M10 17.5 12.5 15M2.5 10 5 7.5M2.5 10 5 12.5M17.5 10 15 7.5M17.5 10 15 12.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>`;

/** What the bank asks of its gaps (`<astl-drop>` with its id as `bank`; the two folders never import each other). */
interface Drop extends HTMLElement {
  /** The word id it holds; '' when empty. */
  readonly word: string;
  readonly number: number;
  place(word: string): void;
  requestUpdate(): void;
}

const textOf = (el: Element | undefined): string => (el?.textContent ?? '').replace(/\s+/g, ' ').trim();

/**
 * `<astl-word-bank>`: the words its gaps (`<astl-drop bank>`) take. No slots: the gaps hold the answers, the bank holds
 * the one pick and place of them all (its gaps are its parts), as native toggle buttons in the tab order:
 * - a word, then a gap: Space or Enter on the word, then Enter on the gap (or the arrow keys from the word to choose
 *   one, and Enter); a tap on the word, then on the gap; or a drag onto the gap;
 * - a gap holding a word: a press takes the word out, back in the bank and picked, so the next gap moves it; a drag
 *   moves it to another gap (or the bank);
 * - an empty gap with nothing picked waits for a word: the arrow keys on it choose one and Enter puts it there, or a
 *   tap on a word.
 * Without `reuse`, a word fills one gap: a gap that takes it from another empties that one, and the bank shows placed
 * words as placed, still pickable to move them. The light-DOM words are slotted manually and never moved or changed.
 */
export class WordBankElement extends AstlElement {
  static override manifest: ComponentManifest = wordBankManifest;
  static override messages: readonly MessageCatalog[] = wordBankUiMessages;
  static override shadowRootOptions: ShadowRootInit = {
    ...LitElement.shadowRootOptions,
    slotAssignment: 'manual',
  };

  // Notes on the rules are JS comments between css parts: inside a css literal they would ship to every student.
  static override styles: CSSResultGroup = [
    // A tinted tray (solid edges: dashed, dotted and double borders are the verdict language) with its title and hint
    // at the top, as the cards to sort of astl-categorise (the legend floats, so it sits inside the tray), then the
    // words in a wrapping row, each a chip (chipStyles: its box, button, pick and drag); a long press starts a drag
    // (see LONG_PRESS). A long word hyphenates in its chip. Locked (review, handed in): a quieter edge, the text at full
    // contrast.
    css`
      .tray {
        display: flex;
        flex-direction: column;
        gap: var(--astl-space-2);
        padding: var(--astl-space-3);
        border: var(--astl-outline-width) solid var(--astl-line);
        border-radius: var(--astl-radius-l);
        background: var(--astl-canvas);
      }
      legend {
        float: inline-start;
        inline-size: 100%;
        margin: 0;
        font-size: var(--astl-size-ui);
        line-height: 1.4;
      }
      .words {
        display: flex;
        flex-wrap: wrap;
        gap: var(--astl-space-2);
      }
      button {
        max-inline-size: 100%;
        overflow-wrap: anywhere;
      }
      .chip:has(button:disabled) {
        border-color: var(--astl-line);
      }
    `,
    // Placed (a bank without reuse): crossed out, as students cross out the words they used on paper (a tick would read
    // as a verdict), on a chip that still looks pressable: a placed word can be picked to move it. Picked: in hc also
    // bold text (selected-weight). The word a gap waiting for one would take (the arrow keys' target): a doubled edge,
    // which forced colours keep. Dragged: no pointer target, so what is under it counts.
    css`
      .chip[data-placed] {
        text-decoration: line-through;
      }
      .chip[data-picked] {
        color: var(--astl-ink);
        font-weight: var(--astl-selected-weight);
      }
      .chip[data-target] {
        border-color: var(--astl-accent);
        outline: var(--astl-outline-width) solid var(--astl-accent);
        outline-offset: calc(-2 * var(--astl-outline-width));
        background: var(--astl-accent-soft);
      }
      .chip[data-dragging] {
        pointer-events: none;
      }
    `,
    chipStyles,
    blockStyles,
  ];

  /** Picking and putting words: items are words and gaps (a gap's word, or a gap waiting for one), see below. */
  readonly #pick: PickAndPlace<string> = new PickAndPlace<string>(this, {
    // A word goes back to the bank or into a gap; a waiting gap takes one of the words.
    destinations: (item) =>
      this.#drop(item) === undefined
        ? [BANK, ...this.drops.map((drop) => drop.id)]
        : [item, ...this.words.map((word) => word.id)],
    current: (item) => (this.#drop(item) === undefined ? (this.#holder(item)?.id ?? BANK) : item),
    // Hit testing, not boxes: a gap in a line is taller than its inline host's box. A dragged word takes no pointer
    // events (see the styles), so what is under it counts, and never the gap it is dragged from.
    at: (x, y, item) => {
      const hits = (this.getRootNode() as Document | ShadowRoot).elementsFromPoint(x, y);
      const drop = this.drops.find((d) => d.id !== item && hits.includes(d));
      return drop?.id ?? (hits.includes(this) ? BANK : null);
    },
    commit: (item, to) => this.#commit(item, to),
    say: (moment, item, to) => this.#message(moment, item, to),
    box: '.chip',
    hold: LONG_PRESS,
    wrap: true,
    parts: () => this.drops,
  });
  /** The gap a press just took a word out of: the pick that follows is announced as that. */
  #out: Drop | null = null;
  /** The word the last commit moved, for its announcement (a gap that gave it up no longer holds it). */
  #moved = '';

  /** The pick and place of the bank and its gaps, which they read and forward their keys and presses to. */
  get pick(): PickAndPlace<string> {
    return this.#pick;
  }

  get reuse(): boolean {
    return this.booleanAttribute('reuse');
  }

  /** `<astl-word>` children in rendered order: view order, or shuffled per attempt with a seed. */
  get words(): readonly HTMLElement[] {
    return this.shuffled(
      Array.from(this.children).filter(
        (child): child is HTMLElement => child.localName === 'astl-word' && child.id !== '',
      ),
    );
  }

  /** Its gaps, in reading order: the view's `<astl-drop>` elements naming this bank. */
  get drops(): readonly Drop[] {
    if (this.id === '' || !this.isConnected) return [];
    const root = this.getRootNode() as Document | ShadowRoot;
    return [...root.querySelectorAll<Drop>('astl-drop')].filter(
      (drop) => drop.getAttribute('bank') === this.id,
    );
  }

  get slotIds(): readonly string[] {
    return [];
  }

  getAnswers(): Answers {
    return {};
  }

  /** The gaps hold the answers; the player clears them all (start over), so a pick goes too. */
  setAnswers(_answers: Answers): void {
    this.#pick.reset();
  }

  units(): Units {
    return { answered: 0, total: 0 };
  }

  /** A press on one of its gaps (a tap, or Enter or Space on it); see the class comment. */
  activate(drop: Drop, event: MouseEvent): void {
    const pick = this.#pick;
    if (!pick.tap(event) || this.disabled) return;
    const picked = pick.picked;
    if (picked !== null && this.#drop(picked) === undefined) pick.put(drop.id);
    else if (drop.word !== '') {
      const word = drop.word;
      drop.place('');
      this.#out = drop;
      pick.pick(word);
      this.#out = null;
    } else pick.click(event, drop.id);
  }

  protected override render(): TemplateResult {
    const ui = this.uiLanguage;
    const pick = this.#pick;
    const picked = pick.picked;
    const waiting = picked === null ? undefined : this.#drop(picked);
    const hint =
      waiting !== undefined
        ? this.t('ui.hintWaiting', { n: waiting.number })
        : picked === null
          ? this.t('ui.hint')
          : this.t('ui.hintPicked', { word: this.#label(picked) });
    // The first gap that holds a word wins, as in #holder (reversed: a Map keeps the last of equal keys).
    const holders = new Map(
      this.reuse ? [] : [...this.drops].reverse().map((drop) => [drop.word, drop] as const),
    );
    return html`<fieldset class="tray" part="word-bank">
      <legend part="label" lang=${ui.lang} dir=${ui.dir}>
        <bdi>${this.t('ui.label')}</bdi><span class="hint" part="hint"><bdi>${hint}</bdi></span>
      </legend>
      <div class="words">
        ${repeat(
          this.words,
          (word) => word.id,
          (word) => this.#renderWord(word.id, waiting !== undefined, holders.get(word.id)),
        )}
      </div>
    </fieldset>`;
  }

  #renderWord(id: string, waiting: boolean, holder: Drop | undefined): TemplateResult {
    const pick = this.#pick;
    const ui = this.uiLanguage;
    return html`<span
      class="chip astl-ring"
      part="word"
      data-word=${id}
      ?data-picked=${pick.picked === id}
      ?data-target=${waiting && pick.target === id}
      ?data-placed=${holder !== undefined}
      ?data-dragging=${pick.dragging === id}
    >
      <button
        type="button"
        data-word=${id}
        aria-pressed=${pick.picked === id ? 'true' : 'false'}
        aria-describedby=${holder === undefined ? nothing : `placed-${id}`}
        ?disabled=${this.disabled}
        @click=${(event: MouseEvent) => pick.click(event, id, waiting ? id : undefined)}
        @keydown=${(event: KeyboardEvent) => pick.keydown(event, id)}
        @pointerdown=${(event: PointerEvent) => pick.pointerdown(event, id)}
        @touchmove=${pick.touchmove}
      >
        ${
          pick.picked === id
            ? html`<svg class="move" viewBox="0 0 20 20" aria-hidden="true" focusable="false">${MOVE_ICON}</svg>`
            : nothing
        }<slot data-word=${id}></slot>
      </button>
      ${
        holder === undefined
          ? nothing
          : html`<span class="astl-vh" id="placed-${id}" lang=${ui.lang} dir=${ui.dir}
              >${this.t('ui.placed', { n: holder.number })}</span
            >`
      }
    </span>`;
  }

  protected override updated(): void {
    // Manual slot assignment: the view's light DOM is projected as is, never moved or rewritten.
    const words = new Map(this.words.map((word) => [word.id, word]));
    for (const slot of (this.renderRoot as ShadowRoot).querySelectorAll<HTMLSlotElement>('slot[data-word]')) {
      const word = words.get(slot.dataset.word ?? '');
      slot.assign(...(word ? [word] : []));
    }
    // The gaps show the pick (waiting, target, dragged), and the words they hold may have moved.
    for (const drop of this.drops) drop.requestUpdate();
  }

  // Moving words

  #drop(id: string): Drop | undefined {
    return this.drops.find((drop) => drop.id === id);
  }

  /** The gap that holds word `id`; none with reuse, where words stay in the bank. */
  #holder(id: string): Drop | undefined {
    return this.reuse ? undefined : this.drops.find((drop) => drop.word === id);
  }

  #label(word: string): string {
    return textOf(this.words.find((w) => w.id === word));
  }

  /**
   * Puts `item` at `to`: a word into a gap (or, placed, back to the bank); a gap's word into another gap or back; a
   * waiting gap takes word `to`. Without reuse, a gap that takes a word empties the one that held it.
   */
  #commit(item: string, to: string): void {
    const source = this.#drop(item);
    const waiting = source !== undefined && source.word === '';
    const word = waiting ? to : (source?.word ?? item);
    const target = waiting ? source : this.#drop(to);
    this.#moved = word;
    if (!waiting) source?.place('');
    if (target === undefined) {
      // Back to the bank: a placed word picked in the bank leaves its gap.
      if (source === undefined) this.#holder(word)?.place('');
      return;
    }
    if (!this.reuse)
      for (const other of this.drops) if (other !== target && other.word === word) other.place('');
    target.place(word);
  }

  /** The announcement of a moment: of a word, of a waiting gap, or of a gap's word taken out. */
  #message(moment: PickMoment, item: string, to: string): string {
    const n = (id: string) => this.#drop(id)?.number ?? 0;
    const word = this.#label(item);
    const out = this.#out;
    if (out !== null) return this.t('ui.announce.out', { word, n: out.number });
    if (moment === 'put') {
      const moved = this.#label(this.#moved);
      if (to === BANK) return this.t('ui.announce.back', { word: moved });
      return this.t('ui.announce.put', { word: moved, n: n(this.#drop(to) === undefined ? item : to) });
    }
    const gap = (id: string): string => {
      const held = this.#drop(id)?.word ?? '';
      return held === ''
        ? this.t('ui.announce.gapEmpty', { n: n(id) })
        : this.t('ui.announce.gap', { n: n(id), word: this.#label(held) });
    };
    if (this.#drop(item) !== undefined) {
      if (moment === 'pick') return this.t('ui.announce.wait', { n: n(item) });
      if (moment === 'cancel') return this.t('ui.announce.stayEmpty', { n: n(item) });
      if (to === item) return gap(item);
      const holder = this.#holder(to);
      return holder === undefined
        ? this.t('ui.announce.word', { word: this.#label(to) })
        : this.t('ui.announce.wordPlaced', { word: this.#label(to), n: holder.number });
    }
    if (moment === 'pick') return this.t('ui.announce.pick', { word });
    if (moment === 'target') return to === BANK ? this.t('ui.announce.bank') : gap(to);
    return to === BANK
      ? this.t('ui.announce.stay', { word })
      : this.t('ui.announce.stayGap', { word, n: n(to) });
  }
}

export const wordBankElement: ElementRegistration = {
  manifest: wordBankManifest,
  element: WordBankElement,
  messages: wordBankUiMessages,
};
