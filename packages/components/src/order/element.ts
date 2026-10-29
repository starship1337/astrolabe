import type { Answers, ComponentManifest, MessageCatalog, SlotVerdict, Units } from '@astrolabe/core';
import {
  AstlElement,
  type ElementRegistration,
  renderVerdict,
  verdictIcon,
  verdictStyles,
  visuallyHidden,
} from '@astrolabe/player';
import { PickAndPlace, RovingFocus } from '@astrolabe/player/interaction';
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
import { orderManifest } from './manifest.js';
import { orderMessages } from './messages.js';

/** px around an item's middle that already count as its middle while dragging. */
const MIDDLE_SLACK = 2;

const GRIP = svg`<g fill="currentColor"><circle cx="7" cy="5" r="1.6"/><circle cx="13" cy="5" r="1.6"/><circle cx="7" cy="10" r="1.6"/><circle cx="13" cy="10" r="1.6"/><circle cx="7" cy="15" r="1.6"/><circle cx="13" cy="15" r="1.6"/></g>`;
const MOVE_BLOCK = svg`<path d="M10 2.5v15M6 6.5l4-4 4 4M6 13.5l4 4 4-4" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>`;
const MOVE_INLINE = svg`<path d="M2.5 10h15M6.5 6l-4 4 4 4M13.5 6l4 4-4 4" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>`;

/** `order` with `item` moved to `position`. */
function moved(order: readonly string[], item: string, position: number): string[] {
  const out = order.filter((id) => id !== item);
  out.splice(position, 0, item);
  return out;
}

/**
 * The arrangement (item ids by position) that 1-based `positions` per item describe, or null unless every item has
 * its own position from 1 to n (written the way the element writes them).
 */
function arrangementOf(positions: ReadonlyMap<string, string>, items: readonly string[]): string[] | null {
  const order: string[] = [];
  for (const item of items) {
    const value = positions.get(item) ?? '';
    const k = /^[1-9]\d*$/.test(value) ? Number(value) - 1 : -1;
    if (k < 0 || k >= items.length || order[k] !== undefined) return null;
    order[k] = item;
  }
  return order;
}

/**
 * `<astl-order>`: items in a list (`vertical`) or in a wrapping row (`horizontal`), each a native button with one tab
 * stop for the whole list. Space or Enter picks an item up, the arrow keys (in reading direction) move it, Space or
 * Enter puts it down, Escape cancels; a click or tap picks an item up and a second one on another item moves it there
 * (no dragging needed); a pointer can also drag it. The light-DOM `<astl-item>` children keep the view order and are
 * slotted manually into the positions. Slots: one per item id; the answer is the 1-based position the item is at.
 * Unanswered until the student first puts an item down.
 */
