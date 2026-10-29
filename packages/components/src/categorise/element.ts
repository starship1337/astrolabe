import type { Answers, ComponentManifest, JsonValue, MessageCatalog, Units } from '@astrolabe/core';
import {
  AstlElement,
  type ElementRegistration,
  renderVerdict,
  verdictIcon,
  verdictStyles,
  visuallyHidden,
} from '@astrolabe/player';
import { PickAndPlace, type PickMoment } from '@astrolabe/player/interaction';
import {
  type CSSResultGroup,
  css,
  html,
  LitElement,
  nothing,
  type PropertyDeclarations,
  type TemplateResult,
} from 'lit';
import { ifDefined } from 'lit/directives/if-defined.js';
import { repeat } from 'lit/directives/repeat.js';
import { categoriseManifest } from './manifest.js';
import { categoriseMessages } from './messages.js';

/** Zone key of the unsorted area; categories use their ids. */
const UNSORTED = '';

/**
 * A touch held this long (ms) without moving starts a drag. A touch that moves sooner scrolls the page, as touches
 * do everywhere else, and a short one is a tap.
 */
const LONG_PRESS = 250;

/** Marks the picked card next to its other cues (bar, lift, `aria-pressed`): four arrows, "this card moves". */
const MOVE_ICON = html`<svg class="move" viewBox="0 0 20 20" aria-hidden="true" focusable="false">
  <path
    d="M10 2.5v15M2.5 10h15M10 2.5 7.5 5M10 2.5 12.5 5M10 17.5 7.5 15M10 17.5 12.5 15M2.5 10 5 7.5M2.5 10 5 12.5M17.5 10 15 7.5M17.5 10 15 12.5"
    fill="none"
    stroke="currentColor"
    stroke-width="2"
    stroke-linecap="round"
    stroke-linejoin="round"
  />
</svg>`;

const textOf = (el: Element | undefined): string => (el?.textContent ?? '').replace(/\s+/g, ' ').trim();

/**
 * `<astl-categorise>`: the cards of the view, unsorted at first, and one drop zone per category. Each card is a
 * native toggle button (`aria-pressed` while picked) in the tab order. Three ways to move a card, all with the
 * same result and announcement:
 * - keyboard: Space or Enter picks the card, the arrow keys choose a zone (the unsorted area, then the categories;
 *   left and right follow the writing direction), Enter or Space puts it there, Escape cancels;
 * - pointer: drag the card onto a zone (with touch: hold the card a moment, then drag);
 * - single pointer (WCAG 2.5.7): tap the card, then "Put here" (or anywhere in a zone).
 * Slots: one per card (its id); the answer is the id of the category it is in. The light-DOM children are slotted
 * manually and never moved or changed.
 */
export class CategoriseElement extends AstlElement {
  static override manifest: ComponentManifest = categoriseManifest;
  static override messages: readonly MessageCatalog[] = categoriseMessages;
  static override shadowRootOptions: ShadowRootInit = {
    ...LitElement.shadowRootOptions,
    slotAssignment: 'manual',
  };

  static override properties: PropertyDeclarations = {
    placed: { state: true },
  };

