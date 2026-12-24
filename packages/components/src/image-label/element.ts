import type { Answers, ComponentManifest, MessageCatalog, Units } from '@astl/core';
import { AstlElement, type ElementRegistration, verdictIcon } from '@astl/player';
import { styles } from '@astl/player/interaction';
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
import { aspectOf, percent, pictureStyles, renderPicture } from '../picture-view.js';
import { rems, WidthWatch } from '../width-watch.js';
import { imageLabelManifest } from './manifest.js';
import { inOrder, spread } from './outside.js';
import { imageLabelUiMessages } from './ui-messages.js';

/** Longest answer a field takes, as on a gap. */
const MAX_LENGTH = 500;

/** The sides of the picture, in the order of their fields. */
const SIDES = ['left', 'right'] as const;

/** A pin: its place in percent of the picture, and the side its field stands on with `place="outside"`. */
interface Pin {
  readonly id: string;
  readonly x: number;
  readonly y: number;
  readonly side: (typeof SIDES)[number];
}

/** How far a line starts from its field, in px: clear of the field's border, and of its focus ring's inside. */
const LINE_GAP = 4;

/**
 * `<astl-image-label>`: the picture with numbered pins, and a native text field per pin beside it (below it when the
 * element is narrow). With `place="outside"` the fields stand on both sides of the picture, each as near its pin's
 * height as the others let it (`spread`), a line between the two; when narrow, one numbered list under the picture, in
 * the same order. Focusing a field highlights its pin and its line; pressing a pin focuses its field. Pins and lines
 * are hidden from assistive technology, the pins for the pointer only: the fields carry the numbers and the state.
 * Locked, the fields are read only, so the answers stay readable and focusable. Slots: one per pin, its typed answer.
 */
export class ImageLabelElement extends AstlElement {
  static override manifest: ComponentManifest = imageLabelManifest;
  static override messages: readonly MessageCatalog[] = imageLabelUiMessages;
  static override shadowRootOptions: ShadowRootInit = {
    ...LitElement.shadowRootOptions,
    slotAssignment: 'manual',
  };

  static override properties: PropertyDeclarations = {
    values: { state: true },
    active: { state: true },
    loaded: { state: true },
    wide: { state: true },
  };