export class OrderElement extends AstlElement {
  static override manifest: ComponentManifest = orderManifest;
  static override messages: readonly MessageCatalog[] = orderMessages;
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
    // Read by young students: UI size, never smaller. The task hint and the "choose its new place" hint share one
    // cell, so picking an item up never moves the list (under a finger or a pointer).
    css`
      .hints {
        display: grid;
        margin-block-start: var(--astl-space-1);
        color: var(--astl-ink-muted);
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
        border: var(--astl-outline-width) solid var(--astl-line);
        border-radius: var(--astl-radius-m);
        background: var(--astl-surface);
        user-select: none;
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
        border-color: var(--astl-outline);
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
    // While an item is picked up, the place a click or tap would send it to.
    css`
      .lifting .row:not([data-lifted]):has(.item:hover) {
        border-color: var(--astl-selected);
      }
      .row[data-verdict] {
        border-color: var(--astl-verdict-color);
        border-style: var(--astl-verdict-border);
      }
      .row:has(.item:focus-visible) {
        outline: var(--astl-focus-width) solid var(--astl-focus);
        outline-offset: var(--astl-focus-offset);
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
        line-height: inherit;
        text-align: start;
        cursor: grab;
      }
      .item:focus-visible {
        outline: none;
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
      .grip,
      .horizontal .item {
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
        padding-block: var(--astl-space-1);
        padding-inline: var(--astl-space-3);
        border-inline-start: var(--astl-focus-width) var(--astl-verdict-border) var(--astl-verdict-color);
      }
      .solution {
        margin-block-start: var(--astl-space-3);
        padding-block: var(--astl-space-2);
        padding-inline: var(--astl-space-3);
        border: var(--astl-outline-width) solid var(--astl-line);
        border-radius: var(--astl-radius-m);
      }
      .solution-title {
        display: flex;
        align-items: center;
        gap: var(--astl-space-1);
        margin-block: 0 var(--astl-space-2);
        color: var(--astl-success);
        font-size: var(--astl-size-ui);
        font-weight: 600;
      }
      .solution-list {
        display: flex;
        flex-direction: column;
        gap: var(--astl-space-1);
        margin: 0;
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
        display: flex;
        gap: var(--astl-space-2);
      }
      @media (prefers-reduced-motion: reduce) {
        .row {
          transition: none;
        }
      }
    `,
  ];

  /** The student's arrangement, item ids by position; null until they first put an item down (unanswered). */
  declare protected placed: readonly string[] | null;

  /** One tab stop for the list: the item that has it, by position (it moves with a picked-up item). */
  readonly #roving: RovingFocus;
  /**
   * Picking up and moving: destinations are positions, and the list shows the picked-up item where it would go.
   * Putting it down is an answer, also where it was picked up (a deliberate choice); focus leaving the list puts a
   * moved item down where it is, an item that did not move just goes back.
   */
  readonly #pick: PickAndPlace<number>;

  constructor() {
    super();
    this.placed = null;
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
      current: (item) => (this.placed ?? this.slotIds).indexOf(item),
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

  get horizontal(): boolean {
    return this.stringAttribute('variant') === 'horizontal';
  }

  /** `<astl-item>` children in view order (never the source order). */
  get items(): readonly HTMLElement[] {
    return Array.from(this.children).filter(
      (child): child is HTMLElement => child.localName === 'astl-item' && child.id !== '',
    );
  }

  /** One slot per item, in reading order (the view order): the item ids. */
  get slotIds(): readonly string[] {
    return this.id === '' ? [] : this.items.map((item) => item.id);
  }

  /** Item ids by position, as shown now: with the item being moved where it would go; the answer, or the view order. */
  protected get shown(): readonly string[] {
    const order = this.placed ?? this.slotIds;
    const item = this.#pick.picked;
    const target = this.#pick.target;
    return item === null || target === null ? order : moved(order, item, target);
  }

  getAnswers(): Answers {
    const placed = this.placed;
    if (placed === null) return {};
    return Object.fromEntries(placed.map((item, k) => [item, String(k + 1)]));
  }

  /**
   * Accepts a complete arrangement only (given positions merged over the shown ones), so what is checked is always
   * what the student sees; every item set to `''` makes the list unanswered again.
   */
  setAnswers(answers: Answers): void {
    const slots = this.slotIds;
    const given = slots.filter((slot) => Object.hasOwn(answers, slot));
    if (given.length === 0) return;
    this.#pick.reset();
    if (given.length === slots.length && given.every((slot) => answers[slot] === '')) {
      this.placed = null;
      return;
    }
    const positions = new Map((this.placed ?? slots).map((item, k) => [item, String(k + 1)]));
    for (const slot of given) positions.set(slot, answers[slot] ?? '');
    const next = arrangementOf(positions, slots);
    if (next !== null) this.placed = next;
  }

  units(): Units {
    return { answered: this.placed === null ? 0 : 1, total: 1 };
  }

  protected override render(): TemplateResult {
    const ui = this.uiLanguage;
    const shown = this.shown;
    const vertical = !this.horizontal;
    const group = this.groupVerdict;
    const solution = this.#solutionOrder();
    const lifting = this.#pick.picked !== null;
    const classes = `${vertical ? 'vertical' : 'horizontal'}${lifting ? ' lifting' : ''}`;
    return html`<fieldset part="order" class=${classes}>
      <legend part="prompt">
        <slot class="prompt-slot"></slot>
        <span class="hints" lang=${ui.lang}
          ><span class="hint" ?data-off=${lifting}><bdi>${this.t('ui.hint', { count: shown.length })}</bdi></span
          ><span class="moving" ?data-off=${!lifting}><bdi>${this.t('ui.moving')}</bdi></span></span
        >
      </legend>
      <ol class="items" part="list" role="list" @keydown=${this.#keydown}>
        ${shown.map((id, k) => this.#renderItem(id, k, shown.length, vertical))}
      </ol>
      ${
        group === null
          ? nothing
          : html`<p class="group-verdict" part="verdict" data-verdict=${group}>
              ${renderVerdict(group, (key, params) => this.t(key, params), ui)}
            </p>`
      }
      ${solution === null ? nothing : this.#renderSolution(solution, vertical)}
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
    return html`<li class="row" part="item" data-verdict=${ifDefined(verdict ?? undefined)} ?data-lifted=${lifted}>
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
      >
        ${vertical ? html`<span class="number" aria-hidden="true">${k + 1}</span>` : nothing}
        <span class="grip" aria-hidden="true"
          ><svg viewBox="0 0 20 20" focusable="false">${lifted ? (vertical ? MOVE_BLOCK : MOVE_INLINE) : GRIP}</svg></span
        >
        <span class="text"><slot data-item=${id}></slot></span>
      </button>
      <span id="position-${k}" hidden lang=${ui.lang} dir=${ui.dir}
        >${this.t('ui.position', { position: k + 1, count })}</span
      >
      ${
        verdict === null
          ? nothing
          : renderVerdict(verdict, (key, params) => this.t(key, params), {
              hiddenWord: true,
              id: `verdict-${k}`,
              part: 'verdict',
              ...ui,
            })
      }
    </li>`;
  }

  #renderSolution(order: readonly string[], vertical: boolean): TemplateResult {
    const ui = this.uiLanguage;
    const items = new Map(this.items.map((item) => [item.id, item]));
    return html`<div class="solution" part="solution">
      <p class="solution-title">${verdictIcon('correct')}<span lang=${ui.lang} dir=${ui.dir}>${this.t('ui.solution')}</span></p>
      <ol class="solution-list" role="list">
        ${order.map(
          (id, k) => html`<li class="solution-item" data-item=${id}>
            ${vertical ? html`<span class="number" aria-hidden="true">${k + 1}</span>` : nothing}
            <span class="text">${this.#copyOf(items.get(id))}</span>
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
    return verdict !== null && (this.placed ?? this.slotIds)[k] === id ? verdict : null;
  }

  /** The correct order to show: none without a solution, and none next to an order that is already correct. */
  #solutionOrder(): readonly string[] | null {
    const solution = this.solution;
    if (solution === null || this.groupVerdict === 'correct') return null;
    const slots = this.slotIds;
    return arrangementOf(new Map(slots.map((slot) => [slot, solution[slot] ?? ''])), slots);
  }

  protected override updated(): void {
    // Manual slot assignment: the view's light DOM is projected as is, never moved or rewritten.
    const root = this.renderRoot as ShadowRoot;
    const prompt = Array.from(this.children).find((child) => child.localName === 'astl-prompt');
    root.querySelector<HTMLSlotElement>('slot.prompt-slot')?.assign(...(prompt ? [prompt] : []));
    const items = new Map(this.items.map((item) => [item.id, item]));
    for (const slot of root.querySelectorAll<HTMLSlotElement>('slot[data-item]')) {
      const item = items.get(slot.dataset.item ?? '');
      slot.assign(...(item ? [item] : []));
    }
  }

  // Moving

  /** Puts the item down at `position`: the arrangement shown becomes the answer, reported where it changed. */
  #putDown(item: string, position: number): void {
    const before = this.getAnswers();
    this.placed = moved(this.placed ?? this.slotIds, item, position);
    const changed = Object.fromEntries(
      Object.entries(this.getAnswers()).filter(([slot, value]) => before[slot] !== value),
    );
    if (Object.keys(changed).length > 0) this.emitChange(changed);
  }

  #message(key: string, item: string, position: number): string {
    const text = (this.items.find((el) => el.id === item)?.textContent ?? '').replace(/\s+/g, ' ').trim();
    return this.t(key, { item: text, position: position + 1, count: this.slotIds.length });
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
}

export const orderElement: ElementRegistration = {
  manifest: orderManifest,
  element: OrderElement,
  messages: orderMessages,
};
