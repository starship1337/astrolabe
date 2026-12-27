import {
  type Answers,
  type ComponentManifest,
  type GroupVerdict,
  type JsonValue,
  type MessageCatalog,
  PICTURES,
  type SlotVerdict,
  type Units,
} from '@astl/core';
import { AstlElement, type ElementRegistration, verdictIcon } from '@astl/player';
import { PickAndPlace, type PickMoment, RovingFocus, styles } from '@astl/player/interaction';
import {
  type CSSResultGroup,
  css,
  html,
  LitElement,
  nothing,
  type PropertyDeclarations,
  svg,
  type TemplateResult,
} from 'lit';
import { ifDefined } from 'lit/directives/if-defined.js';
import { live } from 'lit/directives/live.js';
import { repeat } from 'lit/directives/repeat.js';
import { blockStyles } from '../block-styles.js';
import { chipStyles } from '../chip-styles.js';
import { mathStyles } from '../math-styles.js';
import { textOf } from '../text-of.js';
import { rems, WidthWatch } from '../width-watch.js';
import { orderManifest } from './manifest.js';
import { chainColumns, digitsOf, growing, moved, orderOf, positionOf, read } from './positions.js';
import { orderUiMessages } from './ui-messages.js';

/** px around an item's middle that already count as its middle while dragging. */
const MIDDLE_SLACK = 2;

const GRIP = svg`<g fill="currentColor"><circle cx="7" cy="5" r="1.6"/><circle cx="13" cy="5" r="1.6"/><circle cx="7" cy="10" r="1.6"/><circle cx="13" cy="10" r="1.6"/><circle cx="7" cy="15" r="1.6"/><circle cx="13" cy="15" r="1.6"/></g>`;
const MOVE_BLOCK = svg`<path d="M10 2.5v15M6 6.5l4-4 4 4M6 13.5l4 4 4-4" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>`;
const MOVE_INLINE = svg`<path d="M2.5 10h15M6.5 6l-4 4 4 4M13.5 6l4 4-4 4" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>`;