  // Notes on the rules are JS comments between css parts: inside a css literal they would ship to every student.
  static override styles: CSSResultGroup = [
    // The picture and the fields side by side where the element has the room (`data-wide` from 34rem, measured: see
    // `wide`), one under the other otherwise.
    css`
      .layout {
        display: grid;
        grid-template-columns: minmax(0, 1fr);
        gap: var(--astl-space-3);
        align-items: start;
      }
      fieldset[data-wide] .layout {
        grid-template-columns: minmax(0, 3fr) minmax(12rem, 2fr);
      }
      .group-verdict {
        margin-block: var(--astl-space-3) 0;
      }
    `,
    // A pin: its number in a round badge on the picture, kept inside it, with a halo of the surface colour so it shows
    // on light and dark pictures, smaller on a small picture (a pin is no target); a press focuses its field. Its
    // field's focus lifts it in the selection look (bigger, filled), never by colour alone.
    css`
      .pin {
        --size: 2rem;
        box-sizing: border-box;
        display: grid;
        place-items: center;
        inline-size: var(--size);
        block-size: var(--size);
        border: var(--astl-focus-width) solid var(--astl-outline);
        border-radius: 50%;
        background: var(--astl-surface);
        box-shadow: 0 0 0 var(--astl-outline-width) var(--astl-surface);
        color: var(--astl-ink);
        font-size: var(--astl-size-ui);
        font-weight: 700;
        cursor: pointer;
        touch-action: manipulation;
        transition: scale var(--astl-duration-fast);
      }
      .pin[data-active] {
        border-color: var(--astl-selected);
        background: var(--astl-selected);
        color: var(--astl-surface);
        scale: 1.25;
        z-index: 1;
        forced-color-adjust: none;
      }
      fieldset:not([data-wide]) .pin {
        --size: 1.5rem;
        border-width: var(--astl-outline-width);
        font-size: var(--astl-size-small);
      }
      @media (prefers-reduced-motion: reduce) {
        .pin {
          transition: none;
        }
      }
      @media (forced-colors: active) {
        .pin[data-active] {
          border-color: Highlight;
          background: Highlight;
          color: HighlightText;
        }
      }
    `,
    // A field per pin: its number, the field and its verdict icon on one line, the solution under it. The icon's
    // column is kept in every row, so all fields end on one line and none shrinks when the answers are checked.
    css`
      .answers {
        display: flex;
        flex-direction: column;
        gap: var(--astl-space-2);
        margin: 0;
        padding: 0;
        list-style: none;
      }
      .row {
        display: grid;
        grid-template-columns: auto minmax(0, 1fr) 1.1em;
        align-items: center;
        gap: var(--astl-space-2);
        min-block-size: var(--astl-target-min);
      }
      .number {
        display: grid;
        place-items: center;
        min-inline-size: 2rem;
        block-size: 2rem;
        border: var(--astl-outline-width) solid var(--astl-outline);
        border-radius: 50%;
        font-weight: 700;
      }
      .control {
        box-sizing: border-box;
        inline-size: 100%;
        min-block-size: var(--astl-target-min);
        margin: 0;
        padding-inline: var(--astl-space-2);
        border: var(--astl-outline-width) solid var(--astl-outline);
        border-radius: var(--astl-radius-s);
        background: var(--astl-surface);
        color: var(--astl-ink);
        font: inherit;
      }
      .control {
        text-overflow: ellipsis;
      }
      .control[readonly] {
        cursor: default;
      }
      .control[readonly]:not([data-verdict]) {
        border-color: transparent;
        border-block-end-color: var(--astl-outline);
        border-radius: 0;
        background: transparent;
      }
      .control[data-verdict] {
        background: var(--astl-verdict-soft);
      }
      .control::placeholder {
        color: var(--astl-ink-muted);
        opacity: 1;
      }
      .astl-solution {
        margin-block-start: var(--astl-space-1);
        margin-inline-start: calc(2rem + var(--astl-space-2));
      }
    `,
    // `place="outside"`: `data-place` says how it stands. Under the picture (`under`), the lists of its two sides follow
    // one another as one. Around it (`around`), they stand on the sides of the picture itself, whichever way the text
    // runs, and `#arrange` puts each field beside its pin; the picture stays in the middle of a side longer than it is.
    css`
      [data-place] {
        gap: var(--astl-space-2);
      }
      [data-place='under'] > .picture {
        margin-block-end: var(--astl-space-1);
      }
      [data-place='around'] {
        display: flex;
        gap: var(--astl-space-4);
      }
      [data-place='around']:dir(rtl) {
        flex-direction: row-reverse;
      }
      [data-place='around'] > .picture {
        flex: 2.15 1 0;
        align-self: center;
        min-inline-size: 0;
      }
      [data-place='around'] > .answers {
        flex: 1 1 0;
        min-inline-size: 0;
      }
      [data-place='around'] > .answers[data-side='left'] {
        order: -1;
      }
    `,
    // Outside, a pin is a dot in ink with a ring of the surface colour (a press beside it counts too), big enough for
    // its number only over the list, where the fields repeat it. The verdict icon stands inside its field, over the end
    // the text leaves free.
    css`
      [data-place] .pin:not([data-active]),
      [data-place] .number {
        border: 0;
        background: var(--astl-ink);
        color: var(--astl-surface);
        font-size: var(--astl-size-small);
        forced-color-adjust: none;
      }
      [data-place='around'] .pin {
        --size: 0.75rem;
      }
      [data-place='around'] .pin::after {
        content: '';
        position: absolute;
        inset: -0.375rem;
      }
      [data-place] .number {
        min-inline-size: 1.5rem;
        block-size: 1.5rem;
      }
      [data-place] .row {
        grid-template-columns: auto minmax(0, 1fr);
      }
      [data-place] .row > :not(.number) {
        grid-area: 1 / -2;
      }
      [data-place] .row > .astl-verdict {
        justify-self: end;
        margin-inline-end: var(--astl-space-2);
        pointer-events: none;
      }
      [data-place] .control[data-verdict] {
        padding-inline-end: calc(1.1em + 2 * var(--astl-space-2));
      }
      [data-place] .astl-solution {
        margin-inline-start: calc(1.5rem + var(--astl-space-2));
      }
      [data-place='around'] .number {
        display: none;
      }
      [data-place='around'] .row {
        grid-template-columns: minmax(0, 1fr);
      }
      [data-place='around'] .astl-solution {
        margin-inline-start: 0;
      }
    `,
    // The lines lie on the picture, under the pins, in two layers: a halo that parts each from the picture, cut at the
    // picture's edge, so no page's colour shows it, then the lines, which go on to the fields. The right side's are
    // mirrored: in every layer x counts from the edge of its own side. Only the halos have the picture's round corners:
    // Safari cuts a drawing with round corners at its edge, whatever its overflow says.
    css`
      .halos,
      .lines {
        position: absolute;
        inset: 0;
        inline-size: 100%;
        block-size: 100%;
        pointer-events: none;
      }
      .halos[data-side='right'],
      .lines[data-side='right'] {
        scale: -1 1;
      }
      .halos {
        overflow: hidden;
        border-radius: inherit;
        stroke: var(--astl-surface);
        stroke-width: 6px;
      }
      .lines {
        overflow: visible;
        stroke: var(--astl-ink);
        stroke-width: 2px;
      }
      .lines > [data-active] {
        stroke: var(--astl-selected);
        stroke-width: 4px;
      }
      @media (forced-colors: active) {
        .lines > [data-active] {
          stroke: Highlight;
        }
      }
    `,
    pictureStyles,
    blockStyles,
  ];

