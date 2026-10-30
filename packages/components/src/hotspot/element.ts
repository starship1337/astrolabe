import {
  type Answers,
  type ComponentManifest,
  FLAG_SELECTED,
  type MessageCatalog,
  type Units,
} from '@astrolabe/core';
import { AstlElement, type ElementRegistration } from '@astrolabe/player';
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
} from 'lit';
import { ifDefined } from 'lit/directives/if-defined.js';
import { live } from 'lit/directives/live.js';
import { blockStyles } from '../block-styles.js';
import { areaOf, boundsOf, centreOf, type Region, readRegion } from '../picture.js';
import { aspectOf, percent, pictureStyles, renderPicture, styles } from '../picture-view.js';
import { hotspotManifest } from './manifest.js';
import { hotspotUiMessages } from './ui-messages.js';

interface Area {
  readonly el: HTMLElement;
  readonly index: number;
  readonly region: Region;
}

/**
 * An area's shape in its own box: a rectangle fills it, a circle's box is square (so the circle stays round), a
 * polygon's points are placed in its bounding box.
 */
function shapeOf({ region }: Area, aspect: number): SVGTemplateResult {
  if (region.shape === 'rect') return svg`<rect class="shape" width="100" height="100"></rect>`;
  if (region.shape === 'circle')
    return svg`<ellipse class="shape" cx="50" cy="50" rx="50" ry="50"></ellipse>`;
  const box = boundsOf(region, aspect);
  const w = Math.max(box.right - box.left, 1e-6);
  const h = Math.max(box.bottom - box.top, 1e-6);
  const points = region.points.map(([x, y]) => `${((x - box.left) / w) * 100},${((y - box.top) / h) * 100}`);
  return svg`<polygon class="shape" points=${points.join(' ')}></polygon>`;
}

/**
 * `<astl-hotspot>`: the picture with an invisible native radio button (single) or checkbox (`multiple`) over each
 * area, so the browser gives the keyboard behaviour: Tab to the areas, Space picks; in a radio group the arrow keys
 * pick the next one. Picking a picked area again undoes it, with a radio too. A tap or a click on an area does the
 * same. A picked area gets a marker at its centre; areas are invisible otherwise (outlined under the pointer with
 * `outline`). Larger areas lie lower, so a small area inside a large one stays on top. Slots: one flag per area.
 */
export class HotspotElement extends AstlElement {
  static override manifest: ComponentManifest = hotspotManifest;
  static override messages: readonly MessageCatalog[] = hotspotUiMessages;
  static override shadowRootOptions: ShadowRootInit = {
    ...LitElement.shadowRootOptions,
    slotAssignment: 'manual',
  };

  static override properties: PropertyDeclarations = {
    picked: { state: true },
    loaded: { state: true },
  };

  // Notes on the rules are JS comments between css parts: inside a css literal they would ship to every student.
  static override styles: CSSResultGroup = [
    // The picture between the task and the group verdict line, which the fieldset's gap spaces.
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
    // An area's box takes the pointer on its shape only (the SVG shape), so a press next to a circle or a polygon
    // reaches the area below; no double-tap zoom on it, so a tap picks at once. A circle's box is square in pixels:
    // its radius is a share of the picture's width.
    css`
      .region {
        pointer-events: none;
      }
      .region[data-shape='circle'] {
        inline-size: calc(2 * var(--r));
        block-size: auto;
        aspect-ratio: 1;
        border-radius: 50%;
        translate: 0 -50%;
      }
      .region svg {
        position: absolute;
        inset: 0;
        inline-size: 100%;
        block-size: 100%;
        overflow: visible;
      }
      .shape {
        fill: transparent;
        stroke: transparent;
        stroke-width: calc(2 * var(--astl-outline-width));
        vector-effect: non-scaling-stroke;
        pointer-events: all;
        cursor: pointer;
        touch-action: manipulation;
      }
      .region[data-locked] .shape {
        cursor: default;
      }
      :host([outline]) .region:not([data-locked]) .shape:hover,
      .region:has(:focus-visible) .shape {
        stroke: var(--astl-accent);
      }
      .region[data-solution] .shape {
        stroke: var(--astl-success);
        stroke-width: var(--astl-focus-width);
      }
      .region[data-solution]:not([data-picked]) .shape {
        stroke-dasharray: 2 4;
        stroke-linecap: round;
      }
      .region[data-solution] svg {
        filter: drop-shadow(0 0 1px var(--astl-surface)) drop-shadow(0 0 1px var(--astl-surface));
      }
    `,
    // A marker at a picked area's centre: a ring with a dot (a shape, never colour alone), or the verdict icon in a
    // ring of the verdict's colour and style. A right place left unpicked (missed) looks apart from a found one: its
    // outline dotted (above), no tick, and its own word on a label. Neither takes the pointer: a press goes to the area
    // below. Both sit on the surface colour with a halo, so they show on light and dark pictures.
    css`
      .marker,
      .mark {
        --size: 1.75rem;
        box-sizing: border-box;
        display: grid;
        place-items: center;
        inline-size: var(--size);
        block-size: var(--size);
        border: var(--astl-focus-width) solid var(--astl-selected);
        border-radius: 50%;
        background: var(--astl-surface);
        color: var(--astl-selected);
        pointer-events: none;
        z-index: 100;
      }
      .dot {
        inline-size: 0.6rem;
        block-size: 0.6rem;
        border-radius: 50%;
        background: currentColor;
      }
      .marker[data-verdict] {
        background: var(--astl-verdict-soft);
      }
      .marker .astl-verdict-icon,
      .mark .astl-verdict-icon {
        inline-size: 1rem;
        block-size: 1rem;
      }
      .mark {
        inline-size: auto;
        padding-inline: var(--astl-space-2);
        border-width: var(--astl-outline-width);
        border-color: var(--astl-success);
        border-radius: var(--astl-radius-pill);
        color: var(--astl-ink);
        font-size: var(--astl-size-small);
        font-weight: 600;
        white-space: nowrap;
      }
      .marker,
      .mark {
        box-shadow: 0 0 0 var(--astl-outline-width) var(--astl-surface);
      }
      @media (forced-colors: active) {
        .shape {
          stroke: transparent;
        }
        :host([outline]) .region:not([data-locked]) .shape:hover,
        .region:has(:focus-visible) .shape,
        .region[data-solution] .shape {
          stroke: Highlight;
        }
        .dot {
          background: CanvasText;
        }
      }
    `,
    pictureStyles,
    blockStyles,
  ];

