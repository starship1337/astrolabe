import {
  BOX_ICONS,
  BOX_TITLE_PLACES,
  BOX_VARIANTS,
  BUBBLE_SIDES,
  CHART_ICONS,
  CHART_TYPES,
  CHART_VARIANTS,
  DIAGRAM_SHAPES,
  DIAGRAM_VARIANTS,
  type EditorBubbleAttribute,
  type EditorBubbleCommand,
  type EditorBubbleEdit,
  type EditorBubblePicture,
  type EditorChartAttribute,
  type EditorChartEdit,
  type EditorDiagramEdit,
  type EditorFrameAttribute,
  type EditorFrameEdit,
  type EditorLayoutEdit,
  type EditorLayoutShape,
  type EditorNoteEdit,
  type EditorStepsCommand,
  type EditorStepsEdit,
  type EditorStyleChanges,
  type EditorStyleRule,
  type EditorStyleTarget,
  type EditorStyleTargetKind,
  type EditorTableCommand,
  type EditorTableEdit,
  MAX_BADGE_PALETTE,
  NOTE_FOR_ATTRIBUTE,
  NOTE_KINDS,
  PAPERS,
  RULE_TAG,
  STEPS_VARIANTS,
} from '@astl/core';
import {
  cleanStyle,
  MAX_STYLE_LENGTH,
  mergeStyles,
  STYLE_PROPERTIES,
  styleText,
} from '@astl/core/declarations';
import {
  type CSSResultGroup,
  css,
  html,
  nothing,
  type PropertyDeclarations,
  type PropertyValues,
  type TemplateResult,
} from 'lit';
import { live } from 'lit/directives/live.js';
import { noteTargetName } from '../authoring.js';
import { styleMessages } from '../style-messages.js';
import { LAYOUT_SHAPES } from '../style-model.js';
import { PLACEMENTS, type Placement, positionChanges, positionOf, widthChanges } from '../style-placing.js';
import { AuthoringElement } from './base.js';
import { colorControl, colorStyles } from './color-control.js';
import type { AstlPictureDialog } from './picture-dialog.js';
import { inheritTokens, kitStyles } from './styles.js';

/** A field of the form, table-driven: one property, with the control its values ask for. */
type Field =
  | {
      readonly kind: 'number';
      readonly property: string;
      readonly unit: 'px' | '%' | '';
      readonly min: number;
      readonly max: number;
      readonly step?: number;
    }
  | { readonly kind: 'select'; readonly property: string; readonly options: readonly string[] }
  | { readonly kind: 'font'; readonly property: 'font-family' }
  | { readonly kind: 'color'; readonly property: string }
  | { readonly kind: 'position'; readonly property: 'position' };

type Section = 'text' | 'box' | 'spacing' | 'size' | 'line';

const FONT: Field = { kind: 'font', property: 'font-family' };
const WIDTH: Field = { kind: 'number', property: 'width', unit: '%', min: 1, max: 100 };
const POSITION: Field = { kind: 'position', property: 'position' };

const TEXT_FIELDS: readonly Field[] = [
  FONT,
  { kind: 'number', property: 'font-size', unit: 'px', min: 10, max: 96 },
  { kind: 'select', property: 'font-weight', options: ['normal', 'bold'] },
  { kind: 'select', property: 'font-style', options: ['normal', 'italic'] },
  { kind: 'color', property: 'color' },
  { kind: 'select', property: 'text-align', options: ['start', 'center', 'end', 'justify'] },
  { kind: 'number', property: 'line-height', unit: '', min: 0.8, max: 4, step: 0.05 },
];
const BOX_FIELDS: readonly Field[] = [
  { kind: 'color', property: 'background-color' },
  { kind: 'number', property: 'border-width', unit: 'px', min: 0, max: 16 },
  { kind: 'select', property: 'border-style', options: ['none', 'solid', 'dashed', 'dotted', 'double'] },
  { kind: 'color', property: 'border-color' },
  { kind: 'number', property: 'border-radius', unit: 'px', min: 0, max: 128 },
];
const MARGIN_FIELDS: readonly Field[] = [
  { kind: 'number', property: 'margin-block-start', unit: 'px', min: 0, max: 128 },
  { kind: 'number', property: 'margin-block-end', unit: 'px', min: 0, max: 128 },
];
const SPACING_FIELDS: readonly Field[] = [
  { kind: 'number', property: 'padding', unit: 'px', min: 0, max: 64 },
  ...MARGIN_FIELDS,
];
/** A rule is its top border: its colour, its kind of line and how thick it is. */
const LINE_FIELDS: readonly Field[] = [
  { kind: 'color', property: 'border-block-start-color' },
  {
    kind: 'select',
    property: 'border-block-start-style',
    options: ['solid', 'dashed', 'dotted', 'double'],
  },
  { kind: 'number', property: 'border-block-start-width', unit: 'px', min: 1, max: 16 },
];

/** What each kind of element can sensibly change, in the order it comes to mind; the first section starts open. */
const sectionsOf = (
  kind: EditorStyleTargetKind | 'tag' | 'named',
  inFigure: boolean,
): readonly (readonly [Section, readonly Field[]])[] => {
  const text: [Section, readonly Field[]] = ['text', TEXT_FIELDS];
  const box: [Section, readonly Field[]] = ['box', BOX_FIELDS];
  const spacing: [Section, readonly Field[]] = ['spacing', SPACING_FIELDS];
  const place: [Section, readonly Field[]] = ['size', [POSITION, WIDTH]];
  switch (kind) {
    case 'picture':
      // A figure's picture fills the figure, which is what sits on the page.
      return inFigure ? [box] : [place, box];
    case 'figure':
      return [place, box, spacing, text];
    case 'layout':
      return [
        [
          'size',
          [
            { kind: 'number', property: 'gap', unit: 'px', min: 0, max: 64 },
            {
              kind: 'select',
              property: 'align-items',
              options: ['stretch', 'start', 'center', 'end'],
            },
          ],
        ],
        box,
        spacing,
        text,
      ];
    case 'column':
      return [
        ['size', [{ kind: 'number', property: 'flex-grow', unit: '', min: 0, max: 12 }]],
        box,
        spacing,
        text,
      ];
    case 'frame':
      // Its colour, look and title are its own fields; an author's style can draw another border, a radius, a shadow.
      return [box, spacing, text];
    case 'steps':
      // Their look, colours and order are their own commands; their style spaces them and sets their text and ground.
      return [box, spacing, text];
    case 'bubble':
      // Who speaks, its side and its colour are its own fields; its style draws the box of its words another way.
      return [box, spacing, text];
    case 'note':
      // Its kind, its colour and what it points at are its own fields; its style draws its card another way.
      return [box, spacing, text];
    case 'table':
      // Its rows, columns, cells and headers are its own commands; its style draws its border, corners and ground.
      return [box, spacing, text];
    case 'diagram':
      // Its shape, look and boxes are its own commands; its style spaces it and sets its text.
      return [spacing, text];
    case 'chart':
      // Its type, axis, numbers, table and look are its own fields; its style spaces it and sets its text and face.
      return [spacing, text];
    case 'component':
      // Placed as a picture is: an exercise can float with text beside it.
      return [text, box, spacing, place];
    case 'rule':
      return [
        ['line', LINE_FIELDS],
        ['size', [WIDTH]],
        ['spacing', MARGIN_FIELDS],
      ];
    case 'named':
    case 'block':
      return [text, box, spacing, ['size', [WIDTH]]];
    default:
      return [text, box, spacing];
  }
};