  /** Typed answers by pin id. */
  declare protected values: ReadonlyMap<string, string>;
  /** The pin whose field has the focus. */
  declare protected active: string | null;
  /** The loaded picture's width over its height; null until it loads. */
  declare protected loaded: number | null;

  /**
   * The fieldset's room is 34rem or more, or 40rem with fields on both sides of the picture. Measured, not queried: as
   * a size container the fieldset took no width in a float or in any other box sized by its content (0 px).
   */
  declare protected wide: boolean;
  readonly #width = new WidthWatch((width) => {
    const both = this.#outside && new Set(this.#ordered().map((pin) => pin.side)).size > 1;
    this.wide = rems(width) >= (both ? 40 : 34);
  });
  /** Follows the sizes the fields' places depend on, the picture's and their own, while they stand around it. */
  #sizes: ResizeObserver | null = null;
  /** The frame a change of them applies in. */
  #frame = 0;

  constructor() {
    super();
    this.values = new Map();
    this.active = null;
    this.loaded = null;
    this.wide = false;
  }

  override connectedCallback(): void {
    super.connectedCallback();
    if (this.hasUpdated) this.updated();
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    this.#width.stop();
    this.#follow(false);
  }

  protected override updated(): void {
    this.#width.watch(this.renderRoot.querySelector('.astl-width-mark'));
    this.#follow(this.#around);
    this.#arrange();
  }

  get #outside(): boolean {
    return this.getAttribute('place') === 'outside';
  }

  /** The fields stand around the picture, with lines: outside, and there is room for it. */
  get #around(): boolean {
    return this.#outside && this.wide;
  }

  /** `<astl-image-label-pin>` children, in view order. */
  get pins(): readonly HTMLElement[] {
    return this.childElements('astl-image-label-pin');
  }

  get slotIds(): readonly string[] {
    return this.id === '' ? [] : this.pins.map((pin) => pin.id);
  }

  getAnswers(): Answers {
    if (this.id === '') return {};
    return Object.fromEntries([...this.values].filter(([, value]) => value !== ''));
  }

  setAnswers(answers: Answers): void {
    const pins = new Set(this.pins.map((pin) => pin.id));
    const next = new Map(this.values);
    for (const [id, value] of Object.entries(answers)) if (pins.has(id)) next.set(id, value);
    this.values = next;
  }

  units(): Units {
    const answered = this.pins.filter((pin) => (this.values.get(pin.id) ?? '').trim() !== '').length;
    return { answered, total: this.pins.length };
  }

  /** The pins in the order of their fields: the view's; outside, down the picture's left side, then down its right. */
  #ordered(): readonly Pin[] {
    const pins = this.pins.map((pin): Pin => {
      const x = Number(pin.getAttribute('x')) || 0;
      const y = Number(pin.getAttribute('y')) || 0;
      const side = SIDES.find((one) => one === pin.getAttribute('side')) ?? (x < 50 ? 'left' : 'right');
      return { id: pin.id, x, y, side };
    });
    if (!this.#outside) return pins;
    const height = 1 / aspectOf(this, this.loaded);
    return SIDES.flatMap((side) =>
      inOrder(
        pins
          .filter((pin) => pin.side === side)
          .map((pin) => ({
            pin,
            x: (side === 'left' ? pin.x : 100 - pin.x) / 100,
            y: (pin.y / 100) * height,
          })),
        height,
      ).map((place) => place.pin),
    );
  }

  protected override render(): TemplateResult {
    const ui = this.uiLanguage;
    const pins = this.#ordered();
    const around = this.#around;
    return html`<fieldset part="image-label" ?data-wide=${this.wide}>
      <legend part="prompt">
        <slot data-tag="astl-prompt"></slot>
        <span class="hint" lang=${ui.lang}><bdi>${this.t(around ? 'ui.hint.lines' : 'ui.hint')}</bdi></span>
      </legend>
      <div class="astl-width-mark"></div>
      <div class="layout" data-place=${around ? 'around' : this.#outside ? 'under' : nothing}>
        ${renderPicture(
          this,
          aspectOf(this, this.loaded),
          (loaded) => {
            this.loaded = loaded;
          },
          html`${around ? this.#renderLines(pins) : nothing}${pins.map(
            (pin, i) => html`<span
              class="pin point"
              part="pin"
              aria-hidden="true"
              data-pin=${pin.id}
              ?data-active=${this.active === pin.id}
              ${styles(percent({ x: pin.x, y: pin.y }))}
              @click=${() => this.renderRoot.querySelector<HTMLInputElement>(`input[data-pin="${CSS.escape(pin.id)}"]`)?.focus()}
              >${around ? nothing : i + 1}</span
            >`,
          )}`,
          { alt: this.getAttribute('alt') ?? '' },
        )}
        ${
          this.#outside
            ? SIDES.map((side) => {
                const own = pins.filter((pin) => pin.side === side);
                return own.length === 0
                  ? nothing
                  : this.#renderFields(own, pins.indexOf(own[0] as Pin), side);
              })
            : this.#renderFields(pins, 0)
        }
      </div>
      ${this.renderGroupVerdict()}
    </fieldset>`;
  }

  /** A list of fields; the first has the number `from` + 1. */
  #renderFields(pins: readonly Pin[], from: number, side?: string): TemplateResult {
    return html`<ol class="answers" part="answers" data-side=${ifDefined(side)}>
      ${repeat(
        pins,
        (pin) => pin.id,
        (pin, i) => this.#renderField(pin.id, from + i),
      )}
    </ol>`;
  }

  /** The lines, in their layers. A line's end at the pin is in percent of the picture; `#arrange` sets the other. */
  #renderLines(pins: readonly Pin[]): readonly TemplateResult[] {
    return ['halos', 'lines'].flatMap((layer) =>
      SIDES.map(
        (side) => html`<svg class=${layer} data-side=${side} aria-hidden="true">
          ${pins
            .filter((pin) => pin.side === side)
            .map(
              ({ id, x, y }) => svg`<line
                part=${layer === 'lines' ? 'line' : nothing}
                data-pin=${id}
                ?data-active=${this.active === id}
                x2=${`${side === 'left' ? x : 100 - x}%`}
                y2=${`${y}%`}
              />`,
            )}
        </svg>`,
      ),
    );
  }

  /** Watches the sizes that `#arrange` goes by, or stops. A change applies a frame later, as in `WidthWatch`. */
  #follow(on: boolean): void {
    if (on === (this.#sizes !== null) || typeof ResizeObserver !== 'function') return;
    this.#sizes?.disconnect();
    cancelAnimationFrame(this.#frame);
    this.#sizes = null;
    if (!on) return;
    this.#sizes = new ResizeObserver(() => {
      cancelAnimationFrame(this.#frame);
      this.#frame = requestAnimationFrame(() => this.#arrange());
    });
    for (const el of this.renderRoot.querySelectorAll('.picture, .answers > li')) this.#sizes.observe(el);
  }

  /**
   * Around the picture: puts each field beside its pin, by the room above it, and ends its line there. Measured in the
   * layout's own pixels, whatever scale the page shows the element at, before anything moves.
   */
  #arrange(): void {
    const root = this.renderRoot as ShadowRoot;
    const lists = [...root.querySelectorAll<HTMLElement>('.answers')];
    const items = (list: HTMLElement) => [...list.children] as HTMLElement[];
    if (!this.#around) {
      for (const item of lists.flatMap(items)) item.style.marginBlockStart = '';
      return;
    }
    const picture = root.querySelector('.picture') as HTMLElement;
    const box = picture.getBoundingClientRect();
    // Not shown (another page's): the observer calls again once it is.
    if (box.width === 0) return;
    const scale = box.width / Number.parseFloat(getComputedStyle(picture).width);
    const height = box.height / scale;
    const places = new Map(this.#ordered().map((pin) => [pin.id, pin.y / 100]));
    const sides = lists.map((list) => ({
      gap: Number.parseFloat(getComputedStyle(list).rowGap) || 0,
      fields: items(list).map((item) => {
        const field = item.querySelector('input') as HTMLInputElement;
        const [outer, inner] = [item.getBoundingClientRect(), field.getBoundingClientRect()];
        return {
          item,
          id: field.dataset.pin ?? '',
          height: outer.height / scale,
          middle: (inner.top + inner.height / 2 - outer.top) / scale,
          away: Math.max(box.left - inner.right, inner.left - box.right) / scale,
        };
      }),
    }));
    const room = Math.max(
      height,
      ...sides.map(({ gap, fields }) => fields.reduce((sum, field) => sum + field.height + gap, -gap)),
    );
    const above = (room - height) / 2;
    for (const { gap, fields } of sides) {
      const tops = spread(
        fields.map(({ id, middle }) => above + (places.get(id) ?? 0) * height - middle),
        fields.map((field) => field.height),
        gap,
        room,
      );
      let end = 0;
      fields.forEach(({ item, id, height: own, middle, away }, i) => {
        const top = tops[i] ?? end;
        item.style.marginBlockStart = `${top - end}px`;
        end = top + own + gap;
        for (const line of root.querySelectorAll(`line[data-pin="${CSS.escape(id)}"]`)) {
          line.setAttribute('x1', `${LINE_GAP - away}`);
          line.setAttribute('y1', `${top + middle - above}`);
        }
      });
    }
  }

  #renderField(id: string, i: number): TemplateResult {
    const ui = this.uiLanguage;
    // Where fields are marked one by one, an empty one shows "no answer" (dotted), as in every type.
    const marked = Object.keys(this.feedback?.slots ?? {}).length > 0;
    const verdict = this.slotVerdict(id) ?? (marked && (this.values.get(id) ?? '') === '' ? 'empty' : null);
    // A correct answer needs no correction: the solution shows for wrong and empty fields only.
    const solution = verdict === 'correct' ? undefined : this.solution?.[id];
    const describedBy = [
      verdict === null ? '' : `verdict-${i}`,
      solution === undefined ? '' : `solution-${i}`,
    ]
      .filter((ref) => ref !== '')
      .join(' ');
    const content = this.contentLang;
    return html`<li>
      <label class="row">
        <span class="number" aria-hidden="true">${i + 1}</span>
        <input
          part="input"
          class="control astl-box"
          type="text"
          data-pin=${id}
          data-verdict=${ifDefined(verdict ?? undefined)}
          maxlength=${MAX_LENGTH}
          lang=${ifDefined(content === '' ? undefined : content)}
          spellcheck="false"
          autocomplete="off"
          autocapitalize="off"
          autocorrect="off"
          ?readonly=${this.disabled}
          aria-label=${this.t('ui.input', { n: i + 1 })}
          aria-invalid=${verdict === 'incorrect' ? 'true' : nothing}
          aria-describedby=${describedBy === '' ? nothing : describedBy}
          .value=${live(this.values.get(id) ?? '')}
          @input=${(event: Event) => this.#type(id, (event.target as HTMLInputElement).value)}
          @focus=${() => {
            this.active = id;
          }}
          @blur=${() => {
            if (this.active === id) this.active = null;
          }}
        />
        ${this.renderVerdict(verdict, { hiddenWord: true, id: `verdict-${i}` })}
      </label>
      ${
        solution === undefined
          ? nothing
          : html`<p class="astl-solution" part="solution" id="solution-${i}" lang=${ui.lang} dir=${ui.dir}>
              ${verdictIcon('correct')}<span class=${this.#around ? 'astl-solution-label astl-vh' : 'astl-solution-label'}>${this.t('ui.solution')}</span>
              <bdi lang=${ifDefined(content === '' ? undefined : content)}>${solution}</bdi>
            </p>`
      }
    </li>`;
  }

  #type(id: string, value: string): void {
    if (this.disabled || value === (this.values.get(id) ?? '')) return;
    this.values = new Map(this.values).set(id, value);
    this.emitChange({ [id]: value });
  }
}

export const imageLabelElement: ElementRegistration = {
  manifest: imageLabelManifest,
  element: ImageLabelElement,
  messages: imageLabelUiMessages,
};
