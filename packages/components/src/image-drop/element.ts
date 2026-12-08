import type { Answers, ComponentManifest, MessageCatalog, Units } from '@astl/core';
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
import { centreOf, type Point, readRegion } from '../picture.js';
import { aspectOf, percent, pictureStyles, renderPicture, renderSlide, styles } from '../picture-view.js';
import { imageDropManifest } from './manifest.js';
import { imageDropUiMessages } from './ui-messages.js';

/** Where a label is when no zone holds it, as a destination: back in the tray. */
const TRAY = '';

/** A touch held this long (ms) without moving starts a drag; a touch that moves sooner scrolls, a short one taps. */
const LONG_PRESS = 250;

/** The badges of a field on the picture (its zone's number and its verdict), rem: centred on its top edge. */
const BADGE_REM = 1.25;

/**
 * The box each field keeps on the picture, px: as wide and as tall as the widest and the tallest label make a field,
 * with the badges' room above it, and the room left between two fields.
 */
interface Room {
  readonly width: number;
  readonly height: number;
  readonly gap: number;
}

/**
 * Whether fields of `room` fit on a `width` x `height` px picture, each centred on its zone's centre (`points`, percent
 * of the picture) and kept inside the picture, as `.slide` places them: the picture holds one, and no two come closer
 * than the gap. Every field keeps the same box, the widest a label makes, so a smaller field sits inside its box and
 * nothing a student does can make two meet.
 */
function fieldsFit(width: number, height: number, points: readonly Point[], room: Room): boolean {
  const { width: w, height: h, gap } = room;
  if (w > width || h > height) return false;
  const place = (centre: number, size: number, extent: number) =>
    Math.min(Math.max(centre - size / 2, 0), extent - size);
  const boxes = points.map(
    ([x, y]) => [place((x * width) / 100, w, width), place((y * height) / 100, h, height)] as const,
  );
  return boxes.every(([x, y], i) =>
    boxes.slice(i + 1).every(([x2, y2]) => Math.abs(x - x2) >= w + gap || Math.abs(y - y2) >= h + gap),
  );
}

/** Marks the picked label next to its other cues (lift, fill, `aria-pressed`): four arrows, "this label moves". */
const MOVE_ICON = svg`<path d="M10 2.5v15M2.5 10h15M10 2.5 7.5 5M10 2.5 12.5 5M10 17.5 7.5 15M10 17.5 12.5 15M2.5 10 5 7.5M2.5 10 5 12.5M17.5 10 15 7.5M17.5 10 15 12.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>`;

/** What a label says: its text, each picture by its alt text, as a screen reader reads it. */
const textOf = (el: Element | undefined): string => {
  const copy = el?.cloneNode(true) as Element | undefined;
  for (const img of copy?.querySelectorAll('img') ?? []) img.replaceWith(` ${img.alt} `);
  return (copy?.textContent ?? '').replace(/\s+/g, ' ').trim();
};

/**
 * `<astl-image-drop>`: a tray of labels and a picture with numbered zones, each zone a native button at its centre.
 * Labels are native toggle buttons (`aria-pressed` while picked). Ways to put a label on a zone, all announced:
 * - a label, then a zone: Space or Enter on the label, then the arrow keys to a zone and Enter (or Tab to the zone and
 *   Enter); a tap on the label, then on the zone; or a drag onto the zone (with touch, after a long press);
 * - a zone, then a label: Enter on an empty zone makes it wait, the arrow keys choose a label and Enter puts it there.
 * A press on a filled zone sends its label back to the tray; a label put on a filled zone sends the old one back; a
 * placed label can be dragged on to another zone or back. Slots: one per zone, answered with the label's id. Zone
 * frames take palette colours by position; the light-DOM labels are slotted manually and never moved or changed.
 */
export class ImageDropElement extends AstlElement {
  static override manifest: ComponentManifest = imageDropManifest;
  static override messages: readonly MessageCatalog[] = imageDropUiMessages;
  static override shadowRootOptions: ShadowRootInit = {
    ...LitElement.shadowRootOptions,
    slotAssignment: 'manual',
  };

  static override properties: PropertyDeclarations = {
    placed: { state: true },
    loaded: { state: true },
    compact: { state: true },
  };

