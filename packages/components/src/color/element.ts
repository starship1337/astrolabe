import type { Answers, ComponentManifest, MessageCatalog, Solution, Units } from '@astl/core';
import { AstlElement, type ElementRegistration, verdictIcon } from '@astl/player';
import { RovingFocus, styles } from '@astl/player/interaction';
import {
  type CSSResultGroup,
  css,
  html,
  LitElement,
  nothing,
  type PropertyDeclarations,
  type SVGTemplateResult,
  svg,
  type TemplateResult,
  unsafeCSS,
} from 'lit';
import { ifDefined } from 'lit/directives/if-defined.js';
import { live } from 'lit/directives/live.js';
import { blockStyles } from '../block-styles.js';
import { areaOf, boundsOf, type Point, type Region, readRegion } from '../picture.js';
import { aspectOf, percent, pictureStyles, renderPicture } from '../picture-view.js';
import { followScroll, scrollShadowStyles } from '../scroll-shadow.js';
import { colorManifest } from './manifest.js';
import { middleOf } from './middle.js';
import { colorUiMessages } from './ui-messages.js';

/** A colour to paint with; `own`: its name is the author's, not the crayon's. */
interface Swatch {
  readonly id: string;
  readonly color: string;
  readonly name: string;
  readonly own: boolean;
}

/** What can be painted: an area of a picture, or a part of a shape, whose `id` is its number. */
interface Area {
  readonly id: string;
  readonly name: string;
  readonly own: boolean;
  /** Its outline, in the units of the drawing. */
  readonly path: string;
  readonly size: number;
  /** An area of a picture, as the author drew it. */
  readonly region?: Region;
}

interface Drawing {
  readonly width: number;
  readonly height: number;
  /** In reading order; a shape's parts by their numbers. */
  readonly areas: readonly Area[];
}

/** What is painted: the id of a colour by that of an area. */
type Paint = ReadonlyMap<string, string>;

/** The parts of a shape are this long, in CSS px at the usual text size: the units of a drawing are these. */
const CELL = 74;
const RADIUS = 130;
/** A row or a column of cells takes this much at most, so that a hundred of them still fit a screen. */
const ROOM = 360;
/** A picture is drawn this wide in its own units, so that the patterns are as large in every one. */
const WIDTH = 480;

/**
 * What a crayon draws, so that it is known without its colour: lines on a square tile of 14 units, and their width (a
 * dot is a line of no length with round ends). Red, blue, green, purple and yellow are hatched as heraldry draws them in
 * black and white; none is a grid, which would read as more parts to count.
 */
const GRAIN: Readonly<Record<string, readonly [lines: string, width: number]>> = {
  red: ['M3.5 0V14M10.5 0V14', 3],
  orange: ['M0 9.5L7 4.5L14 9.5', 3],
  yellow: ['M3.5 3.5h0M10.5 3.5h0M3.5 10.5h0M10.5 10.5h0', 4],
  green: ['M4-3L17 10M-3 4L10 17', 3],
  blue: ['M0 3.5H14M0 10.5H14', 3],
  purple: ['M-3 10L10-3M4 17L17 4', 3],
  pink: ['M3.5 2V5M2 3.5H5M10.5 9V12M9 10.5H12', 2.5],
  brown: ['M-1-1L15 15M15-1L-1 15', 2],
  gray: ['M2 3.5H5M9 10.5H12', 3.5],
};

const TICK = 'M8.8 14.4l3.6 3.6 6.8-7.6';

const units = (n: number): number => Math.round(n * 100) / 100;

/** A circle cut from the top, clockwise. */
function sectors(parts: number, name: (n: number) => string): Drawing {
  const at = (i: number): string => {
    const angle = (i / parts) * 2 * Math.PI;
    return `${units(RADIUS + RADIUS * Math.sin(angle))} ${units(RADIUS - RADIUS * Math.cos(angle))}`;
  };
  return {
    width: 2 * RADIUS,
    height: 2 * RADIUS,
    areas: Array.from({ length: parts }, (_, i) => ({
      id: String(i + 1),
      name: name(i + 1),
      own: false,
      path: `M${RADIUS} ${RADIUS}L${at(i)}A${RADIUS} ${RADIUS} 0 0 1 ${at(i + 1)}Z`,
      size: 1,
    })),
  };
}

