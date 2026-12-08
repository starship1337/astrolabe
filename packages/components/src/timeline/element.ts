import type { Answers, ComponentManifest, MessageCatalog, SlotVerdict, Units } from '@astl/core';
import { AstlElement, type ElementRegistration, renderVerdict, verdictIcon } from '@astl/player';
import { arrowDelta, PickAndPlace, type PickMoment } from '@astl/player/interaction';
import { nativeSelectCss } from '@astl/tokens';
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
import {
  type Axis,
  answerOf,
  axisOf,
  type Fraction,
  parseValue,
  type Snap,
  share,
  snapOf,
  snapOfAnswer,
  snapValue,
  stepsTo,
  tickValue,
  toNumber,
} from './axis.js';
import { timelineManifest } from './manifest.js';
import { timelineUiMessages } from './ui-messages.js';

const NONE = '';
/** Where a card or a marker is when it is on no place of the axis: the tray (a destination of PickAndPlace). */
const TRAY = '';
const LETTERS = 'ABCDEFGHIJKL';
/** The least room (px) between two labels, and between two boxes or two stretches' names on one floor. */
const LABEL_ROOM = 12;
const ROOM = 8;
/** A touch on a card or a marker drags after this long (ms); a touch that moves sooner scrolls the page. */
const LONG_PRESS = 250;
/** A typed value is a number: at most this many characters, as the engine takes an answer. */
const MAX_LENGTH = 500;

/** How the student answers: picks events in fields, moves markers, types values at letters, places cards. */
type Mode = 'fields' | 'marks' | 'points' | 'place';

/** A stretch's palette slot, 1 to 8, or none (the accent). */
const paletteOf = (span: HTMLElement): string | undefined => {
  const palette = span.getAttribute('palette') ?? '';
  return /^[1-8]$/.test(palette) ? palette : undefined;
};

/** What an element says: its text, as a screen reader reads it. */
const textOf = (el: Element | undefined): string => (el?.textContent ?? '').replace(/\s+/gu, ' ').trim();

/** A place on the axis as its label says it. */
interface Said {
  /** What the label shows: plain text, or a whole number (maybe empty) and a fraction drawn one over the other. */
  readonly whole: string;
  readonly fraction: readonly [string, string] | null;
  /** The same as one line of text, for names and the solution. */
  readonly text: string;
}

/**
 * `<astl-timeline>`: an axis of years or numbers, drawn from the view's `min`, `max` and `step`, with stretches of the
 * axis (`astl-timeline-span`) named under it, and one way of answering (the view's `mode`):
 * - fields (`astl-timeline-slot`, along the axis): each a native select of the events' letters (`astl-timeline-event`,
 *   listed under the axis in order), a `choice` slot whose answer is an event's id;
 * - marks (`mode="marks"`): a slider per marker (`astl-timeline-mark`, lettered in order, what each marks listed under
 *   the axis), waiting above the axis until moved: the arrow keys move it by a snap, Page Up and Page Down by a step,
 *   Home and End to the ends, Delete back; a drag, or a tap on it and then on the axis, puts it there. Its answer is
 *   its value as a plain decimal;
 * - points (`mode="points"`): letters at ticks (`astl-timeline-point`, along the axis) and a text field per letter
 *   under the axis, its answer the text typed;
 * - placing (`mode="place"`): the events as cards above the axis, placed with PickAndPlace (a drag, a tap on the card
 *   and then on the axis, or Space, the arrow keys, Page Up and Page Down, Space or Enter; Escape puts it back, Delete
 *   takes it off the axis); a placed card also stands on the axis as its letter. Its answer is its value.
 * Labels stand on every `labels`-th tick (or at `labels-at` only); where labels would meet, fewer stand, keeping both
 * ends where the cadence allows, then only the ends. Boxes on the axis that would meet stand a floor higher, their
 * pointers longer, and names of stretches that would meet a line lower, each kept inside the axis' box: all from the
 * axis' width before paint (`#fit`), as it changes. Years before year 1 read as before the common era, the others as
 * of it where the axis reaches back past year 1. Verdicts per answer (scoring `per-slot`, "no answer" on the empty ones
 * once others are marked) or for the whole (`all`); handed in, each wrong answer's right one shows in a line under the
 * axis.
 */
export class TimelineElement extends AstlElement {
  static override manifest: ComponentManifest = timelineManifest;
  static override messages: readonly MessageCatalog[] = timelineUiMessages;
  static override shadowRootOptions: ShadowRootInit = {
    ...LitElement.shadowRootOptions,
    slotAssignment: 'manual',
  };

  static override properties: PropertyDeclarations = {
    picked: { state: true },
  };

