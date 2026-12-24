import type { Answers, ComponentManifest, JsonValue, MessageCatalog, MessageParams, Units } from '@astl/core';
import { AstlElement, type ElementRegistration, verdictIcon } from '@astl/player';
import { PickAndPlace, type PickMoment } from '@astl/player/interaction';
import {
  type CSSResultGroup,
  css,
  html,
  LitElement,
  nothing,
  type PropertyDeclarations,
  svg,
  type TemplateResult,
  unsafeCSS,
} from 'lit';
import { ifDefined } from 'lit/directives/if-defined.js';
import { repeat } from 'lit/directives/repeat.js';
import { blockStyles } from '../block-styles.js';
import { chipStyles } from '../chip-styles.js';
import { mathStyles } from '../math-styles.js';
import { textOf } from '../text-of.js';
import { rems, WidthWatch } from '../width-watch.js';
import { categoriseManifest } from './manifest.js';
import { categoriseUiMessages } from './ui-messages.js';

/** Zone key of the unsorted area; categories use their ids, and so do the other places of a Venn diagram. */
const UNSORTED = '';

/**
 * The two sets of a Venn diagram are drawn alike, one from each side: how wide, in percent of the drawing (the common
 * part is what they share), and how round, in px. In the drawing over a list of places, its key, they are narrower and
 * less round, which leaves their names more room.
 */
interface SetShape {
  readonly width: number;
  readonly round: number;
}
const DRAWN: SetShape = { width: 67, round: 180 };
const KEY: SetShape = { width: 62, round: 60 };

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

/** What a card, a group or a label says: its text, each formula and picture as a screen reader reads it. */
const spoken = (el: Element | undefined): string => textOf(el, true);

/**
 * The number of the place at a point of a Venn diagram `width` by `height` px, counted from its first set's side: the
 * first set alone, the common part, the second set alone, outside both.
 */
function placeAt(x: number, y: number, width: number, height: number): number {
  const own = (width * DRAWN.width) / 100;
  const [rx, ry] = [Math.min(DRAWN.round, own / 2), Math.min(DRAWN.round, height / 2)];
  const inSet = (start: number) => {
    // How far into the round part of a corner, in both directions; 0 beside it.
    const dx = Math.max(start + rx - x, x - (start + own - rx), 0) / rx;
    const dy = Math.max(ry - y, y - (height - ry), 0) / ry;
    return dx * dx + dy * dy <= 1;
  };
  const [first, second] = [inSet(0), inSet(width - own)];
  return first ? (second ? 1 : 0) : second ? 2 : 3;
}

/**
 * The two sets of a Venn diagram in the palette slots of their groups, the common part in a blend of the two, and the
 * place numbered `lit` lit up. In percent, so the drawing takes the size of its box; `id` tells its clips from another
 * drawing's. What a set alone shows is drawn before the common part, which covers the rest of it.
 */
function drawSets(id: string, slots: readonly number[], shape: SetShape, lit: number | null): TemplateResult {
  const { width, round } = shape;
  const set = (i: 0 | 1, part: string) =>
    svg`<rect class=${part} data-palette=${slots[i] ?? 1} x=${i === 0 ? '0%' : `${100 - width}%`} width="${width}%" height="100%" rx=${round} />`;
  const inside = (i: 0 | 1, content: TemplateResult) => svg`<g clip-path="url(#${id}-${i})">${content}</g>`;
  const light = svg`<rect class="lit" width="100%" height="100%" />${set(0, 'rim')}${set(1, 'rim')}`;
  return html`<svg class="drawing" aria-hidden="true" focusable="false">
    <clipPath id="${id}-0">${set(0, 'shape')}</clipPath>
    <clipPath id="${id}-1">${set(1, 'shape')}</clipPath>
    ${set(0, 'set')}${set(1, 'set')}
    ${lit === 0 ? inside(0, light) : lit === 2 ? inside(1, light) : nothing}
    <g class="common" data-palette=${slots[0] ?? 1}>
      ${inside(0, svg`${set(1, 'shared')}${lit === 1 ? inside(1, light) : nothing}`)}
    </g>
    ${set(0, 'edge')}${set(1, 'edge')}
  </svg>`;
}