/** A rectangle cut into cells, row after row. */
function cells(parts: number, columns: number, name: (n: number) => string): Drawing {
  const rows = Math.ceil(parts / columns);
  const cell = Math.min(CELL, ROOM / Math.max(columns, rows));
  return {
    width: units(columns * cell),
    height: units(rows * cell),
    areas: Array.from({ length: parts }, (_, i) => {
      const column = i % columns;
      const row = Math.floor(i / columns);
      return {
        id: String(i + 1),
        name: name(i + 1),
        own: false,
        path: `M${units(column * cell)} ${units(row * cell)}h${units(cell)}v${units(cell)}h${units(-cell)}Z`,
        size: 1,
      };
    }),
  };
}

/** The outline of an area of a picture; `aspect` is the picture's width over its height. */
function outline(region: Region, aspect: number): string {
  const x = (n: number) => units((n / 100) * WIDTH);
  const y = (n: number) => units(((n / 100) * WIDTH) / aspect);
  if (region.shape === 'circle') {
    const r = x(region.r);
    return `M${units(x(region.x) - r)} ${y(region.y)}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`;
  }
  if (region.shape === 'polygon')
    return `M${region.points.map(([px, py]) => `${x(px)} ${y(py)}`).join('L')}Z`;
  const box = boundsOf(region, aspect);
  return `M${x(box.left)} ${y(box.top)}H${x(box.right)}V${y(box.bottom)}H${x(box.left)}Z`;
}

/**
 * `<astl-color>`: the colours as a radio group of pills (one alone is only named), and a drawing whose parts or areas
 * are toggle buttons with one tab stop. A press, Space or Enter paints one in the colour held, the same colour again
 * clears it. Every colour draws a pattern of its own too: faintly, as paper shows through a crayon, and in high
 * contrast in place of the fill (the token `crayon-ground`). What is painted lies under the lines of the drawing: a
 * shape's are drawn here, a picture's show through it. Slots: a shape's colours, each with the numbers of its parts,
 * or a picture's areas, each with the id of its colour.
 */
export class ColorElement extends AstlElement {
  static override manifest: ComponentManifest = colorManifest;
  static override messages: readonly MessageCatalog[] = colorUiMessages;
  static override shadowRootOptions: ShadowRootInit = {
    ...LitElement.shadowRootOptions,
    slotAssignment: 'manual',
  };

  static override properties: PropertyDeclarations = {
    paint: { state: true },
    held: { state: true },
    loaded: { state: true },
  };