  // Notes on the rules are JS comments between css parts: inside a css literal they would ship to every student.
  static override styles: CSSResultGroup = [
    visuallyHidden,
    verdictStyles,
    css`
      :host {
        display: block;
        margin-block: 0 var(--astl-space-5);
      }
      :host([hidden]) {
        display: none;
      }
      fieldset {
        display: flex;
        flex-direction: column;
        gap: var(--astl-space-3);
        min-inline-size: 0;
        margin: 0;
        padding: 0;
        border: 0;
      }
      legend {
        margin-block-end: var(--astl-space-3);
        padding: 0;
        font-weight: 600;
      }
    `,
    // Read by young students: UI size, never smaller.
    css`
      .hint {
        display: block;
        margin-block-start: var(--astl-space-1);
        color: var(--astl-ink-muted);
        font-size: var(--astl-size-ui);
        font-weight: 400;
      }
    `,
    // Trays: tinted, solid edges (dashed, dotted and double borders are the verdict language). A tap target while a
    // card is picked: no double-tap zoom (touch-action), so the tap is not delayed.
    css`
      .zone {
        box-sizing: border-box;
        display: flex;
        flex-direction: column;
        gap: var(--astl-space-2);
        min-inline-size: 0;
        padding: var(--astl-space-3);
        border: var(--astl-outline-width) solid var(--astl-line);
        border-radius: var(--astl-radius-l);
        background: var(--astl-canvas);
        touch-action: manipulation;
      }
    `,
    // The zone Enter puts the picked card in, or the one under a dragged card: a doubled edge (an inner outline, which
    // forced colours keep) and a tint.
    css`
      .zone[data-target],
      .zone[data-over] {
        border-color: var(--astl-accent);
        outline: var(--astl-outline-width) solid var(--astl-accent);
        outline-offset: calc(-2 * var(--astl-outline-width));
        background: var(--astl-accent-soft);
      }
    `,
    // While a card is picked, a tap anywhere in a zone puts it there.
    css`
      fieldset[data-picking] .zone {
        cursor: pointer;
      }
    `,
    // One column on phones, up to three in the player's column.
    css`
      .groups {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(min(100%, 12rem), 1fr));
        gap: var(--astl-space-3);
      }
      .label {
        font-size: var(--astl-size-ui);
        font-weight: 600;
        line-height: 1.4;
        overflow-wrap: anywhere;
      }
      .note {
        margin: 0;
        color: var(--astl-ink-muted);
        font-size: var(--astl-size-small);
      }
      .cards {
        display: flex;
        flex-wrap: wrap;
        gap: var(--astl-space-2);
      }
    `,
    // Row 1: the card button and its verdict icon. Row 2: the solution mark. The box carries the border, the verdict
    // style and the focus ring; the button inside is the target.
    css`
      .card {
        position: relative;
        box-sizing: border-box;
        display: grid;
        grid-template-columns: minmax(0, 1fr) auto;
        grid-template-areas: 'button verdict' 'mark mark';
        align-items: start;
        max-inline-size: 100%;
        border: var(--astl-outline-width) solid var(--astl-outline);
        border-radius: var(--astl-radius-m);
        background: var(--astl-surface-raised);
        color: var(--astl-ink);
        transition:
          translate var(--astl-duration-fast),
          box-shadow var(--astl-duration-fast);
      }
      .card:has(.card-button:hover:not(:disabled)) {
        background: var(--astl-accent-soft);
      }
      .card:has(.card-button:focus-visible) {
        outline: var(--astl-focus-width) solid var(--astl-focus);
        outline-offset: var(--astl-focus-offset);
      }
    `,
    // Picked: lifted with a solid shadow edge, the move icon and the theme's selection fill; in hc also a bar at the
    // inline start and bold text (selected-* tokens). Never by colour alone, never like a verdict border.
    css`
      .card[data-picked] {
        border-color: var(--astl-selected);
        background: var(--astl-selected-soft);
        box-shadow: 0 var(--astl-space-1) 0 0 var(--astl-selected);
        translate: 0 calc(-1 * var(--astl-space-1));
      }
      .card[data-picked]::before {
        content: '';
        position: absolute;
        inset-block: 0;
        inset-inline-start: 0;
        inline-size: var(--astl-selected-bar);
        background: var(--astl-selected);
      }
      .card[data-picked] .text {
        font-weight: var(--astl-selected-weight);
      }
      .card[data-dragging] {
        z-index: 1;
        box-shadow: 0 var(--astl-space-1) 0 0 var(--astl-outline);
        transition: none;
      }
    `,
    // Locked (review, handed in): a quieter edge, the text at full contrast. A verdict keeps its colour.
    css`
      .card:not([data-verdict]):has(.card-button:disabled) {
        border-color: var(--astl-line);
      }
      .card[data-verdict] {
        border-color: var(--astl-verdict-color);
        border-style: var(--astl-verdict-border);
      }
    `,
    // Touches on a card scroll and zoom as usual (touch-action); a long press starts a drag (see LONG_PRESS).
    css`
      .card-button {
        grid-area: button;
        box-sizing: border-box;
        display: flex;
        align-items: center;
        gap: var(--astl-space-2);
        min-inline-size: var(--astl-target-min);
        min-block-size: var(--astl-target-min);
        margin: 0;
        padding-block: var(--astl-space-2);
        padding-inline: var(--astl-space-3);
        border: 0;
        border-radius: inherit;
        background: transparent;
        color: inherit;
        font: inherit;
        line-height: 1.4;
        text-align: start;
        cursor: grab;
        touch-action: manipulation;
        user-select: none;
        -webkit-user-select: none;
        -webkit-touch-callout: none;
      }
      .card[data-dragging] .card-button {
        cursor: grabbing;
      }
    `,
    // Locked cards stay at full contrast (review and handed-in tests are read, not faded).
    css`
      .card-button:disabled {
        cursor: default;
      }
      .card-button:focus-visible {
        outline: none;
      }
      .text {
        min-inline-size: 0;
        overflow-wrap: anywhere;
      }
      .move {
        flex: none;
        inline-size: 1.1em;
        block-size: 1.1em;
        color: var(--astl-selected);
      }
      .card > .astl-verdict {
        grid-area: verdict;
        min-block-size: var(--astl-target-min);
        padding-inline-end: var(--astl-space-3);
      }
      .mark-row {
        grid-area: mark;
        padding-block-end: var(--astl-space-2);
        padding-inline: var(--astl-space-3);
      }
      .mark {
        display: inline-flex;
        flex-wrap: wrap;
        align-items: center;
        gap: var(--astl-space-1);
        color: var(--astl-success);
        font-size: var(--astl-size-small);
        font-weight: 600;
      }
      .mark bdi {
        color: var(--astl-ink);
      }
      .drop {
        box-sizing: border-box;
        min-inline-size: var(--astl-target-min);
        min-block-size: var(--astl-target-min);
        margin: 0;
        padding-block: var(--astl-space-2);
        padding-inline: var(--astl-space-4);
        border: var(--astl-outline-width) solid var(--astl-accent);
        border-radius: var(--astl-radius-m);
        background: var(--astl-surface);
        color: var(--astl-accent);
        font: inherit;
        font-size: var(--astl-size-ui);
        font-weight: 600;
        line-height: 1.4;
        cursor: pointer;
      }
      .zone[data-target] .drop {
        background: var(--astl-accent);
        color: var(--astl-on-accent);
      }
      .drop:focus-visible {
        outline: var(--astl-focus-width) solid var(--astl-focus);
        outline-offset: var(--astl-focus-offset);
      }
      .group-verdict {
        margin-block: 0;
        padding-block: var(--astl-space-1);
        padding-inline: var(--astl-space-3);
        border-inline-start: var(--astl-focus-width) var(--astl-verdict-border) var(--astl-verdict-color);
      }
      @media (prefers-reduced-motion: reduce) {
        .card {
          transition: none;
        }
      }
    `,
    // System colours draw a backplate behind text: a filled button would hide its label.
    css`
      @media (forced-colors: active) {
        .zone[data-target] .drop {
          background: var(--astl-surface);
          color: var(--astl-accent);
        }
      }
    `,
  ];