/** A group's own palette slot (`palette`, 1 to 8), or null. */
function paletteOf(category: Element): number | null {
  const slot = Number(category.getAttribute('palette'));
  return Number.isInteger(slot) && slot >= 1 && slot <= 8 ? slot : null;
}

/**
 * `<astl-categorise>`: the cards of the view, unsorted at first, and one drop zone per category. Each card is a
 * native toggle button (`aria-pressed` while picked) in the tab order. Three ways to move a card, all with the
 * same result and announcement:
 * - keyboard: Space or Enter picks the card, the arrow keys choose a zone (the unsorted area, then the categories;
 *   left and right follow the writing direction), Enter or Space puts it there, Escape cancels;
 * - pointer: drag the card onto a zone (with touch: hold the card a moment, then drag);
 * - single pointer (WCAG 2.5.7): tap the card, then "Put here" (or anywhere in a zone).
 * With `variant="venn"` the zones are the places of two overlapping sets: each set alone, the common part and, with
 * `outside`, what is outside both. Where there is room the cards go in the drawing itself; else the places are a list
 * under it, each with a small drawing of its own.
 * Slots: one per card (its id); the answer is the id of the category, or of the other place, it is in. The light-DOM
 * children are slotted manually and never moved or changed.
 */
export class CategoriseElement extends AstlElement {
  static override manifest: ComponentManifest = categoriseManifest;
  static override messages: readonly MessageCatalog[] = categoriseUiMessages;
  static override shadowRootOptions: ShadowRootInit = {
    ...LitElement.shadowRootOptions,
    slotAssignment: 'manual',
  };

  static override properties: PropertyDeclarations = {
    placed: { state: true },
    wide: { state: true },
  };

