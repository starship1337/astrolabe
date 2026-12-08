import type { Answers, ComponentManifest, MessageCatalog, SlotVerdict, Units } from '@astl/core';
import { AstlElement, type ElementRegistration, renderVerdict, verdictIcon } from '@astl/player';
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
import { type Axis, axisOf, type Fraction, parseValue, share, tickValue } from './axis.js';
import { timelineManifest } from './manifest.js';
import { timelineUiMessages } from './ui-messages.js';

const NONE = '';
const LETTERS = 'ABCDEFGHIJKL';
/** The least room (px) between two labels, and between two fields or two stretches' names on one floor. */
const LABEL_ROOM = 12;
const ROOM = 8;

/** A stretch's palette slot, 1 to 8, or none (the accent). */
const paletteOf = (span: HTMLElement): string | undefined => {
  const palette = span.getAttribute('palette') ?? '';
  return /^[1-8]$/.test(palette) ? palette : undefined;
};

/** A place on the axis as its label says it. */
interface Said {
  /** What the label shows: plain text, or a whole number (maybe empty) and a fraction drawn one over the other. */
  readonly whole: string;
  readonly fraction: readonly [string, string] | null;
  /** The same as one line of text, for names and the solution. */
  readonly text: string;
}

/**
 * `<astl-timeline>`: an axis of years or numbers, drawn from the view's `min`, `max` and `step`, with fields above it
 * (`astl-timeline-slot` children, along the axis), each a native select of the events' letters (`astl-timeline-event`,
 * listed under the axis in order), and stretches of the axis (`astl-timeline-span`) named under it. Each field grades
 * one `choice` slot, its answer an event's id.
 * - A label stands on every `labels`-th tick; where labels would meet, fewer stand, keeping both ends where the
 *   cadence allows, then only the ends. Fields that would meet stand a floor higher, their pointers longer, and names
 *   of stretches that would meet a line lower, each kept inside the axis' box. All from the axis' width before paint
 *   (`#fit`), as it changes.
 * - Years before year 1 read as before the common era, the others as of it where the axis reaches back past year 1.
 * - Verdicts: per field (scoring `per-slot`), with "no answer" on the fields left empty once others are marked; for the
 *   whole (`all`) in the verdict line. Handed in, each wrong field's right event shows in a line under the axis.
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
    // band, with the fields above the line (a floor each 3.5rem high) and the line, its ticks, stretches and unit; the
    // labels; the stretches' names. The axis isolates its layers: boxes over pointers, never over the host's page.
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
        block-size: calc(5.5rem + var(--astl-tl-floors, 0) * 3.5rem);
      }
      .marks {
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
    // theme has non-colour cues (hc: `--astl-selected-bar` above 0), so colour never carries it alone.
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
      .label:dir(rtl) {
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
    `,
    // A field: a point just above the line, its pointer reaching up from it to its box (the select, a verdict's border
    // and fill, the verdict's icon at the box's corner), a floor higher where it would meet the field before it. A
    // picked box is framed thicker in the selected colour where the theme has non-colour cues (hc), as a crossword's
    // square, its letter bold in every theme.
    css`
      .slot {
        inset-block-end: calc(0.75rem + 1px);
        --astl-tl-reach: calc(1.25rem + var(--astl-tl-floor, 0) * 3.5rem);
      }
      .pointer {
        position: absolute;
        inset-block-end: 0;
        inset-inline-start: -1px;
        block-size: var(--astl-tl-reach);
        border-inline-start: 2px solid var(--astl-outline);
      }
      .pick {
        position: absolute;
        z-index: 1;
        inset-block-end: var(--astl-tl-reach);
        inset-inline-start: 0;
        translate: -50% 0;
        display: flex;
        box-sizing: border-box;
        border: var(--astl-outline-width) solid var(--astl-outline);
        border-radius: var(--astl-radius-m);
        background: var(--astl-surface);
      }
      .pick:dir(rtl) {
        translate: 50% 0;
      }
      .pick[data-picked]:not([data-verdict]) {
        border-color: var(--astl-selected);
        background: var(--astl-selected-soft);
        box-shadow: inset 0 0 0 calc(var(--astl-selected-bar) / 2) var(--astl-selected);
      }
      .pick > select {
        --astl-select-arrow-inset: 0.5rem;
        box-sizing: border-box;
        inline-size: 3.5rem;
        min-block-size: var(--astl-target-min);
        margin: 0;
        padding-inline-start: var(--astl-space-2);
        border: 0;
        background-color: transparent;
        color: var(--astl-ink);
        font: inherit;
        font-weight: 700;
        cursor: pointer;
      }
      .pick > .astl-verdict {
        position: absolute;
        inset-block-start: -0.5rem;
        inset-inline-end: -0.5rem;
        border-radius: 50%;
        background: var(--astl-surface);
        line-height: 1;
      }
    `,
    // Under the axis: the events by letter, then the wrong fields' right events, then the verdict line.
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

  /** Field id to the id of the event picked there. */
  declare protected picked: ReadonlyMap<string, string>;
  #observer: ResizeObserver | null = null;

  constructor() {
    super();
    this.picked = new Map();
  }

  get slotIds(): readonly string[] {
    return this.#fields.map((field) => field.id);
  }

  getAnswers(): Answers {
    return Object.fromEntries(this.picked);
  }

  /** An event's id per field; anything else leaves the field empty. */
  setAnswers(answers: Answers): void {
    const events = new Set(this.#events.map((event) => event.id));
    const next = new Map(this.picked);
    for (const id of this.slotIds) {
      const value = answers[id];
      if (value === undefined) continue;
      if (events.has(value)) next.set(id, value);
      else next.delete(id);
    }
    this.picked = next;
  }

  units(): Units {
    return { answered: this.picked.size, total: this.#fields.length };
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    this.#observer?.disconnect();
    this.#observer = null;
  }

  protected override render(): TemplateResult {
    const ui = this.uiLanguage;
    const axis = this.#axis;
    const solutions = this.#fields.flatMap((field, i) => this.#renderSolution(field, i));
    return html`<fieldset part="timeline">
      <legend part="prompt">
        <slot data-tag="astl-prompt"></slot>
        <span class="hint" lang=${ui.lang} dir=${ui.dir}>${this.t('ui.hint')}</span>
      </legend>
      ${axis === null ? nothing : this.#renderAxis(axis)}
      <ol
        class="events"
        part="events"
        id="events"
        aria-label=${this.t(this.#kind === 'year' ? 'ui.events' : 'ui.numbers')}
      >
        ${this.#events.map(
          (event, i) =>
            html`<li part="event">
              <span class="letter" part="letter" aria-hidden="true">${LETTERS[i]}</span
              ><span class="astl-vh">${LETTERS[i]}: </span
              ><span class="text" lang=${ifDefined(this.contentLang || undefined)}
                ><slot data-event=${event.id}></slot
              ></span>
            </li>`,
        )}
      </ol>
      ${solutions.length === 0 ? nothing : html`<div class="solutions">${solutions}</div>`}
      ${this.renderGroupVerdict()}
    </fieldset>`;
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
    const ui = this.uiLanguage;
    return html`<div class="scroller">
      <span class="astl-vh" lang=${ui.lang} dir=${ui.dir}>${this.#axisName(axis)}</span>
      <div class="axis" part="axis">
        <div class="row band">
          <span class="marks" aria-hidden="true">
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
          </span>
          ${this.#fields.map((field, i) => this.#renderField(axis, field, i))}
        </div>
        <div class="row labels" aria-hidden="true" ?data-fractions=${this.#fractions}>
          ${ticks.map(({ k, value }) => {
            if (k % this.#labelEvery !== 0 && k !== last) return nothing;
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
                      ><span lang=${ifDefined(this.contentLang || undefined)}><slot data-span=${id}></slot></span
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
    const refs = [
      verdict === null ? '' : `verdict-${i}`,
      this.#wrong(field.id) ? `solution-${i}` : '',
      'events',
    ];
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
          aria-describedby=${refs.filter(Boolean).join(' ')}
          aria-invalid=${verdict === 'incorrect' ? 'true' : nothing}
          ?disabled=${this.disabled}
          @change=${(event: Event) => this.#pick(field.id, (event.target as HTMLSelectElement).value)}
        >
          <option value=${NONE} .selected=${picked === NONE}>-</option>
          ${this.#events.map(
            (event, k) =>
              html`<option value=${event.id} .selected=${picked === event.id}>${LETTERS[k]}</option>`,
          )}
        </select>
        ${
          verdict === null
            ? nothing
            : renderVerdict(verdict, (key, params) => this.t(key, params), {
                hiddenWord: true,
                id: `verdict-${i}`,
                part: 'verdict',
                ...this.uiLanguage,
              })
        }
      </span>
    </span>`;
  }

  /** Handed in, a wrong (or empty) field's right event: its place, then the event's letter and words. */
  #renderSolution(field: HTMLElement, i: number): TemplateResult[] {
    if (!this.#wrong(field.id)) return [];
    const correct = this.solution?.[field.id] ?? '';
    const k = this.#events.findIndex((event) => event.id === correct);
    const event = this.#events[k];
    const value = parseValue(field.getAttribute('at'));
    const ui = this.uiLanguage;
    return [
      html`<p
        class="astl-solution"
        part="solution"
        id="solution-${i}"
        data-event=${correct}
        lang=${ui.lang}
        dir=${ui.dir}
      >
        ${verdictIcon('correct')}<span class="astl-solution-label">${this.t('ui.solution')}</span>
        <bdi>${value === null ? '' : this.#say(value).text}: ${LETTERS[k] ?? ''}</bdi>
        ${
          event === undefined
            ? nothing
            : html`<span lang=${ifDefined(this.contentLang || undefined)}
                >(${(event.textContent ?? '').replace(/\s+/gu, ' ').trim()})</span
              >`
        }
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
   * From the track's width: which labels stand (`data-off` on the others, `data-major` on their ticks), each field's
   * floor and the band's, and each stretch's name's shift (kept inside the axis' box) and line. Without a layout (no
   * width), the author's labels and one floor. Read from the shadow root, as an observer may run on a copy that never
   * rendered.
   */
  #fit(): void {
    const root = this.shadowRoot;
    const axis = this.#axis;
    const band = root?.querySelector<HTMLElement>('.band');
    if (root == null || axis === null || band == null) return;
    const width = band.clientWidth;
    const last = axis.ticks - 1;
    const labels = [...root.querySelectorAll<HTMLElement>('.label')];
    const widest = Math.max(0, ...labels.map((label) => label.getBoundingClientRect().width));
    const cadence = width === 0 ? this.#labelEvery : this.#cadence(width / Math.max(1, last), widest, last);
    const shown = (k: number) => (cadence >= last ? k === 0 || k === last : k % cadence === 0);
    for (const label of labels) label.toggleAttribute('data-off', !shown(Number(label.dataset.k)));
    for (const tick of root.querySelectorAll<HTMLElement>('.tick'))
      tick.toggleAttribute('data-major', shown(Number(tick.dataset.k)));

    // Fields, along the axis: one that would meet the last on a floor goes a floor higher.
    const slots = [...root.querySelectorAll<HTMLElement>('.slot')];
    const box = root.querySelector('.pick')?.getBoundingClientRect().width ?? 0;
    const ends: number[] = [];
    for (const slot of slots) {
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

  // The view

  get #axis(): Axis | null {
    const axis = axisOf(this.getAttribute('min'), this.getAttribute('max'), this.getAttribute('step'));
    return typeof axis === 'object' ? axis : null;
  }

  /** Whether labels draw fractions, one over the other: a number line whose step is a fraction. */
  get #fractions(): boolean {
    return this.#kind === 'number' && (this.getAttribute('step') ?? '').includes('/');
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
    if (!this.#fractions || value.d === 1) return plain(format(value.n / value.d));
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

  #axisName(axis: Axis): string {
    return this.t('ui.axis', { from: this.#say(axis.min).text, to: this.#say(axis.max).text });
  }

  /** A field's verdict: its own once checked; an empty field "no answer" once others are marked. */
  #verdict(id: string): SlotVerdict | 'empty' | null {
    const marked = Object.keys(this.feedback?.slots ?? {}).length > 0;
    if (!this.picked.has(id)) return marked ? 'empty' : null;
    return this.slotVerdict(id);
  }

  /** Handed in, whether the field holds anything but its right event. */
  #wrong(id: string): boolean {
    const correct = this.solution?.[id];
    return correct !== undefined && correct !== (this.picked.get(id) ?? NONE);
  }

  #pick(id: string, value: string): void {
    if (this.disabled) return;
    const next = new Map(this.picked);
    if (value === NONE) next.delete(id);
    else next.set(id, value);
    this.picked = next;
    this.emitChange({ [id]: value });
  }
}

export const timelineElement: ElementRegistration = {
  manifest: timelineManifest,
  element: TimelineElement,
  messages: timelineUiMessages,
};