  // Notes on the rules are JS comments between css parts: inside a css literal they would ship to every student.
  static override styles: CSSResultGroup = [
    // The tray, the picture and the group verdict line in a column whose gaps space them.
    css`
      fieldset {
        display: flex;
        flex-direction: column;
        gap: var(--astl-space-3);
      }
      .group-verdict {
        margin-block: 0;
      }
      .tray {
        display: flex;
        flex-direction: column;
        gap: var(--astl-space-2);
        padding: var(--astl-space-3);
        border: var(--astl-outline-width) solid var(--astl-line);
        border-radius: var(--astl-radius-l);
        background: var(--astl-canvas);
        touch-action: manipulation;
      }
      .tray-label {
        font-size: var(--astl-size-ui);
        font-weight: 600;
      }
      .note {
        margin: 0;
        color: var(--astl-ink-muted);
        font-size: var(--astl-size-small);
      }
      .labels {
        display: flex;
        flex-wrap: wrap;
        gap: var(--astl-space-2);
      }
    `,
    // A chip (a label, or a zone's button) carries the border and the ring; its button is the target. Touches scroll
    // and zoom as usual on a chip (a long press drags, see LONG_PRESS).
    css`
      .chip {
        position: relative;
        display: inline-flex;
        align-items: center;
        max-inline-size: 100%;
        border: var(--astl-outline-width) solid var(--astl-outline);
        border-radius: var(--astl-radius-m);
        background: var(--astl-surface-raised);
        color: var(--astl-ink);
        transition:
          translate var(--astl-duration-fast),
          box-shadow var(--astl-duration-fast);
      }
      .chip:has(button:hover:not(:disabled)) {
        background: var(--astl-accent-soft);
      }
      .chip button {
        box-sizing: border-box;
        display: flex;
        align-items: center;
        gap: var(--astl-space-2);
        max-inline-size: 100%;
        min-inline-size: var(--astl-target-min);
        min-block-size: var(--astl-target-min);
        margin: 0;
        padding-block: var(--astl-space-1);
        padding-inline: var(--astl-space-2);
        border: 0;
        border-radius: inherit;
        background: transparent;
        color: inherit;
        font: inherit;
        line-height: 1.3;
        text-align: start;
        overflow-wrap: anywhere;
        cursor: grab;
        touch-action: manipulation;
        user-select: none;
        -webkit-user-select: none;
        -webkit-touch-callout: none;
      }
      .chip button:disabled {
        cursor: default;
      }
      .chip:not([data-verdict]):has(button:disabled) {
        border-color: var(--astl-line);
      }
      .move {
        flex: none;
        inline-size: 1.1em;
        block-size: 1.1em;
        color: var(--astl-selected);
      }
    `,
    // Picked (a label, or a zone waiting for one): lifted with a solid shadow edge and the theme's selection fill; in
    // hc also bold text (selected-* tokens). Never by colour alone, never like a verdict border. Where Enter or a drop
    // would put it: a doubled edge, which forced colours keep. A dragged chip takes no pointer events, so what is
    // under it counts.
    css`
      .chip[data-picked] {
        border-color: var(--astl-selected);
        background: var(--astl-selected-soft);
        box-shadow: 0 var(--astl-space-1) 0 0 var(--astl-selected);
        translate: 0 calc(-1 * var(--astl-space-1));
        font-weight: var(--astl-selected-weight);
      }
      [data-target],
      [data-over] {
        border-color: var(--astl-accent);
        outline: var(--astl-outline-width) solid var(--astl-accent);
        outline-offset: calc(-2 * var(--astl-outline-width));
      }
      .chip[data-target],
      .tray[data-target],
      .tray[data-over] {
        background: var(--astl-accent-soft);
      }
      .chip[data-dragging] {
        z-index: 200;
        box-shadow: 0 var(--astl-space-1) 0 0 var(--astl-outline);
        transition: none;
        pointer-events: none;
      }
      .chip[data-dragging] button {
        cursor: grabbing;
      }
      fieldset[data-picking] :is(.frame, .tray) {
        cursor: pointer;
      }
      @media (prefers-reduced-motion: reduce) {
        .chip {
          transition: none;
        }
      }
    `,
    // A zone: its frame on the picture in its palette colour, with a halo of the surface colour on both sides so it
    // shows on light and dark pictures in every theme, and no fill (a dark theme's fill would muddy the picture); its
    // button over its centre, kept inside the picture, with the zone's number and the label it holds. A frame holding
    // a label leaves the place to the label's chip, in forced colours too (two edges would read as the double border
    // of a partial verdict). Compact (fields that do not fit on the picture, see #small): the frame shows the zone's
    // number, and the buttons stand in a numbered list under the picture, as the fields of astl-image-label do; there
    // an empty zone is as wide as an empty drop in running text past its number (5em), so it reads as a place to
    // fill, not as a bare number.
    css`
      .frame {
        box-sizing: border-box;
        display: grid;
        place-items: center;
        border: calc(2 * var(--astl-outline-width)) solid var(--astl-group);
        border-radius: var(--astl-radius-s);
        box-shadow:
          0 0 0 var(--astl-outline-width) var(--astl-surface),
          inset 0 0 0 var(--astl-outline-width) var(--astl-surface);
        touch-action: manipulation;
      }
      .frame[data-held] {
        border-style: none;
        box-shadow: none;
      }
      .zones {
        display: flex;
        flex-direction: column;
        gap: var(--astl-space-2);
        margin: 0;
        padding: 0;
        list-style: none;
      }
      .zones .spot {
        align-items: flex-start;
      }
      .zones .zone {
        min-inline-size: min(100%, calc(1.5rem + 5em + 2 * var(--astl-space-2)));
      }
      .zones .zone > button {
        flex: 1;
      }
      .slide .astl-solution {
        padding-inline: var(--astl-space-1);
        border-radius: var(--astl-radius-s);
        background: var(--astl-surface);
      }
      .frame[data-target],
      .frame[data-over] {
        background: color-mix(in srgb, var(--astl-accent-soft) 60%, transparent);
      }
      .frame > .number {
        box-shadow: 0 0 0 var(--astl-outline-width) var(--astl-surface);
      }
      .spot {
        z-index: 100;
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: var(--astl-space-1);
      }
      .zone {
        border: calc(2 * var(--astl-outline-width)) solid var(--astl-group);
        background: var(--astl-surface);
      }
      .number {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        flex: none;
        min-inline-size: 1.5rem;
        block-size: 1.5rem;
        border-radius: 999px;
        background: var(--astl-group);
        color: var(--astl-surface);
        font-weight: 700;
        forced-color-adjust: none;
      }
      .zone > .astl-verdict {
        padding-inline-end: var(--astl-space-2);
      }

      @media (forced-colors: active) {
        .frame {
          border-color: CanvasText;
          background: none;
        }
        .number {
          background: Canvas;
          color: CanvasText;
          outline: var(--astl-outline-width) solid CanvasText;
        }
      }
    `,
    // A field on the picture is as wide as its label: once it holds one, its zone's number and its verdict are badges
    // centred on its top edge (the number at the start, the verdict at the end), so neither a put nor a check widens
    // it; it is at least as wide as the two badges side by side, in the list too (where a zone is wider anyway), so
    // the box measured in either layout is the same. The field keeps room above it for them, inside the picture. A
    // badge has a halo of the surface colour, as the frames do; the verdict's is filled in its colour and also tells
    // by its icon (and the field by its edge).
    css`
      .spot {
        --badge: ${BADGE_REM}rem;
      }
      .chip.zone > button {
        min-inline-size: max(var(--astl-target-min), calc(2 * var(--badge) + 3 * var(--astl-space-1)));
      }
      .slide .spot {
        padding-block-start: calc(var(--badge) / 2 - var(--astl-outline-width));
      }
      .slide .zone[data-held] > button > .number,
      .slide .zone > .astl-verdict {
        position: absolute;
        inset-block-start: calc(-0.5 * var(--badge) - var(--astl-outline-width));
        box-sizing: border-box;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        min-inline-size: var(--badge);
        block-size: var(--badge);
        border-radius: 999px;
        box-shadow: 0 0 0 var(--astl-outline-width) var(--astl-surface);
        font-size: var(--astl-size-small);
        line-height: 1;
      }
      .slide .zone[data-held] > button > .number {
        inset-inline-start: var(--astl-space-1);
      }
      .slide .zone > .astl-verdict {
        inset-inline-end: var(--astl-space-1);
        padding: 0;
        background: var(--astl-verdict-color);
        color: var(--astl-surface);
      }
      .slide .zone > .astl-verdict > .astl-verdict-icon {
        inline-size: 0.875rem;
        block-size: 0.875rem;
      }
      @media (forced-colors: active) {
        .slide .zone > .astl-verdict {
          background: Canvas;
          color: CanvasText;
          outline: var(--astl-outline-width) solid CanvasText;
        }
      }
    `,
    // Palette slots of the zones, through an attribute: a strict Content Security Policy blocks inline styles.
    unsafeCSS(
      Array.from(
        { length: 8 },
        (_, i) =>
          `[data-palette='${i + 1}']{--astl-group:var(--astl-palette-${i + 1});--astl-group-soft:var(--astl-palette-${i + 1}-soft)}`,
      ).join(''),
    ),
    pictureStyles,
    blockStyles,
  ];