/** A refused declaration, with the reason a message says. */
interface Refusal {
  readonly name: string;
  readonly reason: 'property' | 'value' | 'text' | 'length';
}

/** Why the allow-list refused a declaration, from the name `cleanStyle` reports. */
function refusals(style: string, removed: readonly string[]): readonly Refusal[] {
  if (style.length > MAX_STYLE_LENGTH) return [{ name: 'style', reason: 'length' }];
  return removed.map((name) => ({
    name,
    reason: STYLE_PROPERTIES.includes(name)
      ? 'value'
      : /^-{0,2}[a-z][a-z-]*$/.test(name)
        ? 'property'
        : 'text',
  }));
}

/** A number in the field's unit, or null for what the field cannot show (it says it as a placeholder). */
const numberIn = (value: string | undefined, unit: string): string | null => {
  const match = /^(\d*\.?\d+)([a-z%]*)$/.exec(value ?? '');
  if (match === null) return null;
  const [, number, written] = match;
  return written === unit || number === '0' || (unit === '' && written === '') ? (number as string) : null;
};

/**
 * `<astl-style-form>`: the style of an element at the cursor (`target`, or what the cursor is innermost in), or of a
 * rule of the document (`rule`): text, background and border, spacing, size and position, the named style, and "Own
 * CSS", which says what the allow-list refused and why. "Save as a style" makes the element's own style a named one.
 * Each commit of a field (a `change`) is one undo step, and the focus stays in the form. The adapter's `style`
 * (`EditorStyles`) does the work; without it the form says so. Comes with `loadStyleElements`, on first use.
 */
export class AstlStyleForm extends AuthoringElement {
  static override properties: PropertyDeclarations = {
    ...AuthoringElement.properties,
    target: {},
    rule: { attribute: false },
  };

  static override styles: CSSResultGroup = [
    kitStyles,
    colorStyles,
    // The picture dialog redeclares the tokens on its :host: it takes this element's (theme, host overrides).
    inheritTokens('astl-picture-dialog'),
    // A summary stays a list item, which keeps the marker that says it opens; its padding makes the line a target. The
    // commands of a layout or a frame go in a row from the start, wrapping when narrow; its question has a line of its
    // own.
    css`
      .form {
        display: flex;
        flex-direction: column;
        gap: var(--astl-space-2);
      }
      details {
        border: var(--astl-outline-width) solid var(--astl-line);
        border-radius: var(--astl-radius-m);
      }
      summary {
        box-sizing: border-box;
        min-block-size: var(--astl-target-min);
        padding-block: calc((var(--astl-target-min) - 1lh) / 2);
        padding-inline: var(--astl-space-3);
        font-weight: 600;
        cursor: pointer;
      }
      .fields {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(min(9rem, 100%), 1fr));
        gap: var(--astl-space-3);
        padding: var(--astl-space-3);
        padding-block-start: var(--astl-space-1);
      }
      .fields.inner {
        padding: 0;
      }
      .field {
        display: flex;
        flex-direction: column;
        gap: var(--astl-space-1);
        min-inline-size: 0;
      }
      .field.wide,
      .fields > fieldset {
        grid-column: 1 / -1;
      }
      fieldset {
        margin: 0;
        padding: 0;
        border: 0;
        min-inline-size: 0;
      }
      legend,
      label {
        padding: 0;
        font-weight: 600;
      }
      legend {
        margin-block-end: var(--astl-space-1);
      }
      .unit {
        display: flex;
        align-items: center;
        gap: var(--astl-space-1);
      }
      .unit span {
        flex: none;
        color: var(--astl-ink-muted);
      }
      textarea {
        font-family: var(--astl-font-mono, monospace);
        font-size: var(--astl-size-small);
      }
      .refused {
        margin: 0;
        padding: var(--astl-space-2);
        border-inline-start: var(--astl-space-1) solid var(--astl-danger);
        background: var(--astl-danger-soft);
      }
      .refused ul {
        gap: var(--astl-space-1);
      }
      .save {
        display: grid;
        grid-template-columns: minmax(0, 1fr) auto;
        gap: var(--astl-space-2);
        align-items: end;
      }
      .save label {
        grid-column: 1 / -1;
      }
      .layout {
        flex-direction: row;
        flex-wrap: wrap;
        align-items: center;
        gap: var(--astl-space-2);
      }
      .layout [role='alert'] {
        flex-basis: 100%;
      }
      .face {
        flex: none;
        box-sizing: border-box;
        inline-size: var(--astl-target-min);
        block-size: var(--astl-target-min);
        border: var(--astl-outline-width) solid var(--astl-line);
        border-radius: 50%;
        object-fit: cover;
      }
      .check {
        display: flex;
        align-items: center;
        gap: var(--astl-space-2);
        min-block-size: var(--astl-target-min);
        font-weight: 400;
        cursor: pointer;
      }
      fieldset[data-table-group] {
        container-type: inline-size;
      }
      [data-table] .short {
        display: none;
      }
      @container (inline-size < 26rem) {
        [data-table] .long {
          display: none;
        }
        [data-table] .short {
          display: inline;
        }
      }
    `,
  ];

  /** What the form styles, of what the cursor is in; null: the innermost. */
  declare target: EditorStyleTargetKind | null;
  /** A rule to edit in place of an element: by its `name`, or `for` a tag. */
  declare rule: Pick<EditorStyleRule, 'name' | 'for'> | null;

  /** The refused declarations of the last edit: shown until the next one. */
  #refused: readonly Refusal[] = [];
  /** New refusals to bring into view: in a host's card or sheet the form is taller than its box. */
  #revealRefused = false;
  /** Colour fields whose typed colour was refused. */
  #badColors = new Set<string>();
  /** The field's text when it was refused, kept so the author can correct it. */
  #draft: string | null = null;
  #saveLabel = '';
  /** What the form was last showing: moving to another element forgets the last refusals. */
  #shown = '';
  /** "Delete with content" was pressed on a layout or a frame that holds some: the form asks first. */
  #askDelete = false;

  constructor() {
    super();
    this.target = null;
    this.rule = null;
  }

  protected override cursorChanged(): void {
    this.requestUpdate();
  }

  protected override willUpdate(changed: PropertyValues<this>): void {
    super.willUpdate(changed);
    if (changed.has('authoring')) this.authoring?.addMessages(styleMessages);
    const key =
      this.rule === null ? (this.#element()?.kind ?? '') : `rule ${this.rule.name ?? this.rule.for}`;
    if (key !== this.#shown) {
      this.#askDelete = false;
      this.#refused = [];
      this.#draft = null;
      this.#badColors.clear();
    }
    this.#shown = key;
  }

  protected override updated(changed: PropertyValues<this>): void {
    super.updated(changed);
    if (!this.#revealRefused) return;
    this.#revealRefused = false;
    const note = this.renderRoot.querySelector('#own-refused');
    note?.closest('details')?.setAttribute('open', '');
    note?.scrollIntoView({ block: 'nearest' });
  }

  #styles() {
    return this.adapter?.style ?? null;
  }

  #element(): EditorStyleTarget | null {
    const targets = this.#styles()?.state().targets ?? [];
    return (this.target === null ? targets[0] : targets.find((one) => one.kind === this.target)) ?? null;
  }