  static override styles: CSSResultGroup = [
    // The axis' box scrolls sideways where its ticks would come closer than 6 px, with a shadow at an edge with more
    // to see (as a crossword's grid). Inside, rows as wide as the track (margins for the end labels and the arrow): the
    // band, with the boxes above the line (a floor each 3.5rem high, and a row on top for markers that wait) and the
    // line, its ticks, stretches and unit; the labels; the stretches' names. The axis isolates its layers: boxes over
    // pointers, never over the host's page.
    css`
      .scroller {
        overflow-x: auto;
        background:
          linear-gradient(to right, var(--astl-surface) 40%, transparent) left / 2rem 100% no-repeat local,
          linear-gradient(to left, var(--astl-surface) 40%, transparent) right / 2rem 100% no-repeat local,
          radial-gradient(farthest-side at 0 50%, color-mix(in srgb, var(--astl-ink) 35%, transparent), transparent)
            left / 0.75rem 100% no-repeat scroll,
          radial-gradient(farthest-side at 100% 50%, color-mix(in srgb, var(--astl-ink) 35%, transparent), transparent)
            right / 0.75rem 100% no-repeat scroll;
        scrollbar-color: var(--astl-outline) transparent;
      }
      .axis {
        --astl-tl-start: 2.5rem;
        --astl-tl-end: 2.5rem;
        isolation: isolate;
        min-inline-size: calc(var(--astl-tl-ticks, 2) * 0.375rem + var(--astl-tl-start) + var(--astl-tl-end));
        padding-block: var(--astl-space-1);
      }
      .row {
        position: relative;
        margin-inline: var(--astl-tl-start) var(--astl-tl-end);
      }
      .at {
        position: absolute;
        inset-inline-start: var(--astl-tl-at, 0%);
      }
      .band {
        block-size: calc(5.5rem + var(--astl-tl-floors, 0) * 3.5rem + var(--astl-tl-parking, 0rem));
        touch-action: pan-y;
      }
      .band[data-mode='points'] {
        block-size: 3.75rem;
      }
      .decor {
        position: absolute;
        inset: 0;
      }
      .labels {
        block-size: 1.75rem;
      }
      .labels[data-fractions] {
        block-size: 2.25rem;
      }
      .eras {
        block-size: calc((var(--astl-tl-era-floors, 0) + 1) * 1.5rem);
      }
    `,
    // The band: the line in ink 0.75rem above its foot, an arrow past its end, ticks across it (the labelled ones
    // longer, in ink), a stretch as a band in its palette colour (the accent without one) and its soft fill, the unit
    // as a thick stroke in the accent. Strokes are borders, which forced colours keep. A stretch is hatched where the
    // theme has non-colour cues (hc: `--astl-selected-bar` above 0), so colour never carries it alone. A letter to read
    // stands in a ring over a dot on its tick; the place a picked card or marker would go is a line in the selected
    // colour.
    css`
      .line {
        inset-inline: 0 -1.75rem;
        inset-block-end: calc(0.75rem - 1px);
        border-block-start: 2px solid var(--astl-ink);
      }
      .arrow {
        inset-inline: auto -2.5rem;
        inset-block-end: calc(0.75rem - 0.4375rem);
        border-block: 0.4375rem solid transparent;
        border-inline-start: 0.75rem solid var(--astl-ink);
      }
      .tick {
        block-size: 0.5rem;
        inset-block-end: calc(0.75rem - 0.25rem);
        margin-inline-start: -1px;
        border-inline-start: 2px solid var(--astl-outline);
      }
      .tick[data-major] {
        block-size: 0.875rem;
        inset-block-end: calc(0.75rem - 0.4375rem);
        border-color: var(--astl-ink);
      }
      .span {
        --astl-tl-hatch: var(--astl-selected-bar);
        inline-size: var(--astl-tl-length);
        block-size: 0.625rem;
        inset-block-end: calc(0.75rem - 2px);
        box-sizing: border-box;
        border-block: 3px solid var(--astl-tl-color);
        background:
          linear-gradient(45deg, var(--astl-tl-color) 25%, transparent 0 50%, var(--astl-tl-color) 0 75%, transparent 0)
            0 0 / var(--astl-tl-hatch) var(--astl-tl-hatch),
          var(--astl-tl-soft);
      }
      .unit {
        inline-size: var(--astl-tl-length);
        inset-block-end: calc(0.75rem - 2px);
        border-block: 2px solid var(--astl-accent);
      }
      .span,
      .era {
        --astl-tl-color: var(--astl-accent);
        --astl-tl-soft: var(--astl-accent-soft);
      }
      .label,
      .era {
        translate: -50% 0;
        white-space: nowrap;
        font-size: var(--astl-size-small);
      }
      .label:dir(rtl),
      .point:dir(rtl),
      .pick:dir(rtl) {
        translate: 50% 0;
      }
      .label {
        line-height: 1.5rem;
      }
      .label[data-off] {
        visibility: hidden;
      }
      .era {
        inset-block-start: calc(var(--astl-tl-floor, 0) * 1.5rem);
        translate: calc(-50% + var(--astl-tl-shift, 0px)) 0;
        color: var(--astl-tl-color);
        font-weight: 600;
        line-height: 1.5rem;
      }
      .era:dir(rtl) {
        translate: calc(50% - var(--astl-tl-shift, 0px)) 0;
      }
      .frac {
        display: inline-flex;
        flex-direction: column;
        align-items: center;
        vertical-align: middle;
        line-height: 1;
      }
      .frac > :first-child {
        padding-inline: 2px;
        border-block-end: 1.5px solid currentcolor;
      }
      .point {
        inset-block-end: calc(0.75rem - 0.3125rem);
        translate: -50% 0;
        display: flex;
        flex-direction: column;
        align-items: center;
      }
      .point > .ring {
        display: grid;
        place-items: center;
        box-sizing: border-box;
        inline-size: 2rem;
        block-size: 2rem;
        border: var(--astl-outline-width) solid var(--astl-outline);
        border-radius: 50%;
        background: var(--astl-surface);
        font-weight: 700;
      }
      .point > .stem {
        block-size: 0.75rem;
        border-inline-start: 2px solid var(--astl-outline);
      }
      .point > .dot {
        box-sizing: border-box;
        inline-size: 0.625rem;
        block-size: 0.625rem;
        border: 0.3125rem solid var(--astl-ink);
        border-radius: 50%;
      }
      .ghost {
        inset-block-end: calc(0.75rem - 0.4375rem);
        block-size: 2.25rem;
        margin-inline-start: -2px;
        border-inline-start: 4px solid var(--astl-selected);
        z-index: 2;
      }
    `,
    // A box on the axis: a point just above the line, its pointer reaching up from it to its box (a field's select, a
    // marker, a placed card's letter; a verdict's border and fill, the verdict's icon at the box's corner), a floor
    // higher where it would meet the box before it. A marker that waits stands in a row on top of the band, its letter
    // muted, with no pointer (never dashed: border styles tell verdicts apart). A picked box or card is framed thicker
    // in the selected colour where the theme has non-colour cues (hc), as a crossword's square. The controls in boxes
    // (a field's select, a card's button, a letter's text field) take the box's look.
    css`
      .slot {
        inset-block-end: calc(0.75rem + 1px);
        --astl-tl-reach: calc(1.25rem + var(--astl-tl-floor, 0) * 3.5rem);
      }
      .slot[data-parked] {
        inset-block-end: auto;
        inset-block-start: 0.25rem;
        inset-inline-start: calc(var(--astl-tl-park, 0) * 3.75rem + 1.75rem);
        --astl-tl-reach: 0rem;
      }
      .slot[data-parked] > .pointer {
        display: none;
      }
      .pointer {
        position: absolute;
        inset-block-end: 0;
        inset-inline-start: -1px;
        block-size: var(--astl-tl-reach);
        border-inline-start: 2px solid var(--astl-outline);
      }
      .pick,
      .card {
        display: flex;
        box-sizing: border-box;
        border: var(--astl-outline-width) solid var(--astl-outline);
        border-radius: var(--astl-radius-m);
        background: var(--astl-surface);
      }
      .pick {
        position: absolute;
        z-index: 1;
        inset-block-end: var(--astl-tl-reach);
        inset-inline-start: 0;
        translate: -50% 0;
      }
      .slot[data-parked] > .pick {
        inset-block-end: auto;
        color: var(--astl-ink-muted);
      }
      .pick[data-picked]:not([data-verdict]),
      .card[data-picked]:not([data-verdict]) {
        border-color: var(--astl-selected);
        background: var(--astl-selected-soft);
        box-shadow: inset 0 0 0 calc(var(--astl-selected-bar) / 2) var(--astl-selected);
      }
      .pick[data-held] {
        outline: var(--astl-focus-width) dashed var(--astl-selected);
        outline-offset: var(--astl-focus-offset);
      }
      .pick > select,
      .card > button,
      .value input {
        box-sizing: border-box;
        min-block-size: var(--astl-target-min);
        margin: 0;
        border: 0;
        background-color: transparent;
        color: var(--astl-ink);
        font: inherit;
      }
      .pick > select {
        --astl-select-arrow-inset: 0.5rem;
        inline-size: 3.5rem;
        padding-inline-start: var(--astl-space-2);
        font-weight: 700;
        cursor: pointer;
      }
      .handle {
        display: grid;
        place-items: center;
        box-sizing: border-box;
        min-inline-size: var(--astl-target-min);
        min-block-size: var(--astl-target-min);
        padding-inline: var(--astl-space-2);
        font-weight: 700;
        cursor: grab;
        touch-action: none;
        user-select: none;
      }
      .handle[aria-disabled='true'] {
        cursor: default;
      }
      .pick > .astl-verdict,
      .card > .astl-verdict {
        position: absolute;
        inset-block-start: -0.5rem;
        inset-inline-end: -0.5rem;
        border-radius: 50%;
        background: var(--astl-surface);
        line-height: 1;
      }
    `,
    // Above the axis, the cards to place: one row that wraps, each card a button with its letter and its text (where it
    // stands, once placed, and dimmed), the card picked framed in the selected colour. A long press drags a card: on a
    // picture in it, it opens no callout (iOS), as on the other types' chips.
    css`
      .tray {
        display: flex;
        flex-wrap: wrap;
        gap: var(--astl-space-2);
        min-block-size: calc(var(--astl-target-min) + 2 * var(--astl-space-1));
        margin-block-end: var(--astl-space-2);
        padding: var(--astl-space-1);
        border-radius: var(--astl-radius-m);
      }
      .tray[data-over] {
        outline: var(--astl-outline-width) dashed var(--astl-outline);
      }
      .card {
        position: relative;
      }
      .card > button {
        display: flex;
        align-items: center;
        gap: var(--astl-space-2);
        padding: var(--astl-space-1) var(--astl-space-3);
        text-align: start;
        cursor: grab;
        touch-action: manipulation;
        -webkit-touch-callout: none;
      }
      .card[data-placed]:not([data-verdict]) > button > .text {
        color: var(--astl-ink-muted);
      }
      .where {
        white-space: nowrap;
      }
    `,
    // Under the axis: what to mark or the events, by letter, or a field per letter to read; then the wrong answers'
    // right ones, then the verdict line.
    css`
      .events {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(min(100%, 14rem), 1fr));
        gap: var(--astl-space-1) var(--astl-space-4);
        margin: var(--astl-space-3) 0 0;
        padding: 0;
        list-style: none;
      }
      .events > li {
        display: flex;
        align-items: baseline;
        gap: var(--astl-space-2);
      }
      .letter {
        flex: none;
        display: inline-grid;
        place-items: center;
        box-sizing: border-box;
        min-inline-size: 1.6em;
        block-size: 1.6em;
        border: var(--astl-outline-width) solid var(--astl-outline);
        border-radius: var(--astl-radius-s);
        font-size: var(--astl-size-small);
        font-weight: 700;
      }
      .events .text {
        min-inline-size: 0;
        overflow-wrap: break-word;
      }
      .values {
        display: flex;
        flex-wrap: wrap;
        gap: var(--astl-space-2) var(--astl-space-4);
        margin-block-start: var(--astl-space-3);
      }
      .value {
        display: flex;
        align-items: center;
        gap: var(--astl-space-2);
        padding-inline-end: var(--astl-space-2);
        font-weight: 700;
      }
      .value > .pick {
        position: relative;
        translate: none;
        inset: auto;
        z-index: auto;
      }
      .value input {
        inline-size: 7rem;
        padding-inline: var(--astl-space-2);
      }
      .solutions {
        display: grid;
        gap: var(--astl-space-1);
        margin-block-start: var(--astl-space-3);
      }
      .group-verdict {
        margin-block: var(--astl-space-3) 0;
      }
    `,
    unsafeCSS(nativeSelectCss('.pick > select')),
    // A stretch's palette slot, through an attribute: a strict Content Security Policy blocks inline style attributes.
    unsafeCSS(
      Array.from(
        { length: 8 },
        (_, i) =>
          `[data-palette='${i + 1}']{--astl-tl-color:var(--astl-palette-${i + 1});` +
          `--astl-tl-soft:var(--astl-palette-${i + 1}-soft)}`,
      ).join(''),
    ),
    blockStyles,
  ];