  /** Zone id to the id of the label on it. */
  declare protected placed: ReadonlyMap<string, string>;
  /** The fields do not fit on the picture: they stand in a list under it (see #small). */
  declare protected compact: boolean;
  /** The box each field keeps on the picture, from the labels as last laid out; null before they are. */
  #room: Room | null = null;
  #observer: ResizeObserver | null = null;
  /** The frame a new fit renders in. */
  #fitFrame = 0;
  /** The loaded picture's width over its height; null until it loads. */
  declare protected loaded: number | null;
  /** What to focus after the next render: a label that took a moved one's place in the tray, or a zone. */
  #focusAfter: string | null = null;
  /** The label a put sent back to the tray, for its announcement. */
  #swapped: string | null = null;
  readonly #pick: PickAndPlace<string> = new PickAndPlace<string>(this, {
    // A label goes back to the tray or onto a zone; a waiting zone takes one of the labels.
    destinations: (item) =>
      this.#isZone(item)
        ? [item, ...this.labels.map((label) => label.id)]
        : [TRAY, ...this.zones.map((zone) => zone.id)],
    current: (item) => (this.#isZone(item) ? item : (this.#zoneOf(item) ?? TRAY)),
    at: (x, y) => this.#zoneAt(x, y),
    commit: (item, to) => (this.#isZone(item) ? this.#place(to, item, false) : this.#place(item, to, true)),
    say: (moment, item, to) => this.#message(moment, item, to),
    wrap: true,
    box: '.chip',
    hold: LONG_PRESS,
  });

