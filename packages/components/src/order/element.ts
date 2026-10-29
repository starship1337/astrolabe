import type { Answers, ComponentManifest, MessageCatalog, SlotVerdict, Units } from '@astrolabe/core';
import {
  AstlElement,
  type ElementRegistration,
  renderVerdict,
  verdictIcon,
  verdictStyles,
  visuallyHidden,
} from '@astrolabe/player';
import {
  type CSSResultGroup,
  css,
  html,
  LitElement,
  nothing,
  type PropertyDeclarations,
  type PropertyValues,
  svg,
  type TemplateResult,
} from 'lit';
import { ifDefined } from 'lit/directives/if-defined.js';
import { orderManifest } from './manifest.js';
import { orderMessages } from './messages.js';

/** Pointer travel in px before a press becomes a drag; anything shorter is a tap. */
const DRAG_START = 6;

/** px around an item's middle that already count as its middle while dragging. */
const MIDDLE_SLACK = 2;

const GRIP = svg`<g fill="currentColor"><circle cx="7" cy="5" r="1.6"/><circle cx="13" cy="5" r="1.6"/><circle cx="7" cy="10" r="1.6"/><circle cx="13" cy="10" r="1.6"/><circle cx="7" cy="15" r="1.6"/><circle cx="13" cy="15" r="1.6"/></g>`;
const MOVE_BLOCK = svg`<path d="M10 2.5v15M6 6.5l4-4 4 4M6 13.5l4 4 4-4" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>`;
const MOVE_INLINE = svg`<path d="M2.5 10h15M6.5 6l-4 4 4 4M13.5 6l4 4-4 4" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>`;

/** An item picked up and being moved. */
interface Lift {
  readonly item: string;
  /** Where it was picked up: Escape puts it back there. */
  readonly from: number;
  /** The arrangement shown while it moves, item ids by position. */
  readonly order: readonly string[];
}