  /** Slot id to its answer: a field's event id, a marker's or a card's value (a decimal), a letter's typed text. */
  declare protected picked: ReadonlyMap<string, string>;
  #observer: ResizeObserver | null = null;
  /** The marker or card to focus after the next render (a marker that leaves its row on top is a new element). */
  #focusAfter: string | null = null;
  /**
   * Moving markers and cards with a pointer (a drag, or a tap and then a tap on the axis) and cards with the keyboard:
   * destinations are the axis' snap places (`'0'` to the last, along the axis), and the tray (`TRAY`, off the axis).
   */
  readonly #pick: PickAndPlace<string> = (() => {
    const host = this;
    return new PickAndPlace<string>(this, {
      destinations: () => Array.from({ length: host.#snap?.count ?? 0 }, (_, k) => String(k)),
      current: (id) => {
        const k = host.#indexOf(id);
        return k === null ? TRAY : String(k);
      },
      at: (x, y) => host.#placeAt(x, y),
      commit: (id, to) => host.#place(id, to === TRAY ? null : Number(to)),
      say: (moment, id, to) => host.#message(moment, id, to),
      axis: 'inline',
      get page(): number {
        return host.#perStep;
      },
      box: '.pick, .card',
      hold: LONG_PRESS,
    });
  })();

  constructor() {
    super();
    this.picked = new Map();
  }

  get slotIds(): readonly string[] {
    return this.#answered.map((el) => el.id);
  }

  getAnswers(): Answers {
    return Object.fromEntries(this.picked);
  }