  constructor() {
    super();
    this.placed = new Map();
    this.loaded = null;
    this.compact = false;
  }

  override connectedCallback(): void {
    super.connectedCallback();
    // A new width (or a first one: an element rendered on a hidden page has none), or a label of a new size (a new
    // font size, a picture in it loaded), may let the fields fit on the picture or no longer. Measured here, once the
    // layout is done; the other layout renders a frame later. Rendered inside the delivery (Lit renders in its
    // microtask, still in it), it changed the element's height and so the size of what holds it, which other
    // observers follow (a player its host's width): theirs were skipped and reported as a ResizeObserver loop on every
    // page turned to. A page turned to fades in from transparent, so its first frame's layout does not show.
    this.#observer ??= new ResizeObserver(() => {
      this.#room = this.#measureRoom() ?? this.#room;
      cancelAnimationFrame(this.#fitFrame);
      this.#fitFrame = requestAnimationFrame(() => {
        if (this.#small() !== this.compact) this.requestUpdate();
      });
    });
    this.#observer.observe(this);
    for (const label of this.childElements('astl-image-drop-label')) this.#observer.observe(label);
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    cancelAnimationFrame(this.#fitFrame);
    this.#observer?.disconnect();
  }

  protected override willUpdate(): void {
    const compact = this.#small();
    if (compact === this.compact) return;
    // The zone buttons move between the picture and the list: the one with the focus keeps it.
    const focused = (this.renderRoot as ShadowRoot).activeElement;
    if (focused instanceof HTMLElement)
      this.#focusAfter ??= focused.dataset.zone ?? focused.dataset.label ?? null;
    this.compact = compact;
  }

  /**
   * Whether the fields do not fit on the picture (see `fieldsFit`), each in the box the widest label makes: then they
   * stand in a list under it. Decided before rendering, from the element's width (the picture's), the zones in
   * percent and the box last measured, so nothing a student does changes it, and it never flips after a paint (a flip
   * would replace the buttons under the keyboard).
   */
  #small(): boolean {
    // With the solution every zone may carry a line: they stand in the list, where each fits beside its zone.
    if (this.solution !== null) return true;
    const width = this.clientWidth;
    const room = this.#room;
    if (width === 0 || room === null) return this.compact;
    const points = this.zones.map((zone) => centreOf(readRegion((name) => zone.getAttribute(name))));
    return !fieldsFit(width, width / aspectOf(this, this.loaded), points, room);
  }

  /**
   * The box each field keeps on the picture, from the labels as laid out now: each is as wide as its words wherever
   * it is (in the tray, on a zone or in the list), so the widest and the tallest label give the box, with a field's
   * padding, edges and least size, and the badges' room above it (half a badge, less half the edge it is centred
   * on). Null while the labels are not laid out (a hidden page, or a source copy in a player, which never renders).
   * In the element's own pixels: a page zoom would be in a rectangle measured on screen.
   */
  #measureRoom(): Room | null {
    const chip = this.shadowRoot?.querySelector<HTMLElement>('.zone');
    const button = chip?.querySelector('button');
    const spot = chip?.parentElement;
    if (!chip || !button || !spot) return null;
    let width = 0;
    let height = 0;
    for (const label of this.childElements('astl-image-drop-label')) {
      if (label.offsetWidth === 0) return null;
      width = Math.max(width, label.offsetWidth);
      height = Math.max(height, label.offsetHeight);
    }
    const px = (value: string) => Number.parseFloat(value) || 0;
    const field = getComputedStyle(button);
    const edges = getComputedStyle(chip);
    const rem = px(getComputedStyle(document.documentElement).fontSize) || 16;
    const top = px(edges.borderBlockStartWidth);
    return {
      width:
        Math.max(px(field.minInlineSize), width + px(field.paddingInlineStart) + px(field.paddingInlineEnd)) +
        px(edges.borderInlineStartWidth) +
        px(edges.borderInlineEndWidth),
      height:
        Math.max(px(field.minBlockSize), height + px(field.paddingBlockStart) + px(field.paddingBlockEnd)) +
        top +
        px(edges.borderBlockEndWidth) +
        (BADGE_REM * rem) / 2 -
        top / 2,
      gap: px(getComputedStyle(spot).rowGap),
    };
  }

  get zones(): readonly HTMLElement[] {
    return this.childElements('astl-image-drop-zone');
  }

  /** The labels in rendered order: view order, or shuffled per attempt with a seed. */
  get labels(): readonly HTMLElement[] {
    return this.shuffled(this.childElements('astl-image-drop-label'));
  }

  get slotIds(): readonly string[] {
    return this.id === '' ? [] : this.zones.map((zone) => zone.id);
  }

  getAnswers(): Answers {
    return this.id === '' ? {} : Object.fromEntries(this.placed);
  }

  /** '' empties a zone; a label sits on one zone, so a later zone takes it from an earlier one. */
  setAnswers(answers: Answers): void {
    const zones = new Set(this.zones.map((zone) => zone.id));
    const labels = new Set(this.labels.map((label) => label.id));
    const next = new Map(this.placed);
    for (const [zone, label] of Object.entries(answers)) {
      if (!zones.has(zone)) continue;
      next.delete(zone);
      // An unknown label cannot be shown: the zone stays empty, as the player sends it.
      if (!labels.has(label)) continue;
      for (const [other, held] of next) if (held === label) next.delete(other);
      next.set(zone, label);
    }
    this.placed = next;
    this.#pick.reset();
  }

  units(): Units {
    return { answered: this.placed.size, total: this.zones.length };
  }

  protected override render(): TemplateResult {
    const ui = this.uiLanguage;
    const pick = this.#pick;
    const tray = this.labels.filter((label) => this.#zoneOf(label.id) === null);
    const aspect = aspectOf(this, this.loaded);
    const zones = this.zones;
    // Where Enter would put the picked label (a zone waiting for a label targets labels instead).
    const waiting = pick.picked !== null && this.#isZone(pick.picked);
    const tapped = (zone: string) => pick.picked !== null && !waiting && pick.target === zone;
    return html`<fieldset part="image-drop" ?data-picking=${pick.picked !== null} @click=${this.#onAreaClick}>
      <legend part="prompt">
        <slot data-tag="astl-prompt"></slot>
        <span class="hint" lang=${ui.lang}><bdi>${this.t('ui.hint')}</bdi></span>
      </legend>
      <span class="astl-vh" id="instructions" lang=${ui.lang} dir=${ui.dir}>${this.t('ui.instructions')}</span>
      <div
        class="tray"
        part="tray"
        role="group"
        aria-labelledby="tray"
        data-zone=${TRAY}
        ?data-target=${tapped(TRAY)}
        ?data-over=${pick.dragging !== null && pick.over === TRAY}
      >
        <span class="tray-label" id="tray" lang=${ui.lang} dir=${ui.dir}>${this.t('ui.tray')}</span>
        ${
          tray.length === 0
            ? html`<p class="note"><span lang=${ui.lang} dir=${ui.dir}>${this.t('ui.allPlaced')}</span></p>`
            : html`<div class="labels">
                ${repeat(
                  tray,
                  (label) => label.id,
                  (label) => this.#renderLabel(label.id),
                )}
              </div>`
        }
      </div>
      ${renderPicture(
        this,
        aspect,
        (loaded) => {
          this.loaded = loaded;
        },
        [
          ...zones.map((zone, i) => this.#renderFrame(zone, i, tapped(zone.id))),
          ...(this.compact ? [] : zones.map((zone, i) => this.#renderZone(zone, i, tapped(zone.id)))),
        ],
        { role: 'group', label: this.getAttribute('alt') ?? '' },
      )}
      ${
        this.compact
          ? html`<ol class="zones" part="zones">
              ${zones.map((zone, i) => html`<li>${this.#renderSpot(zone, i, tapped(zone.id))}</li>`)}
            </ol>`
          : nothing
      }
      ${this.renderGroupVerdict()}
    </fieldset>`;
  }

  #renderLabel(id: string): TemplateResult {
    const pick = this.#pick;
    const waiting = pick.picked !== null && this.#isZone(pick.picked);
    return html`<span
      class="chip astl-ring"
      part="label"
      data-label=${id}
      ?data-picked=${pick.picked === id}
      ?data-target=${waiting && pick.target === id}
      ?data-dragging=${pick.dragging === id}
    >
      <button
        type="button"
        data-label=${id}
        aria-pressed=${pick.picked === id ? 'true' : 'false'}
        aria-describedby=${this.disabled ? nothing : 'instructions'}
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
        }<slot data-label=${id}></slot>
      </button>
    </span>`;
  }

  #renderFrame(zone: HTMLElement, i: number, target: boolean): TemplateResult {
    const region = readRegion((name) => zone.getAttribute(name));
    const pick = this.#pick;
    return html`<div
      class="frame box"
      part="zone"
      data-zone=${zone.id}
      data-palette=${(i % 8) + 1}
      ?data-target=${target}
      ?data-over=${pick.dragging !== null && pick.over === zone.id}
      ?data-held=${!this.compact && this.placed.has(zone.id)}
      ${styles(percent({ x: region.x, y: region.y, w: region.width, h: region.height }))}
    >${this.compact ? html`<span class="number" aria-hidden="true">${i + 1}</span>` : nothing}</div>`;
  }

  /** A zone's button over its centre on the picture, kept inside the picture. */
  #renderZone(zone: HTMLElement, i: number, target: boolean): TemplateResult {
    const [x, y] = centreOf(readRegion((name) => zone.getAttribute(name)));
    return renderSlide(x, y, this.#renderSpot(zone, i, target));
  }

  /** A zone's button (its number and the label it holds) and its solution line. */
  #renderSpot(zone: HTMLElement, i: number, target: boolean): TemplateResult {
    const ui = this.uiLanguage;
    const pick = this.#pick;
    const id = zone.id;
    const label = this.placed.get(id);
    // Where zones are marked one by one, an empty one shows "no answer" (dotted), as in every type.
    const marked = Object.keys(this.feedback?.slots ?? {}).length > 0;
    const verdict = label === undefined ? (marked ? 'empty' : null) : this.slotVerdict(id);
    const correct = this.solution?.[id];
    // One clear indicator: a zone with its right label needs no solution mark.
    const mark = correct !== undefined && correct !== label ? this.#label(correct) : undefined;
    const describedBy = [
      this.disabled ? '' : 'instructions',
      verdict === null ? '' : `verdict-${i}`,
      mark === undefined ? '' : `solution-${i}`,
    ]
      .filter((ref) => ref !== '')
      .join(' ');
    const content = this.contentLang;
    // A zone waiting for a label may target the label this one holds.
    const holdsTarget =
      label !== undefined && pick.picked !== null && this.#isZone(pick.picked) && pick.target === label;
    return html`<div class="spot" data-zone=${id} data-palette=${(i % 8) + 1}>
      <span
        class="chip zone astl-box astl-ring"
        data-zone=${id}
        ?data-held=${label !== undefined}
        data-verdict=${ifDefined(verdict ?? undefined)}
        ?data-picked=${pick.picked === id}
        ?data-target=${target || holdsTarget || (pick.dragging !== null && pick.over === id)}
        ?data-dragging=${label !== undefined && pick.dragging === label}
      >
        <button
          type="button"
          part="drop"
          data-zone=${id}
          aria-pressed=${pick.picked === id ? 'true' : 'false'}
          aria-label=${this.#holds(zone, i)}
          aria-describedby=${describedBy === '' ? nothing : describedBy}
          ?disabled=${this.disabled}
          @click=${(event: MouseEvent) => this.#activate(id, event)}
          @keydown=${(event: KeyboardEvent) => pick.keydown(event, id)}
          @pointerdown=${(event: PointerEvent) => label !== undefined && pick.pointerdown(event, label)}
          @touchmove=${pick.touchmove}
        >
          <span class="number" aria-hidden="true">${i + 1}</span>
          ${label === undefined ? nothing : html`<slot data-label=${label}></slot>`}
        </button>
        ${this.renderVerdict(verdict, { hiddenWord: true, id: `verdict-${i}` })}
      </span>
      ${
        mark === undefined
          ? nothing
          : // A UI sentence around a content text: it reads in the UI's direction, the label keeps its language.
            html`<p class="astl-solution" part="solution" id="solution-${i}" data-label=${mark.id} lang=${ui.lang} dir=${ui.dir}>
              ${verdictIcon('correct')}<span class="astl-solution-label">${this.t('ui.solution')}</span>
              <bdi lang=${ifDefined(content === '' ? undefined : content)}>${textOf(mark)}</bdi>
            </p>`
      }
    </div>`;
  }

  protected override updated(): void {
    // The labels laid out for the first time (the first render, or the first on a page shown): the box each field
    // keeps, and where the fields stand, in one more update before the browser paints.
    if (this.#room === null) {
      this.#room = this.#measureRoom();
      if (this.#small() !== this.compact) this.requestUpdate();
    }
    const focus = this.#focusAfter;
    if (focus === null) return;
    this.#focusAfter = null;
    const selector = this.#isZone(focus)
      ? `button[data-zone="${CSS.escape(focus)}"]`
      : `button[data-label="${CSS.escape(focus)}"]`;
    this.renderRoot.querySelector<HTMLElement>(selector)?.focus();
  }

  /** A caller awaiting the update also awaits the one a first measurement asks for, which may move the fields. */
  protected override async getUpdateComplete(): Promise<boolean> {
    const done = await super.getUpdateComplete();
    return this.isUpdatePending ? this.getUpdateComplete() : done;
  }

  // Moving labels

  #isZone(id: string): boolean {
    return this.zones.some((zone) => zone.id === id);
  }

  /** The zone a label is on, or null in the tray. */
  #zoneOf(label: string): string | null {
    for (const [zone, held] of this.placed) if (held === label) return zone;
    return null;
  }

  #label(id: string): HTMLElement | undefined {
    return this.labels.find((label) => label.id === id);
  }

  /** A zone's name: its number, and its label when it has one. */
  #zoneName(zone: HTMLElement | undefined, i = this.zones.indexOf(zone as HTMLElement)): string {
    const name = zone?.getAttribute('label')?.trim() ?? '';
    return name === '' ? this.t('ui.zone', { n: i + 1 }) : this.t('ui.zoneNamed', { n: i + 1, name });
  }

  /**
   * A zone's button name: its number and what it holds (as the button shows them, so speech input can say what it
   * sees), then its label.
   */
  #holds(zone: HTMLElement | undefined, i = this.zones.indexOf(zone as HTMLElement)): string {
    const name = zone?.getAttribute('label')?.trim() ?? '';
    const held = this.placed.get(zone?.id ?? '');
    const n = i + 1;
    if (held === undefined) return this.t(name === '' ? 'ui.zoneEmpty' : 'ui.zoneEmptyNamed', { n, name });
    const label = textOf(this.#label(held));
    return this.t(name === '' ? 'ui.zoneHolds' : 'ui.zoneHoldsNamed', { n, label, name });
  }

  /** A press on a zone's button: put the picked label here; else send its label back, or wait for one. */
  #activate(zone: string, event: MouseEvent): void {
    const pick = this.#pick;
    if (!pick.tap(event) || this.disabled) return;
    const picked = pick.picked;
    const held = this.placed.get(zone);
    if (picked !== null && !this.#isZone(picked)) pick.put(zone);
    else if (picked === null && held !== undefined) {
      const next = new Map(this.placed);
      next.delete(zone);
      this.placed = next;
      this.emitChange({ [zone]: '' });
      this.announce(this.t('ui.announce.back', { label: textOf(this.#label(held)) }));
    } else pick.click(event, zone);
  }

  /**
   * Puts `label` on `zone` (or back in the tray), off the zone it was on; a label already there goes back to the tray.
   * `follow`: a label put from the tray hands the focus to the label that takes its place there (else to the zone).
   */
  #place(label: string, zone: string, follow: boolean): void {
    const from = this.#zoneOf(label);
    const tray = this.labels.filter((l) => this.#zoneOf(l.id) === null).map((l) => l.id);
    const focused = (this.renderRoot as ShadowRoot).activeElement !== null;
    const next = new Map(this.placed);
    const changes: Record<string, string> = {};
    if (from !== null) {
      next.delete(from);
      changes[from] = '';
    }
    const old = zone === TRAY ? undefined : next.get(zone);
    this.#swapped = old !== undefined && old !== label ? old : null;
    if (zone !== TRAY) {
      next.set(zone, label);
      changes[zone] = label;
    }
    this.placed = next;
    this.emitChange(changes);
    if (focused && follow && from === null && zone !== TRAY) {
      const at = tray.indexOf(label);
      this.#focusAfter = tray[at + 1] ?? tray[at - 1] ?? zone;
    }
  }

  /** The announcement of a moment: of a label, or of a zone waiting for one. */
  #message(moment: PickMoment, item: string, to: string): string {
    const zoneName = (id: string) => this.#zoneName(this.zones.find((zone) => zone.id === id));
    const labelText = (id: string) => textOf(this.#label(id));
    const holds = (zone: string) => this.#holds(this.zones.find((z) => z.id === zone));
    const put = (label: string, zone: string) => {
      const swapped = this.#swapped;
      return swapped === null
        ? this.t('ui.announce.put', {
            label: labelText(label),
            zone: zoneName(zone),
            placed: this.placed.size,
            total: this.zones.length,
          })
        : this.t('ui.announce.swap', {
            label: labelText(label),
            zone: zoneName(zone),
            old: labelText(swapped),
          });
    };
    if (this.#isZone(item)) {
      if (moment === 'pick') return this.t('ui.announce.wait', { zone: zoneName(item) });
      if (moment === 'cancel') return this.t('ui.announce.stayEmpty', { zone: zoneName(item) });
      if (moment === 'put') return put(to, item);
      if (to === item) return holds(item);
      const on = this.#zoneOf(to);
      return on === null
        ? this.t('ui.announce.label', { label: labelText(to) })
        : this.t('ui.announce.labelOn', { label: labelText(to), zone: zoneName(on) });
    }
    if (moment === 'pick') return this.t('ui.announce.pick', { label: labelText(item) });
    if (moment === 'cancel') return this.t('ui.announce.cancel', { label: labelText(item) });
    if (moment === 'target') return to === TRAY ? this.t('ui.announce.tray') : holds(to);
    return to === TRAY ? this.t('ui.announce.back', { label: labelText(item) }) : put(item, to);
  }

  /** Taps on a zone's frame or on the tray (not on a button) put the picked label there. */
  #onAreaClick(event: MouseEvent): void {
    const picked = this.#pick.picked;
    if (picked === null || this.#isZone(picked) || this.disabled) return;
    // Only what is inside the task: an element of the host page may carry `data-zone` too.
    const path = event.composedPath();
    const inside = path.slice(0, path.indexOf(event.currentTarget as EventTarget));
    if (inside.some((node) => node instanceof HTMLButtonElement || node instanceof HTMLAnchorElement)) return;
    const zone = inside.find(
      (node): node is HTMLElement => node instanceof HTMLElement && node.dataset.zone !== undefined,
    );
    if (zone !== undefined) this.#pick.put(zone.dataset.zone ?? TRAY);
  }

  /** The zone (or the tray) under a dragged label: hit testing, so the top one counts. */
  #zoneAt(x: number, y: number): string | null {
    for (const el of (this.renderRoot as ShadowRoot).elementsFromPoint(x, y)) {
      const zone = el instanceof HTMLElement ? el.closest<HTMLElement>('[data-zone]') : null;
      if (zone !== null && this.renderRoot.contains(zone)) return zone.dataset.zone ?? null;
    }
    return null;
  }
}

export const imageDropElement: ElementRegistration = {
  manifest: imageDropManifest,
  element: ImageDropElement,
  messages: imageDropUiMessages,
};