  /** Card id to category id, in placement order: a zone shows its cards in the order they were put there. */
  declare protected placed: ReadonlyMap<string, string>;
  /** Card to focus after the next render (a card that changes zone is a new button). */
  #focusAfter: string | null = null;
  /**
   * Picking and moving cards: destinations are the zones (the unsorted area, then the categories, in arrow key
   * order with wrap-around), a dragged card follows the pointer, a touch drags after a long press. Focus leaving the
   * task, or a press outside it, puts a picked card down where it was.
   */
  readonly #pick: PickAndPlace<string> = new PickAndPlace<string>(this, {
    destinations: () => [UNSORTED, ...this.categories.map((category) => category.id)],
    current: (id) => this.#zoneOf(id),
    at: (x, y) => this.#zoneAt(x, y),
    commit: (id, zone) => this.#move(id, zone),
    say: (moment, id, zone) => this.#message(moment, id, zone),
    wrap: true,
    box: '.card',
    hold: LONG_PRESS,
  });

  constructor() {
    super();
    this.placed = new Map();
  }

  /** `<astl-category>` children, in view order. */
  get categories(): readonly HTMLElement[] {
    return Array.from(this.children).filter(
      (child): child is HTMLElement => child.localName === 'astl-category' && child.id !== '',
    );
  }

  /** `<astl-card>` children in rendered order: view order, or shuffled per attempt with a seed. */
  get cards(): readonly HTMLElement[] {
    return this.shuffled(
      Array.from(this.children).filter(
        (child): child is HTMLElement => child.localName === 'astl-card' && child.id !== '',
      ),
    );
  }

  get slotIds(): readonly string[] {
    return this.id === '' ? [] : this.cards.map((card) => card.id);
  }

  getAnswers(): Answers {
    return this.id === '' ? {} : Object.fromEntries(this.placed);
  }

  setAnswers(answers: Answers): void {
    const cards = new Set(this.cards.map((card) => card.id));
    const categories = new Set(this.categories.map((category) => category.id));
    const next = new Map(this.placed);
    for (const [id, value] of Object.entries(answers)) {
      if (!cards.has(id) || next.get(id) === value) continue;
      next.delete(id);
      // '' takes the card out; an unknown category cannot be shown, so the card is unsorted, as the player sends it.
      if (categories.has(value)) next.set(id, value);
    }
    this.placed = next;
    this.#pick.reset();
  }

  units(): Units {
    return { answered: this.placed.size, total: this.cards.length };
  }

  /** The placement order, so a restored attempt shows each zone as the student left it. */
  getUiState(): JsonValue {
    return [...this.placed.keys()];
  }

  setUiState(state: JsonValue): void {
    if (!Array.isArray(state)) return;
    const next = new Map<string, string>();
    for (const id of state) {
      const category = typeof id === 'string' ? this.placed.get(id) : undefined;
      if (category !== undefined) next.set(id as string, category);
    }
    for (const [id, category] of this.placed) if (!next.has(id)) next.set(id, category);
    this.placed = next;
  }

  protected override render(): TemplateResult {
    const ui = this.uiLanguage;
    const cards = this.cards;
    const index = new Map(cards.map((card, i) => [card.id, i]));
    const unsorted = cards.filter((card) => !this.placed.has(card.id)).map((card) => card.id);
    const group = this.groupVerdict;
    return html`<fieldset part="categorise" ?data-picking=${this.#pick.picked !== null} @click=${this.#onZoneClick}>
      <legend part="prompt">
        <slot class="prompt-slot"></slot>
        <span class="hint" lang=${ui.lang}><bdi>${this.t('ui.hint')}</bdi></span>
      </legend>
      <span class="astl-vh" id="instructions" lang=${ui.lang} dir=${ui.dir}>${this.t('ui.instructions')}</span>
      ${this.#renderZone(UNSORTED, unsorted, index, 0)}
      <div class="groups">
        ${this.categories.map((category, i) =>
          this.#renderZone(
            category.id,
            [...this.placed].filter(([, c]) => c === category.id).map(([id]) => id),
            index,
            i + 1,
          ),
        )}
      </div>
      ${
        group === null
          ? nothing
          : html`<p class="group-verdict" part="verdict" data-verdict=${group}>
              ${renderVerdict(group, (key, params) => this.t(key, params), ui)}
            </p>`
      }
    </fieldset>`;
  }

  #renderZone(
    zone: string,
    ids: readonly string[],
    index: ReadonlyMap<string, number>,
    n: number,
  ): TemplateResult {
    const ui = this.uiLanguage;
    const unsorted = zone === UNSORTED;
    const pick = this.#pick;
    const picked = pick.picked;
    const name = this.#zoneName(zone);
    const note = unsorted ? 'ui.allSorted' : 'ui.emptyGroup';
    return html`<div
      class="zone"
      part=${unsorted ? 'unsorted' : 'group'}
      role="group"
      aria-labelledby="zone-${n}"
      data-zone=${zone}
      ?data-target=${picked !== null && pick.target === zone}
      ?data-over=${pick.dragging !== null && pick.over === zone}
    >
      <div class="label" part="label" id="zone-${n}">
        ${
          unsorted
            ? html`<span lang=${ui.lang} dir=${ui.dir}>${name}</span>`
            : html`<slot data-category=${zone}></slot>`
        }
      </div>
      ${
        ids.length === 0
          ? // Aligned like the zone label (the zone's direction); the UI text keeps its own language and direction.
            html`<p class="note"><span lang=${ui.lang} dir=${ui.dir}>${this.t(note)}</span></p>`
          : html`<div class="cards">
              ${repeat(
                ids,
                (id) => id,
                (id) => this.#renderCard(id, index.get(id) ?? 0),
              )}
            </div>`
      }
      ${
        picked !== null && !this.disabled && this.#zoneOf(picked) !== zone
          ? html`<button
              type="button"
              class="drop"
              part="drop"
              lang=${ui.lang}
              dir=${ui.dir}
              aria-label=${this.t('ui.dropLabel', { group: name })}
              @click=${() => pick.put(zone)}
            >
              ${this.t('ui.drop')}
            </button>`
          : nothing
      }
    </div>`;
  }

  #renderCard(id: string, i: number): TemplateResult {
    const ui = this.uiLanguage;
    const answer = this.#zoneOf(id);
    const verdict = answer === UNSORTED ? null : this.slotVerdict(id);
    const correct = this.solution?.[id];
    // One clear indicator: a card in its own category needs no solution mark (its place, or its verdict, says it).
    const mark = correct !== undefined && correct !== answer ? correct : null;
    const pick = this.#pick;
    const picked = pick.picked === id;
    const describedBy = [
      this.disabled ? '' : 'instructions',
      verdict === null ? '' : `verdict-${i}`,
      mark === null ? '' : `solution-${i}`,
    ]
      .filter((ref) => ref !== '')
      .join(' ');
    const content = this.contentLang;
    return html`<div
      class="card"
      part="card"
      data-card=${id}
      data-verdict=${ifDefined(verdict ?? undefined)}
      ?data-picked=${picked}
      ?data-dragging=${pick.dragging === id}
    >
      <button
        type="button"
        class="card-button"
        data-card=${id}
        aria-pressed=${picked ? 'true' : 'false'}
        aria-describedby=${describedBy === '' ? nothing : describedBy}
        ?disabled=${this.disabled}
        @click=${(event: MouseEvent) => pick.click(event, id)}
        @keydown=${(event: KeyboardEvent) => pick.keydown(event, id)}
        @pointerdown=${(event: PointerEvent) => pick.pointerdown(event, id)}
        @touchmove=${pick.touchmove}
      >
        ${picked ? MOVE_ICON : nothing}<span class="text"><slot data-card=${id}></slot></span>
      </button>
      ${
        verdict === null
          ? nothing
          : renderVerdict(verdict, (key, params) => this.t(key, params), {
              hiddenWord: true,
              id: `verdict-${i}`,
              part: 'verdict',
              ...ui,
            })
      }
      ${
        mark === null
          ? nothing
          : // A UI sentence around a content name: it reads in the UI's direction, the name keeps its language.
            html`<div class="mark-row">
              <span class="mark" part="solution" id="solution-${i}" data-category=${mark} lang=${ui.lang} dir=${ui.dir}
                >${verdictIcon('correct')}<span>${this.t('ui.solution')}</span>
                <bdi lang=${ifDefined(content === '' ? undefined : content)}>${this.#zoneName(mark)}</bdi></span
              >
            </div>`
      }
    </div>`;
  }

  protected override updated(): void {
    // Manual slot assignment: the view's light DOM is projected as is, never moved or rewritten.
    const root = this.renderRoot as ShadowRoot;
    const prompt = Array.from(this.children).find((child) => child.localName === 'astl-prompt');
    root.querySelector<HTMLSlotElement>('slot.prompt-slot')?.assign(...(prompt ? [prompt] : []));
    const cards = new Map(this.cards.map((card) => [card.id, card]));
    for (const slot of root.querySelectorAll<HTMLSlotElement>('slot[data-card]')) {
      const card = cards.get(slot.dataset.card ?? '');
      slot.assign(...(card ? [card] : []));
    }
    const categories = new Map(this.categories.map((category) => [category.id, category]));
    for (const slot of root.querySelectorAll<HTMLSlotElement>('slot[data-category]')) {
      const category = categories.get(slot.dataset.category ?? '');
      slot.assign(...(category ? [category] : []));
    }
    const focus = this.#focusAfter;
    if (focus !== null) {
      this.#focusAfter = null;
      root.querySelector<HTMLElement>(`button.card-button[data-card="${CSS.escape(focus)}"]`)?.focus();
    }
  }

  // Moving cards

  #zoneOf(id: string): string {
    return this.placed.get(id) ?? UNSORTED;
  }

  #zoneName(zone: string): string {
    if (zone === UNSORTED) return this.t('ui.unsorted');
    return textOf(this.categories.find((category) => category.id === zone));
  }

  /** Puts card `id` into `zone`: a keyboard put, a "Put here" button, a tap on a zone or a drop. */
  #move(id: string, zone: string): void {
    const from = this.#zoneOf(id);
    const pile = this.cards.filter((card) => !this.placed.has(card.id)).map((card) => card.id);
    const focused = (this.renderRoot as ShadowRoot).activeElement !== null;
    const next = new Map(this.placed);
    next.delete(id);
    if (zone !== UNSORTED) next.set(id, zone);
    this.placed = next;
    this.emitChange({ [id]: zone });
    // Sorting works through the pile: from the unsorted area, focus goes on to the card that takes this one's place.
    if (focused) this.#focusAfter = (from === UNSORTED ? pile[pile.indexOf(id) + 1] : undefined) ?? id;
  }

  /** `ui.announce.pick`, `target`, `cancel`, and for a put `drop` (or `unsort`, back to the cards to sort). */
  #message(moment: PickMoment, id: string, zone: string): string {
    const cards = this.cards;
    const placed = this.placed;
    const key = moment !== 'put' ? moment : zone === UNSORTED ? 'unsort' : 'drop';
    return this.t(`ui.announce.${key}`, {
      card: textOf(cards.find((card) => card.id === id)),
      group: this.#zoneName(zone),
      // Cards in the zone (a target); cards placed so far (a put).
      count:
        zone === UNSORTED
          ? cards.length - placed.size
          : [...placed.values()].filter((c) => c === zone).length,
      placed: placed.size,
      total: cards.length,
    });
  }

  /** Taps on a zone (not on a card, a button or a link) put the picked card there. */
  #onZoneClick(event: MouseEvent): void {
    if (this.#pick.picked === null || this.disabled) return;
    // Only what is inside the task: an element of the host page may carry `data-zone` too.
    const path = event.composedPath();
    const inside = path.slice(0, path.indexOf(event.currentTarget as EventTarget));
    if (inside.some((node) => node instanceof HTMLButtonElement || node instanceof HTMLAnchorElement)) return;
    const zone = inside.find(
      (node): node is HTMLElement => node instanceof HTMLElement && node.dataset.zone !== undefined,
    );
    if (zone !== undefined) this.#pick.put(zone.dataset.zone ?? UNSORTED);
  }

  #zoneAt(x: number, y: number): string | null {
    for (const zone of (this.renderRoot as ShadowRoot).querySelectorAll<HTMLElement>('[data-zone]')) {
      const box = zone.getBoundingClientRect();
      if (x >= box.left && x <= box.right && y >= box.top && y <= box.bottom)
        return zone.dataset.zone ?? null;
    }
    return null;
  }
}

export const categoriseElement: ElementRegistration = {
  manifest: categoriseManifest,
  element: CategoriseElement,
  messages: categoriseMessages,
};