  #currentRule(): EditorStyleRule | null {
    const rule = this.rule;
    if (rule === null) return null;
    return (
      this.#styles()
        ?.rules()
        .find((one) => (rule.name !== undefined ? one.name === rule.name : one.for === rule.for)) ?? {
        ...(rule.name === undefined ? {} : { name: rule.name }),
        ...(rule.for === undefined ? {} : { for: rule.for }),
        style: '',
      }
    );
  }

  #write(changes: EditorStyleChanges): void {
    const styles = this.#styles();
    if (styles === null) return;
    const rule = this.#currentRule();
    if (rule !== null) {
      const gone = new Set(Object.keys(changes));
      const adding = cleanStyle(
        Object.entries(changes)
          .flatMap(([name, value]) => (value === null ? [] : [`${name}: ${value}`]))
          .join('; '),
      ).declarations;
      const style = styleText(
        mergeStyles(
          cleanStyle(rule.style).declarations.filter(([name]) => !gone.has(name)),
          adding,
        ),
      );
      styles.setRule({ ...rule, style });
    } else {
      const element = this.#element();
      if (element !== null) styles.setTarget(element.kind, changes);
    }
    this.#refused = [];
    this.#draft = null;
    this.requestUpdate();
  }

  /** One field's value: what the allow-list refuses is said, not written. */
  #commit(property: string, value: string | null): void {
    if (value !== null) {
      const { removed } = cleanStyle(`${property}: ${value}`);
      if (removed.length > 0) {
        this.#refused = refusals('', removed);
        this.#revealRefused = true;
        this.requestUpdate();
        return;
      }
    }
    this.#write({ [property]: value });
  }

  /** The "Own CSS" field: what the allow-list keeps is the new style, what it refuses is said and never written. */
  #applyOwn(text: string): void {
    const styles = this.#styles();
    if (styles === null) return;
    const clean = cleanStyle(text);
    const rule = this.#currentRule();
    if (rule !== null) styles.setRule({ ...rule, style: clean.style });
    else {
      const element = this.#element();
      if (element !== null) styles.replaceTarget(element.kind, clean.style);
    }
    this.#refused = refusals(text, clean.removed);
    this.#revealRefused = this.#refused.length > 0;
    // The field then shows what stays; the refusals say what went.
    this.#draft = null;
    this.requestUpdate();
  }

  #fieldLabel(field: Field): string {
    return this.t(`style.field.${field.property}`);
  }

  #field(field: Field, declared: ReadonlyMap<string, string>, style: string, at: string): TemplateResult {
    const id = `${at}-${field.property}`;
    const label = this.#fieldLabel(field);
    const value = declared.get(field.property);
    switch (field.kind) {
      case 'number': {
        const shown = numberIn(value, field.unit);
        return html`<div class="field" part="field">
          <label for=${id} part="label">${label}</label>
          <div class="unit">
            <input
              id=${id}
              type="number"
              inputmode="decimal"
              data-property=${field.property}
              min=${field.min}
              max=${field.max}
              step=${field.step ?? 1}
              placeholder=${shown === null ? (value ?? '') : ''}
              .value=${live(shown ?? '')}
              @change=${(event: Event) => {
                const text = (event.target as HTMLInputElement).value.trim();
                // The field writes what the corner handle writes.
                if (
                  field.property === 'width' &&
                  text !== '' &&
                  cleanStyle(`width: ${text}%`).removed.length === 0
                )
                  this.#write(widthChanges(style, Number(text)));
                else this.#commit(field.property, text === '' ? null : `${text}${field.unit}`);
              }}
            />
            ${field.unit === '' ? nothing : html`<span aria-hidden="true">${field.unit}</span>`}
          </div>
        </div>`;
      }
      case 'select':
        return html`<div class="field" part="field">
          <label for=${id} part="label">${label}</label>
          <select
            id=${id}
            data-property=${field.property}
            .value=${live(value ?? '')}
            @change=${(event: Event) => {
              const next = (event.target as HTMLSelectElement).value;
              this.#commit(field.property, next === '' ? null : next);
            }}
          >
            <option value="">${this.t('toolbar.default')}</option>
            ${field.options.map(
              (option) =>
                html`<option value=${option} ?selected=${option === value}>${this.t(`style.value.${option}`)}</option>`,
            )}
          </select>
        </div>`;
      case 'font': {
        const fonts = this.authoring?.fonts ?? [];
        const other = value !== undefined && !fonts.some((font) => font.stack === value);
        return html`<div class="field wide" part="field">
          <label for=${id} part="label">${label}</label>
          <select
            id=${id}
            data-property=${field.property}
            .value=${live(value ?? '')}
            @change=${(event: Event) => {
              const next = (event.target as HTMLSelectElement).value;
              this.#commit(field.property, next === '' ? null : next);
            }}
          >
            <option value="">${this.t('toolbar.default')}</option>
            ${fonts.map(
              (font) =>
                html`<option value=${font.stack} ?selected=${font.stack === value}>${font.name}</option>`,
            )}
            ${other ? html`<option value=${value} selected>${value}</option>` : nothing}
          </select>
        </div>`;
      }
      case 'position': {
        const position = positionOf(style);
        return html`<div class="field wide" part="field">
          <label for=${id} part="label">${label}</label>
          <select
            id=${id}
            data-property="position"
            .value=${live(position)}
            @change=${(event: Event) => {
              const next = (event.target as HTMLSelectElement).value as Placement;
              this.#write(positionChanges(next, style, this.#element()?.kind === 'figure'));
            }}
          >
            ${PLACEMENTS.map(
              (one) =>
                html`<option value=${one} ?selected=${one === position}>${this.t(`style.position.${one}`)}</option>`,
            )}
          </select>
        </div>`;
      }
      case 'color':
        return html`<fieldset part="field" data-property=${field.property}>
          <legend part="label">${label}</legend>
          ${colorControl({
            id,
            value: value ?? null,
            t: (key, params) => this.t(key, params),
            invalid: this.#badColors.has(field.property),
            ground: field.property === 'background-color',
            pick: (next) => {
              this.#badColors.delete(field.property);
              this.#commit(field.property, next);
            },
            refuse: () => {
              this.#badColors.add(field.property);
              this.requestUpdate();
            },
          })}
        </fieldset>`;
    }
  }

  #refusedList(): TemplateResult | typeof nothing {
    if (this.#refused.length === 0) return nothing;
    return html`<div class="refused" id="own-refused">
      <ul>
        ${this.#refused.map(
          ({ name, reason }) =>
            html`<li data-refused=${name}>${this.t(`style.refused.${reason}`, { name, max: MAX_STYLE_LENGTH })}</li>`,
        )}
      </ul>
    </div>`;
  }

  /** The named style of the element, the ready styles the document does not have yet, and saving its own style as one. */
  #named(element: EditorStyleTarget): TemplateResult {
    const named = (this.#styles()?.rules() ?? []).filter((rule) => rule.name !== undefined);
    const own = new Set(named.map((rule) => rule.name));
    const ready = (this.authoring?.styles ?? []).filter((preset) => !own.has(preset.name));
    return html`<details part="section" data-section="named">
      <summary>${this.t('style.section.named')}</summary>
      <div class="fields">
        <div class="field wide" part="field">
          <label for="named" part="label">${this.t('style.field.named')}</label>
          <select
            id="named"
            .value=${live(element.className ?? '')}
            @change=${(event: Event) => {
              const next = (event.target as HTMLSelectElement).value;
              const preset = ready.find((one) => one.name === next);
              // A ready style brings its rule, labelled as the author reads it now, in the same undo step.
              if (preset !== undefined)
                this.#styles()?.setClass(element.kind, next, {
                  name: next,
                  label: preset.label,
                  style: preset.style,
                });
              else this.#styles()?.setClass(element.kind, next === '' ? null : next);
              this.requestUpdate();
            }}
          >
            <option value="">${this.t('style.named.none')}</option>
            ${named.map(
              (rule) =>
                html`<option value=${rule.name ?? ''} ?selected=${rule.name === element.className}>${rule.label ?? rule.name}</option>`,
            )}
            ${
              ready.length === 0
                ? nothing
                : html`<optgroup label=${this.t('toolbar.readyStyles')}>
                  ${ready.map(
                    (preset) =>
                      html`<option value=${preset.name} ?selected=${preset.name === element.className}>${preset.label}</option>`,
                  )}
                </optgroup>`
            }
          </select>
        </div>
        <div class="save field wide">
          <label for="save-label" part="label">${this.t('style.save.label')}</label>
          <input
            id="save-label"
            type="text"
            autocomplete="off"
            .value=${this.#saveLabel}
            @input=${(event: Event) => {
              this.#saveLabel = (event.target as HTMLInputElement).value;
            }}
            @keydown=${(event: KeyboardEvent) => {
              if (event.key === 'Enter') {
                event.preventDefault();
                this.#save(element);
              }
            }}
          />
          <button type="button" data-save @click=${() => this.#save(element)}>${this.t('style.save')}</button>
        </div>
      </div>
    </details>`;
  }

  #save(element: EditorStyleTarget): void {
    const label = this.#saveLabel.trim();
    if (label === '') {
      this.renderRoot.querySelector<HTMLInputElement>('#save-label')?.focus();
      return;
    }
    if (this.#styles()?.saveRule(element.kind, label) !== null) this.#saveLabel = '';
    this.requestUpdate();
  }

  #editLayout(edit: EditorLayoutEdit): void {
    this.#askDelete = false;
    this.#styles()?.editLayout?.(edit);
    this.requestUpdate();
  }

  #editFrame(edit: EditorFrameEdit): void {
    this.#askDelete = false;
    this.#styles()?.editFrame?.(edit);
    this.requestUpdate();
  }

  #editSteps(edit: EditorStepsEdit): void {
    this.#askDelete = false;
    this.#styles()?.editSteps?.(edit);
    this.requestUpdate();
  }

  #editBubble(edit: EditorBubbleEdit): void {
    this.#askDelete = false;
    this.#styles()?.editBubble?.(edit);
    this.requestUpdate();
  }

  #editNote(edit: EditorNoteEdit): void {
    this.#askDelete = false;
    this.#styles()?.editNote?.(edit);
    this.requestUpdate();
  }

  /** Asks for the picture of who speaks in the bubble (`current`, to change it), or takes it away (`null`). */
  async #setFace(change: { readonly current: EditorBubblePicture | null } | null): Promise<void> {
    let picture: EditorBubblePicture | null = null;
    if (change !== null) {
      const { current } = change;
      const dialog = this.renderRoot.querySelector<AstlPictureDialog>('astl-picture-dialog');
      const fields = await dialog?.ask({ caption: false, ...(current === null ? {} : { current }) });
      if (fields === null || fields === undefined) return;
      const { caption: _, ...asked } = fields;
      picture = asked;
    }
    this.#editBubble({ picture });
    // The buttons are others now: the focus goes on to the first of them, never to the page.
    await this.updateComplete;
    this.renderRoot.querySelector<HTMLElement>('[data-bubble="picture"]')?.focus();
  }

  #editDiagram(edit: EditorDiagramEdit): void {
    this.#askDelete = false;
    this.#styles()?.editDiagram?.(edit);
    this.requestUpdate();
  }

  #editChart(edit: EditorChartEdit): void {
    this.#askDelete = false;
    this.#styles()?.editChart?.(edit);
    this.requestUpdate();
  }

  #editTable(edit: EditorTableEdit): void {
    this.#askDelete = false;
    const root = this.renderRoot as ShadowRoot;
    const group = root.activeElement?.closest<HTMLElement>('[data-table-group]')?.dataset.tableGroup;
    this.#styles()?.editTable?.(edit);
    this.requestUpdate();
    // A command that can run no more there (a merge done, the last row it could delete) hands the focus on to its
    // group's first one that can, or to the section, never to the page.
    void this.updateComplete.then(() => {
      const active = root.activeElement as HTMLButtonElement | null;
      if (group === undefined || (active !== null && !active.disabled)) return;
      const next =
        root.querySelector<HTMLElement>(`[data-table-group="${group}"] :is(button, input):not(:disabled)`) ??
        root.querySelector<HTMLElement>('[data-section="table"] > summary');
      next?.focus();
    });
  }

  /**
   * The row that removes a layout, a frame, steps, a speech bubble or a margin note, keeping the content or with it: asks
   * first when there is some to lose.
   */
  #removeRow(
    kind: 'layout' | 'frame' | 'steps' | 'bubble' | 'note',
    empty: boolean,
    edit: (edit: 'unwrap' | 'delete') => void,
  ): TemplateResult {
    return html`<div class="layout wide field" role="group" aria-label=${this.t(`${kind}.section`)}>
      ${
        this.#askDelete
          ? html`<span role="alert">${this.t(`${kind}.confirm`)}</span>
              <button type="button" @click=${() => edit('delete')}>${this.t('layout.confirmDelete')}</button>
              <button
                type="button"
                data-cancel
                @click=${() => {
                  this.#askDelete = false;
                  this.requestUpdate();
                }}
              >
                ${this.t('layout.cancel')}
              </button>`
          : html`<button type="button" data-edit="unwrap" @click=${() => edit('unwrap')}>
                ${this.t(`${kind}.unwrap`)}
              </button>
              <button
                type="button"
                data-edit="delete"
                @click=${() => {
                  if (empty) edit('delete');
                  else {
                    this.#askDelete = true;
                    this.requestUpdate();
                    void this.updateComplete.then(() =>
                      this.renderRoot.querySelector<HTMLElement>('[data-cancel]')?.focus(),
                    );
                  }
                }}
              >
                ${this.t(`${kind}.delete`)}
              </button>`
      }
    </div>`;
  }

  /**
   * The frame's own commands, first in its form and open: where its title goes, its look, its icon, its colour and its
   * paper (each written value, or the default, which writes none), its tag, then the frame removed with its content kept
   * or deleted with it, which asks first when there is content to lose. Its style sections follow, closed.
   */
  #frame(): TemplateResult | typeof nothing {
    const styles = this.#styles();
    const state = styles?.frame?.() ?? null;
    if (styles?.editFrame === undefined || state === null) return nothing;
    const select = (
      attribute: EditorFrameAttribute,
      key: string,
      options: readonly { readonly value: string; readonly label: string }[],
    ) => {
      const written = state.look[attribute] ?? '';
      const value = options.some((option) => option.value === written) ? written : '';
      return html`<div class="field" part="field">
        <label for="frame-${attribute}" part="label">${this.t(key)}</label>
        <select
          id="frame-${attribute}"
          data-frame=${attribute}
          @change=${(event: Event) => {
            const next = (event.target as HTMLSelectElement).value;
            this.#editFrame({ attribute, value: next === '' ? null : next });
          }}
        >
          ${options.map(
            (option) =>
              html`<option value=${option.value} ?selected=${option.value === value}>${option.label}</option>`,
          )}
        </select>
      </div>`;
    };
    // The first value of each list is its default: it writes no attribute.
    const named = (attribute: string, values: readonly string[]) =>
      values.map((one, i) => ({ value: i === 0 ? '' : one, label: this.t(`frame.${attribute}.${one}`) }));
    return html`<details open part="section" data-section="frame">
      <summary>${this.t('frame.section')}</summary>
      <div class="fields">
        ${select('title-place', 'frame.titlePlace', named('titlePlace', BOX_TITLE_PLACES))}
        ${select('variant', 'frame.variant', named('variant', BOX_VARIANTS))}
        ${select('icon', 'frame.icon', [
          { value: '', label: this.t('frame.icon.none') },
          ...BOX_ICONS.map((icon) => ({ value: icon, label: this.t(`frame.icon.${icon}`) })),
        ])}
        ${select('palette', 'frame.palette', [
          { value: '', label: this.t('frame.palette.accent') },
          ...Array.from({ length: MAX_BADGE_PALETTE }, (_, i) => ({
            value: String(i + 1),
            label: this.t('style.color.swatch', { n: i + 1 }),
          })),
        ])}
        ${select(
          'paper',
          'paper.label',
          PAPERS.map((one, i) => ({ value: i === 0 ? '' : one, label: this.t(`paper.${one}`) })),
        )}
        <div class="field wide" part="field">
          <label class="check" part="label">
            <input
              type="checkbox"
              data-frame="tag"
              .checked=${live(state.tag)}
              @change=${(event: Event) => this.#editFrame({ tag: (event.target as HTMLInputElement).checked })}
            />
            <span>${this.t('frame.tag')}</span>
          </label>
        </div>
        ${this.#removeRow('frame', state.empty, (edit) => this.#editFrame(edit))}
      </div>
    </details>`;
  }

  /**
   * The steps' own commands, first in their form and open: their look (each written value, or the default, which writes
   * none), their list of what to get ready; in a strip, which draws each step in a colour, the colour of each, named by
   * its number and title; a step added after the one with the cursor, that one moved up or down or removed (each disabled
   * where it would change nothing); then the steps removed with their content kept or deleted with it, which asks first
   * when there is content to lose. Their style sections follow, closed.
   */
  #steps(): TemplateResult | typeof nothing {
    const styles = this.#styles();
    const state = styles?.steps?.() ?? null;
    if (styles?.editSteps === undefined || state === null) return nothing;
    const command = (edit: EditorStepsCommand) =>
      html`<button type="button" data-edit=${edit} ?disabled=${!state.can[edit]} @click=${() => this.#editSteps(edit)}>
        ${this.t(`steps.${edit}`)}
      </button>`;
    const variant = STEPS_VARIANTS.find((one) => one === state.variant) ?? STEPS_VARIANTS[0];
    const named = (n: number, title: string) =>
      title === '' ? this.t('steps.step', { n }) : this.t('steps.stepNamed', { n, title });
    return html`<details open part="section" data-section="steps">
      <summary>${this.t('steps.section')}</summary>
      <div class="fields">
        <div class="field wide" part="field">
          <label for="steps-variant" part="label">${this.t('steps.variant')}</label>
          <select
            id="steps-variant"
            data-steps="variant"
            @change=${(event: Event) => {
              const next = (event.target as HTMLSelectElement).value;
              this.#editSteps({ variant: next === STEPS_VARIANTS[0] ? null : next });
            }}
          >
            ${STEPS_VARIANTS.map(
              (one) =>
                html`<option value=${one} ?selected=${one === variant}>${this.t(`steps.variant.${one}`)}</option>`,
            )}
          </select>
        </div>
        <div class="field wide" part="field">
          <label class="check" part="label">
            <input
              type="checkbox"
              data-steps="materials"
              .checked=${live(state.materials)}
              @change=${(event: Event) => this.#editSteps({ materials: (event.target as HTMLInputElement).checked })}
            />
            <span>${this.t('steps.materials')}</span>
          </label>
        </div>
        ${
          variant === 'strip'
            ? html`<fieldset part="field">
                <legend part="label">${this.t('steps.colors')}</legend>
                <div class="fields inner">
                  ${state.steps.map(
                    ({ title, palette }, i) => html`<div class="field">
                      <label for="steps-color-${i}">${named(i + 1, title)}</label>
                      <select
                        id="steps-color-${i}"
                        data-steps="palette"
                        @change=${(event: Event) => {
                          const next = (event.target as HTMLSelectElement).value;
                          this.#editSteps({ step: i, palette: next === '' ? null : Number(next) });
                        }}
                      >
                        <option value="" ?selected=${palette === null}>${this.t('steps.color.place')}</option>
                        ${Array.from(
                          { length: MAX_BADGE_PALETTE },
                          (_, slot) =>
                            html`<option value=${slot + 1} ?selected=${palette === slot + 1}>
                              ${this.t('style.color.swatch', { n: slot + 1 })}
                            </option>`,
                        )}
                      </select>
                    </div>`,
                  )}
                </div>
              </fieldset>`
            : nothing
        }
        <div class="layout wide field" role="group" aria-label=${this.t('steps.one')}>
          <span class="note">${this.t('steps.note')}</span>
          ${command('add')} ${command('up')} ${command('down')} ${command('remove')}
        </div>
        ${this.#removeRow('steps', state.empty, (edit) => this.#editSteps(edit))}
      </div>
    </details>`;
  }

  /**
   * The bubble's own fields, first in its form and open: who speaks, by name and by picture (the picture dialog asks for
   * it), the side they are on and the colour of the bubble (each written value, or the default, which writes none); the
   * answer added after it, the bubble moved past the one before or after it (each disabled where it would change
   * nothing); then the bubble removed with its words kept or deleted with it, which asks first when there are some. Its
   * style sections follow, closed.
   */
  #bubble(): TemplateResult | typeof nothing {
    const styles = this.#styles();
    const state = styles?.bubble?.() ?? null;
    if (styles?.editBubble === undefined || state === null) return nothing;
    const { picture } = state;
    const command = (edit: EditorBubbleCommand) =>
      html`<button type="button" data-edit=${edit} ?disabled=${!state.can[edit]} @click=${() => this.#editBubble(edit)}>
        ${this.t(`bubble.${edit}`)}
      </button>`;
    const set = (attribute: EditorBubbleAttribute) => (event: Event) => {
      const { value } = event.target as HTMLInputElement | HTMLSelectElement;
      this.#editBubble({ attribute, value: value === '' ? null : value });
    };
    const select = (
      attribute: EditorBubbleAttribute,
      now: string,
      options: readonly { readonly value: string; readonly label: string }[],
    ) => html`<div class="field" part="field">
      <label for="bubble-${attribute}" part="label">${this.t(`bubble.${attribute}`)}</label>
      <select id="bubble-${attribute}" data-bubble=${attribute} @change=${set(attribute)}>
        ${options.map(
          ({ value, label }) => html`<option value=${value} ?selected=${value === now}>${label}</option>`,
        )}
      </select>
    </div>`;
    const shown =
      picture !== null && this.authoring?.urlPolicy(picture.src, { tag: 'img', attribute: 'src' }) === true;
    return html`<details open part="section" data-section="bubble">
      <summary>${this.t('bubble.section')}</summary>
      <div class="fields">
        <div class="field wide" part="field">
          <label for="bubble-speaker" part="label">${this.t('bubble.speaker')}</label>
          <input
            id="bubble-speaker"
            type="text"
            autocomplete="off"
            data-bubble="speaker"
            .value=${live(state.speaker)}
            @change=${set('speaker')}
          />
        </div>
        <fieldset part="field">
          <legend part="label">${this.t('bubble.picture')}</legend>
          <div class="field layout">
            ${shown ? html`<img class="face" src=${picture.src} alt="" referrerpolicy="no-referrer" />` : nothing}
            <button type="button" data-bubble="picture" @click=${() => void this.#setFace({ current: picture })}>
              ${this.t(picture === null ? 'bubble.picture.add' : 'bubble.picture.change')}
            </button>
            ${
              picture === null
                ? nothing
                : html`<button type="button" data-bubble="no-picture" @click=${() => void this.#setFace(null)}>
                    ${this.t('bubble.picture.remove')}
                  </button>`
            }
          </div>
        </fieldset>
        ${select(
          'side',
          state.side === BUBBLE_SIDES[0] ? '' : state.side,
          BUBBLE_SIDES.map((side, i) => ({
            value: i === 0 ? '' : side,
            label: this.t(`bubble.side.${side}`),
          })),
        )}
        ${select('palette', String(state.palette ?? ''), [
          { value: '', label: this.t('bubble.palette.none') },
          ...Array.from({ length: MAX_BADGE_PALETTE }, (_, i) => ({
            value: String(i + 1),
            label: this.t('style.color.swatch', { n: i + 1 }),
          })),
        ])}
        <div class="layout wide field" role="group" aria-label=${this.t('bubble.dialogue')}>
          <span class="note">${this.t('bubble.note')}</span>
          ${command('add')} ${command('up')} ${command('down')}
        </div>
        ${this.#removeRow('bubble', state.empty, (edit) => this.#editBubble(edit))}
      </div>
    </details>
    <astl-picture-dialog .authoring=${this.authoring}></astl-picture-dialog>`;
  }

  /**
   * The margin note's own fields, first in its form and open: its kind, what on its page it points at (each by its name,
   * `noteTargetName`; what it names that is not there stays its value, said so) and its colour (each written value, or
   * the default, which writes none); then the note removed with its content kept or deleted with it, which asks first
   * when there is some. Its style sections follow, closed.
   */
  #note(): TemplateResult | typeof nothing {
    const styles = this.#styles();
    const state = styles?.note?.() ?? null;
    const { authoring } = this;
    if (styles?.editNote === undefined || state === null || !authoring) return nothing;
    const { kind, palette, target, current, targets } = state;
    const select = (
      name: string,
      now: string,
      options: readonly { readonly value: string; readonly label: string }[],
      edit: (value: string | null) => EditorNoteEdit,
      help = '',
    ) => html`<div class="field ${help === '' ? '' : 'wide'}" part="field">
      <label for="note-${name}" part="label">${this.t(`note.${name}`)}</label>
      <select
        id="note-${name}"
        data-note=${name}
        aria-describedby=${help === '' ? nothing : `note-${name}-help`}
        @change=${(event: Event) => this.#editNote(edit((event.target as HTMLSelectElement).value || null))}
      >
        ${options.map(
          ({ value, label }) => html`<option value=${value} ?selected=${value === now}>${label}</option>`,
        )}
      </select>
      ${help === '' ? nothing : html`<span class="note" id="note-${name}-help">${help}</span>`}
    </div>`;
    const lost = target !== null && current === null;
    return html`<details open part="section" data-section="note">
      <summary>${this.t('note.section')}</summary>
      <div class="fields">
        ${select(
          'kind',
          kind ?? '',
          ['', ...NOTE_KINDS].map((value) => ({ value, label: this.t(`note.kind.${value || 'none'}`) })),
          (value) => ({ attribute: 'kind', value }),
        )}
        ${select(
          'palette',
          String(palette ?? ''),
          [
            { value: '', label: this.t('note.palette.none') },
            ...Array.from({ length: MAX_BADGE_PALETTE }, (_, i) => ({
              value: String(i + 1),
              label: this.t('style.color.swatch', { n: i + 1 }),
            })),
          ],
          (value) => ({ attribute: 'palette', value }),
        )}
        ${select(
          NOTE_FOR_ATTRIBUTE,
          lost ? 'lost' : String(current ?? ''),
          [
            { value: '', label: this.t('note.for.none') },
            ...(lost ? [{ value: 'lost', label: this.t('note.for.lost', { id: target }) }] : []),
            ...targets.map((one, i) => ({ value: String(i), label: noteTargetName(authoring, one) })),
          ],
          (value) => ({ target: value === null ? null : Number(value) }),
          this.t('note.forHelp'),
        )}
        ${this.#removeRow('note', state.empty, (edit) => this.#editNote(edit))}
      </div>
    </details>`;
  }

  /**
   * The diagram's own commands, first in its form and open: its shape, its look and the colour of the box with the cursor
   * (each written value, or the default, which writes none); a box added after that one, hung on the box before it,
   * lifted a level or removed (each disabled where it would change nothing); the diagram deleted, which asks first when
   * it holds anything. Its style sections follow, closed.
   */
  #diagram(): TemplateResult | typeof nothing {
    const styles = this.#styles();
    const state = styles?.diagram?.() ?? null;
    if (styles?.editDiagram === undefined || state === null) return nothing;
    const select = (
      id: string,
      key: string,
      value: string,
      options: readonly { readonly value: string; readonly label: string }[],
      change: (next: string) => void,
      disabled = false,
    ) => html`<div class="field" part="field">
      <label for="diagram-${id}" part="label">${this.t(key)}</label>
      <select
        id="diagram-${id}"
        data-diagram=${id}
        ?disabled=${disabled}
        @change=${(event: Event) => change((event.target as HTMLSelectElement).value)}
      >
        ${options.map(
          (option) =>
            html`<option value=${option.value} ?selected=${option.value === value}>${option.label}</option>`,
        )}
      </select>
    </div>`;
    const command = (edit: 'add' | 'branch' | 'lift' | 'remove', key: string) =>
      html`<button type="button" data-edit=${edit} ?disabled=${!state.can[edit]} @click=${() => this.#editDiagram(edit)}>
        ${this.t(key)}
      </button>`;
    const shape = state.shape ?? 'chain';
    return html`<details open part="section" data-section="diagram">
      <summary>${this.t('diagram.section')}</summary>
      <div class="fields">
        ${select(
          'shape',
          'diagram.shape',
          shape,
          DIAGRAM_SHAPES.map((one) => ({ value: one, label: this.t(`diagram.shape.${one}`) })),
          (next) => this.#editDiagram({ attribute: 'shape', value: next }),
        )}
        ${select(
          'variant',
          'diagram.variant',
          state.variant ?? '',
          DIAGRAM_VARIANTS.map((one, i) => ({
            value: i === 0 ? '' : one,
            label: this.t(`diagram.variant.${one}`),
          })),
          (next) => this.#editDiagram({ attribute: 'variant', value: next === '' ? null : next }),
        )}
        ${select(
          'palette',
          'diagram.palette',
          state.node?.palette === null || state.node === null ? '' : String(state.node.palette),
          [
            { value: '', label: this.t('diagram.palette.none') },
            ...Array.from({ length: MAX_BADGE_PALETTE }, (_, i) => ({
              value: String(i + 1),
              label: this.t('style.color.swatch', { n: i + 1 }),
            })),
          ],
          (next) => this.#editDiagram({ palette: next === '' ? null : Number(next) }),
          state.node === null,
        )}
        <div class="layout wide field" role="group" aria-label=${this.t('diagram.nodes')}>
          <span class="note">${this.t('diagram.note')}</span>
          ${command('add', 'diagram.add')} ${command('branch', 'diagram.branch')} ${command('lift', 'diagram.lift')}
          ${command('remove', 'diagram.remove')}
        </div>
        <div class="layout wide field" role="group" aria-label=${this.t('diagram.section')}>
          ${
            this.#askDelete
              ? html`<span role="alert">${this.t('diagram.confirm')}</span>
                  <button type="button" @click=${() => this.#editDiagram('delete')}>${this.t('layout.confirmDelete')}</button>
                  <button
                    type="button"
                    data-cancel
                    @click=${() => {
                      this.#askDelete = false;
                      this.requestUpdate();
                    }}
                  >
                    ${this.t('layout.cancel')}
                  </button>`
              : html`<button
                  type="button"
                  data-edit="delete"
                  @click=${() => {
                    if (state.empty) this.#editDiagram('delete');
                    else {
                      this.#askDelete = true;
                      this.requestUpdate();
                      void this.updateComplete.then(() =>
                        this.renderRoot.querySelector<HTMLElement>('[data-cancel]')?.focus(),
                      );
                    }
                  }}
                >
                  ${this.t('diagram.delete')}
                </button>`
          }
        </div>
      </div>
    </details>`;
  }

  /**
   * The chart's own fields, first in its form and open: its type (its table and data kept), how its bars lie, its axis
   * (lowest, highest, step, unit) for bars and lines, a pictogram's icon and what it stands for, whether its numbers
   * show, where its table stands (shown only, while it holds a field) and its look; each written value, or the default,
   * which writes none. The chart deleted, which asks first when it holds a field. Its style sections follow, closed.
   */
  #chart(): TemplateResult | typeof nothing {
    const styles = this.#styles();
    const state = styles?.chart?.() ?? null;
    if (styles?.editChart === undefined || state === null) return nothing;
    const written = state.attributes;
    const type = written.type ?? 'bar';
    const set = (attribute: EditorChartAttribute, value: string) =>
      this.#editChart({ attribute, value: value === '' ? null : value });
    const select = (
      attribute: EditorChartAttribute,
      options: readonly (readonly [value: string, key: string, disabled?: boolean])[],
    ) => html`<div class="field" part="field">
      <label for="chart-${attribute}" part="label">${this.t(`chart.${attribute}`)}</label>
      <select
        id="chart-${attribute}"
        data-chart=${attribute}
        @change=${(event: Event) => set(attribute, (event.target as HTMLSelectElement).value)}
      >
        ${options.map(
          ([value, key, disabled]) =>
            html`<option value=${value} ?selected=${value === (written[attribute] ?? '')} ?disabled=${disabled === true}>
              ${this.t(key)}
            </option>`,
        )}
      </select>
    </div>`;
    const input = (
      attribute: EditorChartAttribute,
      mode: 'decimal' | 'text',
    ) => html`<div class="field" part="field">
      <label for="chart-${attribute}" part="label">${this.t(`chart.${attribute}`)}</label>
      <input
        id="chart-${attribute}"
        data-chart=${attribute}
        inputmode=${mode}
        .value=${written[attribute] ?? ''}
        @change=${(event: Event) => set(attribute, (event.target as HTMLInputElement).value)}
      />
    </div>`;
    const axis = type === 'bar' || type === 'line';
    return html`<details open part="section" data-section="chart">
      <summary>${this.t('chart.section')}</summary>
      <div class="fields">
        ${select(
          'type',
          CHART_TYPES.map((one) => [one === 'bar' ? '' : one, `chart.type.${one}`] as const),
        )}
        ${
          type === 'bar'
            ? select('orientation', [
                ['', 'chart.orientation.auto'],
                ['horizontal', 'chart.orientation.horizontal'],
              ])
            : nothing
        }
        ${axis ? html`${input('min', 'decimal')} ${input('max', 'decimal')} ${input('step', 'decimal')}` : nothing}
        ${type === 'pie' ? nothing : input('unit', 'text')}
        ${
          type === 'pictogram'
            ? html`${select(
                'icon',
                CHART_ICONS.map((one) => [one === 'circle' ? '' : one, `chart.icon.${one}`] as const),
              )}
              ${input('per', 'decimal')}`
            : nothing
        }
        ${select('values', [
          ['', 'chart.values.shown'],
          ['none', 'chart.values.none'],
        ])}
        ${select('data', [
          ['', 'chart.data.shown'],
          ['toggle', 'chart.data.toggle', state.fields],
          ['hidden', 'chart.data.hidden', state.fields],
        ])}
        ${select(
          'variant',
          CHART_VARIANTS.map((one) => [one === 'plain' ? '' : one, `chart.variant.${one}`] as const),
        )}
        <div class="layout wide field" role="group" aria-label=${this.t('chart.section')}>
          ${
            this.#askDelete
              ? html`<span role="alert">${this.t('chart.confirm')}</span>
                  <button type="button" @click=${() => this.#editChart('delete')}>${this.t('layout.confirmDelete')}</button>
                  <button
                    type="button"
                    data-cancel
                    @click=${() => {
                      this.#askDelete = false;
                      this.requestUpdate();
                    }}
                  >
                    ${this.t('layout.cancel')}
                  </button>`
              : html`<button
                  type="button"
                  data-edit="delete"
                  @click=${() => {
                    if (!state.fields) this.#editChart('delete');
                    else {
                      this.#askDelete = true;
                      this.requestUpdate();
                      void this.updateComplete.then(() =>
                        this.renderRoot.querySelector<HTMLElement>('[data-cancel]')?.focus(),
                      );
                    }
                  }}
                >
                  ${this.t('chart.delete')}
                </button>`
          }
        </div>
      </div>
    </details>`;
  }

  /**
   * The table's own commands, first in its form and open, at the cell with the cursor: a row above or below it or its
   * row deleted, likewise a column; its header row and header column; the cell merged with the one after it or below
   * it, or split; the table's caption; the table deleted, which asks first when it holds anything. A command that
   * would change nothing there is disabled. Its style sections follow, closed.
   */
  #table(): TemplateResult | typeof nothing {
    const styles = this.#styles();
    const state = styles?.table?.() ?? null;
    if (styles?.editTable === undefined || state === null) return nothing;
    // A row's or a column's command says it whole in a wide form; narrow, under its group's name, the short of it
    // ("Below" under "Rows"), its name still whole.
    const command = (edit: EditorTableCommand, key: string, short?: string) =>
      html`<button
        type="button"
        data-table=${edit}
        aria-label=${short === undefined ? nothing : this.t(key)}
        ?disabled=${!state.can[edit]}
        @click=${() => this.#editTable(edit)}
      >
        ${
          short === undefined
            ? this.t(key)
            : html`<span class="long">${this.t(key)}</span><span class="short">${this.t(short)}</span>`
        }
      </button>`;
    // Buttons go in a row, wrapping when narrow; checkboxes one under another.
    const group = (key: string, content: TemplateResult, checks = false) =>
      html`<fieldset part="field" data-table-group=${key}>
        <legend part="label">${this.t(`table.${key}`)}</legend>
        <div class=${checks ? 'field' : 'layout field'}>${content}</div>
      </fieldset>`;
    const check = (
      name: 'headerRow' | 'headerColumn' | 'caption',
      key: string,
      checked: boolean,
      can: boolean,
    ) =>
      html`<label class="check" part="label">
        <input
          type="checkbox"
          data-table=${name}
          .checked=${live(checked)}
          ?disabled=${!can}
          @change=${(event: Event) => {
            const on = (event.target as HTMLInputElement).checked;
            this.#editTable(
              name === 'headerRow'
                ? { headerRow: on }
                : name === 'headerColumn'
                  ? { headerColumn: on }
                  : { caption: on },
            );
          }}
        />
        <span>${this.t(key)}</span>
      </label>`;
    return html`<details open part="section" data-section="table">
      <summary>${this.t('table.section')}</summary>
      <div class="fields">
        <p class="note field wide">${this.t('table.note')}</p>
        ${group('rows', html`${command('row-before', 'table.rowBefore', 'table.above')} ${command('row-after', 'table.rowAfter', 'table.below')} ${command('row-delete', 'table.rowDelete', 'table.remove')}`)}
        ${group('columns', html`${command('column-before', 'table.columnBefore', 'table.left')} ${command('column-after', 'table.columnAfter', 'table.right')} ${command('column-delete', 'table.columnDelete', 'table.remove')}`)}
        ${group(
          'headers',
          html`${check('headerRow', 'table.headerRow', state.headerRow, state.can.headerRow)}
          ${check('headerColumn', 'table.headerColumn', state.headerColumn, state.can.headerColumn)}`,
          true,
        )}
        ${group('cells', html`${command('merge-right', 'table.mergeRight')} ${command('merge-down', 'table.mergeDown')} ${command('split', 'table.split')}`)}
        ${group('caption', check('caption', 'table.captionOn', state.caption, true), true)}
        <div class="layout wide field" role="group" aria-label=${this.t('table.section')}>
          ${
            this.#askDelete
              ? html`<span role="alert">${this.t('table.confirm')}</span>
                  <button type="button" data-table="delete" @click=${() => this.#editTable('delete')}>
                    ${this.t('layout.confirmDelete')}
                  </button>
                  <button
                    type="button"
                    data-cancel
                    @click=${() => {
                      this.#askDelete = false;
                      this.requestUpdate();
                    }}
                  >
                    ${this.t('layout.cancel')}
                  </button>`
              : html`<button
                  type="button"
                  data-table="delete"
                  @click=${() => {
                    if (state.empty) this.#editTable('delete');
                    else {
                      this.#askDelete = true;
                      this.requestUpdate();
                      void this.updateComplete.then(() =>
                        this.renderRoot.querySelector<HTMLElement>('[data-cancel]')?.focus(),
                      );
                    }
                  }}
                >
                  ${this.t('table.delete')}
                </button>`
          }
        </div>
      </div>
    </details>`;
  }

  /**
   * The layout's own commands, first in its form and open: another shape, its columns removed with their content kept,
   * or deleted with it, which asks first when there is content to lose. Its style sections follow, closed.
   */
  #layout(): TemplateResult | typeof nothing {
    const styles = this.#styles();
    const state = styles?.layout?.() ?? null;
    if (styles?.editLayout === undefined || state === null) return nothing;
    return html`<details open part="section" data-section="layout">
      <summary>${this.t('layout.section')}</summary>
      <div class="fields">
        <div class="field wide" part="field">
          <label for="layout-shape" part="label">${this.t('layout.change')}</label>
          <select
            id="layout-shape"
            @change=${(event: Event) => {
              const value = (event.target as HTMLSelectElement).value;
              if (value !== '') this.#editLayout(value as EditorLayoutShape);
            }}
          >
            ${state.shape === null ? html`<option value="" selected>${this.t('layout.other')}</option>` : nothing}
            ${LAYOUT_SHAPES.map(
              (shape) =>
                html`<option value=${shape} ?selected=${shape === state.shape}>
                  ${this.t(`insert.layout.${shape}`)}
                </option>`,
            )}
          </select>
        </div>
        ${this.#removeRow('layout', state.empty, (edit) => this.#editLayout(edit))}
      </div>
    </details>`;
  }

  protected override render(): TemplateResult | typeof nothing {
    const styles = this.#styles();
    if (this.authoring === null) return nothing;
    const { lang, dir } = this.ui;
    const rule = this.#currentRule();
    const element = rule === null ? this.#element() : null;
    if (styles === null || (rule === null && element === null)) {
      return html`<p class="note" lang=${lang} dir=${dir}>${this.t('style.form.none')}</p>`;
    }
    const style = rule?.style ?? element?.style ?? '';
    const declared = new Map(cleanStyle(style).declarations);
    const inFigure =
      element?.kind === 'picture' && styles.state().targets.some((one) => one.kind === 'figure');
    const kind =
      rule === null
        ? (element?.kind as EditorStyleTargetKind)
        : rule.name !== undefined
          ? 'named'
          : rule.for === 'img'
            ? 'picture'
            : rule.for === RULE_TAG
              ? 'rule'
              : 'tag';
    const sections = sectionsOf(kind, inFigure);
    const own = this.#draft ?? style;
    // A layout's, a frame's, steps', a bubble's, a note's or a table's form starts with its commands; then its style,
    // closed.
    const layout =
      element?.kind === 'layout' ||
      element?.kind === 'frame' ||
      element?.kind === 'steps' ||
      element?.kind === 'bubble' ||
      element?.kind === 'note' ||
      element?.kind === 'table' ||
      element?.kind === 'diagram' ||
      element?.kind === 'chart';
    return html`<div class="form" part="root" lang=${lang} dir=${dir} data-kind=${kind}>
      ${
        element?.kind === 'layout'
          ? this.#layout()
          : element?.kind === 'frame'
            ? this.#frame()
            : element?.kind === 'steps'
              ? this.#steps()
              : element?.kind === 'bubble'
                ? this.#bubble()
                : element?.kind === 'note'
                  ? this.#note()
                  : element?.kind === 'table'
                    ? this.#table()
                    : element?.kind === 'diagram'
                      ? this.#diagram()
                      : element?.kind === 'chart'
                        ? this.#chart()
                        : nothing
      }
      ${sections.map(
        (
          [section, fields],
          at,
        ) => html`<details ?open=${at === 0 && !layout} part="section" data-section=${section}>
          <summary>${this.t(`style.section.${section}`)}</summary>
          <div class="fields">${fields.map((field) => this.#field(field, declared, style, section))}</div>
        </details>`,
      )}
      ${element === null ? nothing : this.#named(element)}
      <details ?open=${!layout} part="section" data-section="own">
        <summary>${this.t('style.section.own')}</summary>
        <div class="fields">
          <div class="field wide" part="field">
            <label for="own" part="label">${this.t('style.field.own')}</label>
            <textarea
              id="own"
              rows="3"
              spellcheck="false"
              placeholder="background-color: #fff3cd; padding: 12px"
              aria-describedby=${this.#refused.length > 0 ? 'own-refused' : nothing}
              .value=${live(own)}
              @change=${(event: Event) => this.#applyOwn((event.target as HTMLTextAreaElement).value)}
            ></textarea>
            <div role="alert">${this.#refusedList()}</div>
          </div>
        </div>
      </details>
    </div>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'astl-style-form': AstlStyleForm;
  }
}