  /**
   * An answer per slot as the UI can show it: an event's id (fields), a value on a snap place (markers, cards), any
   * text up to the engine's length (letters); anything else leaves it empty.
   */
  setAnswers(answers: Answers): void {
    const mode = this.#mode;
    const events = new Set(this.#events.map((event) => event.id));
    const next = new Map(this.picked);
    for (const id of this.slotIds) {
      const value = answers[id];
      if (value === undefined) continue;
      const shown =
        mode === 'fields'
          ? events.has(value)
          : mode === 'points'
            ? value !== '' && value.length <= MAX_LENGTH
            : this.#snapIndexOf(value) !== null;
      if (shown) next.set(id, value);
      else next.delete(id);
    }
    this.picked = next;
    this.#pick.reset();
  }

  units(): Units {
    return { answered: this.picked.size, total: this.#answered.length };
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    this.#observer?.disconnect();
    this.#observer = null;
  }

  protected override render(): TemplateResult {
    const ui = this.uiLanguage;
    const axis = this.#axis;
    const mode = this.#mode;
    const hint = mode === 'fields' ? 'ui.hint' : `ui.hint.${mode}`;
    const solutions = this.#answered.flatMap((el, i) => this.#renderSolution(el, i));
    return html`<fieldset part="timeline">
      <legend part="prompt">
        <slot data-tag="astl-prompt"></slot>
        <span class="hint" lang=${ui.lang} dir=${ui.dir}>${this.t(hint)}</span>
      </legend>
      ${mode === 'place' ? this.#renderTray() : nothing}
      ${axis === null ? nothing : this.#renderAxis(axis)}
      ${mode === 'points' ? this.#renderValues() : nothing}
      ${mode === 'fields' || mode === 'marks' ? this.#renderLegend() : nothing}
      ${solutions.length === 0 ? nothing : html`<div class="solutions">${solutions}</div>`}
      ${this.renderGroupVerdict()}
    </fieldset>`;
  }

  /** Under the axis, by letter: the events a field takes, or what each marker marks. */
  #renderLegend(): TemplateResult {
    const marks = this.#mode === 'marks';
    const items = marks ? this.#marks : this.#events;
    const name = marks ? 'ui.marks' : this.#kind === 'year' ? 'ui.events' : 'ui.numbers';
    return html`<ol class="events" part="events" id="events" aria-label=${this.t(name)}>
      ${items.map(
        (item, i) =>
          html`<li part="event">
            <span class="letter" part="letter" aria-hidden="true">${LETTERS[i]}</span
            ><span class="astl-vh">${LETTERS[i]}: </span
            ><span class="text" lang=${this.#contentLang}
              >${marks ? html`<slot data-mark=${item.id}></slot>` : html`<slot data-event=${item.id}></slot>`}</span
            >
          </li>`,
      )}
    </ol>`;
  }

  #renderAxis(axis: Axis): TemplateResult {
    const last = axis.ticks - 1;
    const ticks = Array.from({ length: axis.ticks }, (_, k) => ({ k, value: tickValue(axis, k) }));
    const at = (value: Fraction) => share(axis, value) * 100;
    const spans = this.#spans.flatMap((span) => {
      const from = parseValue(span.getAttribute('from'));
      const to = parseValue(span.getAttribute('to'));
      return from === null || to === null ? [] : [{ id: span.id, palette: paletteOf(span), from, to }];
    });
    const unit = this.hasAttribute('unit') && this.#kind === 'number';
    const labelled = this.#labelledTicks(axis);
    const ui = this.uiLanguage;
    const mode = this.#mode;
    return html`<div class="scroller">
      <span class="astl-vh" lang=${ui.lang} dir=${ui.dir}>${this.#axisName(axis)}</span>
      <div class="axis" part="axis" @click=${(event: MouseEvent) => this.#axisClick(event)}>
        <div class="row band" data-mode=${mode}>
          <span class="decor" aria-hidden="true">
            <span class="at line"></span><span class="at arrow"></span>
            ${ticks.map(({ k, value }) => html`<span class="at tick" part="tick" data-k=${k} data-at=${at(value)}></span>`)}
            ${unit ? html`<span class="at unit" part="unit" data-at=${at({ n: 0, d: 1 })} data-length=${at({ n: 1, d: 1 }) - at({ n: 0, d: 1 })}></span>` : nothing}
            ${spans.map(
              ({ palette, from, to }) =>
                html`<span
                  class="at span"
                  part="span"
                  data-at=${at(from)}
                  data-length=${at(to) - at(from)}
                  data-palette=${ifDefined(palette)}
                ></span>`,
            )}
            ${mode === 'points' ? this.#points.map((point, i) => this.#renderPoint(axis, point, i)) : nothing}
            ${this.#renderGhost(axis)}
          </span>
          ${mode === 'fields' ? this.#fields.map((field, i) => this.#renderField(axis, field, i)) : nothing}
          ${mode === 'marks' ? this.#renderMarkers(axis) : nothing}
          ${mode === 'place' ? this.#renderPlaced(axis) : nothing}
        </div>
        <div class="row labels" aria-hidden="true" ?data-fractions=${this.#fractions}>
          ${ticks.map(({ k, value }) => {
            if (labelled !== null ? !labelled.has(k) : k % this.#labelEvery !== 0 && k !== last)
              return nothing;
            const said = this.#say(value);
            if (said.text === '') return nothing;
            return html`<span class="at label" part="label" data-k=${k} data-at=${at(value)}
              >${said.whole}${said.fraction === null ? nothing : html`<span class="frac"><span>${said.fraction[0]}</span><span>${said.fraction[1]}</span></span>`}</span
            >`;
          })}
        </div>
        ${
          spans.length === 0
            ? nothing
            : html`<div class="row eras">
                ${spans.map(
                  ({ id, palette, from, to }) =>
                    html`<span
                      class="at era"
                      part="span-label"
                      data-at=${(at(from) + at(to)) / 2}
                      data-palette=${ifDefined(palette)}
                      ><span lang=${this.#contentLang}><slot data-span=${id}></slot></span
                      ><span class="astl-vh" lang=${ui.lang} dir=${ui.dir}
                        >, ${this.t('ui.span', { from: this.#say(from).text, to: this.#say(to).text })}</span
                      ></span
                    >`,
                )}
              </div>`
        }
      </div>
    </div>`;
  }

  #renderField(axis: Axis, field: HTMLElement, i: number): TemplateResult {
    const value = parseValue(field.getAttribute('at'));
    const picked = this.picked.get(field.id) ?? NONE;
    const verdict = this.#verdict(field.id);
    return html`<span class="at slot" part="slot" data-at=${value === null ? 0 : share(axis, value) * 100}>
      <span class="pointer" part="pointer" aria-hidden="true"></span>
      <span
        class="pick astl-box astl-ring"
        ?data-picked=${picked !== NONE}
        data-verdict=${ifDefined(verdict ?? undefined)}
      >
        <select
          part="select"
          data-field=${field.id}
          aria-label=${this.t('ui.field', { place: value === null ? '' : this.#say(value).text })}
          aria-describedby=${this.#describedBy(field.id, i, true)}
          aria-invalid=${verdict === 'incorrect' ? 'true' : nothing}
          ?disabled=${this.disabled}
          @change=${(event: Event) => this.#choose(field.id, (event.target as HTMLSelectElement).value)}
        >
          <option value=${NONE} .selected=${picked === NONE}>-</option>
          ${this.#events.map(
            (event, k) =>
              html`<option value=${event.id} .selected=${picked === event.id}>${LETTERS[k]}</option>`,
          )}
        </select>
        ${this.#renderBoxVerdict(verdict, i)}
      </span>
    </span>`;
  }

  /**
   * The markers, in their order (so their Tab order never changes): each a slider in a box, on the axis at its value
   * with a pointer, or waiting in the row on top of the band. The arrow keys move it, a drag or a tap and a tap on the
   * axis puts it.
   */
  #renderMarkers(axis: Axis): TemplateResult[] {
    const snap = this.#snap;
    const pick = this.#pick;
    let parked = 0;
    return this.#marks.map((mark, i) => {
      const k = this.#indexOf(mark.id);
      const value = k === null || snap === null ? null : snapValue(axis, snap, k);
      const verdict = this.#verdict(mark.id);
      const park = value === null ? parked++ : null;
      return html`<span
        class="at slot"
        part="slot"
        data-at=${value === null ? 0 : share(axis, value) * 100}
        ?data-parked=${value === null}
        data-park=${ifDefined(park ?? undefined)}
      >
        <span class="pointer" part="pointer" aria-hidden="true"></span>
        <span
          class="pick astl-box astl-ring"
          ?data-picked=${value !== null}
          ?data-held=${pick.picked === mark.id || pick.dragging === mark.id}
          data-verdict=${ifDefined(verdict ?? undefined)}
        >
          <span
            class="handle"
            part="marker"
            role="slider"
            tabindex="0"
            data-item=${mark.id}
            aria-label=${this.t('ui.marker', { letter: LETTERS[i] ?? '' })}
            aria-valuemin=${toNumber(axis.min)}
            aria-valuemax=${toNumber(axis.max)}
            aria-valuenow=${ifDefined(value === null ? undefined : toNumber(value))}
            aria-valuetext=${value === null ? this.t('ui.unset') : this.#say(value).text}
            aria-describedby=${this.#describedBy(mark.id, i, true)}
            aria-invalid=${verdict === 'incorrect' ? 'true' : nothing}
            aria-disabled=${this.disabled ? 'true' : nothing}
            @keydown=${(event: KeyboardEvent) => this.#markerKey(event, mark.id)}
            @click=${(event: MouseEvent) => {
              // A tap picks the marker for a tap on the axis; keys move it as a slider, never by a click.
              if (event.detail !== 0) pick.click(event, mark.id);
            }}
            @pointerdown=${(event: PointerEvent) => pick.pointerdown(event, mark.id)}
            >${LETTERS[i]}</span
          >
          ${this.#renderBoxVerdict(verdict, i)}
        </span>
      </span>`;
    });
  }

  /** Placed cards on the axis, as their letter (the cards above say what they are): a drag or a tap moves one again. */
  #renderPlaced(axis: Axis): TemplateResult[] {
    const snap = this.#snap;
    const pick = this.#pick;
    return this.#events.flatMap((event, i) => {
      const k = this.#indexOf(event.id);
      if (k === null || snap === null) return [];
      const verdict = this.#verdict(event.id);
      return [
        html`<span class="at slot" part="slot" data-at=${share(axis, snapValue(axis, snap, k)) * 100}>
          <span class="pointer" part="pointer" aria-hidden="true"></span>
          <span
            class="pick astl-box"
            data-picked
            ?data-held=${pick.picked === event.id || pick.dragging === event.id}
            data-verdict=${ifDefined(verdict ?? undefined)}
            aria-hidden="true"
          >
            <span
              class="handle"
              part="marker"
              data-item=${event.id}
              @click=${(e: MouseEvent) => pick.click(e, event.id)}
              @pointerdown=${(e: PointerEvent) => pick.pointerdown(e, event.id)}
              >${LETTERS[i]}</span
            >
          </span>
        </span>`,
      ];
    });
  }

  /** The cards to place, above the axis in the authored order; a placed one says where it stands. */
  #renderTray(): TemplateResult {
    const ui = this.uiLanguage;
    const axis = this.#axis;
    const snap = this.#snap;
    const pick = this.#pick;
    const over = pick.dragging !== null && pick.over === TRAY;
    return html`<div
      class="tray"
      part="tray"
      role="group"
      aria-label=${this.t('ui.tray')}
      ?data-over=${over}
      @click=${(event: MouseEvent) => {
        if (pick.picked !== null && (event.target as Element).closest('.card') === null) pick.put(TRAY);
      }}
    >
      ${this.#events.map((event, i) => {
        const k = this.#indexOf(event.id);
        const value = k === null || axis === null || snap === null ? null : snapValue(axis, snap, k);
        const verdict = this.#verdict(event.id);
        return html`<span
          class="card astl-box astl-ring"
          part="card"
          ?data-placed=${value !== null}
          ?data-picked=${pick.picked === event.id}
          data-verdict=${ifDefined(verdict ?? undefined)}
        >
          <button
            type="button"
            data-item=${event.id}
            aria-pressed=${pick.picked === event.id ? 'true' : 'false'}
            aria-describedby=${this.#describedBy(event.id, i, false)}
            ?disabled=${this.disabled}
            @click=${(e: MouseEvent) => pick.click(e, event.id)}
            @keydown=${(e: KeyboardEvent) => this.#cardKey(e, event.id)}
            @pointerdown=${(e: PointerEvent) => pick.pointerdown(e, event.id)}
            @touchmove=${pick.touchmove}
          >
            <span class="letter" part="letter">${LETTERS[i]}</span
            ><span class="text" lang=${this.#contentLang}
              ><slot data-event=${event.id}></slot
            ></span>
            ${
              value === null
                ? nothing
                : html`<span class="where" lang=${ui.lang} dir=${ui.dir}>(${this.#say(value).text})</span>`
            }
          </button>
          ${this.#renderBoxVerdict(verdict, i)}
        </span>`;
      })}
    </div>`;
  }

  /** A letter to read, in a ring over a dot on its tick (a picture: the field under the axis is named by the letter). */
  #renderPoint(axis: Axis, point: HTMLElement, i: number): TemplateResult {
    const value = parseValue(point.getAttribute('at'));
    return html`<span class="at point" part="point" data-at=${value === null ? 0 : share(axis, value) * 100}
      ><span class="ring">${LETTERS[i]}</span><span class="stem"></span><span class="dot"></span
    ></span>`;
  }

  /** The fields under the axis, one per letter: what is typed is the answer, a number or a fraction. */
  #renderValues(): TemplateResult {
    const ui = this.uiLanguage;
    const mode =
      this.#kind === 'year'
        ? 'numeric'
        : (this.getAttribute('step') ?? '').includes('/')
          ? 'text'
          : 'decimal';
    return html`<div class="values" part="values" role="group" aria-label=${this.t('ui.values')} lang=${ui.lang} dir=${ui.dir}>
      ${this.#points.map((point, i) => {
        const verdict = this.#verdict(point.id);
        return html`<label class="value" part="value">
          <span aria-hidden="true">${LETTERS[i]} =</span>
          <span class="pick astl-box astl-ring" data-verdict=${ifDefined(verdict ?? undefined)}>
            <input
              type="text"
              inputmode=${mode}
              autocomplete="off"
              spellcheck="false"
              maxlength=${MAX_LENGTH}
              data-item=${point.id}
              lang=${this.#contentLang}
              aria-label=${this.t('ui.value', { letter: LETTERS[i] ?? '' })}
              aria-describedby=${this.#describedBy(point.id, i, false)}
              aria-invalid=${verdict === 'incorrect' ? 'true' : nothing}
              ?readonly=${this.disabled}
              .value=${this.picked.get(point.id) ?? ''}
              @input=${(event: Event) => this.#type(point.id, (event.target as HTMLInputElement).value)}
            />
            ${this.#renderBoxVerdict(verdict, i)}
          </span>
        </label>`;
      })}
    </div>`;
  }

  /** Where the picked marker or card would go (the arrow keys' choice, or the place under a drag). */
  #renderGhost(axis: Axis): TemplateResult | typeof nothing {
    const pick = this.#pick;
    const snap = this.#snap;
    const to = pick.dragging !== null ? pick.over : pick.picked !== null ? pick.target : null;
    if (to === null || to === TRAY || snap === null) return nothing;
    return html`<span class="at ghost" data-at=${share(axis, snapValue(axis, snap, Number(to))) * 100}></span>`;
  }

  /** What describes answer `id`'s box: its verdict, its right answer once handed in, and the list under the axis. */
  #describedBy(id: string, i: number, list: boolean): string | typeof nothing {
    const refs = [
      this.#verdict(id) === null ? '' : `verdict-${i}`,
      this.#wrong(id) ? `solution-${i}` : '',
      list ? 'events' : '',
    ];
    return refs.filter(Boolean).join(' ') || nothing;
  }

  #renderBoxVerdict(verdict: SlotVerdict | 'empty' | null, i: number): TemplateResult | typeof nothing {
    return verdict === null
      ? nothing
      : renderVerdict(verdict, (key, params) => this.t(key, params), {
          hiddenWord: true,
          id: `verdict-${i}`,
          part: 'verdict',
          ...this.uiLanguage,
        });
  }

  /**
   * Handed in, a wrong (or empty) answer's right one: a field's place and the letter and words of its event; a marker's
   * letter and value; a letter and its value; a card's letter and place.
   */
  #renderSolution(el: HTMLElement, i: number): TemplateResult[] {
    if (!this.#wrong(el.id)) return [];
    const correct = this.solution?.[el.id] ?? '';
    const ui = this.uiLanguage;
    const mode = this.#mode;
    let said: TemplateResult;
    if (mode === 'fields') {
      const k = this.#events.findIndex((event) => event.id === correct);
      const event = this.#events[k];
      const value = parseValue(el.getAttribute('at'));
      said = html`<bdi>${value === null ? '' : this.#say(value).text}: ${LETTERS[k] ?? ''}</bdi>
        ${event === undefined ? nothing : html`<span lang=${this.#contentLang}>(${textOf(event)})</span>`}`;
    } else {
      const sign = mode === 'points' ? ' =' : ':';
      said = html`<bdi>${LETTERS[i] ?? ''}${sign} ${this.#spellAnswer(correct)}</bdi>`;
    }
    return [
      html`<p
        class="astl-solution"
        part="solution"
        id="solution-${i}"
        data-item=${el.id}
        data-solution=${correct}
        lang=${ui.lang}
        dir=${ui.dir}
      >
        ${verdictIcon('correct')}<span class="astl-solution-label">${this.t('ui.solution')}</span> ${said}
      </p>`,
    ];
  }

  protected override updated(): void {
    const root = this.renderRoot as ShadowRoot;
    // Places through the CSSOM, which a strict Content Security Policy allows (an inline style attribute it blocks).
    root
      .querySelector<HTMLElement>('.axis')
      ?.style.setProperty('--astl-tl-ticks', `${this.#axis?.ticks ?? 2}`);
    for (const el of root.querySelectorAll<HTMLElement>('[data-at]')) {
      el.style.setProperty('--astl-tl-at', `${el.dataset.at}%`);
      if (el.dataset.length !== undefined) el.style.setProperty('--astl-tl-length', `${el.dataset.length}%`);
      if (el.dataset.park !== undefined) el.style.setProperty('--astl-tl-park', el.dataset.park);
    }
    const parked = root.querySelector('.slot[data-parked]') !== null;
    root
      .querySelector<HTMLElement>('.band')
      ?.style.setProperty('--astl-tl-parking', parked ? 'calc(var(--astl-target-min) + 0.75rem)' : '0rem');
    const focus = this.#focusAfter;
    if (focus !== null) {
      this.#focusAfter = null;
      root
        .querySelector<HTMLElement>(
          `[role='slider'][data-item="${CSS.escape(focus)}"], .card > button[data-item="${CSS.escape(focus)}"]`,
        )
        ?.focus();
    }
    const labels = root.querySelector('.labels');
    if (labels !== null && this.#observer === null) {
      // A resize is delivered after layout and before paint: labels, floors and names fit at the first paint. The row of
      // labels is as wide as the track and never changes height with what it fits (floors do the band's), so a fit
      // never sets off another resize in the same frame.
      this.#observer = new ResizeObserver(() => this.#fit());
      this.#observer.observe(labels);
    }
    this.#fit();
  }

  /**
   * From the track's width: which labels stand (`data-off` on the others, `data-major` on their ticks), each box's
   * floor on the axis and the band's, and each stretch's name's shift (kept inside the axis' box) and line. Without a
   * layout (no width), the author's labels and one floor. Read from the shadow root, as an observer may run on a copy
   * that never rendered.
   */
  #fit(): void {
    const root = this.shadowRoot;
    const axis = this.#axis;
    const band = root?.querySelector<HTMLElement>('.band');
    if (root == null || axis === null || band == null) return;
    const width = band.clientWidth;
    const last = axis.ticks - 1;
    const labels = [...root.querySelectorAll<HTMLElement>('.label')];
    const labelled = this.#labelledTicks(axis);
    if (labelled !== null) {
      for (const label of labels) label.toggleAttribute('data-off', false);
      for (const tick of root.querySelectorAll<HTMLElement>('.tick'))
        tick.toggleAttribute('data-major', labelled.has(Number(tick.dataset.k)));
    } else {
      const widest = Math.max(0, ...labels.map((label) => label.getBoundingClientRect().width));
      const cadence = width === 0 ? this.#labelEvery : this.#cadence(width / Math.max(1, last), widest, last);
      const shown = (k: number) => (cadence >= last ? k === 0 || k === last : k % cadence === 0);
      for (const label of labels) label.toggleAttribute('data-off', !shown(Number(label.dataset.k)));
      for (const tick of root.querySelectorAll<HTMLElement>('.tick'))
        tick.toggleAttribute('data-major', shown(Number(tick.dataset.k)));
    }

    // Boxes on the axis, along it: one that would meet the last on a floor goes a floor higher.
    const slots = [...root.querySelectorAll<HTMLElement>('.slot:not([data-parked])')].sort(
      (a, b) => Number(a.dataset.at) - Number(b.dataset.at),
    );
    const ends: number[] = [];
    for (const slot of slots) {
      const box = slot.querySelector('.pick')?.getBoundingClientRect().width ?? 0;
      const x = (Number(slot.dataset.at) / 100) * width;
      let floor = 0;
      while (width > 0 && (ends[floor] ?? Number.NEGATIVE_INFINITY) > x - box - ROOM) floor++;
      ends[floor] = x;
      slot.style.setProperty('--astl-tl-floor', `${floor}`);
    }
    root
      .querySelector<HTMLElement>('.axis')
      ?.style.setProperty('--astl-tl-floors', `${Math.max(0, ends.length - 1)}`);

    // Names of stretches: kept inside the axis' box (its margins included), a line lower where they would meet.
    const eras = root.querySelector<HTMLElement>('.eras');
    if (eras === null) return;
    const style = getComputedStyle(eras);
    const start = Number.parseFloat(style.marginInlineStart) || 0;
    const end = Number.parseFloat(style.marginInlineEnd) || 0;
    const lines: number[] = [];
    const names = [...eras.querySelectorAll<HTMLElement>('.era')]
      .map((era) => ({
        era,
        w: era.getBoundingClientRect().width,
        x: (Number(era.dataset.at) / 100) * width,
      }))
      .sort((a, b) => a.x - b.x);
    for (const { era, w, x } of names) {
      const from = width === 0 ? x - w / 2 : Math.min(Math.max(x - w / 2, -start), width + end - w);
      let line = 0;
      while ((lines[line] ?? Number.NEGATIVE_INFINITY) > from - ROOM) line++;
      lines[line] = from + w;
      era.style.setProperty('--astl-tl-shift', `${from - (x - w / 2)}px`);
      era.style.setProperty('--astl-tl-floor', `${line}`);
    }
    eras.style.setProperty('--astl-tl-era-floors', `${Math.max(0, lines.length - 1)}`);
  }

  /**
   * How many ticks from one label to the next, `gap` px apart from tick to tick: the author's, or where labels that
   * wide would meet, the least multiple of it that keeps them apart, first among those that keep both ends labelled.
   * At `last` (or more) only the ends stand.
   */
  #cadence(gap: number, widest: number, last: number): number {
    const fits = (c: number) => c * gap >= widest + LABEL_ROOM;
    const every = this.#labelEvery;
    if (fits(every)) return every;
    const multiples: number[] = [];
    for (let c = every * 2; c < last; c += every) multiples.push(c);
    const keepsEnds = multiples.filter((c) => last % c === 0);
    if (last % every === 0) return keepsEnds.find(fits) ?? last;
    return multiples.find(fits) ?? last;
  }

  // Answering

  /** A field's event, picked in its select. */
  #choose(id: string, value: string): void {
    if (this.disabled) return;
    const next = new Map(this.picked);
    if (value === NONE) next.delete(id);
    else next.set(id, value);
    this.picked = next;
    this.emitChange({ [id]: value });
  }

  /** A letter's value, as typed. */
  #type(id: string, value: string): void {
    if (this.disabled) return;
    const next = new Map(this.picked);
    if (value === '') next.delete(id);
    else next.set(id, value);
    this.picked = next;
    this.emitChange({ [id]: value });
  }

  /** Puts marker or card `id` at snap place `k`, or takes it off the axis (`null`). */
  #place(id: string, k: number | null): void {
    const axis = this.#axis;
    const snap = this.#snap;
    if (this.disabled || axis === null || snap === null) return;
    const answer = k === null ? NONE : answerOf(snapValue(axis, snap, k));
    if ((this.picked.get(id) ?? NONE) === answer) return;
    const next = new Map(this.picked);
    if (k === null) next.delete(id);
    else next.set(id, answer);
    this.picked = next;
    if ((this.renderRoot as ShadowRoot).activeElement !== null) this.#focusAfter = id;
    this.emitChange({ [id]: answer });
  }

  /**
   * A marker is a slider: the arrow keys move it by a snap (Up and Right forward, in the writing direction), Page Up
   * and Page Down by a step, Home and End to the ends, Delete and Backspace back above the axis; from above the axis,
   * any move goes to the start.
   */
  #markerKey(event: KeyboardEvent, id: string): void {
    const snap = this.#snap;
    if (this.disabled || snap === null || event.altKey || event.ctrlKey || event.metaKey) return;
    const at = this.#indexOf(id);
    const key = event.key;
    const delta =
      key === 'ArrowUp'
        ? 1
        : key === 'ArrowDown'
          ? -1
          : key === 'PageUp'
            ? this.#perStep
            : key === 'PageDown'
              ? -this.#perStep
              : arrowDelta(event, 'inline', this);
    let next: number | null;
    if (delta !== 0) next = at === null ? 0 : Math.min(Math.max(at + delta, 0), snap.count - 1);
    else if (key === 'Home') next = 0;
    else if (key === 'End') next = snap.count - 1;
    else if (key === 'Delete' || key === 'Backspace') next = null;
    else return;
    event.preventDefault();
    this.#pick.reset();
    this.#place(id, next);
  }

  /** On a card: Delete and Backspace take it off the axis; the rest is PickAndPlace's (arrows, Home, End, pages). */
  #cardKey(event: KeyboardEvent, id: string): void {
    if (
      (event.key === 'Delete' || event.key === 'Backspace') &&
      !this.disabled &&
      this.#indexOf(id) !== null
    ) {
      event.preventDefault();
      this.#pick.reset();
      this.#place(id, null);
      this.announce(this.#message('put', id, TRAY));
      return;
    }
    this.#pick.keydown(event, id);
  }

  /** A tap on the axis puts the picked marker or card at the snap place under it. */
  #axisClick(event: MouseEvent): void {
    const pick = this.#pick;
    if (pick.picked === null || this.disabled || (event.target as Element).closest('[data-item]') !== null)
      return;
    const to = this.#placeAt(event.clientX, event.clientY);
    if (to !== null && to !== TRAY) pick.put(to);
  }

  /** The snap place under viewport point `x`, `y` (over the axis, its margins clamped to the ends), the tray, or none. */
  #placeAt(x: number, y: number): string | null {
    const root = this.shadowRoot;
    const snap = this.#snap;
    const axis = root?.querySelector('.axis')?.getBoundingClientRect();
    const band = root?.querySelector('.band')?.getBoundingClientRect();
    if (snap === null || axis === undefined || band === undefined || band.width === 0) return null;
    if (y >= axis.top && y <= axis.bottom && x >= axis.left && x <= axis.right) {
      const rtl = getComputedStyle(this).direction === 'rtl';
      const along = (rtl ? band.right - x : x - band.left) / band.width;
      return String(Math.round(Math.min(1, Math.max(0, along)) * (snap.count - 1)));
    }
    const tray = root?.querySelector('.tray')?.getBoundingClientRect();
    if (tray !== undefined && x >= tray.left && x <= tray.right && y >= tray.top && y <= tray.bottom)
      return TRAY;
    return null;
  }

  /** What the student hears as a marker or a card is picked, aimed, put or put back. */
  #message(moment: PickMoment, id: string, to: string): string {
    const axis = this.#axis;
    const snap = this.#snap;
    const place =
      to === TRAY || axis === null || snap === null
        ? this.t('ui.off')
        : this.#say(snapValue(axis, snap, Number(to))).text;
    const name = this.#nameOf(id);
    if (moment === 'put') return this.t(to === TRAY ? 'ui.announce.off' : 'ui.announce.put', { name, place });
    return this.t(`ui.announce.${moment}`, { name, place });
  }

  /** A marker's name ("Marker A") or a card's (its letter and its text). */
  #nameOf(id: string): string {
    if (this.#mode === 'marks') {
      const i = this.#marks.findIndex((mark) => mark.id === id);
      return this.t('ui.marker', { letter: LETTERS[i] ?? '' });
    }
    const i = this.#events.findIndex((event) => event.id === id);
    return `${LETTERS[i] ?? ''}, ${textOf(this.#events[i])}`;
  }

  // The view

  get #mode(): Mode {
    const mode = this.getAttribute('mode');
    return mode === 'marks' || mode === 'points' || mode === 'place' ? mode : 'fields';
  }

  /** The children that are answered, in slot order. */
  get #answered(): HTMLElement[] {
    switch (this.#mode) {
      case 'marks':
        return this.#marks;
      case 'points':
        return this.#points;
      case 'place':
        return this.#events;
      default:
        return this.#fields;
    }
  }

  get #axis(): Axis | null {
    const axis = axisOf(this.getAttribute('min'), this.getAttribute('max'), this.getAttribute('step'));
    return typeof axis === 'object' ? axis : null;
  }

  /** Where markers and cards stand: every `snap` (the step without one). */
  get #snap(): Snap | null {
    const axis = this.#axis;
    if (axis === null) return null;
    const snap = snapOf(axis, this.getAttribute('snap'));
    const step = snap === 'snap' ? snapOf(axis, null) : snap;
    return step === 'snap' ? null : step;
  }

  /** Snap places in a step: what Page Up and Page Down move. */
  get #perStep(): number {
    const axis = this.#axis;
    const snap = this.#snap;
    if (axis === null || snap === null) return 1;
    return stepsTo({ n: 0, d: 1 }, snap.by, axis.step) ?? 1;
  }

  /** The snap place of marker or card `id`, or null when it is off the axis. */
  #indexOf(id: string): number | null {
    return this.#snapIndexOf(this.picked.get(id) ?? NONE);
  }

  #snapIndexOf(answer: string): number | null {
    const axis = this.#axis;
    const snap = this.#snap;
    return axis === null || snap === null ? null : snapOfAnswer(axis, snap, answer);
  }

  /** With `labels-at`, the ticks that carry a label; null without it. */
  #labelledTicks(axis: Axis): Set<number> | null {
    const list = (this.getAttribute('labels-at') ?? '').split(/\s+/u).filter(Boolean);
    if (list.length === 0) return null;
    const ticks = new Set<number>();
    for (const text of list) {
      const value = parseValue(text);
      const k = value === null ? null : stepsTo(axis.min, axis.step, value);
      if (k !== null && k >= 0 && k < axis.ticks) ticks.add(k);
    }
    return ticks;
  }

  /** Whether labels draw fractions, one over the other: a number line whose step is a fraction. */
  get #fractions(): boolean {
    return this.#kind === 'number' && (this.getAttribute('step') ?? '').includes('/');
  }

  /** The content's language, on text of the content inside the UI's; none where the view has none. */
  get #contentLang(): string | typeof nothing {
    return this.contentLang || nothing;
  }

  get #kind(): 'number' | 'year' {
    return this.getAttribute('kind') === 'year' ? 'year' : 'number';
  }

  get #labelEvery(): number {
    const n = this.numberAttribute('labels') ?? 1;
    return Number.isInteger(n) && n >= 1 ? n : 1;
  }

  get #fields(): HTMLElement[] {
    return this.childElements('astl-timeline-slot');
  }

  get #events(): HTMLElement[] {
    return this.childElements('astl-timeline-event');
  }

  get #marks(): HTMLElement[] {
    return this.childElements('astl-timeline-mark');
  }

  get #points(): HTMLElement[] {
    return this.childElements('astl-timeline-point');
  }

  get #spans(): HTMLElement[] {
    return this.childElements('astl-timeline-span');
  }

  /**
   * A value as its label says it. Years: before year 1 as before the common era, the others as of it where the axis
   * reaches back past year 1, year 0 (the turn of the eras) unlabelled. Numbers: in the content language's notation;
   * where the step is a fraction, a whole number and a fraction in lowest terms.
   */
  #say(value: Fraction): Said {
    const plain = (text: string): Said => ({ whole: text, fraction: null, text });
    if (this.#kind === 'year') {
      if (value.n === 0) return plain('');
      const year = Math.abs(value.n / value.d);
      if (value.n < 0) return plain(this.t('ui.before', { year }));
      const min = parseValue(this.getAttribute('min'));
      return plain(min !== null && min.n < 0 ? this.t('ui.after', { year }) : String(year));
    }
    const lang = this.contentLang || this.uiLanguage.lang;
    const format = (n: number) => new Intl.NumberFormat(lang, { maximumFractionDigits: 6 }).format(n);
    const fractions = this.#fractions || (this.getAttribute('snap') ?? '').includes('/');
    if (!fractions || value.d === 1) return plain(format(value.n / value.d));
    const sign = value.n < 0 ? '-' : '';
    const whole = Math.floor(Math.abs(value.n) / value.d);
    const top = String(Math.abs(value.n) % value.d);
    const bottom = String(value.d);
    return {
      whole: `${sign}${whole === 0 ? '' : format(whole)}`,
      fraction: [top, bottom],
      text: `${sign}${whole === 0 ? '' : `${format(whole)} `}${top}/${bottom}`,
    };
  }

  /**
   * A right answer as the axis says it: a decimal from a marker's, a card's or a letter's key (in any notation), shown
   * at the axis' snap place or tick it stands on; else as given.
   */
  #spellAnswer(answer: string): string {
    const axis = this.#axis;
    const snap = this.#snap;
    const number = Number(answer.trim().replace(',', '.'));
    if (axis === null || snap === null || answer.trim() === '' || !Number.isFinite(number)) return answer;
    const k = snapOfAnswer(axis, snap, String(number));
    if (k !== null) return this.#say(snapValue(axis, snap, k)).text;
    const tick = snapOfAnswer(axis, { by: axis.step, count: axis.ticks }, String(number));
    return tick === null ? answer : this.#say(tickValue(axis, tick)).text;
  }

  #axisName(axis: Axis): string {
    return this.t('ui.axis', { from: this.#say(axis.min).text, to: this.#say(axis.max).text });
  }

  /** An answer's verdict: its own once checked; an empty one "no answer" once others are marked. */
  #verdict(id: string): SlotVerdict | 'empty' | null {
    const marked = Object.keys(this.feedback?.slots ?? {}).length > 0;
    if (!this.picked.has(id)) return marked ? 'empty' : null;
    return this.slotVerdict(id);
  }

  /**
   * Handed in, whether the answer is not the right one: a field that holds another event (or none); a marker, a letter
   * or a card that is not marked right (their right answers are numbers, written in another notation).
   */
  #wrong(id: string): boolean {
    const correct = this.solution?.[id];
    if (correct === undefined) return false;
    if (this.#mode === 'fields') return correct !== (this.picked.get(id) ?? NONE);
    return this.slotVerdict(id) !== 'correct';
  }
}

export const timelineElement: ElementRegistration = {
  manifest: timelineManifest,
  element: TimelineElement,
  messages: timelineUiMessages,
};