  /** Picked area ids. */
  declare protected picked: ReadonlySet<string>;
  /** The loaded picture's width over its height; null until it loads. */
  declare protected loaded: number | null;

  constructor() {
    super();
    this.picked = new Set();
    this.loaded = null;
  }

  get multiple(): boolean {
    return this.booleanAttribute('multiple');
  }

  /** `<astl-hotspot-region>` children, in view order (reading order of their centres). */
  get regions(): readonly HTMLElement[] {
    return this.childElements('astl-hotspot-region');
  }

  get slotIds(): readonly string[] {
    return this.id === '' ? [] : this.regions.map((region) => region.id);
  }

  getAnswers(): Answers {
    return this.id === '' ? {} : Object.fromEntries([...this.picked].map((id) => [id, FLAG_SELECTED]));
  }

  /** Flags other than "true" clear an area; with one right place, a picked area replaces the one before. */
  setAnswers(answers: Answers): void {
    const known = new Set(this.regions.map((region) => region.id));
    let next = new Set(this.picked);
    for (const [id, value] of Object.entries(answers)) {
      if (!known.has(id)) continue;
      if (value !== FLAG_SELECTED) next.delete(id);
      else if (this.multiple) next.add(id);
      else next = new Set([id]);
    }
    this.picked = next;
  }

  units(): Units {
    return { answered: this.picked.size > 0 ? 1 : 0, total: 1 };
  }

  protected override render(): TemplateResult {
    const ui = this.uiLanguage;
    const multiple = this.multiple;
    const aspect = aspectOf(this, this.loaded);
    const areas: Area[] = this.regions.map((el, index) => ({
      el,
      index,
      region: readRegion((name) => el.getAttribute(name)),
    }));
    // Larger areas lie lower, so a small area inside a large one stays on top and can be picked.
    const lower = [...areas].sort((a, b) => areaOf(b.region, aspect) - areaOf(a.region, aspect));
    const layer = new Map(lower.map((area, i) => [area.el.id, i + 1]));
    return html`<fieldset part="hotspot">
      <legend part="prompt">
        <slot data-tag="astl-prompt"></slot>
        <span class="hint" lang=${ui.lang}><bdi>${this.t(multiple ? 'ui.multiple' : 'ui.single')}</bdi></span>
      </legend>
      <span class="astl-vh" id="instructions" lang=${ui.lang} dir=${ui.dir}>${this.t('ui.instructions')}</span>
      ${renderPicture(
        this,
        aspect,
        (loaded) => {
          this.loaded = loaded;
        },
        [
          ...areas.map((area) => this.#renderRegion(area, aspect, layer.get(area.el.id) ?? 0)),
          ...areas.map((area) => this.#renderMarker(area)),
        ],
        {
          role: multiple ? 'group' : 'radiogroup',
          label: this.getAttribute('alt') ?? '',
          describedBy: this.disabled ? undefined : 'instructions',
        },
      )}
      ${this.renderGroupVerdict()}
    </fieldset>`;
  }