  // Notes on the rules are JS comments between css parts: inside a css literal they would ship to every student.
  static override styles: CSSResultGroup = [
    // A column whose gaps space its parts, so the group verdict line has no margin of its own.
    css`
      fieldset {
        display: flex;
        flex-direction: column;
        gap: var(--astl-space-3);
      }
      .group-verdict {
        margin-block: 0;
      }
    `,
    // A zone is a tap target while a card is picked: no double-tap zoom (touch-action), so the tap is not delayed.
    // Trays: tinted, solid edges (dashed, dotted and double borders are the verdict language).
    css`
      .zone {
        box-sizing: border-box;
        display: flex;
        flex-direction: column;
        gap: var(--astl-space-2);
        min-inline-size: 0;
        touch-action: manipulation;
      }
      .tray {
        padding: var(--astl-space-3);
        border: var(--astl-outline-width) solid var(--astl-line);
        border-radius: var(--astl-radius-l);
        background: var(--astl-canvas);
      }
    `,
    // A group's tray takes its palette slot (below), and so do the cards placed in it; cards to sort have no group
    // colour, so colour never hints at an answer, and the group's name stays above its cards.
    css`
      .groups .tray {
        border-color: var(--astl-group);
        background: var(--astl-group-soft);
      }
    `,
    // The zone Enter puts the picked card in, or the one under a dragged card: a doubled edge (an inner outline, which
    // forced colours keep) and a tint.
    css`
      .tray[data-target],
      .tray[data-over] {
        border-color: var(--astl-accent);
        outline: var(--astl-outline-width) solid var(--astl-accent);
        outline-offset: calc(-2 * var(--astl-outline-width));
        background: var(--astl-accent-soft);
      }
    `,
    // While a card is picked, a tap anywhere in a zone puts it there (in a frame, beside the sets too).
    css`
      fieldset[data-picking] :is(.zone, .frame) {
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
    // A card is a chip (chipStyles: its box, button, pick and drag): row 1, the button and its verdict icon; row 2, the
    // solution line (block-styles.ts), which wraps at the card's own width rather than stretch the card across its
    // group (a card with one is a little wider, so the line keeps a few words a line). Picked: in hc also bold text
    // (selected-weight). Locked (review, handed in): a quieter edge, the text at full contrast; a verdict keeps its
    // colour. A long press starts a drag (see LONG_PRESS).
    css`
      .card {
        box-sizing: border-box;
        display: grid;
        grid-template-columns: minmax(0, 1fr) auto;
        grid-template-areas: 'button verdict' 'mark mark';
        align-items: start;
      }
      .groups .card {
        border-color: var(--astl-group);
      }
      .card[data-picked] .text {
        font-weight: var(--astl-selected-weight);
      }
      .card:not([data-verdict]):has(.card-button:disabled) {
        border-color: var(--astl-line);
      }
      .card-button {
        grid-area: button;
      }
      .text {
        min-inline-size: 0;
        overflow-wrap: anywhere;
      }
      .card > .astl-verdict {
        grid-area: verdict;
        min-block-size: var(--astl-target-min);
        padding-inline-end: var(--astl-space-3);
      }
      .mark-row {
        grid-area: mark;
        contain: inline-size;
        padding-block-end: var(--astl-space-2);
        padding-inline: var(--astl-space-3);
      }
      .card:has(> .mark-row) {
        min-inline-size: min(100%, 11rem);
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
    // A Venn diagram. Each set has its group's fill and edge, the common part a blend of the two fills, a tenth of the
    // way to the ink: darker on light, lighter on dark. The place a card would go in is lit as a tray is: tinted, with
    // a second edge inside its own.
    css`
      .drawing {
        position: absolute;
        inset: 1.5px;
        inline-size: calc(100% - 3px);
        block-size: calc(100% - 3px);
        overflow: visible;
        pointer-events: none;
      }
      :is(.sets, .key, .icon):dir(rtl) > .drawing {
        scale: -1 1;
      }
      .set {
        fill: var(--astl-group-soft);
      }
      .common {
        --first: var(--astl-group-soft);
      }
      .shared {
        fill: color-mix(
          in srgb,
          color-mix(in srgb, var(--first), var(--astl-group-soft)),
          var(--astl-ink) 10%
        );
      }
      .edge {
        fill: none;
        stroke: var(--astl-group);
        stroke-width: 3px;
      }
      .lit {
        fill: var(--astl-accent-soft);
      }
      .rim {
        fill: none;
        stroke: var(--astl-accent);
        stroke-width: 13px;
      }
    `,
    // Its places in the drawing: columns as wide as the parts of the sets, their words kept off the round corners. A
    // place outside the sets is a line under them, in a frame round it all: the frame is what lights up for it.
    css`
      .frame {
        padding: var(--astl-space-3);
        border: var(--astl-outline-width) solid var(--astl-outline);
        border-radius: var(--astl-radius-l);
        background: var(--astl-surface);
        touch-action: manipulation;
      }
      .frame[data-lit] {
        border-color: var(--astl-accent);
        outline: var(--astl-outline-width) solid var(--astl-accent);
        outline-offset: calc(-2 * var(--astl-outline-width));
        background: var(--astl-accent-soft);
      }
      .sets {
        position: relative;
        display: grid;
        grid-template-columns: 33% 34% 33%;
        min-block-size: 20.5rem;
      }
      .sets > .zone {
        position: relative;
        gap: var(--astl-space-3);
        padding-block: var(--astl-space-7) 5.75rem;
        padding-inline: var(--astl-space-5);
        text-align: center;
      }
      .sets > .zone:first-of-type {
        padding-inline: var(--astl-space-5) var(--astl-space-2);
      }
      .sets > .zone:last-of-type {
        padding-inline: var(--astl-space-2) var(--astl-space-5);
      }
      .sets .label {
        padding-inline: var(--astl-space-6);
      }
      .sets :is(.cards, .card-button) {
        justify-content: center;
        text-align: center;
      }
      .sets .drop {
        align-self: center;
      }
      .rest {
        flex-flow: wrap;
        align-items: center;
        column-gap: var(--astl-space-4);
        margin-block-start: var(--astl-space-3);
        padding-inline: var(--astl-space-2);
      }
      .sets .label,
      .rest .label,
      .name {
        color: var(--astl-group, var(--astl-ink));
        font-weight: 700;
        hyphens: auto;
      }
      :is(.sets, .rest, .list) :is(.label, .mark-row),
      .name {
        text-wrap: balance;
      }
      .sets .label,
      .rest .label {
        font-size: var(--astl-size-content);
      }
    `,
    // Without the room, the drawing is a key with the names of the sets, and its places are trays under it.
    css`
      .key {
        position: relative;
        display: grid;
        grid-template-columns: 38% 38%;
        justify-content: space-between;
        align-items: center;
        max-inline-size: 22rem;
        min-block-size: 7.5rem;
        margin-inline: auto;
        inline-size: 100%;
        text-align: center;
      }
      .name {
        position: relative;
        padding-block: var(--astl-space-3);
        padding-inline: var(--astl-space-3) var(--astl-space-1);
        font-size: var(--astl-size-ui);
        line-height: 1.3;
        overflow-wrap: anywhere;
      }
      .name + .name {
        padding-inline: var(--astl-space-1) var(--astl-space-3);
      }
      .list {
        display: flex;
        flex-direction: column;
        gap: var(--astl-space-3);
      }
      .list .tray:not([data-target], [data-over]) {
        border-color: var(--astl-group, var(--astl-outline));
        background: var(--astl-group-soft, var(--astl-surface));
      }
      .list .label {
        display: flex;
        align-items: center;
        gap: var(--astl-space-3);
        font-weight: 700;
      }
    `,
    // The small drawing beside a place's name: only the place itself is filled, in its set's colour.
    css`
      .icon {
        position: relative;
        flex: none;
        inline-size: 3.25rem;
        block-size: 2.25rem;
        border-radius: var(--astl-space-1);
      }
      .icon > .drawing {
        inset: var(--astl-space-1);
        inline-size: calc(100% - 2 * var(--astl-space-1));
        block-size: calc(100% - 2 * var(--astl-space-1));
      }
      .icon[data-rest] {
        background: var(--astl-outline);
        forced-color-adjust: none;
      }
      .icon .set,
      .icon .shared {
        fill: var(--astl-surface);
      }
      .icon .edge {
        stroke-width: 2px;
      }
      .icon .lit {
        fill: var(--astl-group);
      }
      .icon .common .lit {
        fill: var(--astl-outline);
      }
      .icon .rim {
        stroke: none;
      }
    `,
    // Palette slots of the groups, through an attribute: a strict Content Security Policy blocks inline styles.
    unsafeCSS(
      Array.from(
        { length: 8 },
        (_, i) =>
          `[data-palette='${i + 1}']{--astl-group:var(--astl-palette-${i + 1});--astl-group-soft:var(--astl-palette-${i + 1}-soft)}`,
      ).join(''),
    ),
    mathStyles,
    chipStyles,
    blockStyles,
  ];

  /** Card id to category id, in placement order: a zone shows its cards in the order they were put there. */
  declare protected placed: ReadonlyMap<string, string>;
  /** The cards of a Venn diagram go in the drawing: the element is 36rem wide or more. */
  declare protected wide: boolean;
  readonly #width = new WidthWatch((width) => {
    const wide = rems(width) >= 36;
    if (wide === this.wide) return;
    // The cards go to other boxes, as new buttons: focus stays with its card.
    const focused = (this.renderRoot as ShadowRoot).activeElement as HTMLElement | null;
    this.#focusAfter ??= focused?.dataset.card ?? null;
    this.wide = wide;
  });
  /** Card to focus after the next render (a card that changes zone is a new button). */
  #focusAfter: string | null = null;
  /**
   * Picking and moving cards: destinations are the zones (the unsorted area, then the places, in arrow key order with
   * wrap-around), a dragged card follows the pointer, a touch drags after a long press. Focus leaving the
   * task, or a press outside it, puts a picked card down where it was.
   */
  readonly #pick: PickAndPlace<string> = new PickAndPlace<string>(this, {
    destinations: () => [UNSORTED, ...this.#places],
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
    this.wide = false;
  }

  override connectedCallback(): void {
    super.connectedCallback();
    if (this.hasUpdated) this.#watch();
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    this.#width.stop();
  }

  /** Two overlapping sets, not a tray for each group. */
  get #venn(): boolean {
    return this.getAttribute('variant') === 'venn';
  }

  #watch(): void {
    this.#width.watch(this.renderRoot.querySelector('.astl-width-mark'));
  }

  /** `<astl-category>` children, in view order. */
  get categories(): readonly HTMLElement[] {
    return this.childElements('astl-category');
  }

  /**
   * The ids of the places cards go to, in the order the arrow keys step through: the categories; in a Venn diagram the
   * first set alone, the common part, the second set alone and, with one, the place outside.
   */
  get #places(): readonly string[] {
    const [first = '', ...rest] = this.categories.map((category) => category.id);
    if (!this.#venn) return [first, ...rest];
    const neither = this.getAttribute('neither');
    return [first, this.getAttribute('both') ?? '', ...rest, ...(neither === null ? [] : [neither])];
  }

  /** `<astl-card>` children in rendered order: view order, or shuffled per attempt with a seed. */
  get cards(): readonly HTMLElement[] {
    return this.shuffled(this.childElements('astl-card'));
  }

  get slotIds(): readonly string[] {
    return this.id === '' ? [] : this.cards.map((card) => card.id);
  }

  getAnswers(): Answers {
    return this.id === '' ? {} : Object.fromEntries(this.placed);
  }

  setAnswers(answers: Answers): void {
    const cards = new Set(this.cards.map((card) => card.id));
    const places = new Set(this.#places);
    const next = new Map(this.placed);
    for (const [id, value] of Object.entries(answers)) {
      if (!cards.has(id) || next.get(id) === value) continue;
      next.delete(id);
      // '' takes the card out; an unknown place cannot be shown, so the card is unsorted, as the player sends it.
      if (places.has(value)) next.set(id, value);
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
    const index = new Map(this.cards.map((card, i) => [card.id, i]));
    const slots = this.#slots();
    return html`${this.#venn ? html`<div class="astl-width-mark"></div>` : nothing}<fieldset
      part="categorise"
      ?data-picking=${this.#pick.picked !== null}
      @click=${this.#onZoneClick}
    >
      <legend part="prompt">
        <slot data-tag="astl-prompt"></slot>
        <span class="hint" lang=${ui.lang}><bdi>${this.#text('ui.hint')}</bdi></span>
      </legend>
      <span class="astl-vh" id="instructions" lang=${ui.lang} dir=${ui.dir}>${this.#text('ui.instructions')}</span>
      ${this.#renderZone(UNSORTED, index, 0, null)}
      ${
        this.#venn
          ? this.#renderVenn(index, slots)
          : html`<div class="groups">
              ${this.categories.map(({ id }, i) =>
                this.#renderZone(id, index, i + 1, slots[i] ?? null, html`<slot data-category=${id}></slot>`),
              )}
            </div>`
      }
      ${this.renderGroupVerdict()}
    </fieldset>`;
  }

  /**
   * A Venn diagram. Where there is room its drawing holds the places, the one outside in the frame around it; else it
   * is the key of a list of them. The names of the sets stand in the drawing either way.
   */
  #renderVenn(index: ReadonlyMap<string, number>, slots: readonly number[]): TemplateResult {
    const places = this.#places;
    const pick = this.#pick;
    const to = pick.dragging !== null ? pick.over : pick.target;
    const lit = to === null ? null : places.indexOf(to);
    const palettes = [slots[0] ?? null, null, slots[1] ?? null, null];
    const zone = (i: number, label?: TemplateResult, look?: string) =>
      this.#renderZone(places[i] ?? '', index, i + 1, palettes[i] ?? null, label, look);
    const name = (i: number) => html`<slot data-category=${places[i] ?? ''}></slot>`;
    if (this.wide) {
      const framed = places.length > 3;
      return html`<div class=${framed ? 'frame' : 'venn'} ?data-lit=${lit === 3}>
        <div class="sets" part="sets">
          ${drawSets('sets', slots, DRAWN, lit)}${zone(0, name(0), 'part')}${zone(1, undefined, 'part')}${zone(2, name(2), 'part')}
        </div>
        ${framed ? zone(3, undefined, 'rest') : nothing}
      </div>`;
    }
    return html`<div class="key" part="sets">
        ${drawSets('key', slots, KEY, null)}
        ${[0, 2].map((i) => html`<div class="name" data-palette=${palettes[i] ?? nothing}>${name(i)}</div>`)}
      </div>
      <div class="list">
        ${places.map((id, i) =>
          zone(
            i,
            html`<span class="icon" ?data-rest=${i === 3}>${drawSets(`icon-${i}`, slots, DRAWN, i)}</span>${this.#renderName(id)}`,
          ),
        )}
      </div>`;
  }

  /**
   * The palette slot of each group, in order: its own `palette`, else the next slot no group names; past the free
   * slots it wraps around them.
   */
  #slots(): readonly number[] {
    const named = this.categories.map(paletteOf);
    const free = [1, 2, 3, 4, 5, 6, 7, 8].filter((slot) => !named.includes(slot));
    let next = 0;
    return named.map((slot) => slot ?? free[next++ % free.length] ?? 1);
  }

  /** The name of a zone in the UI language: the cards to sort, or a place of a Venn diagram. */
  #renderName(zone: string): TemplateResult {
    const ui = this.uiLanguage;
    return html`<span lang=${ui.lang} dir=${ui.dir}>${this.#zoneName(zone)}</span>`;
  }

  /**
   * A place for cards, `n` from 0 (the cards to sort): its label, its cards, and while a card is picked "Put here". A
   * tray, or part of a drawing (`look`), whose label is the name of a set and not of the place.
   */
  #renderZone(
    zone: string,
    index: ReadonlyMap<string, number>,
    n: number,
    palette: number | null,
    label: TemplateResult = this.#renderName(zone),
    look = 'tray',
  ): TemplateResult {
    const ui = this.uiLanguage;
    const unsorted = zone === UNSORTED;
    const pick = this.#pick;
    const picked = pick.picked;
    const name = this.#zoneName(zone);
    const ids = unsorted
      ? [...index.keys()].filter((id) => !this.placed.has(id))
      : [...this.placed].filter(([, place]) => place === zone).map(([id]) => id);
    const note = unsorted ? this.#text('ui.allSorted') : this.t('ui.emptyGroup');
    return html`<div
      class="zone ${look}"
      part=${unsorted ? 'unsorted' : 'group'}
      role="group"
      aria-labelledby=${look === 'tray' ? `zone-${n}` : nothing}
      aria-label=${look === 'tray' ? nothing : name}
      data-zone=${zone}
      data-palette=${palette ?? nothing}
      ?data-target=${picked !== null && pick.target === zone}
      ?data-over=${pick.dragging !== null && pick.over === zone}
    >
      <div class="label" part="label" id="zone-${n}">${label}</div>
      ${
        ids.length === 0
          ? // Aligned like the zone label (the zone's direction); the UI text keeps its own language and direction.
            html`<p class="note"><span lang=${ui.lang} dir=${ui.dir}>${note}</span></p>`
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
    // Where cards are marked one by one, a card left unsorted shows "no answer" (dotted), as in every type.
    const marked = Object.keys(this.feedback?.slots ?? {}).length > 0;
    const verdict = answer === UNSORTED ? (marked ? 'empty' : null) : this.slotVerdict(id);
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
      class="card chip astl-box astl-ring"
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
      ${this.renderVerdict(verdict, { hiddenWord: true, id: `verdict-${i}` })}
      ${
        mark === null
          ? nothing
          : // A UI sentence around a name: it reads in the UI's direction, a group's name keeps the content's language.
            html`<p class="mark-row astl-solution" part="solution" id="solution-${i}" data-category=${mark} lang=${ui.lang} dir=${ui.dir}>
              ${verdictIcon('correct')}<span class="astl-solution-label">${this.#text('ui.solution')}</span>
              <bdi lang=${ifDefined(content === '' || this.#venn ? undefined : content)}>${this.#zoneName(mark)}</bdi>
            </p>`
      }
    </div>`;
  }

  protected override updated(): void {
    this.#watch();
    const focus = this.#focusAfter;
    if (focus !== null) {
      this.#focusAfter = null;
      this.renderRoot
        .querySelector<HTMLElement>(`button.card-button[data-card="${CSS.escape(focus)}"]`)
        ?.focus();
    }
  }

  // Moving cards

  #zoneOf(id: string): string {
    return this.placed.get(id) ?? UNSORTED;
  }

  #zoneName(zone: string): string {
    if (zone === UNSORTED) return this.t('ui.unsorted');
    const category = this.categories.find(({ id }) => id === zone);
    if (!this.#venn) return spoken(category);
    if (category !== undefined) return this.t('ui.only', { group: spoken(category) });
    return this.t(zone === this.getAttribute('both') ? 'ui.both' : 'ui.neither');
  }

  /** A message about groups, or its counterpart about the places of a Venn diagram. */
  #text(key: string, params?: MessageParams): string {
    return this.t(this.#venn ? `${key}.venn` : key, params);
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
    const params = {
      card: spoken(cards.find((card) => card.id === id)),
      group: this.#zoneName(zone),
      // Cards in the zone (a target); cards placed so far (a put).
      count:
        zone === UNSORTED
          ? cards.length - placed.size
          : [...placed.values()].filter((c) => c === zone).length,
      placed: placed.size,
      total: cards.length,
    };
    // Picking a card says where it can go, putting it down where it is now.
    return key === 'pick' || key === 'drop'
      ? this.#text(`ui.announce.${key}`, params)
      : this.t(`ui.announce.${key}`, params);
  }

  /** Taps on a zone (not on a card, a button or a link) put the picked card there. */
  #onZoneClick(event: MouseEvent): void {
    if (this.#pick.picked === null || this.disabled) return;
    // Only what is inside the task: an element of the host page may carry `data-zone` too.
    const path = event.composedPath();
    const inside = path.slice(0, path.indexOf(event.currentTarget as EventTarget));
    if (inside.some((node) => node instanceof HTMLButtonElement || node instanceof HTMLAnchorElement)) return;
    const boxes = inside.filter((node) => node instanceof HTMLElement);
    const zone = boxes.some((box) => box.className === 'frame')
      ? this.#zoneAt(event.clientX, event.clientY)
      : boxes.find((box) => box.dataset.zone !== undefined)?.dataset.zone;
    if (zone !== undefined && zone !== null) this.#pick.put(zone);
  }

  #zoneAt(x: number, y: number): string | null {
    const root = this.renderRoot as ShadowRoot;
    const within = (box: DOMRect) => x >= box.left && x <= box.right && y >= box.top && y <= box.bottom;
    // In a frame the place outside the sets is all that is left of it, the corners their round shapes leave too.
    const frame = root.querySelector('.frame');
    if (frame !== null && within(frame.getBoundingClientRect())) {
      const sets = (frame.firstElementChild as Element).getBoundingClientRect();
      const start = getComputedStyle(frame).direction === 'rtl' ? sets.right - x : x - sets.left;
      return this.#places[placeAt(start, y - sets.top, sets.width, sets.height)] ?? null;
    }
    for (const zone of root.querySelectorAll<HTMLElement>('[data-zone]'))
      if (within(zone.getBoundingClientRect())) return zone.dataset.zone ?? null;
    return null;
  }
}

export const categoriseElement: ElementRegistration = {
  manifest: categoriseManifest,
  element: CategoriseElement,
  messages: categoriseUiMessages,
};