/** A pointer pressed on an item: a tap, or a drag once it travels DRAG_START px. */
interface Press {
  readonly pointerId: number;
  readonly x: number;
  readonly y: number;
  readonly position: number;
  dragging: boolean;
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
    lift: { state: true },
    active: { state: true },
  };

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
      /*
       * Read by young students: UI size, never smaller. The task hint and the "choose its new place" hint share one
       * cell, so picking an item up never moves the list (under a finger or a pointer).
       */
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
      /* Word chips: snug, so a short sentence fits a phone line or two (the target stays 44px). */
      .horizontal .item {
        padding-inline: var(--astl-space-2);
      }
      .horizontal .row > .astl-verdict {
        margin-inline-end: var(--astl-space-2);
      }
      .row:not([data-verdict]):not([data-lifted]):has(.item:enabled:hover) {
        border-color: var(--astl-outline);
      }
      /*
       * Picked up: the theme's selection fill, a lifted shadow and a move icon instead of the grip; in hc also a bar
       * at the inline start and bold text (selected-* tokens), so it never depends on colour and never looks like a
       * verdict border.
       */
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
      /* While an item is picked up, the place a click or tap would send it to. */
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
      /* Touch drags start on the grip of a list item (the rest scrolls the page) or anywhere on a short chip. */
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
      /* Locked (review): the grip says nothing can move. */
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
      /* Words of a sentence read as one: a little more than a space between them. */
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
  declare protected lift: Lift | null;
  /** Position of the item that holds the list's one tab stop. */
  declare protected active: number;
  #press: Press | null = null;
  /** The click that follows a drag must not pick the item up again. */
  #ignoreClick = false;
  #focusPending = false;

  constructor() {
    super();
    this.placed = null;
    this.lift = null;
    this.active = 0;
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

  /** Item ids by position, as shown now: the item being moved, else the answer, else the view order. */
  protected get shown(): readonly string[] {
    return this.lift?.order ?? this.placed ?? this.slotIds;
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
    this.lift = null;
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

  protected override willUpdate(changed: PropertyValues<this>): void {
    if (changed.has('disabled') && this.disabled) {
      this.lift = null;
      this.#press = null;
    }
    this.active = Math.max(0, Math.min(this.active, this.slotIds.length - 1));
  }

  protected override render(): TemplateResult {
    const ui = this.uiLanguage;
    const shown = this.shown;
    const vertical = !this.horizontal;
    const group = this.groupVerdict;
    const solution = this.#solutionOrder();
    const classes = `${vertical ? 'vertical' : 'horizontal'}${this.lift === null ? '' : ' lifting'}`;
    return html`<fieldset part="order" class=${classes}>
      <legend part="prompt">
        <slot class="prompt-slot"></slot>
        <span class="hints" lang=${ui.lang}
          ><span class="hint" ?data-off=${this.lift !== null}><bdi>${this.t('ui.hint', { count: shown.length })}</bdi></span
          ><span class="moving" ?data-off=${this.lift === null}><bdi>${this.t('ui.moving')}</bdi></span></span
        >
      </legend>
      <ol
        class="items"
        part="list"
        role="list"
        @keydown=${this.#keydown}
        @focusout=${this.#focusout}
        @pointermove=${this.#pointermove}
        @pointerup=${this.#pointerup}
        @pointercancel=${this.#pointercancel}
      >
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
    const lifted = this.lift?.item === id;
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
        tabindex=${k === this.active && !this.disabled ? 0 : -1}
        ?disabled=${this.disabled}
        aria-describedby=${describedBy}
        @click=${() => this.#activate(k)}
        @pointerdown=${(event: PointerEvent) => this.#pointerdown(event, k)}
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
    // Focus follows the moved item, but only while it is in the list (never pulled back from elsewhere).
    if (this.#focusPending) {
      this.#focusPending = false;
      const button = root.querySelector<HTMLButtonElement>(`button[data-position="${this.active}"]`);
      if (button !== null && root.activeElement !== null && root.activeElement !== button) button.focus();
    }
  }

  // Moving

  #focus(position: number): void {
    this.active = position;
    this.#focusPending = true;
    this.requestUpdate();
  }

  #pickUp(position: number, announce: boolean): void {
    const order = [...this.shown];
    const item = order[position];
    if (item === undefined) return;
    this.lift = { item, from: position, order };
    this.#focus(position);
    if (announce) this.#say('ui.pickedUp', item, position);
  }

  /** Moves the picked-up item to `position` (clamped); returns whether it moved. */
  #moveTo(position: number): boolean {
    const lift = this.lift;
    if (lift === null) return false;
    const from = lift.order.indexOf(lift.item);
    const to = Math.max(0, Math.min(position, lift.order.length - 1));
    if (from < 0 || to === from) return false;
    const order = [...lift.order];
    order.splice(from, 1);
    order.splice(to, 0, lift.item);
    this.lift = { ...lift, order };
    this.#focus(to);
    return true;
  }

  /** Puts the item down: the arrangement shown becomes the answer (also when nothing moved: a deliberate choice). */
  #putDown(message: 'ui.moved' | 'ui.dropped'): void {
    const lift = this.lift;
    if (lift === null) return;
    const before = this.getAnswers();
    this.lift = null;
    this.placed = lift.order;
    const changed = Object.fromEntries(
      Object.entries(this.getAnswers()).filter(([slot, value]) => before[slot] !== value),
    );
    const position = lift.order.indexOf(lift.item);
    this.#focus(position);
    this.#say(message, lift.item, position);
    if (Object.keys(changed).length > 0) this.emitChange(changed);
  }

  #cancel(announce: boolean): void {
    const lift = this.lift;
    if (lift === null) return;
    this.lift = null;
    this.#focus(lift.from);
    if (announce) this.#say('ui.cancelled', lift.item, lift.from);
  }

  #say(key: string, item: string, position: number): void {
    const text = (this.items.find((el) => el.id === item)?.textContent ?? '').replace(/\s+/g, ' ').trim();
    this.announce(this.t(key, { item: text, position: position + 1, count: this.shown.length }));
  }

  // Input

  /** Click, tap, Enter or Space: pick up; on the picked-up item, put it down; on another item, move it there. */
  #activate(position: number): void {
    if (this.#ignoreClick) {
      this.#ignoreClick = false;
      return;
    }
    const id = this.shown[position];
    if (this.disabled || id === undefined) return;
    const lift = this.lift;
    if (lift === null) this.#pickUp(position, true);
    else if (lift.item === id) this.#putDown('ui.dropped');
    else {
      this.#moveTo(position);
      this.#putDown('ui.moved');
    }
  }

  #keydown = (event: KeyboardEvent): void => {
    const button = event.target instanceof HTMLElement ? event.target.closest('button') : null;
    if (button === null || this.disabled || event.altKey || event.ctrlKey || event.metaKey) return;
    const position = Number(button.dataset.position);
    const rtl = getComputedStyle(this).direction === 'rtl';
    // Reading direction: in a row, the next position is to the right in LTR and to the left in RTL.
    const [back, forward] = !this.horizontal
      ? ['ArrowUp', 'ArrowDown']
      : rtl
        ? ['ArrowRight', 'ArrowLeft']
        : ['ArrowLeft', 'ArrowRight'];
    const last = this.shown.length - 1;
    let target: number;
    if (event.key === back) target = position - 1;
    else if (event.key === forward) target = position + 1;
    else if (event.key === 'Home') target = 0;
    else if (event.key === 'End') target = last;
    else {
      if (event.key === 'Escape' && this.lift !== null) {
        event.preventDefault();
        this.#press = null;
        this.#cancel(true);
      }
      return;
    }
    event.preventDefault();
    const lift = this.lift;
    if (lift !== null && lift.item === this.shown[position]) {
      if (this.#moveTo(target)) this.#say('ui.moved', lift.item, this.shown.indexOf(lift.item));
    } else {
      this.#focus(Math.max(0, Math.min(target, last)));
    }
  };

  /** Leaving the list puts a moved item down where it is; an item that did not move just goes back. */
  #focusout = (event: FocusEvent): void => {
    const next = event.relatedTarget;
    const lift = this.lift;
    if (lift === null || this.#press?.dragging || (next instanceof Node && this.renderRoot.contains(next)))
      return;
    const placed = this.placed ?? this.slotIds;
    if (lift.order.some((id, k) => id !== placed[k])) this.#putDown('ui.dropped');
    else this.#cancel(false);
  };

  #pointerdown(event: PointerEvent, position: number): void {
    if (this.disabled || !event.isPrimary || event.button !== 0) return;
    const onGrip = event
      .composedPath()
      .some((node) => node instanceof Element && node.classList.contains('grip'));
    if (event.pointerType === 'touch' && !this.horizontal && !onGrip) return;
    this.#press = {
      pointerId: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      position,
      dragging: false,
    };
  }

  #pointermove = (event: PointerEvent): void => {
    const press = this.#press;
    if (press === null || event.pointerId !== press.pointerId) return;
    if ((event.buttons & 1) === 0) {
      this.#press = null;
      return;
    }
    if (!press.dragging) {
      if (Math.hypot(event.clientX - press.x, event.clientY - press.y) < DRAG_START) return;
      press.dragging = true;
      const root = this.renderRoot as ShadowRoot;
      try {
        // Moves and the release outside the list still reach it.
        root.querySelector(`button[data-position="${press.position}"]`)?.setPointerCapture(event.pointerId);
      } catch {
        // A synthetic pointer (not active in the browser) cannot be captured; the drag still works inside the list.
      }
      if (this.lift !== null && this.lift.item !== this.shown[press.position]) this.#cancel(false);
      if (this.lift === null) this.#pickUp(press.position, false);
    }
    event.preventDefault();
    const target = this.#positionAt(event.clientX, event.clientY);
    if (target !== null) this.#moveTo(target);
  };

  #pointerup = (event: PointerEvent): void => {
    const press = this.#press;
    if (press === null || event.pointerId !== press.pointerId) return;
    this.#press = null;
    if (!press.dragging) return;
    // The click after a drag lands on the pressed button; the timeout clears the flag if no click comes.
    this.#ignoreClick = true;
    setTimeout(() => {
      this.#ignoreClick = false;
    });
    const lift = this.lift;
    this.#putDown(lift !== null && lift.order.indexOf(lift.item) !== lift.from ? 'ui.moved' : 'ui.dropped');
  };

  #pointercancel = (event: PointerEvent): void => {
    const press = this.#press;
    if (press === null || event.pointerId !== press.pointerId) return;
    this.#press = null;
    if (press.dragging) this.#cancel(true);
  };

  /**
   * The position a dragged item goes to: the item under the pointer, once the pointer has reached its middle (in
   * reading order) on the way there. The halfway rule keeps items of different sizes from swapping back and forth.
   */
  #positionAt(x: number, y: number): number | null {
    const lift = this.lift;
    if (lift === null) return null;
    const from = lift.order.indexOf(lift.item);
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
