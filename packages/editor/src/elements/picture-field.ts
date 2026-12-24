import type { MessageParams } from '@astl/core';
import { PALETTE } from '@astl/tokens';
import {
  type CSSResultGroup,
  css,
  html,
  LitElement,
  nothing,
  type PropertyDeclarations,
  type PropertyValues,
  type SVGTemplateResult,
  svg,
  type TemplateResult,
} from 'lit';
import { type Authoring, refusalOf, suggestedAlt, type UploadedAsset } from '../authoring.js';
import type { InspectorChange } from '../edit.js';
import type {
  PicturePointModel,
  PicturePointsFieldModel,
  PictureRegionModel,
  PictureRegionsFieldModel,
} from '../inspect.js';
import { EDITOR_NAMESPACE } from '../messages.js';
import { addIcon, compactButtons, kitStyles } from './styles.js';

/** Fired with a FieldChange for the inspector to apply. */
export const FIELD_CHANGE = 'astl-field-change';

/** A change of the field, and the source id of the element it is for (an upload may end after the cursor moved). */
export interface FieldChange {
  readonly change: InspectorChange;
  readonly element: string | null;
}

type Field = PictureRegionsFieldModel | PicturePointsFieldModel;
type Shape = PictureRegionModel['shape'];
/** What the field says of its upload or pick: a key of the kit's catalog, or a host's own words (`UploadRefused`). */
type Status = { readonly key: string; readonly error: boolean; readonly text?: string | undefined };

/**
 * A finger's moves over the picture draw. Taken from the browser: Chromium on a touch screen makes a scroll of a quick
 * swipe, also where nothing scrolls, and spends the next tap on stopping it.
 */
const OWN_TOUCH: AddEventListenerOptions & EventListenerObject = {
  handleEvent: (event: Event): void => {
    if (event.cancelable) event.preventDefault();
  },
  passive: false,
};
const round = (n: number) => Math.round(Math.min(100, Math.max(0, n)) * 10) / 10;
const num = (n: number) => String(round(n));
/** Most zones, pins or polygon points the field lists (and polygons take): more are edited in the source. */
const MAX_LISTED = 64;
/** Palette slot of the n-th item (from 0), as a class: `c1` to `c8`. */
const slot = (index: number) => `c${(index % PALETTE.length) + 1}`;

/** The attributes that describe a zone of `shape` around the zone's centre: switching the shape keeps the centre. */
function reshaped(region: PictureRegionModel, shape: Shape): Record<string, string | null> {
  const box = boundsOf(region);
  const cx = (box.left + box.right) / 2;
  const cy = (box.top + box.bottom) / 2;
  const w = Math.max(1, box.right - box.left);
  const h = Math.max(1, box.bottom - box.top);
  const cleared = { x: null, y: null, width: null, height: null, r: null, points: null };
  if (shape === 'circle') return { ...cleared, shape, x: num(cx), y: num(cy), r: num(w / 2) };
  if (shape === 'polygon') {
    const points = [
      [box.left, box.top],
      [box.right, box.top],
      [box.right, box.bottom],
      [box.left, box.bottom],
    ];
    return { ...cleared, shape, points: points.map(([x = 0, y = 0]) => `${num(x)},${num(y)}`).join(' ') };
  }
  return { ...cleared, shape, x: num(cx - w / 2), y: num(cy - h / 2), width: num(w), height: num(h) };
}

/** A zone's bounding box in percent. */
function boundsOf(region: PictureRegionModel): { left: number; top: number; right: number; bottom: number } {
  if (region.shape === 'circle') {
    return {
      left: region.x - region.r,
      top: region.y - region.r,
      right: region.x + region.r,
      bottom: region.y + region.r,
    };
  }
  if (region.shape === 'polygon' && region.points.length > 0) {
    // A loop, not Math.min(...xs): a polygon of any size never overflows the call stack.
    const box = { left: 100, top: 100, right: 0, bottom: 0 };
    for (const [x, y] of region.points) {
      box.left = Math.min(box.left, x);
      box.top = Math.min(box.top, y);
      box.right = Math.max(box.right, x);
      box.bottom = Math.max(box.bottom, y);
    }
    return box;
  }
  return { left: region.x, top: region.y, right: region.x + region.width, bottom: region.y + region.height };
}