  /** Whether the solution marks an area: a right place left unpicked (a picked one has its marker). */
  #solutionMark(id: string): boolean {
    return this.solution?.[id] === FLAG_SELECTED && !this.picked.has(id);
  }

  #renderRegion(area: Area, aspect: number, layer: number): TemplateResult {
    const { el, index, region } = area;
    const id = el.id;
    const checked = this.picked.has(id);
    const verdict = checked ? this.slotVerdict(id) : null;
    const solution = this.solution?.[id] === FLAG_SELECTED;
    const label = el.getAttribute('label')?.trim() ?? '';
    const describedBy = [
      verdict === null ? '' : `verdict-${index}`,
      this.#solutionMark(id) ? `solution-${index}` : '',
    ]
      .filter((ref) => ref !== '')
      .join(' ');
    const box = boundsOf(region, aspect);
    const place =
      region.shape === 'circle'
        ? percent({ x: region.x - region.r, y: region.y, r: region.r })
        : percent({ x: box.left, y: box.top, w: box.right - box.left, h: box.bottom - box.top });
    return html`<div
      class="region box astl-ring"
      part="region"
      data-region=${id}
      data-shape=${region.shape}
      ?data-picked=${checked}
      ?data-solution=${solution}
      ?data-locked=${this.disabled}
      ${styles({ ...place, 'z-index': String(layer) })}
      @click=${() => this.#toggle(id)}
    >
      <input
        class="astl-vh"
        type=${this.multiple ? 'checkbox' : 'radio'}
        name="hotspot"
        value=${id}
        .checked=${live(checked)}
        ?disabled=${this.disabled}
        aria-label=${label || this.t('ui.area', { n: index + 1 })}
        lang=${label === '' ? this.uiLanguage.lang : nothing}
        aria-describedby=${describedBy === '' ? nothing : describedBy}
        @click=${(event: MouseEvent) => {
          event.stopPropagation();
          this.#toggle(id);
        }}
        @change=${(event: Event) => {
          // An arrow key in a radio group checks the next radio; a click is not promised for it.
          if ((event.target as HTMLInputElement).checked && !this.picked.has(id)) this.#toggle(id);
        }}
        @keyup=${(event: KeyboardEvent) => {
          // Space on a checked radio does nothing natively: here it undoes the pick, as on a checkbox. Prevented, so
          // the browser does not click the radio it finds unchecked by then.
          if (event.key !== ' ' || this.multiple || !checked) return;
          event.preventDefault();
          this.#toggle(id);
        }}
      />
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" focusable="false">
        ${shapeOf(area, aspect)}
      </svg>
    </div>`;
  }

  #renderMarker({ el, index, region }: Area): TemplateResult | typeof nothing {
    const id = el.id;
    const [x, y] = centreOf(region);
    if (this.picked.has(id)) {
      const verdict = this.slotVerdict(id);
      return html`<span
        class="marker point astl-box"
        part="marker"
        data-marker=${id}
        data-verdict=${ifDefined(verdict ?? undefined)}
        ${styles(percent({ x, y }))}
        >${
          verdict === null
            ? html`<span class="dot"></span>`
            : this.renderVerdict(verdict, { hiddenWord: true, id: `verdict-${index}` })
        }</span
      >`;
    }
    if (!this.#solutionMark(id)) return nothing;
    const ui = this.uiLanguage;
    return html`<span class="mark point" part="solution" data-mark=${id} ${styles(percent({ x, y }))}
      ><span id="solution-${index}" lang=${ui.lang} dir=${ui.dir}
        ><span class="astl-vh">${this.t('ui.solution')}, </span>${this.t('ui.missed')}</span
      ></span
    >`;
  }

  /** Picks area `id`, or undoes its pick; with one right place, a new pick replaces the one before. */
  #toggle(id: string): void {
    if (this.disabled) return;
    if (this.picked.has(id)) {
      const next = new Set(this.picked);
      next.delete(id);
      this.picked = next;
      this.emitChange({ [id]: '' });
      return;
    }
    const before = this.multiple ? [] : [...this.picked];
    this.picked = this.multiple ? new Set([...this.picked, id]) : new Set([id]);
    this.emitChange({ ...Object.fromEntries(before.map((old) => [old, ''])), [id]: FLAG_SELECTED });
  }
}

export const hotspotElement: ElementRegistration = {
  manifest: hotspotManifest,
  element: HotspotElement,
  messages: hotspotUiMessages,
};