  // Notes on the rules are JS comments between css parts: inside a css literal they would ship to every student.
  static override styles: CSSResultGroup = [
    css`
      fieldset {
        display: flex;
        flex-direction: column;
        gap: var(--astl-space-3);
      }
      legend {
        margin-block-end: 0;
      }
      .group-verdict {
        margin-block: 0;
      }
    `,
    // The colours: pills with their names, 44 px tall, the one held with a doubled edge, its fill and a tick in its
    // dot. Where there is nothing to choose they are the key to the drawing: a quieter edge.
    css`
      .swatches {
        display: flex;
        flex-wrap: wrap;
        gap: var(--astl-space-2);
        font-size: var(--astl-size-ui);
      }
      .swatch {
        box-sizing: border-box;
        display: inline-flex;
        align-items: center;
        gap: var(--astl-space-2);
        max-inline-size: 100%;
        min-block-size: var(--astl-target-min);
        padding-block: var(--astl-space-2);
        padding-inline: var(--astl-space-2) var(--astl-space-4);
        border: var(--astl-outline-width) solid var(--astl-line);
        border-radius: calc(var(--astl-target-min) / 2);
        font-weight: 600;
        line-height: 1.4;
      }
      label.swatch {
        border-color: var(--astl-outline);
        background: var(--astl-surface);
        cursor: pointer;
      }
      .swatch[data-held] {
        border-color: var(--astl-selected);
        background: var(--astl-selected-soft);
        box-shadow: inset 0 0 0 var(--astl-outline-width) var(--astl-selected);
      }
      .dot {
        flex: none;
        inline-size: 1.75rem;
        block-size: 1.75rem;
      }
      .edge {
        fill: none;
        stroke: var(--astl-ink);
        stroke-width: 1.5;
      }
      .tick {
        fill: none;
        stroke: var(--astl-surface);
        stroke-width: 7;
        stroke-linecap: round;
        stroke-linejoin: round;
      }
      .tick + .tick {
        stroke: var(--astl-ink);
        stroke-width: 3;
      }
      .name {
        min-inline-size: 0;
        overflow-wrap: anywhere;
        hyphens: auto;
      }
    `,
    // The drawing, in the middle and never mirrored. The cells of a rectangle keep 24 px: where so many do not fit, it
    // scrolls sideways in its field. The field clips, so the ring round a cell at the edge has room in a clear border,
    // and it reaches a little into the margins, where ten cells still fit a phone 320 px wide. A picture to colour lies
    // on white paper in every theme: where it lets its ground through, its dark lines stay readable and the paint shows.
    css`
      .field {
        --edge: calc(var(--astl-focus-width) + var(--astl-focus-offset));
        margin-block: calc(-1 * var(--edge));
        margin-inline: calc(-1 * var(--astl-space-2));
      }
      .drawing {
        position: relative;
        max-inline-size: 100%;
        margin-inline: auto;
        user-select: none;
        -webkit-user-select: none;
      }
      .field > .drawing {
        min-inline-size: calc(var(--columns) * 1.5rem);
        max-inline-size: calc(100% - 2 * var(--astl-space-2));
        border: var(--edge) solid transparent;
      }
      .rect,
      .circle {
        background: var(--astl-surface) padding-box;
      }
      .circle {
        border-radius: 50%;
      }
      .framed > .picture {
        isolation: isolate;
        color-scheme: only light;
        background: Canvas;
      }
      .layer {
        position: absolute;
        inset: 0;
        display: block;
        inline-size: 100%;
        block-size: 100%;
        overflow: visible;
        forced-color-adjust: none;
      }
    `,
    // Paint: the crayon's colour, and over it the paper that shows through its pattern. Multiplied with a picture, so
    // its dark lines stay. In high contrast only the pattern is there, in the crayon's ink.
    css`
      .ground {
        fill: var(--crayon);
        opacity: var(--astl-crayon-ground);
      }
      .grain {
        fill: none;
        stroke: var(--crayon);
        stroke-linecap: round;
      }
      .grain.paper {
        stroke: var(--astl-surface);
        opacity: calc(0.25 * var(--astl-crayon-ground));
      }
      .picture .grain.paper {
        stroke: Canvas;
      }
      .picture > .paint {
        mix-blend-mode: multiply;
      }
      @media (forced-colors: active) {
        .ground,
        .grain.paper {
          opacity: 0;
        }
      }
      @media (forced-colors: active) and (prefers-color-scheme: dark) {
        .picture > .paint {
          mix-blend-mode: difference;
        }
      }
    `,
    unsafeCSS(
      Object.keys(GRAIN)
        .map((name) => `[data-crayon='${name}']{--crayon:var(--astl-crayon-${name})}`)
        .join(''),
    ),
    // Lines lie on a wider one in the colour of the page's surface, so that they show between two painted parts, on
    // light and on dark pictures: the lines of a shape, the edge of what is checked and the ring round what has the
    // focus, which follows its outline, so the browser's own box stays out of sight. None of them takes the pointer.
    css`
      .line,
      .halo,
      .ring,
      .mark {
        fill: none;
        stroke-linejoin: round;
        vector-effect: non-scaling-stroke;
        pointer-events: none;
      }
      .line {
        stroke: var(--astl-ink);
        stroke-width: 2px;
      }
      .halo {
        stroke: var(--astl-surface);
        stroke-width: 5px;
      }
      .mark {
        stroke: var(--astl-verdict-color);
        stroke-width: calc(var(--astl-outline-width) + 1px);
      }
      .mark[data-verdict='incorrect'] {
        stroke-dasharray: 8 6;
      }
      .halo:has(+ .mark) {
        stroke-width: calc(var(--astl-outline-width) + 4px);
      }
      .ring {
        stroke: var(--astl-focus);
        stroke-width: calc(var(--astl-focus-width) + 2px);
      }
      .halo:has(+ .ring) {
        stroke-width: calc(var(--astl-focus-width) + 7px);
      }
      .area {
        fill: transparent;
        pointer-events: all;
        cursor: pointer;
        touch-action: manipulation;
      }
      .area[aria-disabled] {
        cursor: default;
      }
      .layer .area:focus-visible {
        outline-color: transparent;
      }
      .layer:not(:has(.area:focus-visible)) :is(.ring, .halo:has(+ .ring)) {
        display: none;
      }
    `,
    // A verdict in the middle of an area: its icon in a ring of its colour and style, on a halo as above.
    css`
      .badge {
        --size: 1.375rem;
        box-sizing: border-box;
        display: grid;
        place-items: center;
        inline-size: var(--size);
        block-size: var(--size);
        border: var(--astl-outline-width) solid;
        border-radius: 50%;
        box-shadow: 0 0 0 var(--astl-outline-width) var(--astl-surface);
        pointer-events: none;
      }
      .badge .astl-verdict-icon {
        inline-size: 1rem;
        block-size: 1rem;
      }
      .solution {
        display: flex;
        flex-direction: column;
        gap: var(--astl-space-2);
        font-size: var(--astl-size-ui);
      }
      .solution .drawing {
        margin-inline: 0;
      }
    `,
    pictureStyles,
    scrollShadowStyles,
    blockStyles,
  ];