/** Where a zone's number sits: its centre. */
function anchorOf(region: PictureRegionModel): readonly [number, number] {
  const box = boundsOf(region);
  return [(box.left + box.right) / 2, (box.top + box.bottom) / 2];
}

/**
 * `<astl-picture-field>`: the inspector's `picture-regions` and `picture-points` fields. The picture (by address,
 * uploaded with the host's `uploadAsset` or chosen from its library, `pickPicture`) with its zones or pins drawn on
 * it in palette colours and numbered; drag on it to draw a zone, click to place a pin; and every value in number
 * fields, so nothing needs a pointer. Changes go to the inspector as `astl-field-change` events.
 */
export class AstlPictureField extends LitElement {
  static override properties: PropertyDeclarations = {
    field: { attribute: false },
    authoring: { attribute: false },
    element: { attribute: false },
  };

  static override styles: CSSResultGroup = [
    kitStyles,
    compactButtons,
    css`
      fieldset > button {
        align-self: flex-start;
      }
      fieldset {
        display: flex;
        flex-direction: column;
        gap: var(--astl-space-3);
        min-inline-size: 0;
        margin: 0;
        padding: var(--astl-space-3);
        border: var(--astl-outline-width) solid var(--astl-line);
        border-radius: var(--astl-radius-m);
      }
      legend {
        padding-inline: var(--astl-space-1);
        font-weight: 600;
      }
      label {
        display: flex;
        flex-direction: column;
        gap: var(--astl-space-1);
      }
      .canvas {
        position: relative;
        inline-size: 100%;
        touch-action: none;
        cursor: crosshair;
        user-select: none;
        border: var(--astl-outline-width) solid var(--astl-line);
        background: var(--astl-surface-raised);
      }
      .canvas img {
        display: block;
        inline-size: 100%;
        block-size: auto;
      }
      .canvas .blank {
        aspect-ratio: 4 / 3;
      }
      .canvas svg {
        position: absolute;
        inset: 0;
        inline-size: 100%;
        block-size: 100%;
        overflow: visible;
      }
      .shape {
        fill: var(--soft);
        fill-opacity: 0.4;
        stroke: var(--line);
        stroke-width: 2;
        vector-effect: non-scaling-stroke;
      }
      .shape.unflagged {
        fill-opacity: 0.15;
        stroke-dasharray: 6 4;
      }
      .draft {
        fill: none;
        stroke: var(--astl-ink);
        stroke-width: 2;
        stroke-dasharray: 4 3;
        vector-effect: non-scaling-stroke;
      }
      .badge {
        position: absolute;
        inset-inline-start: var(--x);
        inset-block-start: var(--y);
        transform: translate(-50%, -50%);
        display: inline-flex;
        align-items: center;
        justify-content: center;
        box-sizing: border-box;
        min-inline-size: 1.5rem;
        block-size: 1.5rem;
        padding-inline: var(--astl-space-1);
        border: var(--astl-outline-width) solid var(--line);
        border-radius: 999px;
        background: var(--astl-surface);
        color: var(--astl-ink);
        font-size: var(--astl-size-small);
        font-weight: 700;
        pointer-events: none;
      }
      .pin {
        border-width: calc(2 * var(--astl-outline-width));
      }
      .swatch {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        min-inline-size: 1.5rem;
        block-size: 1.5rem;
        margin-inline-end: var(--astl-space-2);
        border: calc(2 * var(--astl-outline-width)) solid var(--line);
        border-radius: 999px;
        background: var(--soft);
        font-weight: 700;
      }
      .items {
        display: flex;
        flex-direction: column;
        gap: var(--astl-space-3);
        margin: 0;
        padding: 0;
        list-style: none;
      }
      .numbers {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(7rem, 1fr));
        gap: var(--astl-space-2);
      }
      .numbers label {
        justify-content: flex-end;
      }
      .upload {
        display: flex;
        flex-direction: column;
        align-items: flex-start;
      }
      .upload :is(.note, .error) {
        margin-block-start: var(--astl-space-2);
      }
      .sources {
        display: flex;
        flex-wrap: wrap;
        gap: var(--astl-space-2);
      }
      .error {
        padding: var(--astl-space-2);
        border-inline-start: var(--astl-space-1) solid var(--astl-danger);
        background: var(--astl-danger-soft);
      }
      .vertex {
        display: flex;
        flex-wrap: wrap;
        align-items: flex-end;
        gap: var(--astl-space-2);
      }
      .vertex label {
        flex: 1 1 6rem;
      }
      .c1 { --line: var(--astl-palette-1); --soft: var(--astl-palette-1-soft); }
      .c2 { --line: var(--astl-palette-2); --soft: var(--astl-palette-2-soft); }
      .c3 { --line: var(--astl-palette-3); --soft: var(--astl-palette-3-soft); }
      .c4 { --line: var(--astl-palette-4); --soft: var(--astl-palette-4-soft); }
      .c5 { --line: var(--astl-palette-5); --soft: var(--astl-palette-5-soft); }
      .c6 { --line: var(--astl-palette-6); --soft: var(--astl-palette-6-soft); }
      .c7 { --line: var(--astl-palette-7); --soft: var(--astl-palette-7-soft); }
      .c8 { --line: var(--astl-palette-8); --soft: var(--astl-palette-8-soft); }
      @media (forced-colors: active) {
        .shape {
          fill: none;
          stroke: CanvasText;
        }
        .badge,
        .swatch {
          border-color: CanvasText;
        }
      }
    `,
  ];

