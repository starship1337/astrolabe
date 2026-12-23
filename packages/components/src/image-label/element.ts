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
  type TemplateResult,
} from 'lit';
import { ifDefined } from 'lit/directives/if-defined.js';
import { live } from 'lit/directives/live.js';
import { repeat } from 'lit/directives/repeat.js';
import { blockStyles } from '../block-styles.js';
import { aspectOf, percent, pictureStyles, renderPicture } from '../picture-view.js';
import { rems, WidthWatch } from '../width-watch.js';
import { imageLabelManifest } from './manifest.js';
import { imageLabelUiMessages } from './ui-messages.js';

/** Longest answer a field takes, as on a gap. */
const MAX_LENGTH = 500;

/**
 * `<astl-image-label>`: the picture with numbered pins, and a native text field per pin beside it (below it when the
 * element is narrow). Focusing a field highlights its pin; pressing a pin focuses its field. Pins are for the pointer
 * only and hidden from assistive technology: the fields carry the numbers and the state. Locked, the fields are read
 * only, so the answers stay readable and focusable. Slots: one per pin, its typed answer.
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
   * The fieldset's room is 34rem or more. Measured, not queried: as a size container the fieldset took no width in a
   * float or in any other box sized by its content (0 px).
   */
  declare protected wide: boolean;
  readonly #width = new WidthWatch((width) => {
    this.wide = rems(width) >= 34;
  });

  constructor() {
    super();
    this.values = new Map();
    this.active = null;
    this.loaded = null;
    this.wide = false;
  }

  override connectedCallback(): void {
    super.connectedCallback();
    if (this.hasUpdated) this.#width.watch(this.renderRoot.querySelector('.astl-width-mark'));
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    this.#width.stop();
  }

  protected override updated(): void {
    this.#width.watch(this.renderRoot.querySelector('.astl-width-mark'));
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

  protected override render(): TemplateResult {
    const ui = this.uiLanguage;
    const pins = this.pins;
    return html`<fieldset part="image-label" ?data-wide=${this.wide}>
      <legend part="prompt">
        <slot data-tag="astl-prompt"></slot>
        <span class="hint" lang=${ui.lang}><bdi>${this.t('ui.hint')}</bdi></span>
      </legend>
      <div class="astl-width-mark"></div>
      <div class="layout">
        ${renderPicture(
          this,
          aspectOf(this, this.loaded),
          (loaded) => {
            this.loaded = loaded;
          },
          pins.map(
            (pin, i) => html`<span
              class="pin point"
              part="pin"
              aria-hidden="true"
              data-pin=${pin.id}
              ?data-active=${this.active === pin.id}
              ${styles(percent({ x: Number(pin.getAttribute('x')) || 0, y: Number(pin.getAttribute('y')) || 0 }))}
              @click=${() => this.renderRoot.querySelector<HTMLInputElement>(`input[data-pin="${CSS.escape(pin.id)}"]`)?.focus()}
              >${i + 1}</span
            >`,
          ),
          { alt: this.getAttribute('alt') ?? '' },
        )}
        <ol class="answers" part="answers">
          ${repeat(
            pins,
            (pin) => pin.id,
            (pin, i) => this.#renderField(pin.id, i),
          )}
        </ol>
      </div>
      ${this.renderGroupVerdict()}
    </fieldset>`;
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
              ${verdictIcon('correct')}<span class="astl-solution-label">${this.t('ui.solution')}</span>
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