/** Four arrows, on the picked item of a chain: it moves. */
const MOVE = svg`<path d="M10 2.5v15M2.5 10h15M10 2.5 7.5 5M10 2.5 12.5 5M10 17.5 7.5 15M10 17.5 12.5 15M2.5 10 5 7.5M2.5 10 5 12.5M17.5 10 15 7.5M17.5 10 15 12.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>`;
/** From a box of a chain to the next one, in reading direction. */
const ARROW = html`<svg viewBox="0 0 24 20" focusable="false"><path d="M2 10h19M14.5 3.5 21 10l-6.5 6.5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const INFO = html`<svg viewBox="0 0 20 20" aria-hidden="true" focusable="false"><circle cx="10" cy="10" r="7.5" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M10 9v5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><circle cx="10" cy="6.2" r="1.1" fill="currentColor"/></svg>`;

/** ms a touch is held on an item of a chain before it drags it; one that moves sooner scrolls the page. */
const LONG_PRESS = 250;

/**
 * The places of a chain, as an item can go to them: `box 1` is the first box and `box 0` the items still to place. A
 * box takes part in picking and placing as an item does (an empty one pressed first waits for its item), and no item
 * id holds a space.
 */
const boxKey = (n: number): string => `box ${n}`;
const isBox = (id: string): boolean => id.startsWith('box ');
const boxNumber = (key: string): number => Number(key.slice(4));
const TO_PLACE = boxKey(0);

/** px between two boxes of a chain, for the arrow; less where the element is narrow (rem), on a phone. */
const ARROW_ROOM = 34;
const NARROW_ARROW_ROOM = 24;
const NARROW = 30;
/** px a box of a chain takes around its widest word: padding, borders and the mark of a verdict. */
const BOX_ROOM = 46;
/** px a box with a picture takes at least, and one without. */
const PICTURE_BOX = 128;
const LEAST_BOX = 44;

/**
 * `<astl-order>`, in four layouts. Slots in each: one per item id; the answer is the 1-based position of the item. The
 * light-DOM `<astl-item>` children keep the view order and are slotted manually into their places.
 * - `vertical`, a list, and `horizontal`, a wrapping row: each item a native button, with one tab stop for all of them.
 *   Space or Enter picks an item up, the arrow keys (in reading direction) move it, Space or Enter puts it down, Escape
 *   cancels; a click or tap picks an item up and a second one on another item moves it there (no dragging needed); a
 *   pointer can also drag it. Unanswered until the student first puts an item down.
 * - `numbers`: the items stay in the view order, each with a native text field for its number. A number typed twice
 *   counts for neither item, and a note under the list says which.
 * - `chain`: a row of boxes joined by arrows, each a native button, and the items still to place under them, native
 *   toggle buttons. An item, then a box (Space or Enter, then the arrow keys and Enter; two taps; or a drag), or an
 *   empty box, then its item. A press on a full box sends its item back; an item put on a full box changes places with
 *   the one in it.
 */
export class OrderElement extends AstlElement {
  static override manifest: ComponentManifest = orderManifest;
  static override messages: readonly MessageCatalog[] = orderUiMessages;
  static override shadowRootOptions: ShadowRootInit = {
    ...LitElement.shadowRootOptions,
    slotAssignment: 'manual',
  };

  static override properties: PropertyDeclarations = {
    positions: { state: true },
    typing: { state: true },
    columns: { state: true },
    arrowRoom: { state: true },
  };

  // Notes on the rules are JS comments between css parts: inside a css literal they would ship to every student.
  static override styles: CSSResultGroup = [
    // Read by young students: UI size, never smaller. The task hint and the "choose its new place" hint share one
    // cell, so picking an item up never moves the list (under a finger or a pointer).
    css`
      .hints {
        display: grid;
        margin-block-start: var(--astl-space-1);
        color: var(--astl-ink-muted);
        font-family: var(--astl-font-body);
        font-size: var(--astl-size-ui);
        font-weight: 400;
      }
      .hints > * {
        grid-area: 1 / 1;
      }
      .hints > [data-off] {
        visibility: hidden;
      }
      .items {
        display: flex;
        flex-direction: column;
        gap: var(--astl-space-2);
        margin: 0;
        padding: 0;
        list-style: none;
      }
      .horizontal .items {
        flex-direction: row;
        flex-wrap: wrap;
      }
      .row {
        position: relative;
        box-sizing: border-box;
        display: flex;
        align-items: flex-start;
        min-inline-size: 0;
        border: var(--astl-outline-width) solid var(--astl-outline);
        border-radius: var(--astl-radius-m);
        background: var(--astl-surface);
        user-select: none;
        hyphens: auto;
        -webkit-user-select: none;
        transition:
          background-color var(--astl-duration-fast),
          box-shadow var(--astl-duration-fast);
      }
      .horizontal .row {
        flex: 0 1 auto;
        max-inline-size: 100%;
      }
    `,
    // Word chips: snug, so a short sentence fits a phone line or two (the target stays 44px).
    css`
      .horizontal .item {
        padding-inline: var(--astl-space-2);
      }
      .horizontal .row > .astl-verdict {
        margin-inline-end: var(--astl-space-2);
      }
      .row:not([data-verdict]):not([data-lifted]):has(.item:enabled:hover) {
        border-color: var(--astl-selected);
      }
    `,
    // Picked up: the theme's selection fill, a lifted shadow and a move icon instead of the grip; in hc also a bar at
    // the inline start and bold text (selected-* tokens), so it never depends on colour and never looks like a verdict
    // border.
    css`
      .row[data-lifted] {
        z-index: 1;
        border-color: var(--astl-selected);
        background: var(--astl-selected-soft);
        box-shadow: 0 var(--astl-space-1) var(--astl-space-3) color-mix(in srgb, var(--astl-ink) 30%, transparent);
      }
      .row[data-lifted]::before {
        content: '';
        position: absolute;
        inset-block: 0;
        inset-inline-start: 0;
        inline-size: var(--astl-selected-bar);
        background: var(--astl-selected);
      }
      .row[data-lifted] .text {
        font-weight: var(--astl-selected-weight);
      }
    `,
    // While an item is picked up, the place a click or tap would send it to. A long press on a picture in an item
    // opens no callout (iOS; a press keeps the other browsers' menus away), as on the other types' chips.
    css`
      .lifting .row:not([data-lifted]):has(.item:hover) {
        border-color: var(--astl-selected);
      }
      .item {
        flex: 1 1 auto;
        box-sizing: border-box;
        display: flex;
        align-items: flex-start;
        gap: var(--astl-space-2);
        min-inline-size: var(--astl-target-min);
        min-block-size: var(--astl-target-min);
        margin: 0;
        padding-block: var(--astl-space-2);
        padding-inline: var(--astl-space-3);
        border: 0;
        border-radius: inherit;
        background: none;
        color: inherit;
        font: inherit;
        text-align: start;
        cursor: grab;
        -webkit-touch-callout: none;
      }
      .item:disabled {
        cursor: default;
      }
      .row[data-lifted] .item {
        cursor: grabbing;
      }
    `,
    // Touch drags start on the grip of a list item (the rest scrolls the page) or anywhere on a short chip.
    css`
      .item:enabled .grip,
      .horizontal .item:enabled {
        touch-action: none;
      }
      .number {
        flex: none;
        min-inline-size: 1.5em;
        color: var(--astl-ink-muted);
        font-weight: 600;
        font-variant-numeric: tabular-nums;
        text-align: end;
      }
      .grip {
        flex: none;
        display: inline-flex;
        align-items: center;
        block-size: 1lh;
        color: var(--astl-ink-muted);
      }
      .row[data-lifted] .grip {
        color: var(--astl-selected);
      }
    `,
    // Locked (review): the grip says nothing can move.
    css`
      .item:disabled .grip {
        color: var(--astl-line);
      }
      .grip svg {
        inline-size: 1em;
        block-size: 1em;
      }
      .text {
        flex: 1 1 auto;
        min-inline-size: 0;
      }
      .row > .astl-verdict {
        flex: none;
        block-size: 1lh;
        margin-block-start: var(--astl-space-2);
        margin-inline-end: var(--astl-space-3);
      }
      .group-verdict {
        margin-block: var(--astl-space-3) 0;
      }
      .solution {
        margin-block-start: var(--astl-space-3);
        padding-block: var(--astl-space-2);
        padding-inline: var(--astl-space-3);
        border: var(--astl-outline-width) solid var(--astl-line);
        border-radius: var(--astl-radius-m);
      }
      .solution-list {
        display: flex;
        flex-direction: column;
        gap: var(--astl-space-1);
        margin: var(--astl-space-2) 0 0;
        padding: 0;
        list-style: none;
      }
    `,
    // Words of a sentence read as one: a little more than a space between them.
    css`
      .horizontal .solution-list {
        flex-flow: row wrap;
        column-gap: var(--astl-space-2);
      }
      .solution-item {
        --astl-picture-height: 4rem;
        display: flex;
        gap: var(--astl-space-2);
      }
      @media (prefers-reduced-motion: reduce) {
        .row {
          transition: none;
        }
      }
    `,
    // Numbers: a row per item with its box at the start, which stands on the first line of the text. The row shows the
    // verdict, the box stays plain (its number is read first). Locked, the box is quieter, its number at full contrast.
    css`
      .entries {
        display: flex;
        flex-direction: column;
        gap: var(--astl-space-2);
        margin: 0;
        padding: 0;
        list-style: none;
      }
      .entry {
        --edge: 0.375rem;
        position: relative;
        display: flex;
        align-items: flex-start;
        min-inline-size: 0;
        border: var(--astl-outline-width) solid var(--astl-line);
        border-radius: var(--astl-radius-m);
        background: var(--astl-surface);
      }
      .entry > label {
        flex: 1 1 auto;
        display: flex;
        align-items: flex-start;
        gap: var(--astl-space-3);
        min-inline-size: 0;
        padding: var(--edge);
        padding-inline-end: var(--astl-space-3);
      }
      .entry .text {
        padding-block: calc((var(--astl-target-min) - 1lh) / 2);
        overflow-wrap: anywhere;
        hyphens: auto;
      }
      .digits {
        flex: none;
        box-sizing: border-box;
        inline-size: 3rem;
        min-block-size: var(--astl-target-min);
        margin: 0;
        padding: 0;
        border: var(--astl-outline-width) solid var(--astl-outline);
        border-radius: var(--astl-radius-s);
        background: var(--astl-surface);
        color: var(--astl-ink);
        font: inherit;
        font-weight: 700;
        font-variant-numeric: tabular-nums;
        text-align: center;
      }
      .digits[readonly] {
        cursor: default;
      }
      .entry > .astl-verdict {
        flex: none;
        block-size: 1lh;
        margin-block-start: calc(var(--edge) + (var(--astl-target-min) - 1lh) / 2);
        margin-inline-end: var(--astl-space-3);
      }
    `,
    // Items that are pictures alone stand side by side, each with its box under it and the verdict's mark beside the box.
    css`
      .entries[data-pictures] {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(min(9rem, 100%), 1fr));
        gap: var(--astl-space-3);
      }
      [data-pictures] .entry > label {
        flex-direction: column-reverse;
        align-items: center;
        justify-content: flex-end;
        gap: var(--astl-space-2);
        padding: var(--astl-space-2);
      }
      [data-pictures] .entry .text {
        flex: none;
        max-inline-size: 100%;
        padding: 0;
        line-height: 0;
      }
      [data-pictures] .entry > .astl-verdict {
        position: absolute;
        inset-block-end: calc(var(--astl-space-2) + (var(--astl-target-min) - 1lh) / 2);
        inset-inline-start: calc(50% + 1.5rem + var(--astl-space-2));
        margin: 0;
      }
      .note {
        display: flex;
        align-items: flex-start;
        gap: var(--astl-space-2);
        margin: 0;
        color: var(--astl-ink-muted);
        font-size: var(--astl-size-ui);
      }
      .entries + .note {
        margin-block-start: var(--astl-space-2);
      }
      .note > svg {
        flex: none;
        inline-size: 1.25em;
        block-size: 1lh;
      }
    `,
    // A chain: boxes of one width (a width of its own would tell which item goes in a box) with an arrow in each gap
    // between them. In lines, the arrow at the end of a line leads on to the next one and has its room there; in a
    // column the arrows point down.
    css`
      .links {
        display: grid;
        grid-template-columns: repeat(var(--columns), minmax(0, 1fr));
        gap: var(--astl-space-3) var(--arrow);
        margin: 0;
        padding: 0;
        list-style: none;
      }
      .links[data-way='lines'] {
        padding-inline-end: var(--arrow);
      }
      .links[data-way='column'] {
        row-gap: var(--astl-space-6);
      }
      .link {
        position: relative;
        display: flex;
        min-inline-size: 0;
      }
      .arrow {
        position: absolute;
        inset-block: 0;
        inset-inline-start: 100%;
        inline-size: var(--arrow);
        display: grid;
        place-items: center;
        color: var(--astl-ink-muted);
        pointer-events: none;
      }
      .arrow > svg {
        inline-size: calc(0.7 * var(--arrow));
      }
      .arrow:dir(rtl) > svg {
        scale: -1 1;
      }
      [data-way='column'] .arrow {
        inset-block: 100% auto;
        inset-inline: 0;
        inline-size: auto;
        block-size: var(--astl-space-6);
      }
      [data-way='column'] .arrow > svg {
        inline-size: 1.5rem;
        scale: none;
        rotate: 90deg;
      }
    `,
    // A box is a chip as the items are (chipStyles). Its button takes presses for all of it (the ::after), so what the
    // box holds and the mark of its verdict stand in its middle together. Empty: its number on the page's own tint.
    css`
      .link > .chip {
        flex: 1 1 auto;
        box-sizing: border-box;
        display: flex;
        align-items: center;
        justify-content: center;
        min-inline-size: 0;
        min-block-size: 3.75rem;
      }
      [data-way='column'] .link > .chip {
        min-block-size: 3.25rem;
      }
      .link > .chip:not([data-held], [data-verdict], [data-picked]) {
        background: var(--astl-canvas);
      }
      .link > .chip > button {
        flex: 0 1 auto;
        justify-content: center;
        padding-block: var(--astl-space-1);
        padding-inline: var(--astl-space-2);
        line-height: 1.25;
        text-align: center;
      }
      .link > .chip > button::after {
        content: '';
        position: absolute;
        inset: 0;
      }
      .link > .chip > .astl-verdict {
        flex: none;
        margin-inline: calc(-1 * var(--astl-space-1)) var(--astl-space-2);
      }
      .link .number {
        min-inline-size: 0;
        font-size: var(--astl-size-ui);
      }
      .chip .text {
        flex: 0 1 auto;
        overflow-wrap: anywhere;
      }
      .chip[data-picked] {
        font-weight: var(--astl-selected-weight);
      }
      .chip:not([data-verdict]):has(> button:disabled) {
        border-color: var(--astl-line);
      }
    `,
    // The items still to place, in a tray as the words of a word bank. Where Enter, a tap or a drop would put the picked
    // item: a doubled edge (which forced colours keep) and a tint. A dragged item takes no pointer events, so what is
    // under it counts.
    css`
      .bank {
        display: flex;
        flex-direction: column;
        gap: var(--astl-space-2);
        margin-block-start: var(--astl-space-4);
        padding: var(--astl-space-3);
        border: var(--astl-outline-width) solid var(--astl-line);
        border-radius: var(--astl-radius-l);
        background: var(--astl-canvas);
        touch-action: manipulation;
      }
      .bank-label {
        font-size: var(--astl-size-ui);
        font-weight: 600;
      }
      .chips {
        display: flex;
        flex-wrap: wrap;
        gap: var(--astl-space-2);
      }
      .chips > .chip > button {
        justify-content: center;
        text-align: center;
      }
      .chip[data-target],
      .chip[data-over],
      .bank[data-target],
      .bank[data-over] {
        border-color: var(--astl-accent);
        outline: var(--astl-outline-width) solid var(--astl-accent);
        outline-offset: calc(-2 * var(--astl-outline-width));
        background: var(--astl-accent-soft);
      }
      .chip[data-dragging] {
        pointer-events: none;
      }
      fieldset[data-picking] .bank {
        cursor: pointer;
      }
    `,
    // The right order: a chain in the line of its label, an arrow after each item but the last. Pictures are small in it
    // and stand side by side, under the label.
    css`
      .solution-item img {
        inline-size: auto;
        block-size: auto;
        max-inline-size: 100%;
        max-block-size: var(--astl-picture-height);
        vertical-align: middle;
      }
      .solution-list[data-pictures] {
        flex-flow: row wrap;
        gap: var(--astl-space-3);
      }
      .chain .solution-list:not([data-pictures]) {
        display: inline;
      }
      .chain .solution-item {
        display: inline-flex;
        align-items: center;
        gap: var(--astl-space-1);
        max-inline-size: 100%;
      }
      .chain .solution-list:not([data-pictures]) > .solution-item {
        margin-inline-start: var(--astl-space-1);
      }
      .chain [data-pictures] > .solution-item {
        text-align: center;
      }
      .next {
        flex: none;
        display: inline-flex;
        color: var(--astl-ink-muted);
      }
      .next > svg {
        inline-size: 1.1em;
      }
      .next:dir(rtl) > svg {
        scale: -1 1;
      }
    `,
    mathStyles,
    chipStyles,
    blockStyles,
  ];

  /**
   * Where the student put each item, as text from 1: its place in the list, the number in its box (as typed, so also
   * one that is no answer) or its box in the chain. Empty until they answer; a list has all its items or none.
   */
  declare protected positions: ReadonlyMap<string, string>;
  /** `numbers`: the item whose number is being typed and may still grow, 1 on the way to 12. */
  declare protected typing: string | null;
  /** `chain`: how many boxes stand in a line, from the width of the element and the words, and the px between them. */
  declare protected columns: number;
  declare protected arrowRoom: number;

  /** One tab stop for the list: the item that has it, by position (it moves with a picked-up item). */
  readonly #roving: RovingFocus;
  /**
   * Picking up and moving: destinations are positions, and the list shows the picked-up item where it would go.
   * Putting it down is an answer, also where it was picked up (a deliberate choice); focus leaving the list puts a
   * moved item down where it is, an item that did not move just goes back.
   */
  readonly #pick: PickAndPlace<number>;
  /** The chain: items go into the boxes or back to the ones to place; an empty box waits for an item (see `boxKey`). */
  readonly #link: PickAndPlace<string> = new PickAndPlace<string>(this, {
    destinations: (item) =>
      isBox(item) ? [item, ...this.slotIds] : [TO_PLACE, ...this.slotIds.map((_, k) => boxKey(k + 1))],
    current: (item) => (isBox(item) ? item : boxKey(Number(this.positions.get(item) ?? 0))),
    at: (x, y) => this.#boxAt(x, y),
    commit: (item, to) => (isBox(item) ? this.#putIn(to, item, false) : this.#putIn(item, to, true)),
    say: (moment, item, to) => this.#linkMessage(moment, item, to),
    wrap: true,
    box: '.chip',
    hold: LONG_PRESS,
  });
  /** `chain`: the item that made room for the one just put, for the announcement. */
  #gaveWay: string | null = null;
  /** `chain`: the item or the box to focus after the next render. */
  #focusAfter: string | null = null;
  /** `chain`: the px it has for a line of boxes; 0 until measured, and so in every other layout. */
  #room = 0;
  readonly #width = new WidthWatch((width) => {
    this.#room = width;
    this.#fit();
  });
  /** `chain`: how many boxes stand in a line. Again once a font has loaded, which changes how wide the words are. */
  readonly #fit = (): void => {
    if (this.#room === 0) return;
    this.arrowRoom = rems(this.#room) < NARROW ? NARROW_ARROW_ROOM : ARROW_ROOM;
    this.columns = chainColumns(this.#room, this.items.length, this.#leastBox(), this.arrowRoom);
  };

  constructor() {
    super();
    this.positions = new Map();
    this.typing = null;
    this.columns = 1;
    this.arrowRoom = ARROW_ROOM;
    const element = this;
    this.#roving = new RovingFocus(this, {
      count: () => this.slotIds.length,
      item: (position) =>
        (this.renderRoot as ShadowRoot).querySelector<HTMLButtonElement>(
          `button[data-position="${position}"]`,
        ),
      // Reading direction: in a row, the next position is to the right in LTR and to the left in RTL.
      get axis() {
        return element.horizontal ? 'inline' : 'block';
      },
    });
    this.#pick = new PickAndPlace<number>(this, {
      destinations: () => this.slotIds.map((_, k) => k),
      current: (item) => this.#order.indexOf(item),
      at: (x, y, item) => this.#positionAt(x, y, item),
      commit: (item, position) => this.#putDown(item, position),
      // A put where the student last heard the item is "put down"; a jump there (a tap on another item, a drag) is
      // "moved".
      say: (moment, item, position, from) =>
        this.#message(
          moment === 'pick'
            ? 'ui.pickedUp'
            : moment === 'cancel'
              ? 'ui.cancelled'
              : moment === 'target' || position !== from
                ? 'ui.moved'
                : 'ui.dropped',
          item,
          position,
        ),
      // Focus follows the item, but only while it is in the list (never pulled back from elsewhere).
      changed: (item) => this.#roving.focus(this.shown.indexOf(item)),
      preview: 'live',
      leave: 'drop',
      get axis() {
        return element.horizontal ? 'inline' : 'block';
      },
      // Touch drags start on the grip of a list item (the rest scrolls the page) or anywhere on a short chip.
      get handle() {
        return element.horizontal ? null : '.grip';
      },
    });
  }

  override connectedCallback(): void {
    super.connectedCallback();
    if (this.hasUpdated) this.#watchWidth();
    document.fonts?.addEventListener('loadingdone', this.#fit);
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    this.#width.stop();
    document.fonts?.removeEventListener('loadingdone', this.#fit);
  }

  protected override updated(): void {
    this.#watchWidth();
    const focus = this.#focusAfter;
    if (focus === null) return;
    this.#focusAfter = null;
    const button = isBox(focus) ? `[data-box="${boxNumber(focus)}"]` : `[data-item="${CSS.escape(focus)}"]`;
    this.renderRoot.querySelector<HTMLElement>(`button${button}`)?.focus();
  }

  /** The mark is in a chain only: no other layout measures its width. */
  #watchWidth(): void {
    this.#width.watch(this.renderRoot.querySelector('.astl-width-mark'));
  }

  get layout(): string {
    return this.stringAttribute('variant') ?? 'vertical';
  }

  get horizontal(): boolean {
    return this.layout === 'horizontal';
  }

  /** Items are moved within a list; else each gets a position of its own, one after another. */
  get #listed(): boolean {
    return this.layout === 'vertical' || this.horizontal;
  }

  /** `<astl-item>` children in view order (never the source order). */
  get items(): readonly HTMLElement[] {
    return this.childElements('astl-item');
  }

  /** One slot per item, in reading order (the view order): the item ids. */
  get slotIds(): readonly string[] {
    return this.id === '' ? [] : this.items.map((item) => item.id);
  }

  /** A list's items by position: the answer, or the view order until there is one. */
  get #order(): readonly string[] {
    return orderOf(this.positions, this.slotIds) ?? this.slotIds;
  }

  /** A list's items as shown now: with the item being moved where it would go. */
  protected get shown(): readonly string[] {
    const order = this.#order;
    const item = this.#pick.picked;
    const target = this.#pick.target;
    return item === null || target === null ? order : moved(order, item, target);
  }

  getAnswers(): Answers {
    const { answers } = read(this.positions, this.slotIds, this.typing);
    return Object.fromEntries([...answers].map(([item, position]) => [item, String(position)]));
  }

  /**
   * A list accepts a complete arrangement only (given positions merged over the shown ones), so what is checked is
   * always what the student sees; every item set to `''` makes it unanswered again. In the other layouts each item
   * takes its position by itself, and one that is no position empties its box; a box of a chain holds one item, the
   * last one given.
   */
  setAnswers(answers: Answers): void {
    const slots = this.slotIds;
    const given = slots.filter((slot) => Object.hasOwn(answers, slot));
    if (given.length === 0) return;
    this.#pick.reset();
    this.#link.reset();
    this.typing = null;
    const next = new Map(
      this.#listed ? this.#order.map((item, k) => [item, String(k + 1)] as const) : this.positions,
    );
    for (const slot of given) {
      const position = positionOf(answers[slot] ?? '', slots.length);
      next.delete(slot);
      if (position === null) continue;
      if (this.layout === 'chain') {
        const there = this.#itemIn(position, next);
        if (there !== undefined) next.delete(there);
      }
      next.set(slot, String(position));
    }
    if (!this.#listed) this.positions = next;
    else if (given.length === slots.length && given.every((slot) => answers[slot] === ''))
      this.positions = new Map();
    else if (orderOf(next, slots) !== null) this.positions = next;
  }

  units(): Units {
    if (this.#listed) return { answered: this.positions.size === 0 ? 0 : 1, total: 1 };
    return { answered: Object.keys(this.getAnswers()).length, total: this.slotIds.length };
  }

  /** Numbers that are no answer (one typed twice, 7 of 5), so a restored attempt shows the boxes as they were left. */
  getUiState(): JsonValue {
    const answers = this.getAnswers();
    return Object.fromEntries(
      [...this.positions].filter(([item, text]) => text !== '' && !(item in answers)),
    );
  }

  /** Never changes an answer: numbers that would are left out. */
  setUiState(state: JsonValue): void {
    if (this.layout !== 'numbers' || state === null || typeof state !== 'object' || Array.isArray(state))
      return;
    const slots = this.slotIds;
    const before = this.positions;
    const answers = JSON.stringify(this.getAnswers());
    const next = new Map(before);
    for (const slot of slots) {
      const text = (state as Readonly<Record<string, JsonValue>>)[slot];
      if (typeof text === 'string' && !before.has(slot)) next.set(slot, digitsOf(text, null, slots.length));
    }
    this.positions = next;
    if (JSON.stringify(this.getAnswers()) !== answers) this.positions = before;
  }

  protected override render(): TemplateResult {
    if (this.layout === 'numbers') return this.#renderNumbers();
    return this.layout === 'chain' ? this.#renderChain() : this.#renderList();
  }

  #renderList(): TemplateResult {
    const ui = this.uiLanguage;
    const shown = this.shown;
    const vertical = !this.horizontal;
    const lifting = this.#pick.picked !== null;
    return html`<fieldset part="order" class="${this.layout}${lifting ? ' lifting' : ''}">
      <legend part="prompt">
        <slot data-tag="astl-prompt"></slot>
        <span class="hints" lang=${ui.lang}
          ><span class="hint" ?data-off=${lifting}><bdi>${this.t('ui.hint', { count: shown.length })}</bdi></span
          ><span class="moving" ?data-off=${!lifting}><bdi>${this.t('ui.moving')}</bdi></span></span
        >
      </legend>
      <ol class="items" part="list" role="list" @keydown=${this.#keydown}>
        ${shown.map((id, k) => this.#renderItem(id, k, shown.length, vertical))}
      </ol>
      ${this.renderGroupVerdict()}
      ${this.#renderSolution()}
      <span id="instructions" hidden lang=${ui.lang} dir=${ui.dir}>${this.t('ui.instructions')}</span>
    </fieldset>`;
  }

  #renderItem(id: string, k: number, count: number, vertical: boolean): TemplateResult {
    const lifted = this.#pick.picked === id;
    const verdict = this.#verdictAt(k, id);
    const ui = this.uiLanguage;
    const describedBy = [`position-${k}`, verdict === null ? '' : `verdict-${k}`, 'instructions']
      .filter((ref) => ref !== '')
      .join(' ');
    return html`<li class="row astl-box astl-ring" part="item" data-verdict=${ifDefined(verdict ?? undefined)} ?data-lifted=${lifted}>
      <button
        type="button"
        class="item"
        data-item=${id}
        data-position=${k}
        tabindex=${this.disabled ? -1 : this.#roving.tabIndex(k)}
        ?disabled=${this.disabled}
        aria-describedby=${describedBy}
        @click=${(event: MouseEvent) => this.#pick.click(event, id, k)}
        @pointerdown=${(event: PointerEvent) => this.#pick.pointerdown(event, id)}
        @touchmove=${vertical ? null : this.#pick.touchmove}
      >
        ${vertical ? html`<span class="number" aria-hidden="true">${k + 1}</span>` : nothing}
        <span class="grip" aria-hidden="true" @touchmove=${vertical ? this.#pick.touchmove : null}
          ><svg viewBox="0 0 20 20" focusable="false">${lifted ? (vertical ? MOVE_BLOCK : MOVE_INLINE) : GRIP}</svg></span
        >
        <span class="text"><slot data-item=${id}></slot></span>
      </button>
      <span id="position-${k}" hidden lang=${ui.lang} dir=${ui.dir}
        >${this.t('ui.position', { position: k + 1, count })}</span
      >
      ${this.renderVerdict(verdict, { hiddenWord: true, id: `verdict-${k}` })}
    </li>`;
  }

  #renderNumbers(): TemplateResult {
    const ui = this.uiLanguage;
    const ids = this.slotIds;
    const note = this.#note();
    return html`<fieldset part="order" class="numbers">
      <legend part="prompt">
        <slot data-tag="astl-prompt"></slot>
        <span class="hint" lang=${ui.lang}><bdi>${this.t('ui.numbers.hint', { count: ids.length })}</bdi></span>
      </legend>
      <ul class="entries" part="list" role="list" ?data-pictures=${this.#pictures}>
        ${ids.map((id, i) => this.#renderNumber(id, i, note !== ''))}
      </ul>
      ${note === '' ? nothing : html`<p class="note" part="note" id="note" lang=${ui.lang} dir=${ui.dir}>${INFO}<span>${note}</span></p>`}
      ${this.renderGroupVerdict()}
      ${this.#renderSolution()}
    </fieldset>`;
  }

  #renderNumber(id: string, i: number, noted: boolean): TemplateResult {
    const text = this.positions.get(id) ?? '';
    // The box is named by the item beside it; a picture alone gives its alt text, spelled out for checkers that read
    // only the words of a label.
    const name = textOf(this.items[i]) === '' ? this.#says(id) : undefined;
    const verdict = this.#verdictOf(id);
    const describedBy = [
      verdict === null ? '' : `verdict-${i}`,
      noted && text !== '' && this.getAnswers()[id] === undefined ? 'note' : '',
    ]
      .filter((ref) => ref !== '')
      .join(' ');
    return html`<li class="entry astl-box" part="item" data-verdict=${ifDefined(verdict ?? undefined)}>
      <label>
        <input
          part="box"
          class="digits"
          type="text"
          inputmode="numeric"
          autocomplete="off"
          data-item=${id}
          ?readonly=${this.disabled}
          aria-label=${ifDefined(name)}
          aria-invalid=${verdict === 'incorrect' ? 'true' : nothing}
          aria-describedby=${describedBy === '' ? nothing : describedBy}
          .value=${live(text)}
          @focus=${(event: FocusEvent) => (event.target as HTMLInputElement).select()}
          @input=${(event: InputEvent) => this.#type(id, event)}
          @blur=${() => this.#typed(id)}
        />
        <span class="text"><slot data-item=${id}></slot></span>
      </label>
      ${this.renderVerdict(verdict, { hiddenWord: true, id: `verdict-${i}` })}
    </li>`;
  }

  #renderChain(): TemplateResult {
    const ui = this.uiLanguage;
    const pick = this.#link;
    const ids = this.slotIds;
    const left = ids.filter((id) => !this.positions.has(id));
    const columns = Math.min(this.columns, ids.length);
    return html`<fieldset part="order" class="chain" ?data-picking=${pick.picked !== null}>
      <legend part="prompt">
        <slot data-tag="astl-prompt"></slot>
        <span class="hint" lang=${ui.lang}><bdi>${this.t('ui.chain.hint')}</bdi></span>
      </legend>
      <span id="instructions" hidden lang=${ui.lang} dir=${ui.dir}>${this.t('ui.chain.instructions')}</span>
      <div class="astl-width-mark"></div>
      <ol
        class="links"
        part="list"
        role="list"
        data-way=${columns === 1 ? 'column' : columns < ids.length ? 'lines' : 'line'}
        ${styles({ '--columns': String(columns), '--arrow': `${this.arrowRoom}px` })}
      >
        ${ids.map((_, k) => this.#renderBox(k + 1, ids.length))}
      </ol>
      ${
        // Every item placed and the answers locked: nothing more to say about the items to place.
        left.length === 0 && this.disabled
          ? nothing
          : html`<div
              class="bank"
              part="bank"
              role="group"
              aria-labelledby="bank"
              data-place=${TO_PLACE}
              ?data-target=${pick.target === TO_PLACE}
              ?data-over=${pick.over === TO_PLACE}
              @click=${this.#bankClick}
            >
              <span class="bank-label" id="bank" lang=${ui.lang} dir=${ui.dir}>${this.t('ui.chain.bank')}</span>
              ${
                left.length === 0
                  ? html`<p class="note" lang=${ui.lang} dir=${ui.dir}>${this.t('ui.chain.allPlaced')}</p>`
                  : html`<div class="chips">${repeat(
                      left,
                      (id) => id,
                      (id) => this.#renderChip(id),
                    )}</div>`
              }
            </div>`
      }
      ${this.renderGroupVerdict()}
      ${this.#renderSolution()}
    </fieldset>`;
  }

  /** Box `n` of the chain with the item in it, and the arrow to the next box. */
  #renderBox(n: number, count: number): TemplateResult {
    const pick = this.#link;
    const key = boxKey(n);
    const id = this.#itemIn(n);
    // An empty box stands for an item without an answer.
    const verdict = id === undefined ? this.#noAnswer : this.#verdictOf(id);
    const describedBy = [this.disabled ? '' : 'instructions', verdict === null ? '' : `verdict-${n}`]
      .filter((ref) => ref !== '')
      .join(' ');
    return html`<li class="link" data-place=${key}>
      <span
        class="chip astl-box astl-ring"
        part="box"
        ?data-held=${id !== undefined}
        data-verdict=${ifDefined(verdict ?? undefined)}
        ?data-picked=${pick.picked === key}
        ?data-target=${pick.target === key || (id !== undefined && pick.target === id)}
        ?data-over=${pick.over === key}
        ?data-dragging=${id !== undefined && pick.dragging === id}
      >
        <button
          type="button"
          data-box=${n}
          aria-pressed=${pick.picked === key ? 'true' : 'false'}
          aria-label=${this.#boxName(n)}
          aria-describedby=${describedBy === '' ? nothing : describedBy}
          ?disabled=${this.disabled}
          @click=${(event: MouseEvent) => this.#press(n, event)}
          @keydown=${(event: KeyboardEvent) => pick.keydown(event, key)}
          @pointerdown=${(event: PointerEvent) => id !== undefined && pick.pointerdown(event, id)}
          @touchmove=${pick.touchmove}
        >
          ${
            id === undefined
              ? html`<span class="number" aria-hidden="true">${n}</span>`
              : html`<span class="text"><slot data-item=${id}></slot></span>`
          }
        </button>
        ${this.renderVerdict(verdict, { hiddenWord: true, id: `verdict-${n}` })}
      </span>
      ${n === count ? nothing : html`<span class="arrow" part="arrow" aria-hidden="true">${ARROW}</span>`}
    </li>`;
  }

  /** An item still to place. */
  #renderChip(id: string): TemplateResult {
    const pick = this.#link;
    const picked = pick.picked === id;
    // While a box waits for its item, a press on an item puts it there.
    const waiting = pick.picked !== null && isBox(pick.picked);
    return html`<span
      class="chip astl-ring"
      part="item"
      ?data-picked=${picked}
      ?data-target=${pick.target === id}
      ?data-dragging=${pick.dragging === id}
    >
      <button
        type="button"
        data-item=${id}
        aria-pressed=${picked ? 'true' : 'false'}
        aria-describedby=${this.disabled ? nothing : 'instructions'}
        ?disabled=${this.disabled}
        @click=${(event: MouseEvent) => pick.click(event, id, waiting ? id : undefined)}
        @keydown=${(event: KeyboardEvent) => pick.keydown(event, id)}
        @pointerdown=${(event: PointerEvent) => pick.pointerdown(event, id)}
        @touchmove=${pick.touchmove}
      >
        ${picked ? html`<svg class="move" viewBox="0 0 20 20" aria-hidden="true" focusable="false">${MOVE}</svg>` : nothing}
        <span class="text"><slot data-item=${id}></slot></span>
      </button>
    </span>`;
  }

  /** The correct order under the answers: a numbered list, the words of a sentence in a row, a chain with its arrows. */
  #renderSolution(): TemplateResult | typeof nothing {
    const order = this.#solutionOrder();
    if (order === null) return nothing;
    const ui = this.uiLanguage;
    const items = new Map(this.items.map((item) => [item.id, item]));
    const chain = this.layout === 'chain';
    const numbered = !chain && !this.horizontal;
    return html`<div class="solution astl-solution" part="solution">
      ${verdictIcon('correct')}<span class="astl-solution-label" lang=${ui.lang} dir=${ui.dir}>${this.t(chain ? 'ui.chain.solution' : 'ui.solution')}</span>
      <ol class="solution-list" role="list" ?data-pictures=${chain ? this.#pictured : numbered && this.#pictures}>
        ${order.map(
          (id, k) => html`<li class="solution-item" data-item=${id}>
            ${numbered ? html`<span class="number" aria-hidden="true">${k + 1}</span>` : nothing}
            <span class="text">${this.#copyOf(items.get(id))}</span>
            ${chain && k < order.length - 1 ? html`<span class="next" aria-hidden="true">${ARROW}</span>` : nothing}
          </li>`,
        )}
      </ol>
    </div>`;
  }

  /** The item's content, copied: a light-DOM node can only be slotted once, and the list already shows it. */
  #copyOf(item: HTMLElement | undefined): TemplateResult | typeof nothing {
    if (item === undefined) return nothing;
    return html`<span lang=${ifDefined(item.getAttribute('lang') ?? undefined)} dir=${ifDefined(item.getAttribute('dir') ?? undefined)}
      >${Array.from(item.childNodes, (node) => node.cloneNode(true))}</span
    >`;
  }

  /** The verdict of the item shown at position k, while it is still where it was graded (not being moved away). */
  #verdictAt(k: number, id: string): SlotVerdict | null {
    const verdict = this.slotVerdict(id);
    return verdict !== null && this.#order[k] === id ? verdict : null;
  }

  /** What an item without an answer shows: "no answer" where the items are marked one by one, as in every type. */
  get #noAnswer(): GroupVerdict | null {
    return Object.keys(this.feedback?.slots ?? {}).length > 0 ? 'empty' : null;
  }

  /** The verdict of an item with a position of its own (a number, a box). */
  #verdictOf(id: string): GroupVerdict | null {
    return this.slotVerdict(id) ?? (this.getAnswers()[id] === undefined ? this.#noAnswer : null);
  }

  /** The correct order to show: none without a solution, and none next to an order that is already correct. */
  #solutionOrder(): readonly string[] | null {
    const solution = this.solution;
    if (solution === null || this.groupVerdict === 'correct') return null;
    return orderOf(new Map(Object.entries(solution)), this.slotIds);
  }

  /** Whether some item has a picture, and whether every item is a picture alone. */
  get #pictured(): boolean {
    return this.items.some((item) => item.querySelector(PICTURES) !== null);
  }

  get #pictures(): boolean {
    return this.items.every((item) => item.querySelector(PICTURES) !== null && textOf(item) === '');
  }

  /** Takes `positions` as the student's and reports what changed in the answers (`''`: no longer one). */
  #answer(positions: ReadonlyMap<string, string>, typing: string | null = null): void {
    const before = this.getAnswers();
    this.positions = positions;
    this.typing = typing;
    const after = this.getAnswers();
    const changed = this.slotIds.filter((slot) => before[slot] !== after[slot]);
    if (changed.length > 0)
      this.emitChange(Object.fromEntries(changed.map((slot) => [slot, after[slot] ?? ''])));
  }

  // Moving

  /** Puts the item down at `position`: the arrangement shown becomes the answer, reported where it changed. */
  #putDown(item: string, position: number): void {
    this.#answer(new Map(moved(this.#order, item, position).map((id, k) => [id, String(k + 1)])));
  }

  #message(key: string, item: string, position: number): string {
    return this.t(key, { item: this.#says(item), position: position + 1, count: this.slotIds.length });
  }

  /** What an item says: its text, each formula and picture as a screen reader reads it. */
  #says(id: string): string {
    return textOf(
      this.items.find((item) => item.id === id),
      true,
    );
  }

  /** On the picked-up item the arrow keys move it, else they move the list's tab stop. */
  #keydown = (event: KeyboardEvent): void => {
    const button = event.target instanceof HTMLElement ? event.target.closest('button') : null;
    if (button === null || this.disabled) return;
    const position = Number(button.dataset.position);
    if (!this.#pick.keydown(event, this.shown[position] ?? '')) this.#roving.keydown(event, position);
  };

  /**
   * The position a dragged item goes to: the item under the pointer, once the pointer has reached its middle (in
   * reading order) on the way there. The halfway rule keeps items of different sizes from swapping back and forth.
   */
  #positionAt(x: number, y: number, item: string): number | null {
    const from = this.shown.indexOf(item);
    const rtl = getComputedStyle(this).direction === 'rtl';
    const rows = [...(this.renderRoot as ShadowRoot).querySelectorAll<HTMLElement>('.items > .row')];
    for (const [k, row] of rows.entries()) {
      if (k === from) continue;
      const r = row.getBoundingClientRect();
      if (x < r.left || x > r.right || y < r.top || y > r.bottom) continue;
      // Distance past the middle in reading order: positive after it, negative before it. The slack lets a pointer
      // dropped on the middle (rounded to whole pixels) count as there.
      const past = this.horizontal
        ? (rtl ? -1 : 1) * (x - (r.left + r.width / 2))
        : y - (r.top + r.height / 2);
      return (k > from ? past >= -MIDDLE_SLACK : past <= MIDDLE_SLACK) ? k : null;
    }
    return null;
  }

  // Numbers

  /** Student input in an item's box: digits only, and the item's answer once no other item has the number. */
  #type(id: string, event: InputEvent): void {
    if (this.disabled) return;
    const input = event.target as HTMLInputElement;
    const count = this.slotIds.length;
    const text = digitsOf(input.value, event.data, count);
    // Also where nothing changes and nothing renders: a letter typed is gone again.
    if (input.value !== text) input.value = text;
    this.#enter(new Map(this.positions).set(id, text), growing(text, count) ? id : null);
  }

  /** The focus leaves an item's box: its number is done. */
  #typed(id: string): void {
    if (this.typing === id && !this.disabled) this.#enter(this.positions, null);
  }

  /** Takes the numbers as typed. A note that is new is announced: it shows up away from the box. */
  #enter(positions: ReadonlyMap<string, string>, typing: string | null): void {
    const before = this.#note();
    this.#answer(positions, typing);
    const note = this.#note();
    if (note !== '' && note !== before) this.announce(note);
  }

  /**
   * What the note under the list says: which numbers are typed more than once, and that a number is no position. It
   * comes while the student types, not when they leave the box, where it would move a button under their press; only a
   * number that may still grow waits for that (until the answers are checked or locked).
   */
  #note(): string {
    const ids = this.slotIds;
    const { repeated, stray } = read(
      this.positions,
      ids,
      this.feedback === null && !this.disabled ? this.typing : null,
    );
    const numbers = new Intl.ListFormat(this.uiLanguage.lang).format(repeated.map(String));
    return [
      repeated.length === 0 ? '' : this.t('ui.numbers.repeated', { count: repeated.length, numbers }),
      stray ? this.t('ui.numbers.range', { count: ids.length }) : '',
    ]
      .filter((line) => line !== '')
      .join(' ');
  }

  // The chain

  /** The item in box `n`. */
  #itemIn(n: number, positions = this.positions): string | undefined {
    return [...positions].find(([, position]) => position === String(n))?.[0];
  }

  /** A box's name: its number and what it holds, as the box shows it, so speech input can say what it sees. */
  #boxName(n: number): string {
    const id = this.#itemIn(n);
    return id === undefined
      ? this.t('ui.chain.empty', { n })
      : this.t('ui.chain.holds', { n, item: this.#says(id) });
  }

  /**
   * A press on box `n`: the picked item goes there; a full box sends its item back, or gives it to an empty box that
   * waits for one; an empty box waits.
   */
  #press(n: number, event: MouseEvent): void {
    const pick = this.#link;
    if (!pick.tap(event) || this.disabled) return;
    const key = boxKey(n);
    const held = this.#itemIn(n);
    const picked = pick.picked;
    if (picked !== null && !isBox(picked)) pick.put(key);
    else if (held === undefined) pick.click(event, key);
    else if (picked !== null) pick.put(held);
    else {
      this.#putIn(held, TO_PLACE, false);
      this.announce(this.t('ui.chain.back', { item: this.#says(held) }));
    }
  }

  /** A tap on the tray of the items to place, off its items: the picked item goes back there. */
  #bankClick = (event: MouseEvent): void => {
    const picked = this.#link.picked;
    if (picked === null || isBox(picked)) return;
    const path = event.composedPath();
    const inside = path.slice(0, path.indexOf(event.currentTarget as EventTarget));
    if (!inside.some((node) => node instanceof HTMLButtonElement)) this.#link.put(TO_PLACE);
  };

  /**
   * Puts `item` in a box (or back to the items to place). An item already in the box changes places with it: it goes
   * to the box the new one came from, or back. `follow`: the focus of an item put from the tray goes on to the one that
   * takes its place there, else to the box.
   */
  #putIn(item: string, place: string, follow: boolean): void {
    const next = new Map(this.positions);
    const from = next.get(item);
    const left = this.slotIds.filter((id) => !next.has(id));
    const old = place === TO_PLACE ? undefined : this.#itemIn(boxNumber(place));
    next.delete(item);
    this.#gaveWay = old === undefined || old === item ? null : old;
    if (this.#gaveWay !== null) {
      next.delete(this.#gaveWay);
      if (from !== undefined) next.set(this.#gaveWay, from);
    }
    if (place !== TO_PLACE) next.set(item, String(boxNumber(place)));
    const focused = (this.renderRoot as ShadowRoot).activeElement !== null;
    this.#answer(next);
    if (!focused || !follow || from !== undefined || place === TO_PLACE) return;
    const at = left.indexOf(item);
    this.#focusAfter = left[at + 1] ?? left[at - 1] ?? place;
  }

  /** The announcement of a moment: of an item, or of an empty box that waits for one. */
  #linkMessage(moment: PickMoment, item: string, to: string): string {
    const put = (id: string, box: string): string => {
      const old = this.#gaveWay;
      const n = boxNumber(box);
      const said = { item: this.#says(id), n };
      if (old === null)
        return this.t('ui.chain.put', { ...said, placed: this.positions.size, total: this.slotIds.length });
      const from = this.positions.get(old);
      return from === undefined
        ? this.t('ui.chain.replace', { ...said, old: this.#says(old) })
        : this.t('ui.chain.swap', { ...said, old: this.#says(old), from });
    };
    if (isBox(item)) {
      const n = boxNumber(item);
      if (moment === 'pick') return this.t('ui.chain.wait', { n });
      if (moment === 'cancel') return this.t('ui.chain.stay', { n });
      if (moment === 'put') return put(to, item);
      if (to === item) return this.#boxName(n);
      const at = this.positions.get(to);
      return at === undefined
        ? this.t('ui.chain.item', { item: this.#says(to) })
        : this.t('ui.chain.itemIn', { item: this.#says(to), n: at });
    }
    if (moment === 'pick') return this.t('ui.chain.pick', { item: this.#says(item) });
    if (moment === 'cancel') return this.t('ui.chain.cancel', { item: this.#says(item) });
    if (moment === 'target')
      return to === TO_PLACE ? this.t('ui.chain.toBank') : this.#boxName(boxNumber(to));
    return to === TO_PLACE ? this.t('ui.chain.back', { item: this.#says(item) }) : put(item, to);
  }

  /** The box (or the tray) under a dragged item: hit testing, so an arrow counts for nothing. */
  #boxAt(x: number, y: number): string | null {
    for (const el of (this.renderRoot as ShadowRoot).elementsFromPoint(x, y)) {
      const place = el.closest<HTMLElement>('[data-place]');
      if (place !== null && this.renderRoot.contains(place)) return place.dataset.place ?? null;
    }
    return null;
  }

  /**
   * The least width of a box, in px: the widest word of all the items with the mark of a verdict beside it, or a small
   * picture. Measured on the words, not on the boxes: those show only what the student has put there so far.
   */
  #leastBox(): number {
    const { fontStyle, fontWeight, fontSize, fontFamily } = getComputedStyle(this);
    const text = document.createElement('canvas').getContext('2d');
    let least = LEAST_BOX;
    if (text !== null) text.font = `${fontStyle} ${fontWeight} ${fontSize} ${fontFamily}`;
    for (const item of this.items) {
      if (item.querySelector(`${PICTURES}, math`) !== null) least = Math.max(least, PICTURE_BOX);
      for (const word of textOf(item).split(' '))
        least = Math.max(least, (text?.measureText(word).width ?? 0) + BOX_ROOM);
    }
    return Math.ceil(least);
  }
}

export const orderElement: ElementRegistration = {
  manifest: orderManifest,
  element: OrderElement,
  messages: orderUiMessages,
};