  declare field: Field | null;
  declare authoring: Authoring | null;
  /** The source id of the element the field belongs to (the inspector sets it). */
  declare element: string | null;

  /** A zone being drawn: where the pointer went down and where it is, in percent. */
  #draft: { readonly x0: number; readonly y0: number; x1: number; y1: number } | null = null;
  /** Width over height of the picture (1 until it loads), so circles stay round. */
  #aspect = 1;
  #status: Status | null = null;
  /** Aborts the upload or the pick under way (its `signal`). */
  #abort: AbortController | null = null;

  constructor() {
    super();
    this.field = null;
    this.authoring = null;
    this.element = null;
  }

  protected override willUpdate(changed: PropertyValues<this>): void {
    // Another element's field: an upload message was about the one before.
    if (changed.has('element') && changed.get('element') !== undefined) this.#status = null;
  }

  #t(key: string, params?: MessageParams): string {
    return this.authoring?.t(EDITOR_NAMESPACE, key, params) ?? key;
  }

  #change(change: InspectorChange, element: string | null = this.element): void {
    this.dispatchEvent(new CustomEvent<FieldChange>(FIELD_CHANGE, { detail: { change, element } }));
  }

  /** Whether the URL policy allows the picture, asked as the engine and the player ask it: the element's attribute. */
  #allowed(field: Field, src: string): boolean {
    const context = { tag: field.elementTag, attribute: field.srcAttribute };
    return src.trim() !== '' && (this.authoring?.urlPolicy(src, context) ?? false);
  }

  /** A fresh local id for a new child: `<tag without astl->-<n>`. */
  #freshId(field: Field): string {
    const taken = new Set(
      field.kind === 'picture-points' ? field.points.map((p) => p.id) : field.regions.map((r) => r.id),
    );
    const prefix = field.tag.replace(/^astl-/, '');
    let n = 1;
    while (taken.has(`${prefix}-${n}`)) n++;
    return `${prefix}-${n}`;
  }

  #add(field: Field, at?: { x: number; y: number; width?: number; height?: number }): void {
    const id = this.#freshId(field);
    if (field.kind === 'picture-points') {
      const label = this.#t('field.point', { n: field.points.length + 1 });
      this.#change({
        kind: 'child-add',
        tag: field.tag,
        attributes: { id, x: num(at?.x ?? 50), y: num(at?.y ?? 50), label },
      });
      return;
    }
    const width = at?.width ?? 20;
    const height = at?.height ?? 20;
    const x = at === undefined ? 10 : at.x;
    const y = at === undefined ? 10 : at.y;
    // A zone that takes no other shape is written without one.
    const shape: Record<string, string> = field.shapes.length > 1 ? { shape: 'rect' } : {};
    this.#change({
      kind: 'child-add',
      tag: field.tag,
      attributes: { id, ...shape, x: num(x), y: num(y), width: num(width), height: num(height) },
    });
  }

  /**
   * Writes the address of an uploaded or picked picture into the field's attribute of `element`, if the policy allows,
   * and the alt text the host suggests into the element's alt attribute while that is empty.
   */
  #write(field: Field, asset: UploadedAsset, element: string | null): boolean {
    const src = typeof asset?.src === 'string' ? asset.src.trim() : '';
    if (!this.#allowed(field, src)) return false;
    this.#change({ kind: 'attribute', name: field.srcAttribute, value: src }, element);
    // The element's alt text as it is now: the author may have typed one while the upload ran.
    const now = this.element === element && this.field !== null ? this.field : field;
    const alt = suggestedAlt(asset);
    if (now.altAttribute !== null && now.alt.trim() === '' && alt !== '')
      this.#change({ kind: 'attribute', name: now.altAttribute, value: alt }, element);
    return true;
  }

  async #upload(field: Field, file: File): Promise<void> {
    const upload = this.authoring?.uploadAsset ?? null;
    if (upload === null) return;
    // The address goes to the element of this field, wherever the cursor is when the upload ends.
    const element = this.element;
    // Another upload or pick replaces this upload.
    this.#abort?.abort();
    const abort = new AbortController();
    this.#abort = abort;
    this.#status = { key: 'picture.uploading', error: false };
    this.requestUpdate();
    let status: Status;
    try {
      const asset = await upload(file, { signal: abort.signal });
      if (abort.signal.aborted) return;
      status = this.#write(field, asset, element)
        ? { key: 'picture.uploaded', error: false }
        : { key: 'picture.uploadBlocked', error: true };
    } catch (error) {
      if (abort.signal.aborted) return;
      status = { key: 'picture.uploadFailed', error: true, text: refusalOf(error) };
    }
    this.#abort = null;
    // Said where it happened only: the field may show another element by now.
    this.#status = this.element === element ? status : null;
    this.requestUpdate();
  }

  /** Opens the host's library (`pickPicture`) and writes the address it gives, as an upload does. */
  async #pick(field: Field): Promise<void> {
    const pick = this.authoring?.pickPicture ?? null;
    if (pick === null) return;
    const element = this.element;
    // Another upload or pick replaces this pick.
    this.#abort?.abort();
    const abort = new AbortController();
    this.#abort = abort;
    // What the field said was about an earlier upload or pick.
    this.#status = null;
    this.requestUpdate();
    let status: Status | null = null;
    try {
      const asset = await pick({ signal: abort.signal });
      if (abort.signal.aborted) return;
      // Null: the author closed the library, and nothing changes.
      if (asset != null) {
        status = this.#write(field, asset, element)
          ? { key: 'picture.picked', error: false }
          : { key: 'picture.pickBlocked', error: true };
      }
    } catch (error) {
      if (abort.signal.aborted) return;
      status = { key: 'picture.pickFailed', error: true, text: refusalOf(error) };
    }
    this.#abort = null;
    this.#status = this.element === element ? status : null;
    this.requestUpdate();
    // The focus goes back to the library's button, as the dialog gives it back: a host's modal restoring its own
    // cannot see into this shadow root, and the author's place would be lost.
    await this.updateComplete;
    if (this.isConnected) this.renderRoot.querySelector<HTMLElement>('[data-library]')?.focus();
  }

  /** Pointer position in percent of the picture: the canvas inside its border. */
  #at(event: PointerEvent): { x: number; y: number } {
    const canvas = event.currentTarget as HTMLElement;
    const box = canvas.getBoundingClientRect();
    return {
      x: round(((event.clientX - box.left - canvas.clientLeft) / Math.max(1, canvas.clientWidth)) * 100),
      y: round(((event.clientY - box.top - canvas.clientTop) / Math.max(1, canvas.clientHeight)) * 100),
    };
  }

  #down(event: PointerEvent): void {
    if (event.button !== 0) return;
    const { x, y } = this.#at(event);
    (event.currentTarget as HTMLElement).setPointerCapture?.(event.pointerId);
    this.#draft = { x0: x, y0: y, x1: x, y1: y };
  }

  #move(event: PointerEvent): void {
    if (this.#draft === null) return;
    const { x, y } = this.#at(event);
    this.#draft.x1 = x;
    this.#draft.y1 = y;
    this.requestUpdate();
  }

  #up(field: Field, event: PointerEvent): void {
    const draft = this.#draft;
    this.#draft = null;
    if (draft === null) return;
    const { x, y } = this.#at(event);
    if (field.kind === 'picture-points') {
      this.#add(field, { x, y });
      return;
    }
    const width = Math.abs(x - draft.x0);
    const height = Math.abs(y - draft.y0);
    // A click without a drag: a small zone around it.
    if (width < 2 && height < 2)
      this.#add(field, { x: draft.x0 - 5, y: draft.y0 - 5, width: 10, height: 10 });
    else this.#add(field, { x: Math.min(x, draft.x0), y: Math.min(y, draft.y0), width, height });
    this.requestUpdate();
  }

  /** A zone in its palette colour: solid, or dashed without the field's flag (a wrong place among right ones). */
  #shape(field: PictureRegionsFieldModel, region: PictureRegionModel): SVGTemplateResult {
    const unflagged = field.flag !== null && !region.flagged;
    const cls = `shape ${slot(region.index)}${unflagged ? ' unflagged' : ''}`;
    if (region.shape === 'circle') {
      return svg`<ellipse class=${cls} cx=${region.x} cy=${region.y} rx=${region.r} ry=${region.r * this.#aspect}></ellipse>`;
    }
    if (region.shape === 'polygon') {
      return svg`<polygon class=${cls} points=${region.points.map(([x, y]) => `${x},${y}`).join(' ')}></polygon>`;
    }
    return svg`<rect class=${cls} x=${region.x} y=${region.y} width=${region.width} height=${region.height}></rect>`;
  }

  #badge(index: number, [x, y]: readonly [number, number], pin: boolean): TemplateResult {
    return html`<span
      class="badge ${pin ? 'pin ' : ''}${slot(index)}"
      aria-hidden="true"
      data-x=${x}
      data-y=${y}
      >${index + 1}</span
    >`;
  }

  protected override updated(changed: PropertyValues<this>): void {
    super.updated(changed);
    // Badges are placed through the CSSOM: a strict Content Security Policy blocks a style attribute, which Lit's
    // styleMap writes on its first render.
    for (const badge of this.renderRoot.querySelectorAll<HTMLElement>('.badge')) {
      badge.style.setProperty('--x', `${badge.dataset.x}%`);
      badge.style.setProperty('--y', `${badge.dataset.y}%`);
    }
  }

  #canvas(field: Field): TemplateResult {
    const draft = this.#draft;
    const shown = this.#allowed(field, field.src);
    const shapes = field.kind === 'picture-regions' ? field.regions.map((r) => this.#shape(field, r)) : [];
    const badges =
      field.kind === 'picture-regions'
        ? field.regions.map((r) => this.#badge(r.index, anchorOf(r), false))
        : field.points.map((p) => this.#badge(p.index, [p.x, p.y], true));
    return html`<div
      class="canvas"
      dir="ltr"
      @pointerdown=${(event: PointerEvent) => this.#down(event)}
      @pointermove=${(event: PointerEvent) => this.#move(event)}
      @pointerup=${(event: PointerEvent) => this.#up(field, event)}
      @touchmove=${OWN_TOUCH}
      @pointercancel=${() => {
        this.#draft = null;
        this.requestUpdate();
      }}
    >
      ${
        shown
          ? html`<img
              src=${field.src}
              alt=""
              referrerpolicy="no-referrer"
              draggable="false"
              @load=${(event: Event) => {
                const img = event.target as HTMLImageElement;
                if (img.naturalHeight > 0) this.#aspect = img.naturalWidth / img.naturalHeight;
                this.requestUpdate();
              }}
            />`
          : html`<div class="blank"></div>`
      }
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" focusable="false">
        ${shapes}
        ${
          draft === null || field.kind === 'picture-points'
            ? nothing
            : svg`<rect class="draft" x=${Math.min(draft.x0, draft.x1)} y=${Math.min(draft.y0, draft.y1)}
                width=${Math.abs(draft.x1 - draft.x0)} height=${Math.abs(draft.y1 - draft.y0)}></rect>`
        }
      </svg>
      ${badges}
    </div>`;
  }

  /** Says that only the first items are listed, when there are more. */
  #more(count: number): TemplateResult | typeof nothing {
    return count > MAX_LISTED
      ? html`<p class="note">${this.#t('field.more', { shown: MAX_LISTED, count })}</p>`
      : nothing;
  }

  #number(label: string, value: number, commit: (value: string) => void): TemplateResult {
    return html`<label>
      ${label}
      <input
        type="number"
        min="0"
        max="100"
        step="0.1"
        .value=${num(value)}
        @change=${(event: Event) => {
          const raw = (event.target as HTMLInputElement).value;
          if (raw !== '' && Number.isFinite(Number(raw))) commit(num(Number(raw)));
        }}
      />
    </label>`;
  }

  #labelField(field: Field, index: number, value: string): TemplateResult {
    const optional = field.kind === 'picture-regions';
    return html`<label>
      ${this.#t(optional ? 'field.label.optional' : 'field.label')}
      <input
        type="text"
        dir="auto"
        .value=${value}
        @change=${(event: Event) => {
          const text = (event.target as HTMLInputElement).value.trim();
          this.#change({
            kind: 'child-attributes',
            tag: field.tag,
            index,
            attributes: { label: text === '' && optional ? null : text },
          });
        }}
      />
    </label>`;
  }

  #region(field: PictureRegionsFieldModel, region: PictureRegionModel): TemplateResult {
    const n = region.index + 1;
    const set = (attributes: Record<string, string | null>) =>
      this.#change({ kind: 'child-attributes', tag: field.tag, index: region.index, attributes });
    const points = region.points;
    const setPoints = (next: readonly (readonly [number, number])[]) =>
      set({ points: next.map(([x, y]) => `${num(x)},${num(y)}`).join(' ') });
    const numbers =
      region.shape === 'circle'
        ? [
            this.#number(this.#t('field.cx'), region.x, (x) => set({ x })),
            this.#number(this.#t('field.cy'), region.y, (y) => set({ y })),
            this.#number(this.#t('field.r'), region.r, (r) => set({ r })),
          ]
        : region.shape === 'rect'
          ? [
              this.#number(this.#t('field.x'), region.x, (x) => set({ x })),
              this.#number(this.#t('field.y'), region.y, (y) => set({ y })),
              this.#number(this.#t('field.width'), region.width, (width) => set({ width })),
              this.#number(this.#t('field.height'), region.height, (height) => set({ height })),
            ]
          : [];
    return html`<li data-index=${region.index}>
      <fieldset>
        <legend><span class="swatch ${slot(region.index)}" aria-hidden="true">${n}</span>${this.#t('field.region', { n })}</legend>
        ${
          // Only zones that take more than one shape choose theirs.
          field.shapes.length > 1
            ? html`<label>
                ${this.#t('field.shape')}
                <select
                  @change=${(event: Event) => set(reshaped(region, (event.target as HTMLSelectElement).value as Shape))}
                >
                  ${field.shapes.map(
                    (shape) =>
                      html`<option value=${shape} ?selected=${shape === region.shape}>${this.#t(`field.shape.${shape}`)}</option>`,
                  )}
                </select>
              </label>`
            : nothing
        }
        ${numbers.length > 0 ? html`<div class="numbers">${numbers}</div>` : nothing}
        ${
          region.shape === 'polygon'
            ? html`<ol class="items">
                  ${points.slice(0, MAX_LISTED).map(
                    ([x, y], k) => html`<li class="vertex">
                      ${this.#number(this.#t('field.vertex.x', { n: k + 1 }), x, (value) =>
                        setPoints(points.map((p, j) => (j === k ? [Number(value), p[1]] : p))),
                      )}
                      ${this.#number(this.#t('field.vertex.y', { n: k + 1 }), y, (value) =>
                        setPoints(points.map((p, j) => (j === k ? [p[0], Number(value)] : p))),
                      )}
                      <button
                        type="button"
                        ?disabled=${points.length <= 3}
                        @click=${() => setPoints(points.filter((_, j) => j !== k))}
                      >
                        ${this.#t('field.vertex.remove', { n: k + 1 })}
                      </button>
                    </li>`,
                  )}
                </ol>
                ${this.#more(points.length)}
                <button
                  type="button"
                  class="add"
                  ?disabled=${points.length >= MAX_LISTED}
                  @click=${() => {
                    const [lx, ly] = points[points.length - 1] ?? [50, 50];
                    setPoints([...points, [round(lx + 5), round(ly + 5)]]);
                  }}
                >
                  ${addIcon}${this.#t('field.vertex.add')}
                </button>`
            : nothing
        }
        ${this.#labelField(field, region.index, region.label)}
        <button type="button" @click=${() => this.#change({ kind: 'child-remove', tag: field.tag, index: region.index })}>
          ${this.#t('field.region.remove', { n })}
        </button>
      </fieldset>
    </li>`;
  }

  #point(field: PicturePointsFieldModel, point: PicturePointModel): TemplateResult {
    const n = point.index + 1;
    const set = (attributes: Record<string, string | null>) =>
      this.#change({ kind: 'child-attributes', tag: field.tag, index: point.index, attributes });
    return html`<li data-index=${point.index}>
      <fieldset>
        <legend><span class="swatch ${slot(point.index)}" aria-hidden="true">${n}</span>${this.#t('field.point', { n })}</legend>
        <div class="numbers">
          ${this.#number(this.#t('field.x'), point.x, (x) => set({ x }))}
          ${this.#number(this.#t('field.y'), point.y, (y) => set({ y }))}
        </div>
        ${this.#labelField(field, point.index, point.label)}
        <button type="button" @click=${() => this.#change({ kind: 'child-remove', tag: field.tag, index: point.index })}>
          ${this.#t('field.point.remove', { n })}
        </button>
      </fieldset>
    </li>`;
  }

  protected override render(): TemplateResult | typeof nothing {
    const field = this.field;
    if (field === null || this.authoring === null) return nothing;
    const regions = field.kind === 'picture-regions';
    const upload = this.authoring.uploadAsset !== null;
    const library = this.authoring.pickPicture !== null;
    const status = this.#status;
    const said = status === null ? '' : (status.text ?? this.#t(status.key));
    return html`<fieldset data-tag=${field.tag}>
      <legend>${field.label}</legend>
      ${field.help === null ? nothing : html`<p class="note">${field.help}</p>`}
      <label>
        ${this.#t('field.picture.src')}
        <input
          type="url"
          autocomplete="off"
          .value=${field.src}
          @change=${(event: Event) => {
            const value = (event.target as HTMLInputElement).value.trim();
            this.#change({ kind: 'attribute', name: field.srcAttribute, value: value === '' ? null : value });
          }}
        />
      </label>
      ${
        upload || library
          ? html`<div class="upload">
              <div class="sources">
                ${
                  upload
                    ? html`<button
                        type="button"
                        @click=${() => this.renderRoot.querySelector<HTMLInputElement>('input[type="file"]')?.click()}
                      >
                        ${this.#t('picture.file')}
                      </button>`
                    : nothing
                }
                ${
                  library
                    ? html`<button type="button" data-library @click=${() => void this.#pick(field)}>
                        ${this.#t('picture.library')}
                      </button>`
                    : nothing
                }
              </div>
              ${
                upload
                  ? html`<input
                      type="file"
                      accept="image/*"
                      hidden
                      @change=${(event: Event) => {
                        const input = event.target as HTMLInputElement;
                        const file = input.files?.[0];
                        input.value = '';
                        if (file !== undefined) void this.#upload(field, file);
                      }}
                    />`
                  : nothing
              }
              <div role="status">${status !== null && !status.error ? html`<p class="note">${said}</p>` : nothing}</div>
              <div role="alert">${status?.error ? html`<p class="error">${said}</p>` : nothing}</div>
            </div>`
          : html`<p class="note">${this.#t('picture.urlOnly')}</p>`
      }
      ${this.#canvas(field)}
      <p class="note">${this.#t(regions ? 'field.regions.draw' : 'field.points.place')}</p>
      <ol class="items">
        ${
          regions
            ? field.regions.slice(0, MAX_LISTED).map((r) => this.#region(field, r))
            : field.points.slice(0, MAX_LISTED).map((p) => this.#point(field, p))
        }
      </ol>
      ${this.#more(regions ? field.regions.length : field.points.length)}
      <button type="button" data-add @click=${() => this.#add(field)}>
        ${addIcon}${this.#t(regions ? 'field.region.add' : 'field.point.add')}
      </button>
    </fieldset>`;
  }
}