  declare protected paint: Paint;
  /** The id of the colour held; none yet: the first one. */
  declare protected held: string | null;
  /** The loaded picture's width over its height; null until it loads. */
  declare protected loaded: number | null;

  #drawing: Drawing = { width: 1, height: 1, areas: [] };
  /** A pointer is pressing the drawing: the click that follows says where. */
  #pressed = false;
  readonly #roving: RovingFocus;

  constructor() {
    super();
    this.paint = new Map();
    this.held = null;
    this.loaded = null;
    followScroll(this);
    const columns = () => this.numberAttribute('columns');
    this.#roving = new RovingFocus(this, {
      count: () => this.#drawing.areas.length,
      item: (i) => this.renderRoot.querySelector<SVGElement>(`.area[data-area="${i}"]`),
      within: () => this.renderRoot.querySelector('.areas'),
      get axis() {
        return columns() === null ? 'both' : 'grid';
      },
      get columns() {
        return columns() ?? 1;
      },
    });
  }

  /** What the student paints: `picture`, `circle` or `rect`. */
  get shape(): string {
    return this.stringAttribute('shape') ?? 'picture';
  }

  get #parts(): number {
    return this.numberAttribute('parts') ?? 0;
  }

  /** The areas of a picture, in view order; a shape has none. */
  get #regions(): readonly HTMLElement[] {
    return this.shape === 'picture' ? this.childElements('astl-color-region') : [];
  }

  get #swatches(): readonly Swatch[] {
    return this.childElements('astl-color-swatch').map((el) => {
      const color = el.getAttribute('color') ?? '';
      const label = el.getAttribute('label')?.trim() ?? '';
      return { id: el.id, color, name: label || this.t('ui.color', { color }), own: label !== '' };
    });
  }

  get slotIds(): readonly string[] {
    if (this.id === '') return [];
    const slots = this.shape === 'picture' ? this.#regions : this.childElements('astl-color-swatch');
    return slots.map((el) => el.id);
  }

  getAnswers(): Answers {
    if (this.id === '') return {};
    if (this.shape === 'picture') return Object.fromEntries(this.paint);
    return Object.fromEntries(
      this.slotIds.flatMap((id) => {
        const parts = this.#partsIn(id);
        return parts === '' ? [] : [[id, parts]];
      }),
    );
  }

  /** The parts painted in a colour, as its answer lists them. */
  #partsIn(swatch: string, paint: Paint = this.paint): string {
    return [...paint]
      .flatMap(([part, id]) => (id === swatch ? [Number(part)] : []))
      .sort((a, b) => a - b)
      .join(' ');
  }

  /** A colour or a part that is not there clears the slot; a part named in two colours takes the later one. */
  setAnswers(answers: Answers): void {
    this.paint = this.#paintOf(answers, this.paint);
  }

  #paintOf(answers: Answers | Solution, before: Paint = new Map()): Paint {
    const paint = new Map(before);
    const slots = new Set(this.slotIds);
    const swatches = new Set(this.childElements('astl-color-swatch').map((el) => el.id));
    for (const [slot, answer] of Object.entries(answers)) {
      if (!slots.has(slot)) continue;
      if (this.shape === 'picture') {
        if (swatches.has(answer)) paint.set(slot, answer);
        else paint.delete(slot);
        continue;
      }
      for (const [part, swatch] of paint) if (swatch === slot) paint.delete(part);
      for (const part of answer.split(' '))
        if (/^[1-9]\d*$/.test(part) && Number(part) <= this.#parts) paint.set(part, slot);
    }
    return paint;
  }

  units(): Units {
    return { answered: this.paint.size > 0 ? 1 : 0, total: 1 };
  }

  protected override willUpdate(): void {
    this.#drawing = this.#draw();
  }

  #draw(): Drawing {
    const part = (n: number) => this.t('ui.part', { n });
    if (this.shape === 'circle') return sectors(this.#parts, part);
    if (this.shape === 'rect') return cells(this.#parts, this.numberAttribute('columns') ?? 1, part);
    const aspect = aspectOf(this, this.loaded);
    return {
      width: WIDTH,
      height: units(WIDTH / aspect),
      areas: this.#regions.map((el, i) => {
        const region = readRegion((name) => el.getAttribute(name));
        const label = el.getAttribute('label')?.trim() ?? '';
        return {
          id: el.id,
          name: label || this.t('ui.area', { n: i + 1 }),
          own: label !== '',
          path: outline(region, aspect),
          size: areaOf(region, aspect),
          region,
        };
      }),
    };
  }

  #held(swatches: readonly Swatch[]): Swatch | undefined {
    return swatches.find(({ id }) => id === this.held) ?? swatches[0];
  }

  protected override render(): TemplateResult {
    const ui = this.uiLanguage;
    const swatches = this.#swatches;
    const colors = swatches.length === 1 ? 'one' : 'many';
    return html`<fieldset part="color">
      <legend part="prompt">
        <slot data-tag="astl-prompt"></slot>
        <span class="hint" part="hint" lang=${ui.lang} dir=${ui.dir}
          >${this.t('ui.hint', { colors, shape: this.shape })}</span
        >
      </legend>
      <span class="astl-vh" id="instructions" lang=${ui.lang} dir=${ui.dir}>${this.t('ui.instructions')}</span>
      ${this.#renderSwatches(swatches)}${this.#renderDrawing(swatches)}${this.renderGroupVerdict()}
      ${this.#renderSolution(swatches)}
    </fieldset>`;
  }

  /** The colours to choose from: a radio group; one alone, or once nothing can change, only the key to them. */
  #renderSwatches(swatches: readonly Swatch[]): TemplateResult {
    const ui = this.uiLanguage;
    const choice = swatches.length > 1 && !this.disabled;
    const held = choice ? this.#held(swatches) : undefined;
    return html`<div
      class="swatches"
      part="swatches"
      role=${choice ? 'radiogroup' : 'group'}
      aria-label=${this.t('ui.swatches')}
      lang=${ui.lang}
      dir=${ui.dir}
    >
      ${swatches.map((swatch, i) => {
        // In a shape a colour has a slot of its own: how many parts are painted in it.
        const verdict = this.shape === 'picture' ? null : this.slotVerdict(swatch.id);
        const chosen = swatch === held;
        const dot = html`<svg class="dot" viewBox="0 0 28 28" aria-hidden="true" focusable="false">
          <g data-crayon=${swatch.color}><circle class="ground" cx="14" cy="14" r="13"></circle></g>
          <circle cx="14" cy="14" r="13" fill="url(#grain-${i})"></circle>
          <circle class="edge" cx="14" cy="14" r="13"></circle>
          ${chosen ? svg`<path class="tick" d=${TICK}></path><path class="tick" d=${TICK}></path>` : nothing}
        </svg>`;
        const name = html`<span class="name" id="swatch-${i}" lang=${swatch.own ? this.contentLang : ui.lang}
          >${swatch.name}</span
        >${this.renderVerdict(verdict, { hiddenWord: true, id: `verdict-${i}` })}`;
        return choice
          ? html`<label
              class="swatch astl-box astl-ring"
              part="swatch"
              ?data-held=${chosen}
              data-verdict=${ifDefined(verdict ?? undefined)}
              ><input
                class="astl-vh"
                type="radio"
                name="swatch"
                .value=${swatch.id}
                .checked=${live(chosen)}
                @change=${() => {
                  this.held = swatch.id;
                }}
              />${dot}${name}</label
            >`
          : html`<span class="swatch astl-box" part="swatch" data-verdict=${ifDefined(verdict ?? undefined)}
              >${dot}${name}</span
            >`;
      })}
    </div>`;
  }

  #renderDrawing(swatches: readonly Swatch[]): TemplateResult {
    const content = [this.#renderPaint(swatches, this.paint, 'paint', true), this.#renderAreas(swatches)];
    return this.#renderSheet(content, 1, {
      role: 'group',
      label:
        this.shape === 'picture'
          ? (this.getAttribute('alt') ?? '')
          : this.t(`ui.${this.shape}`, { n: this.#parts, columns: this.numberAttribute('columns') ?? 1 }),
      describedBy: this.disabled ? undefined : 'instructions',
    });
  }

  /** `content` on the drawing's own ground, a picture or nothing, `scale` times its size. */
  #renderSheet(
    content: unknown,
    scale: number,
    a11y: { readonly role?: string; readonly label?: string; readonly describedBy?: string | undefined },
  ): TemplateResult {
    const { width, height } = this.#drawing;
    if (this.shape !== 'picture') {
      const drawing = html`<div
        class="drawing ${this.shape}"
        part="drawing"
        dir="ltr"
        role=${a11y.role ?? nothing}
        aria-label=${a11y.label ?? nothing}
        aria-describedby=${a11y.describedBy ?? nothing}
        lang=${this.uiLanguage.lang}
        ${styles({
          'inline-size': `${(scale * width) / 16}rem`,
          'aspect-ratio': `${width} / ${height}`,
          '--columns': String(this.numberAttribute('columns') ?? 1),
        })}
      >
        ${content}
      </div>`;
      return a11y.role === undefined || this.shape === 'circle'
        ? drawing
        : html`<div class="field astl-scroll"><div class="astl-width-mark"></div>${drawing}</div>`;
    }
    const aspect = aspectOf(this, this.loaded);
    // As tall as a screen shows at once, with the colours above it.
    return html`<div
      class="drawing framed"
      part="drawing"
      ${styles({ 'inline-size': `min(100%, ${units(scale * 30 * aspect)}rem)` })}
    >
      ${renderPicture(
        this,
        aspect,
        (loaded) => {
          this.loaded = loaded;
        },
        content,
        a11y,
      )}
    </div>`;
  }

  /**
   * What is painted, under the lines. Each colour is laid over the whole drawing and shown through a mask of what is
   * painted in it. Areas may lie on one another (a button on a jacket): the mask takes them from the largest down, so
   * each shows its own colour, or none. The layer has no units of its own, so that a pattern is as large on a phone as
   * beside the name of its colour; the masks stretch to it.
   */
  #renderPaint(swatches: readonly Swatch[], paint: Paint, id: string, main: boolean): TemplateResult {
    const { width, height, areas } = this.#drawing;
    const picture = this.shape === 'picture';
    const layers = picture ? [...areas].sort((a, b) => b.size - a.size) : areas;
    const used = new Set(paint.values());
    return html`<svg class="layer paint" aria-hidden="true" focusable="false">
        <defs>
          ${main ? swatches.map((swatch, i) => this.#renderGrain(swatch, i)) : nothing}
          ${swatches.map((swatch, i) =>
            used.has(swatch.id)
              ? svg`<mask id="${id}-${i}" x="0" y="0" width="1" height="1" maskContentUnits="objectBoundingBox">
                  <g transform="scale(${1 / width} ${1 / height})">${layers.map((area) => {
                    const painted = paint.get(area.id) === swatch.id;
                    return painted || picture
                      ? svg`<path d=${area.path} fill=${painted ? 'white' : 'black'}></path>`
                      : nothing;
                  })}</g>
                </mask>`
              : nothing,
          )}
        </defs>
        ${swatches.map((swatch, i) =>
          used.has(swatch.id)
            ? svg`<g mask="url(#${id}-${i})" data-crayon=${swatch.color}>
                <rect class="ground" width="100%" height="100%"></rect>
                <rect width="100%" height="100%" fill="url(#grain-${i})"></rect>
              </g>`
            : nothing,
        )}
      </svg>
      ${picture ? nothing : this.#renderLines()}`;
  }

  /** The lines of a shape: every part's outline, on a wider one. */
  #renderLines(): TemplateResult {
    const { width, height, areas } = this.#drawing;
    const lines = areas.map((area) => area.path).join('');
    return html`<svg
      class="layer"
      viewBox="0 0 ${width} ${height}"
      preserveAspectRatio="none"
      aria-hidden="true"
      focusable="false"
    >
      <path class="halo" d=${lines}></path>
      <path class="line" d=${lines}></path>
    </svg>`;
  }

  #renderGrain(swatch: Swatch, i: number): SVGTemplateResult {
    const [lines, width] = GRAIN[swatch.color] ?? ['', 0];
    const line = (paper: string) =>
      svg`<path class="grain ${paper}" d=${lines} stroke-width=${width}></path>`;
    return svg`<pattern id="grain-${i}" width="14" height="14" patternUnits="userSpaceOnUse" data-crayon=${swatch.color}>${line('')}${line('paper')}</pattern>`;
  }

  /** What takes the pointer and the keys, and over it the verdicts and the ring of the focus. */
  #renderAreas(swatches: readonly Swatch[]): TemplateResult {
    const { width, height, areas } = this.#drawing;
    const verdicts = areas.map((area) =>
      this.shape === 'picture' && this.paint.has(area.id) ? this.slotVerdict(area.id) : null,
    );
    const focused = this.disabled ? undefined : areas[this.#roving.active];
    return html`<svg
        class="layer areas"
        role="none"
        dir="ltr"
        viewBox="0 0 ${width} ${height}"
        preserveAspectRatio="none"
        @pointerdown=${() => {
          this.#pressed = true;
        }}
      >
        ${areas.map((area, i) => {
          const painted = this.paint.get(area.id);
          const color = swatches.findIndex((swatch) => swatch.id === painted);
          const about = [color < 0 ? '' : `swatch-${color}`, verdicts[i] == null ? '' : `area-verdict-${i}`]
            .filter((id) => id !== '')
            .join(' ');
          return svg`<path
            class="area"
            part="area"
            role="button"
            d=${area.path}
            data-area=${i}
            ?data-painted=${color >= 0}
            tabindex=${this.disabled ? nothing : this.#roving.tabIndex(i)}
            aria-label=${area.name}
            aria-pressed=${color >= 0 ? 'true' : 'false'}
            aria-disabled=${this.disabled ? 'true' : nothing}
            aria-describedby=${about || nothing}
            lang=${area.own ? this.contentLang || nothing : this.uiLanguage.lang}
            @keydown=${(event: KeyboardEvent) => this.#keydown(event, i)}
            @click=${(event: MouseEvent) => this.#paint(this.#under(event, i))}
          ></path>`;
        })}
        ${areas.map((area, i) =>
          verdicts[i] == null
            ? nothing
            : svg`<path class="halo" d=${area.path}></path><path class="mark" d=${area.path} data-verdict=${verdicts[i]}></path>`,
        )}
        ${
          focused === undefined
            ? nothing
            : svg`<path class="halo" d=${focused.path}></path><path class="ring" d=${focused.path}></path>`
        }
      </svg>
      ${areas.map((area, i) => {
        const verdict = verdicts[i] ?? null;
        if (verdict === null) return nothing;
        const [x, y] = this.#middle(area);
        return html`<span class="badge point astl-box" part="mark" data-verdict=${verdict} ${styles(percent({ x, y }))}
          >${this.renderVerdict(verdict, { hiddenWord: true, id: `area-verdict-${i}` })}</span
        >`;
      })}`;
  }

  /** Where the mark on an area of a picture sits: off the smaller ones, which are painted over it. */
  #middle({ region, size }: Area): Point {
    const over = this.#drawing.areas.flatMap((area) =>
      area.region !== undefined && area.size < size ? [area.region] : [],
    );
    return region === undefined ? [50, 50] : middleOf(region, over, aspectOf(this, this.loaded));
  }

  /**
   * One right answer, painted beside the student's, where theirs is not right as well. A shape's says in words how
   * many parts each colour takes, a picture's which colour each area has.
   */
  #renderSolution(swatches: readonly Swatch[]): TemplateResult | typeof nothing {
    if (this.solution === null || this.#isRight(this.solution)) return nothing;
    const ui = this.uiLanguage;
    const paint = this.#paintOf(this.solution);
    const picture = this.shape === 'picture';
    const words = picture
      ? this.#drawing.areas.flatMap((area) => {
          const color = swatches.find((swatch) => swatch.id === paint.get(area.id));
          return color === undefined ? [] : [this.t('ui.painted', { name: area.name, color: color.name })];
        })
      : swatches.flatMap((swatch) => {
          const count = [...paint.values()].filter((id) => id === swatch.id).length;
          return count === 0
            ? []
            : [this.t('ui.solutionCount', { color: swatch.name, count, n: this.#parts })];
        });
    const said = words.join(', ');
    return html`<div class="solution" part="solution">
      <p class="astl-solution" lang=${ui.lang} dir=${ui.dir}>
        ${verdictIcon('correct')}<span class="astl-solution-label"
          >${this.t(picture ? 'ui.solution' : 'ui.solutionExample')}</span
        >
        <bdi class=${picture ? 'astl-vh' : nothing}>${said}</bdi>
      </p>
      ${this.#renderSheet(this.#renderPaint(swatches, paint, 'right', false), 0.5, {})}
    </div>`;
  }

  /** Whether what is painted is as right as the solution: a shape's parts may be any, as many in each colour. */
  #isRight(solution: Solution): boolean {
    const count = (parts: string) => parts.split(' ').filter((part) => part !== '').length;
    return this.slotIds.every((id) =>
      this.shape === 'picture'
        ? (solution[id] ?? '') === (this.paint.get(id) ?? '')
        : count(solution[id] ?? '') === count(this.#partsIn(id)),
    );
  }

  /**
   * The area a press is on: where several lie on one another, the smallest, as it is painted on top. A click without
   * a press, a screen reader's, is on the area it names.
   */
  #under({ clientX, clientY }: MouseEvent, clicked: number): number {
    const pressed = this.#pressed;
    this.#pressed = false;
    if (!pressed) return clicked;
    const { areas } = this.#drawing;
    const size = (i: number) => areas[i]?.size ?? 0;
    return (this.shadowRoot?.elementsFromPoint(clientX, clientY) ?? [])
      .flatMap((el) =>
        el instanceof SVGElement && el.dataset.area !== undefined ? [Number(el.dataset.area)] : [],
      )
      .reduce((best, i) => (size(i) < size(best) ? i : best), clicked);
  }

  /** Paints area `i` in the colour held, or clears it when it has that colour already. */
  #paint(i: number): void {
    const area = this.#drawing.areas[i];
    const swatches = this.#swatches;
    const swatch = this.#held(swatches);
    if (this.disabled || area === undefined || swatch === undefined) return;
    this.#roving.focus(i);
    const before = this.paint.get(area.id);
    const paint = new Map(this.paint);
    const painted = before !== swatch.id;
    if (painted) paint.set(area.id, swatch.id);
    else paint.delete(area.id);
    this.paint = paint;
    const picture = this.shape === 'picture';
    // A part of a shape counts in the colour it had, too.
    const changed = [...new Set([swatch.id, before ?? swatch.id])];
    this.emitChange(
      picture
        ? { [area.id]: painted ? swatch.id : '' }
        : Object.fromEntries(changed.map((id) => [id, this.#partsIn(id)])),
    );
    // A change of colour changes no state a screen reader says by itself.
    const count = [...paint.values()].filter((id) => id === swatch.id).length;
    this.announce(
      painted
        ? this.t(picture ? 'ui.painted' : 'ui.paintedCount', { name: area.name, color: swatch.name, count })
        : this.t('ui.cleared', { name: area.name }),
    );
  }

  #keydown(event: KeyboardEvent, i: number): void {
    if (event.key !== ' ' && event.key !== 'Enter') {
      this.#roving.keydown(event, i);
      return;
    }
    event.preventDefault();
    if (!event.repeat) this.#paint(i);
  }
}

export const colorElement: ElementRegistration = {
  manifest: colorManifest,
  element: ColorElement,
  messages: colorUiMessages,
};
