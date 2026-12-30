import {
  CHECK_TAG,
  type EditorBlockPlace,
  type EditorStyleTargetKind,
  type InspectorField,
  RUBRIC_TAG,
  tokensOf,
} from '@astl/core';
import {
  type CSSResultGroup,
  css,
  html,
  nothing,
  type SVGTemplateResult,
  svg,
  type TemplateResult,
  unsafeCSS,
} from 'lit';
import { ifDefined } from 'lit/directives/if-defined.js';
import { live } from 'lit/directives/live.js';
import { type Authoring, refusalOf, suggestedAlt, type UploadedAsset } from '../authoring.js';
import type { InspectorChange } from '../edit.js';
import type {
  CheckboxesFieldModel,
  CheckboxFieldModel,
  CheckTargetsFieldModel,
  ChildChoiceFieldModel,
  ChildChoiceModel,
  ChildFlagFieldModel,
  ChildTableFieldModel,
  ChildTextFieldModel,
  ContentTextFieldModel,
  DrawingFieldModel,
  InspectorFieldModel,
  InspectorModel,
  MusicFieldModel,
  NumberFieldModel,
  SelectFieldModel,
  TextFieldModel,
  TextListFieldModel,
} from '../inspect.js';
import { AuthoringElement } from './base.js';
import type { AstlFigureDialog } from './figure-dialog.js';
import { GLYPHS, TYPE_GLYPHS } from './insert-menu.js';
import { SEVERITY_ICONS, sortIssues } from './issue-list.js';
import type { FieldChange } from './picture-field.js';
import {
  type HelpPart,
  isDrawn,
  loadFigureDialog,
  loadFormulaDialog,
  loadFormulaInput,
  loadHelpForm,
  loadRubricForm,
  loadStyleElements,
  STYLE_OPEN,
  type StyleOpen,
  targetMessage,
} from './style-load.js';
import {
  addIcon,
  binShape,
  compactButtons,
  inheritTokens,
  kitStyles,
  NarrowCard,
  narrowCard,
  narrowMark,
} from './styles.js';

/** A control to focus after the next render (text list rows come and go). */
interface PendingFocus {
  readonly field: number;
  readonly item: number | 'add';
}

/** The icons of the head's actions: shapes only, stroked by the `.glyph` rule. */
const ACTION_ICONS = {
  moveUp: svg`<path d="M10 16V4M5 9l5-5 5 5"/>`,
  moveDown: svg`<path d="M10 4v12M5 11l5 5 5-5"/>`,
  delete: binShape,
} satisfies Readonly<Record<string, SVGTemplateResult>>;

/** A pencil, for what opens to be drawn. */
const PENCIL = svg`<path d="M3.4 16.6l.8-3.4 9.5-9.5a1.6 1.6 0 0 1 2.2 0l.4.4a1.6 1.6 0 0 1 0 2.2l-9.5 9.5z"/>`;

/** The parts of the help for students (`<astl-help-form>`), forwarded so hosts can restyle its disclosure and buttons. */
const HELP_PARTS = 'help, help-toggle, help-summary, help-body, help-add, help-move, help-remove';

/** Likewise the parts of an open answer's grading (`<astl-rubric-form>`). */
const RUBRIC_PARTS =
  'rubric, rubric-picture, rubric-tool, rubric-add, rubric-remove, rubric-total, rubric-clear';

/** The source of a question that has a rubric, whether it takes one or not; a task's holds those of its questions. */
const HAS_RUBRIC = new RegExp(`<${RUBRIC_TAG}\\b`, 'i');

/** What a `url` field says while a file is stored for it, or its library is open, and once that ended. */
interface FileWords {
  readonly busy: string | null;
  readonly done: string;
  readonly failed: string;
  readonly blocked: string;
}
const UPLOAD_WORDS: FileWords = {
  busy: 'inspector.uploading',
  done: 'inspector.uploaded',
  failed: 'inspector.uploadFailed',
  blocked: 'inspector.uploadBlocked',
};
const LIBRARY_WORDS: FileWords = {
  busy: null,
  done: 'picture.picked',
  failed: 'picture.pickFailed',
  blocked: 'picture.pickBlocked',
};

/** Fields that fit beside another in the two-column form: a select, a number or a short text (no upload). */
const fitsBeside = (field: InspectorFieldModel): boolean =>
  field.kind === 'attribute' &&
  field.control !== 'checkbox' &&
  field.control !== 'checkboxes' &&
  !(field.control === 'text' && (field.accept !== null || field.multiline === true));

/**
 * What goes with a change of the children that others choose from, or not (`none`: colours, chosen by words), or of a
 * choice.
 * The children flagged so far (the right words) choose the first one, as their flag gives way to the choice (`unless`);
 * one that goes is chosen no more, and with the last of them the children that chose it have their flag again. A child
 * that chooses keeps no flag from before.
 */
function rechosen(
  fields: readonly InspectorField[],
  shown: readonly InspectorFieldModel[],
  change: InspectorChange,
): InspectorChange[] {
  const choice = fields.find(
    (f) =>
      f.kind === 'child-choice' &&
      f.none !== undefined &&
      f.options !== undefined &&
      'tag' in change &&
      change.tag === (change.kind === 'child-choice' ? f.tag : f.options),
  );
  if (choice?.kind !== 'child-choice') return [];
  const { tag, attribute, options } = choice;
  const flag = fields.find((f) => f.kind === 'child-flag' && f.tag === tag && f.unless === options);
  const flagged = (index: number, value: boolean): InspectorChange[] =>
    flag?.kind === 'child-flag' ? [{ kind: 'child-flag', tag, attribute: flag.attribute, index, value }] : [];
  if (change.kind === 'child-choice') return flagged(change.index, false);
  if (change.kind === 'child-add') {
    const flags = shown.find((f) => f.kind === 'child-flag' && f.tag === tag);
    const children = flags?.kind === 'child-flag' ? flags.children.filter((child) => child.checked) : [];
    const value = change.attributes.id ?? null;
    return children.flatMap(({ index }) => [
      { kind: 'child-choice', tag, attribute, index, value },
      ...flagged(index, false),
    ]);
  }
  if (change.kind !== 'child-remove') return [];
  const table = shown.find((f) => f.kind === 'child-table' && f.tag === options);
  const rows = table?.kind === 'child-table' ? table.rows : [];
  const gone = rows[change.index]?.id ?? '';
  const choices = shown.find((f) => f.kind === 'child-choice' && f.tag === tag);
  const children = choices?.kind === 'child-choice' ? choices.children : [];
  return children
    .filter((child) => gone !== '' && child.value === gone)
    .flatMap(({ index }) => [
      { kind: 'child-choice', tag, attribute, index, value: null },
      ...(rows.length === 1 ? flagged(index, true) : []),
    ]);
}

/**
 * What goes with a change in `html`, the element as it was: what is written in the fields that hide while it has the
 * attribute that the change sets (`unless`), or an issue would ask the author to remove what no field shows; and the
 * choices that a child added or removed changes (`rechosen`).
 */
function along(authoring: Authoring, html: string, change: InspectorChange): InspectorChange[] {
  const model = authoring.inspect(html);
  const fields = model === null ? [] : (authoring.descriptor(model.tag)?.fields ?? []);
  if (change.kind !== 'attribute') return rechosen(fields, model?.fields ?? [], change);
  if (change.value === null || change.value === false) return [];
  return fields.flatMap((field): InspectorChange[] => {
    if (!('unless' in field) || field.unless !== change.name) return [];
    if (field.kind === 'attribute') return [{ kind: 'attribute', name: field.name, value: null }];
    if (field.kind === 'text-list') return [{ kind: 'text-list', tag: field.tag, values: [] }];
    const { tag, attribute } = field;
    const shown = model?.fields.find(
      (one) => one.kind === field.kind && one.tag === tag && one.attribute === attribute,
    );
    const children = shown !== undefined && 'children' in shown ? shown.children : [];
    return children.map(({ index }) => ({ kind: 'child-choice', tag, attribute, index, value: null }));
  });
}

const inputValue = (event: Event) => (event.target as HTMLInputElement | HTMLSelectElement).value;
const checkedOf = (event: Event) => (event.target as HTMLInputElement).checked;

/**
 * `<astl-inspector>`: a form for the component at the cursor (answers, alternatives, correct options, whether each
 * statement is true, the category of each card, scoring, points, variant, look), or, with the cursor outside every
 * component, the document's own settings (its look). While a formula is selected (`EditorAdapter.formula`), it shows
 * `<astl-formula-form>` instead, under the heading "Formula", which changes that formula on the page as the author
 * types. Every edit goes through `authoring.update` and the adapter
 * (`replaceElement`, or `setSource` for the document), so the editor stays the source of truth. A block component's
 * head has "Move up", "Move down" and "Delete" (`EditorAdapter.moveBlock`, `removeBlock`, at `getCursor`), each left
 * out when the adapter cannot do it; at its page's start or end, a move is unavailable (`aria-disabled`). The head
 * shows the type's icon and name and the element's id in a chip; under it, the element's own issues, as banners. The
 * custom property `--astl-inspector-columns` (default 1) sets the form's columns: with 2, selects, numbers and short
 * texts sit side by side and every other field spans the row. The slot `rubric` is for the host's own element at the
 * head of an open answer's grading; it shows with a question that takes a rubric.
 */
export class AstlInspector extends AuthoringElement {
  static override styles: CSSResultGroup = [
    kitStyles,
    narrowCard,
    compactButtons,
    // The picture fields redeclare the tokens on their :host: they take this element's (theme, host overrides).
    inheritTokens(
      'astl-picture-field, astl-style-form, astl-help-form, astl-rubric-form, astl-formula-form, astl-figure-dialog',
    ),
    // A host's element in the form shows with it, not before the form's module is there.
    css`
      astl-rubric-form:not(:defined) {
        display: none;
      }
    `,
    css`
      .style {
        display: flex;
        flex-direction: column;
        gap: var(--astl-space-2);
        padding-block-start: var(--astl-space-3);
        border-block-start: var(--astl-outline-width) solid var(--astl-line);
      }
      .style-title {
        margin: 0;
        font-size: 1rem;
      }
      .style-targets {
        display: flex;
        flex-wrap: wrap;
        gap: var(--astl-space-1);
      }
      .fields {
        display: grid;
        grid-template-columns: repeat(var(--astl-inspector-columns, 1), minmax(0, 1fr));
        gap: var(--astl-space-3);
      }
      .fields > * {
        grid-column: 1 / -1;
      }
      .fields > .short {
        grid-column: auto;
      }
      .field,
      fieldset {
        display: flex;
        flex-direction: column;
        gap: var(--astl-space-1);
        min-inline-size: 0;
        margin: 0;
        padding: 0;
        border: 0;
      }
      label:not(.check),
      legend {
        padding: 0;
        font-weight: 600;
      }
      fieldset > ul,
      fieldset > .check:first-of-type {
        margin-block-start: var(--astl-space-1);
      }
      .check {
        box-sizing: border-box;
        display: flex;
        align-items: center;
        gap: var(--astl-space-2);
        min-block-size: var(--astl-target-min);
        cursor: pointer;
      }
    `,
    // One child of a child-choice field with a select: its text above the select.
    css`
      .pick {
        display: flex;
        flex-direction: column;
        gap: var(--astl-space-1);
        margin-block-start: var(--astl-space-1);
      }
      .pick label {
        font-weight: 400;
      }
      .item {
        display: flex;
        gap: var(--astl-space-2);
        align-items: center;
      }
      .item :is(input, textarea) {
        flex: 1 1 auto;
      }
      .item:has(textarea) {
        align-items: flex-start;
      }
      .item button {
        flex: none;
      }
      fieldset > button {
        align-self: flex-start;
      }
    `,
    // One child of a child-choice field with radios or checkboxes: its text, then the values side by side.
    css`
      .choice > legend {
        font-weight: 400;
      }
      .choice > .values {
        display: flex;
        flex-wrap: wrap;
        column-gap: var(--astl-space-4);
      }
      .help {
        margin: 0;
        color: var(--astl-ink-muted);
        font-size: var(--astl-size-small);
      }
    `,
    // A question another Check element has: its name after the question's, muted. The line under a question's head that
    // names the Check element checking it, a button that selects it.
    css`
      .check .other {
        color: var(--astl-ink-muted);
        font-size: var(--astl-size-small);
      }
      .checked-by {
        align-self: flex-start;
      }
      .checked-by .glyph {
        flex: none;
      }
    `,
    // One row of a child-table field: its text, then its controls side by side while they fit, and Remove.
    css`
      .row {
        margin-block-start: var(--astl-space-2);
        padding: var(--astl-space-2) var(--astl-space-3) var(--astl-space-3);
        border: var(--astl-outline-width) solid var(--astl-line);
        border-radius: var(--astl-radius-m);
      }
      .row > legend {
        padding-inline: var(--astl-space-1);
        font-weight: 400;
      }
      .cells {
        display: flex;
        flex-wrap: wrap;
        align-items: flex-end;
        gap: var(--astl-space-2);
        overflow-wrap: break-word;
      }
      .cell {
        flex: 1 1 5rem;
        display: flex;
        flex-direction: column;
        gap: var(--astl-space-1);
        font-weight: 400;
      }
      .cell:has(> input[type='number']) {
        flex-basis: 3.5rem;
      }
      .cell:has(> select) {
        flex-basis: auto;
      }
      .cell > input,
      .cell > select {
        inline-size: 100%;
      }
    `,
    // The colour a child shows (a group's, a kind of word's), before its text.
    css`
      .slot {
        display: inline-block;
        inline-size: 0.75rem;
        block-size: 0.75rem;
        margin-inline-end: var(--astl-space-1);
        border-radius: var(--astl-radius-pill);
        forced-color-adjust: none;
      }
    `,
    ...Array.from({ length: 8 }, (_, i) =>
      unsafeCSS(`.slot[data-slot='${i + 1}']{background:var(--astl-palette-${i + 1})}`),
    ),
    // The head: the type's icon and name, the id in a chip, then the block's actions (icons), which wrap under it when
    // narrow. Under it the element's issues, each a banner in its severity's colour with an icon and words.
    css`
      .head,
      .actions {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: var(--astl-space-1) var(--astl-space-2);
      }
      .title {
        flex: 0 1 auto;
        min-inline-size: 0;
      }
      .actions {
        margin-inline-start: auto;
      }
      .glyph {
        fill: none;
        stroke: currentColor;
        stroke-width: 1.8;
        stroke-linecap: round;
        stroke-linejoin: round;
      }
      .glyph circle {
        fill: currentColor;
        stroke: none;
      }
      .id {
        padding-inline: var(--astl-space-2);
        border-radius: var(--astl-radius-s);
        background: var(--astl-accent-soft);
        color: var(--astl-ink);
        font-family: var(--astl-font-mono);
        font-size: var(--astl-size-small);
      }
      .delete {
        color: var(--astl-danger);
      }
      .issue {
        display: flex;
        align-items: flex-start;
        gap: var(--astl-space-2);
        padding-block: var(--astl-space-2);
        padding-inline: var(--astl-space-3);
        border-radius: var(--astl-radius-s);
        background: var(--astl-danger-soft);
        color: var(--astl-ink);
      }
      .issue .icon {
        color: var(--astl-danger);
      }
      .issue[data-severity='warning'] {
        background: var(--astl-warning-soft);
      }
      .issue[data-severity='warning'] .icon {
        color: var(--astl-warning);
      }
      @media (forced-colors: active) {
        .issue {
          border: var(--astl-outline-width) solid CanvasText;
        }
      }
    `,
    // A text-list row in a text area keeps its line breaks and grows with them.
    css`
      textarea {
        field-sizing: content;
        min-block-size: 5lh;
        resize: vertical;
      }
      textarea[placeholder] {
        min-block-size: 3lh;
      }
      textarea::placeholder {
        color: var(--astl-ink-muted);
        opacity: 1;
      }
      textarea.notation {
        font-family: var(--astl-font-mono);
      }
      .preview {
        margin-block: var(--astl-space-2) 0;
        margin-inline: 0;
      }
      .preview figcaption {
        font-weight: 600;
      }
      .upload {
        display: flex;
        flex-direction: column;
        align-items: flex-start;
      }
      .upload p {
        margin-block: var(--astl-space-1) 0;
      }
      .sources {
        display: flex;
        flex-wrap: wrap;
        gap: var(--astl-space-2);
      }
      .error {
        margin: 0;
        padding: var(--astl-space-2);
        border-inline-start: var(--astl-space-1) solid var(--astl-danger);
        background: var(--astl-danger-soft);
      }
    `,
  ];

  /** Source id of the element shown: edits go to it. */
  #narrow = new NarrowCard(this);
  #shown: string | null = null;
  /** The document's settings are shown: edits go to the start tag of `<astl-doc>`. */
  #document = false;
  #model: InspectorModel | null = null;
  #focus: PendingFocus | null = null;
  /**
   * The last upload or pick of a `url` field: its element and attribute, and what it says (a message key, or with
   * `text` a host's own words, `UploadRefused`).
   */
  #file: {
    readonly element: string | null;
    readonly name: string;
    readonly key: string;
    readonly error: boolean;
    readonly text?: string | undefined;
  } | null = null;
  /** Aborts the upload or the pick under way (its `signal`): another one replaces it. */
  #abort: AbortController | null = null;

  /** The inspector model on screen (a component's, or the document's), or null. */
  get model(): InspectorModel | null {
    return this.#model;
  }

  /**
   * Applies a change to what is shown (the element, or the document), or to the element `element` (a picture field's
   * late upload, whatever the cursor is in by then).
   */
  #apply(change: InspectorChange, element?: string | null): void {
    const { authoring, adapter } = this;
    if (authoring === null || adapter === null) return;
    if (element === undefined && this.#document) {
      const source = adapter.getSource();
      const next = authoring.update(source, change);
      if (next !== source) adapter.setSource(next);
      return;
    }
    const id = element === undefined ? this.#shown : element;
    if (id === null) return;
    const current = adapter.getElement(id);
    if (current === null) return;
    const changes = [change, ...along(authoring, current, change)];
    const next = changes.reduce((html, one) => authoring.update(html, one), current);
    if (next !== current) adapter.replaceElement(id, next);
  }

  protected override updated(): void {
    const focus = this.#focus;
    if (focus === null) return;
    this.#focus = null;
    const item = focus.item === 'add' ? '[data-add]' : `[data-item="${focus.item}"]`;
    this.renderRoot.querySelector<HTMLElement>(`[data-field="${focus.field}"]${item}`)?.focus();
  }

  /** `short` marks a field that may sit beside another (`--astl-inspector-columns`). */
  #fieldClass(field: InspectorFieldModel): string {
    return fitsBeside(field) ? 'field short' : 'field';
  }

  #help(field: InspectorFieldModel, i: number): TemplateResult | typeof nothing {
    return field.help === null ? nothing : html`<p class="help" id="help-${i}">${field.help}</p>`;
  }

  #describedBy(field: InspectorFieldModel, i: number): string | undefined {
    return field.help === null ? undefined : `help-${i}`;
  }

  /** Whether `<astl-formula-input>` is defined: until then a formula field shows its text box. */
  #formulaInput = false;

  /** The content's language, as `<astl-doc lang>` says: a formula's decimal comma, tg or tan. */
  #contentLang(): string {
    return /<astl-doc\b[^>]*\slang="([^"]*)"/.exec(this.adapter?.getSource() ?? '')?.[1] ?? '';
  }

  /**
   * A formula an attribute holds (a formula gap's answer): typed in the formula field students type in, with its
   * palette and preview, each change written at once. The field's module loads on first use; until then the text box.
   */
  #formulaText(field: TextFieldModel, i: number, notation: 'maths' | 'chemistry'): TemplateResult | null {
    if (!this.#formulaInput) {
      void loadFormulaInput().then(
        () => {
          this.#formulaInput = true;
          this.requestUpdate();
        },
        () => undefined,
      );
      return null;
    }
    const commit = (event: Event) => {
      const value = (event.target as HTMLElement & { readonly value: string }).value;
      this.#apply({
        kind: 'attribute',
        name: field.name,
        value: value.trim() === '' && !field.required ? null : value,
      });
    };
    return html`<div class=${this.#fieldClass(field)} part="field">
      <label part="label" @click=${() => this.renderRoot.querySelector<HTMLElement>(`#field-${i}`)?.focus()}
        >${field.label}</label
      >
      <astl-formula-input
        id="field-${i}"
        data-name=${field.name}
        notation=${notation}
        lang=${ifDefined(this.#contentLang() || undefined)}
        .label=${field.label}
        .value=${field.value}
        @input=${commit}
      ></astl-formula-input>
      ${this.#help(field, i)}
    </div>`;
  }

  #text(field: TextFieldModel, i: number): TemplateResult {
    if (field.formula !== undefined && field.formula !== null) {
      const formula = this.#formulaText(field, i, field.formula);
      if (formula !== null) return formula;
    }
    const commit = (event: Event) => {
      const value = inputValue(event);
      this.#apply({
        kind: 'attribute',
        name: field.name,
        value: value === '' && !field.required ? null : value,
      });
    };
    const described = ifDefined(this.#describedBy(field, i));
    return html`<div class=${this.#fieldClass(field)} part="field">
      <label id="label-${i}" for="field-${i}" part="label">${field.label}</label>
      ${
        field.multiline
          ? html`<textarea id="field-${i}" dir="auto" data-name=${field.name} .value=${live(field.value)}
              placeholder=${ifDefined(field.placeholder)} ?required=${field.required} aria-describedby=${described}
              @input=${commit}></textarea>`
          : html`<input id="field-${i}" type="text" dir="auto" autocomplete="off" data-name=${field.name}
              .value=${live(field.value)} ?required=${field.required} aria-describedby=${described} @input=${commit} />`
      }
      ${this.#help(field, i)}
      ${field.accept === null ? nothing : this.#fileControl(field, i, field.accept)}
    </div>`;
  }

  /**
   * Under a `url` field: a button that picks a file and uploads it, for pictures one that opens the host's library, as
   * far as the host has them; and what the last of them says.
   */
  #fileControl(field: TextFieldModel, i: number, accept: string): TemplateResult | typeof nothing {
    const upload = this.authoring?.uploadAsset ?? null;
    const library = accept.includes('image/') ? (this.authoring?.pickPicture ?? null) : null;
    if (upload === null && library === null) return nothing;
    const said = this.#file;
    const status = said?.element === this.#shown && said.name === field.name ? said : null;
    const words = status === null ? '' : (status.text ?? this.t(status.key));
    return html`<div class="upload">
      <div class="sources">
        ${
          upload === null
            ? nothing
            : html`<button
                  type="button"
                  aria-label=${this.t('inspector.uploadItem', { label: field.label })}
                  @click=${(event: Event) => ((event.currentTarget as Element).nextElementSibling as HTMLElement).click()}
                >
                  ${this.t('inspector.upload')}
                </button>
                <input
                  type="file"
                  accept=${accept}
                  hidden
                  data-name=${field.name}
                  @change=${(event: Event) => {
                    const input = event.target as HTMLInputElement;
                    const file = input.files?.[0];
                    input.value = '';
                    if (file !== undefined)
                      void this.#fill(field, UPLOAD_WORDS, (options) => upload(file, options));
                  }}
                />`
        }
        ${
          library === null
            ? nothing
            : html`<button
                type="button"
                id="library-${i}"
                data-library=${field.name}
                aria-labelledby="library-${i} label-${i}"
                @click=${() => void this.#pick(field, library)}
              >
                ${this.t('picture.library')}
              </button>`
        }
      </div>
      <div role="status">${status !== null && !status.error ? html`<p class="help">${words}</p>` : nothing}</div>
      <div role="alert">${status?.error ? html`<p class="error">${words}</p>` : nothing}</div>
    </div>`;
  }

  /**
   * Opens the host's library for a field, then gives the focus back to its button: a host's modal restoring its own
   * cannot see into this shadow root, and the author's place would be lost.
   */
  async #pick(field: TextFieldModel, library: NonNullable<Authoring['pickPicture']>): Promise<void> {
    const element = this.#shown;
    if (!(await this.#fill(field, LIBRARY_WORDS, library))) return;
    await this.updateComplete;
    if (this.isConnected && this.#shown === element) {
      this.renderRoot.querySelector<HTMLElement>(`[data-library="${field.name}"]`)?.focus();
    }
  }

  /**
   * Fills a `url` field with what the host gives for it (a file it stored, a picture of its library), into the element
   * shown when it started: the address, when the URL policy allows it (asked as the engine asks: the element's tag and
   * attribute), and a picture's alt text while the element has none. False when another one took its place.
   */
  async #fill(
    field: TextFieldModel,
    words: FileWords,
    give: (options: { readonly signal: AbortSignal }) => Promise<UploadedAsset | null | undefined>,
  ): Promise<boolean> {
    const { authoring, adapter } = this;
    if (authoring === null || adapter === null) return false;
    const element = this.#shown;
    const tag = this.#model?.tag ?? '';
    this.#abort?.abort();
    const abort = new AbortController();
    this.#abort = abort;
    const say = (key: string | null, error = false, text?: string) => {
      this.#file = key === null ? null : { element, name: field.name, key, error, text };
      this.requestUpdate();
    };
    say(words.busy);
    try {
      const asset = await give({ signal: abort.signal });
      if (abort.signal.aborted) return false;
      // The author closed the library without a picture: nothing changes.
      if (asset == null && words === LIBRARY_WORDS) return true;
      const src = typeof asset?.src === 'string' ? asset.src.trim() : '';
      if (src === '' || !authoring.urlPolicy(src, { tag, attribute: field.name })) {
        say(words.blocked, true);
        return true;
      }
      this.#apply({ kind: 'attribute', name: field.name, value: src }, element);
      const alt = suggestedAlt(asset);
      if (field.alt !== undefined && alt !== '' && this.#written(element, field.alt).trim() === '') {
        this.#apply({ kind: 'attribute', name: field.alt, value: alt }, element);
      }
      say(words.done);
    } catch (error) {
      if (abort.signal.aborted) return false;
      say(words.failed, true, refusalOf(error));
    }
    return true;
  }

  /** What the element holds now in one of its attributes that has a field. */
  #written(element: string | null, name: string): string {
    const html = element === null ? null : (this.adapter?.getElement(element) ?? null);
    const fields = html === null ? [] : (this.authoring?.inspect(html)?.fields ?? []);
    const field = fields.find((one) => one.kind === 'attribute' && one.name === name);
    return field !== undefined && 'value' in field && typeof field.value === 'string' ? field.value : '';
  }

  /** The element's own text (a badge's), written as it is typed. */
  #contentText(field: ContentTextFieldModel, i: number): TemplateResult {
    return html`<div class="field" part="field">
      <label for="field-${i}" part="label">${field.label}</label>
      <input
        id="field-${i}"
        type="text"
        dir="auto"
        autocomplete="off"
        data-name="text"
        .value=${live(field.value)}
        aria-describedby=${ifDefined(this.#describedBy(field, i))}
        @input=${(event: Event) => this.#apply({ kind: 'text', value: inputValue(event) })}
      />
      ${this.#help(field, i)}
    </div>`;
  }

  /**
   * The notation of music, written as it is typed, and under it the music as students see it, which the player's element
   * draws (its module loads with the first card of music). A line added over the first one is empty until it is written
   * in, and no part of what the field holds: the text area keeps it.
   */
  #music(field: MusicFieldModel, i: number): TemplateResult {
    void import('@astl/player/music').then(({ loadMusic }) => loadMusic(this.renderRoot));
    const typed = this.renderRoot.querySelector<HTMLTextAreaElement>(`#field-${i}.notation`)?.value;
    const value = typed?.trimStart() === field.value.trimStart() ? typed : field.value;
    // With nothing to draw it says what is wrong at its head.
    const preview =
      field.alt === ''
        ? nothing
        : html`<figure class="preview">
            <figcaption>${this.t('music.preview')}</figcaption>
            <astl-music music=${field.value} kind=${field.look} alt=${field.alt}></astl-music>
          </figure>`;
    return html`<div class="field" part="field">
      <label for="field-${i}" part="label">${field.label}</label>
      <textarea
        id="field-${i}"
        class="notation"
        dir="ltr"
        spellcheck="false"
        autocapitalize="off"
        autocorrect="off"
        data-name=${field.name}
        .value=${live(value)}
        aria-describedby=${ifDefined(this.#describedBy(field, i))}
        @input=${(event: Event) => this.#apply({ kind: 'text', value: inputValue(event) })}
      ></textarea>
      ${this.#help(field, i)} ${preview}
    </div>`;
  }

  /** Whether the figure dialog is drawn here: its module loads with the first figure to change. */
  #figures = false;

  /** A figure's drawing: the board opens on it over the whole window, and what is on it then is the figure's. */
  #drawing(field: DrawingFieldModel, i: number): TemplateResult {
    const change = async (element: string | null) => {
      await loadFigureDialog();
      this.#figures = true;
      this.requestUpdate();
      await this.updateComplete;
      const dialog = this.renderRoot.querySelector<AstlFigureDialog>('astl-figure-dialog');
      const drawing = await dialog?.ask({ current: field.value, lang: field.lang });
      if (typeof drawing === 'string') this.#apply({ kind: 'text', value: drawing }, element);
    };
    return html`<div class="field" part="field">
      <div>
        <button type="button" id="field-${i}" data-name=${field.name}
          aria-describedby=${ifDefined(this.#describedBy(field, i))} @click=${() => void change(this.#shown)}>
          <svg class="icon glyph" viewBox="0 0 20 20" aria-hidden="true" focusable="false">${PENCIL}</svg>
          ${field.label}
        </button>
      </div>
      ${this.#help(field, i)}
    </div>`;
  }

  #number(field: NumberFieldModel, i: number): TemplateResult {
    // Numbers commit on change (blur, Enter, arrows): half-typed values like "0." never reach the source.
    const commit = (event: Event) => {
      const value = inputValue(event);
      this.#apply({ kind: 'attribute', name: field.name, value: value === '' ? null : value });
    };
    return html`<div class=${this.#fieldClass(field)} part="field">
      <label for="field-${i}" part="label">${field.label}</label>
      <input
        id="field-${i}"
        type="number"
        data-name=${field.name}
        min=${ifDefined(field.min ?? undefined)}
        max=${ifDefined(field.max ?? undefined)}
        step=${field.step}
        .value=${live(field.value)}
        ?required=${field.required}
        aria-describedby=${ifDefined(this.#describedBy(field, i))}
        @change=${commit}
      />
      ${this.#help(field, i)}
    </div>`;
  }

  #checkbox(field: CheckboxFieldModel, i: number): TemplateResult {
    return html`<div class="field" part="field">
      <label class="check" part="label">
        <input
          type="checkbox"
          data-name=${field.name}
          .checked=${live(field.checked)}
          aria-describedby=${ifDefined(this.#describedBy(field, i))}
          @change=${(event: Event) =>
            this.#apply({ kind: 'attribute', name: field.name, value: checkedOf(event) })}
        />
        <span>${field.label}</span>
      </label>
      ${this.#help(field, i)}
    </div>`;
  }

  /** A checkbox per value of the list. Where one has to stay (`required`), the last one ticked cannot be unticked. */
  #checkboxes(field: CheckboxesFieldModel, i: number): TemplateResult {
    const ticked = field.options.filter((option) => option.checked);
    const write = (value: string, on: boolean) => {
      const next = field.options.filter((option) => (option.value === value ? on : option.checked));
      this.#apply({
        kind: 'attribute',
        name: field.name,
        value: next.map((option) => option.value).join(' ') || null,
      });
    };
    return html`<fieldset data-name=${field.name} part="field" aria-describedby=${ifDefined(this.#describedBy(field, i))}>
      <legend part="label">${field.label}</legend>
      ${this.#help(field, i)}
      ${field.options.map(
        (option) => html`<label class="check">
          <input
            type="checkbox"
            value=${option.value}
            .checked=${live(option.checked)}
            ?disabled=${field.required && option.checked && ticked.length === 1}
            @change=${(event: Event) => write(option.value, checkedOf(event))}
          />
          <span>${option.label}</span>
        </label>`,
      )}
    </fieldset>`;
  }

  #select(field: SelectFieldModel, i: number): TemplateResult {
    const commit = (event: Event) => {
      const value = inputValue(event);
      this.#apply({ kind: 'attribute', name: field.name, value: value === '' ? null : value });
    };
    return html`<div class=${this.#fieldClass(field)} part="field">
      <label for="field-${i}" part="label">${field.label}</label>
      <select
        id="field-${i}"
        data-name=${field.name}
        aria-describedby=${ifDefined(this.#describedBy(field, i))}
        @change=${commit}
      >
        ${field.options.map(
          (option) =>
            html`<option value=${option.value} .selected=${live(option.value === field.value)}>${option.label}</option>`,
        )}
      </select>
      ${this.#help(field, i)}
    </div>`;
  }

  #textList(field: TextListFieldModel, i: number): TemplateResult {
    const values = field.values;
    const set = (next: readonly string[]) => this.#apply({ kind: 'text-list', tag: field.tag, values: next });
    const add = () => {
      this.#focus = { field: i, item: values.length };
      set([...values, '']);
    };
    const remove = (j: number) => {
      const next = values.filter((_, k) => k !== j);
      this.#focus = { field: i, item: next.length === 0 ? 'add' : Math.min(j, next.length - 1) };
      set(next);
    };
    const full = field.max !== null && values.length >= field.max;
    return html`<fieldset data-tag=${field.tag} part="field">
      <legend part="label">${field.label}</legend>
      ${this.#help(field, i)}
      ${
        values.length === 0
          ? nothing
          : html`<ul role="list">
            ${values.map((value, j) => {
              const name = this.t('inspector.item', { label: field.label, n: j + 1 });
              const described = ifDefined(this.#describedBy(field, i));
              const write = (event: Event) => set(values.map((v, k) => (k === j ? inputValue(event) : v)));
              // A multi-line value (a transcript) in a text area that keeps its line breaks.
              return html`<li class="item">
                  ${
                    field.multiline
                      ? html`<textarea dir="auto" data-field=${i} data-item=${j} aria-label=${name}
                          aria-describedby=${described} .value=${live(value)} @input=${write}></textarea>`
                      : html`<input type="text" dir="auto" autocomplete="off" data-field=${i} data-item=${j}
                          aria-label=${name} aria-describedby=${described} .value=${live(value)} @input=${write} />`
                  }
                  <button
                    type="button"
                    aria-label=${this.t('inspector.removeItem', { label: field.label, n: j + 1 })}
                    @click=${() => remove(j)}
                  >
                    ${this.t('inspector.remove')}
                  </button>
                </li>`;
            })}
          </ul>`
      }
      <button type="button" data-field=${i} data-add ?disabled=${full} @click=${add}>${addIcon}${this.t('inspector.add')}</button>
    </fieldset>`;
  }

  #childFlags(field: ChildFlagFieldModel, i: number): TemplateResult {
    return html`<fieldset data-tag=${field.tag} part="field" aria-describedby=${ifDefined(this.#describedBy(field, i))}>
      <legend part="label">${field.label}</legend>
      ${this.#help(field, i)}
      ${field.children.map(
        (child) => html`<label class="check">
          <input
            type="checkbox"
            data-index=${child.index}
            .checked=${live(child.checked)}
            @change=${(event: Event) =>
              this.#apply({
                kind: 'child-flag',
                tag: field.tag,
                attribute: field.attribute,
                index: child.index,
                value: checkedOf(event),
              })}
          />
          <span dir="auto">${child.label}</span>
        </label>`,
      )}
    </fieldset>`;
  }

  /** A text input per child, labelled by the child's text (e.g. the word each clue hides); empty removes the value. */
  #childTexts(field: ChildTextFieldModel, i: number): TemplateResult {
    return html`<fieldset data-tag=${field.tag} part="field" aria-describedby=${ifDefined(this.#describedBy(field, i))}>
      <legend part="label">${field.label}</legend>
      ${this.#help(field, i)}
      ${field.children.map(
        (child) => html`<div class="pick">
          <label for="field-${i}-${child.index}" dir="auto">${child.label}</label>
          <input
            id="field-${i}-${child.index}"
            type="text"
            dir="auto"
            autocomplete="off"
            data-index=${child.index}
            .value=${live(child.value)}
            @input=${(event: Event) =>
              this.#apply({
                kind: 'child-attributes',
                tag: field.tag,
                index: child.index,
                attributes: { [field.attribute]: inputValue(event) || null },
              })}
          />
        </div>`,
      )}
    </fieldset>`;
  }

  /**
   * One control per child, named by the child's text: a radio group of the attribute's values (e.g. True / False for
   * each statement), or a select, of those values and none of them (e.g. the side of each field) or of the ids of other
   * children (e.g. the group of each card).
   */
  #childChoices(field: ChildChoiceFieldModel, i: number): TemplateResult {
    const choose = (index: number, value: string | null) =>
      this.#apply({ kind: 'child-choice', tag: field.tag, attribute: field.attribute, index, value });
    const several = field.control === 'checkboxes';
    // Several values of one child, in the order they are offered; none is written empty: it says that nothing fits.
    const chosen = (child: ChildChoiceModel) => (several ? tokensOf(child.value) : [child.value]);
    const tick = (child: ChildChoiceModel, value: string, on: boolean) => {
      const now = chosen(child);
      const next = child.options.filter((o) => (o.value === value ? on : now.includes(o.value)));
      choose(child.index, next.map((o) => o.value).join(' '));
    };
    return html`<fieldset data-tag=${field.tag} part="field" aria-describedby=${ifDefined(this.#describedBy(field, i))}>
      <legend part="label">${field.label}</legend>
      ${this.#help(field, i)}
      ${field.children.map((child) =>
        field.control !== 'select'
          ? html`<fieldset class="choice" data-index=${child.index}>
              <legend dir="auto">${child.label}</legend>
              <div class="values">
                ${child.options.map(
                  (option) => html`<label class="check">
                    <input
                      type=${several ? 'checkbox' : 'radio'}
                      name="choice-${i}-${child.index}"
                      value=${option.value}
                      .checked=${live(chosen(child).includes(option.value))}
                      @change=${(event: Event) =>
                        several
                          ? tick(child, option.value, checkedOf(event))
                          : choose(child.index, option.value)}
                    />
                    <span>${option.label}</span>
                  </label>`,
                )}
              </div>
            </fieldset>`
          : html`<div class="pick">
              <label for="field-${i}-${child.index}" dir="auto">${child.label}</label>
              <select
                id="field-${i}-${child.index}"
                data-index=${child.index}
                @change=${(event: Event) => choose(child.index, inputValue(event) || null)}
              >
                ${child.options.map(
                  (option) =>
                    html`<option value=${option.value} .selected=${live(option.value === child.value)}>${option.label}</option>`,
                )}
              </select>
            </div>`,
      )}
    </fieldset>`;
  }

  /**
   * A row per child, named by its text, with a labelled control per column (text and numbers commit like the attribute
   * fields), a button that removes the row, and one that adds a row at the end.
   */
  #childTable(field: ChildTableFieldModel, i: number): TemplateResult {
    const { tag, rows, columns } = field;
    const change = (index: number, attribute: string, value: string, required: boolean) =>
      this.#apply({
        kind: 'child-attributes',
        tag,
        index,
        attributes: { [attribute]: value || (required ? '' : null) },
      });
    const add = () => {
      this.#focus = { field: i, item: rows.length };
      this.#apply({ kind: 'child-add', tag, attributes: field.added });
    };
    const remove = (index: number) => {
      this.#focus = { field: i, item: rows.length > 1 ? Math.min(index, rows.length - 2) : 'add' };
      this.#apply({ kind: 'child-remove', tag, index });
    };
    const control = (
      column: ChildTableFieldModel['columns'][number],
      row: ChildTableFieldModel['rows'][number],
      k: number,
    ) => {
      const value = row.values[k] ?? '';
      const commit = (event: Event) =>
        change(row.index, column.attribute, inputValue(event), column.required);
      const first = k === 0 ? { field: i, item: row.index } : null;
      if (column.control === 'select') {
        const known = column.options.some((o) => o.value === value);
        const options = known
          ? column.options
          : [...column.options, { value, label: value || this.t('inspector.unset') }];
        return html`<select data-field=${ifDefined(first?.field)} data-item=${ifDefined(first?.item)} data-name=${column.attribute} @change=${commit}>
          ${options.map((o) => html`<option value=${o.value} .selected=${live(o.value === value)}>${o.label}</option>`)}
        </select>`;
      }
      return html`<input
        type=${column.control}
        dir=${column.control === 'text' ? 'auto' : nothing}
        autocomplete="off"
        data-field=${ifDefined(first?.field)}
        data-item=${ifDefined(first?.item)}
        data-name=${column.attribute}
        min=${ifDefined(column.min ?? undefined)}
        max=${ifDefined(column.max ?? undefined)}
        step=${ifDefined(column.control === 'number' ? column.step : undefined)}
        .value=${live(value)}
        @input=${column.control === 'text' ? commit : nothing}
        @change=${column.control === 'number' ? commit : nothing}
      />`;
    };
    return html`<fieldset data-tag=${tag} part="field" aria-describedby=${ifDefined(this.#describedBy(field, i))}>
      <legend part="label">${field.label}</legend>
      ${this.#help(field, i)}
      ${rows.map(
        (row) => html`<fieldset class="row" data-index=${row.index}>
          <legend dir="auto">${
            row.palette === undefined
              ? nothing
              : html`<span class="slot" data-slot=${row.palette} aria-hidden="true"></span>`
          }${row.label}</legend>
          <div class="cells">
            ${columns.map(
              (column, k) =>
                html`<label class="cell"><span>${column.label}</span>${control(column, row, k)}</label>`,
            )}
            <button
              type="button"
              aria-label=${this.t('inspector.removeItem', { label: field.label, n: row.index + 1 })}
              ?disabled=${rows.length <= field.min}
              @click=${() => remove(row.index)}
            >
              ${this.t('inspector.remove')}
            </button>
          </div>
        </fieldset>`,
      )}
      <button type="button" data-field=${i} data-add ?disabled=${field.max !== null && rows.length >= field.max} @click=${add}>
        ${addIcon}${this.t('inspector.add')}
      </button>
    </fieldset>`;
  }

  /**
   * A checkbox per graded question of the check's page, named as authors know it ("Gap 2"); one another Check element
   * has is unavailable and says which. A change writes `for` with the ticked ones in the page's order, empty for none.
   */
  #checkTargets(field: CheckTargetsFieldModel, i: number): TemplateResult {
    const write = (id: string, on: boolean) => {
      const ids = field.targets.filter((target) => (target.id === id ? on : target.checked));
      this.#apply({ kind: 'attribute', name: field.name, value: ids.map((target) => target.id).join(' ') });
    };
    return html`<fieldset data-name=${field.name} part="field check-targets" aria-describedby=${ifDefined(this.#describedBy(field, i))}>
      <legend part="label">${field.label}</legend>
      ${this.#help(field, i)}
      ${field.targets.length === 0 ? html`<p class="note">${this.t('check.noQuestions')}</p>` : nothing}
      ${field.targets.map(
        (target) => html`<label class="check">
          <input
            type="checkbox"
            data-id=${target.id}
            .checked=${live(target.checked)}
            ?disabled=${target.other !== null}
            @change=${(event: Event) => write(target.id, checkedOf(event))}
          />
          <span dir="auto">${target.label}</span>
          ${target.other === null ? nothing : html`<span class="other">${this.t('check.checkedBy', { check: target.other })}</span>`}
        </label>`,
      )}
    </fieldset>`;
  }

  /** Under a question's head, the Check element that checks it ("Checked by Check button 1"): a press selects it. */
  #checkedBy(model: InspectorModel): TemplateResult | typeof nothing {
    const by = model.checkedBy ?? null;
    if (by === null || this.adapter === null) return nothing;
    return html`<button type="button" class="checked-by" part="checked-by" data-check=${by.id}
      @click=${() => this.adapter?.select(by.id)}>
      <svg class="icon glyph" viewBox="0 0 20 20" aria-hidden="true" focusable="false">${TYPE_GLYPHS.get('check')}</svg>
      <span>${this.t('check.checkedBy', { check: by.name })}</span>
    </button>`;
  }

  #field(field: InspectorFieldModel, i: number): TemplateResult {
    switch (field.kind) {
      case 'picture-regions':
      case 'picture-points':
        return html`<astl-picture-field
          .field=${field}
          .authoring=${this.authoring}
          .element=${this.#shown}
          @astl-field-change=${(event: CustomEvent<FieldChange>) => this.#apply(event.detail.change, event.detail.element)}
        ></astl-picture-field>`;
      case 'text-list':
        return this.#textList(field, i);
      case 'child-flag':
        return this.#childFlags(field, i);
      case 'child-text':
        return this.#childTexts(field, i);
      case 'child-choice':
        return this.#childChoices(field, i);
      case 'child-table':
        return this.#childTable(field, i);
      case 'check-targets':
        return this.#checkTargets(field, i);
      case 'text':
        return this.#contentText(field, i);
      case 'drawing':
        return this.#drawing(field, i);
      case 'music':
        return this.#music(field, i);
      case 'attribute':
        switch (field.control) {
          case 'text':
            return this.#text(field, i);
          case 'number':
            return this.#number(field, i);
          case 'checkbox':
            return this.#checkbox(field, i);
          case 'checkboxes':
            return this.#checkboxes(field, i);
          case 'select':
            return this.#select(field, i);
        }
    }
  }

  /**
   * The icon buttons of a block component's head, named and with a tooltip by their text: each needs the cursor's block
   * (`getCursor`) and its own capability. A move off the page's start or end is unavailable but keeps the focus; after a
   * delete the focus goes to the editor.
   */
  #actions(tag: string): TemplateResult | typeof nothing {
    const { authoring, adapter } = this;
    const place: EditorBlockPlace | null = adapter?.getCursor?.() ?? null;
    if (authoring === null || adapter === null || place === null) return nothing;
    // A block component, or a Check element: a block of its own.
    if (tag !== CHECK_TAG && authoring.descriptor(tag)?.manifest.display !== 'block') return nothing;
    const { pages, references } = authoring.outline(adapter.getSource());
    const page = [...pages, ...references].find((p) => p.id === place.page);
    const button = (name: keyof typeof ACTION_ICONS, off: boolean, run: () => void) =>
      html`<button type="button" class=${name} data-action=${name} aria-label=${this.t(`inspector.${name}`)}
        title=${this.t(`inspector.${name}`)} aria-disabled=${off ? 'true' : nothing}
        @click=${() => {
          if (!off) run();
        }}><svg class="icon glyph" viewBox="0 0 20 20" aria-hidden="true" focusable="false">${ACTION_ICONS[name]}</svg></button>`;
    const move = (direction: 'up' | 'down') => () => adapter.moveBlock?.(place, direction);
    return html`<div class="actions" part="actions">
      ${adapter.moveBlock === undefined ? nothing : button('moveUp', place.index === 0, move('up'))}
      ${adapter.moveBlock === undefined ? nothing : button('moveDown', place.index >= (page?.blocks.length ?? 0) - 1, move('down'))}
      ${
        adapter.removeBlock === undefined
          ? nothing
          : button('delete', false, () => {
              adapter.removeBlock?.(place);
              adapter.focus?.();
            })
      }
    </div>`;
  }

  /** The element's own issues, the sentences its frame shows (`authoring.describe` without the page), errors first. */
  #issues(model: InspectorModel): TemplateResult | typeof nothing {
    const { authoring, adapter } = this;
    if (authoring === null || adapter === null || model.id === null) return nothing;
    const source = adapter.getSource();
    const issues = sortIssues(authoring.validate(source).issues.filter((i) => i.at.element === model.id));
    if (issues.length === 0) return nothing;
    return html`<ul class="issues" role="list">
      ${issues.map(
        (
          issue,
        ) => html`<li class="issue" part="issue" data-code=${issue.code} data-severity=${issue.severity}>
          <svg class="icon" viewBox="0 0 20 20" aria-hidden="true" focusable="false">${SEVERITY_ICONS[issue.severity]}</svg>
          <span class="astl-vh">${this.t(`severity.${issue.severity}`)}: </span>
          <span>${authoring.describe(issue, source, { page: false })}</span>
        </li>`,
      )}
    </ul>`;
  }

  /** The head: the type's icon and name, the id in a chip when it has one, then the block's actions. */
  #head(model: InspectorModel): TemplateResult {
    const display = this.authoring?.descriptor(model.tag)?.manifest.display;
    const glyph = TYPE_GLYPHS.get(model.icon ?? '') ?? GLYPHS[display === 'inline' ? 'inline' : 'block'];
    return this.#heading(glyph, model.label, model.id, this.#actions(model.tag));
  }

  /** A head: an icon, the heading, the element's id in a chip (none for a formula) and its actions. */
  #heading(
    glyph: SVGTemplateResult | undefined,
    label: string,
    id: string | null,
    actions: TemplateResult | typeof nothing,
  ): TemplateResult {
    return html`<div class="head" part="head header">
      <svg class="icon glyph" viewBox="0 0 20 20" aria-hidden="true" focusable="false">${glyph}</svg>
      <h2 class="title" id="title" part="title" data-id=${id ?? nothing}>${label}</h2>
      ${id === null ? nothing : html`<code class="id" part="id">${id}</code>`}
      ${actions}
    </div>`;
  }

  /** The kinds at the cursor, those that the player draws apart from a picture's: when they change, so does the style section. */
  #styleKinds = '';
  /** The target whose form is open here, while it is at the cursor. */
  #styleOpen: EditorStyleTargetKind | null = null;
  /** Whether a formula is selected: the formula's form shows instead of the component's. */
  #formula = false;
  /** Whether `<astl-formula-form>` is defined: it loads with the first formula selected. */
  #formulaForm = false;

  protected override cursorChanged(): void {
    const formula = (this.adapter?.formula?.() ?? null) !== null;
    if (formula !== this.#formula) {
      this.#formula = formula;
      this.requestUpdate();
    }
    const targets = this.adapter?.style?.state().targets ?? [];
    const kinds = targets.map((target) => (isDrawn(target) ? target.tag : target.kind)).join(' ');
    if (kinds === this.#styleKinds) return;
    this.#styleKinds = kinds;
    // A picture or a rule has nothing else to set here, and its look is why it was selected; a speech bubble's form says
    // who speaks. A drawn figure and music have a card.
    const first = targets[0];
    const only =
      first?.kind === 'rule' || first?.kind === 'bubble' || (first?.kind === 'picture' && !isDrawn(first));
    this.#styleOpen = only ? (first?.kind ?? null) : null;
    if (this.#styleOpen !== null) void this.#showStyle(this.#styleOpen);
    this.requestUpdate();
  }

  /** Shows a form here, the module loaded first. */
  async #showStyle(kind: EditorStyleTargetKind): Promise<void> {
    await loadStyleElements();
    this.#styleOpen = kind;
    this.requestUpdate();
  }

  /**
   * Opens the help for students of the graded element at the cursor at `part`, as a tag on its frame asks
   * (`astl-help-open`): the section opens and the part's first field takes the focus (a hint's, or "Add a hint" without
   * one; the first feedback text the element has). Nothing without a graded element at the cursor.
   */
  async openHelp(part: HelpPart): Promise<void> {
    const { adapter, authoring } = this;
    const selection = adapter?.getSelection() ?? null;
    if (adapter === null || authoring === null || selection === null) return;
    if (authoring.descriptor(selection.tag)?.manifest.graded !== true) return;
    const { openHelp } = await loadHelpForm();
    openHelp(adapter, selection.id, part);
  }

  /** A press on a target: a host may take it (`astl-style-open`); otherwise its form opens here, or closes. */
  #askStyle(kind: EditorStyleTargetKind): void {
    if (this.#styleOpen === kind) {
      this.#styleOpen = null;
      this.requestUpdate();
      return;
    }
    const detail: StyleOpen = { target: kind };
    const event = new CustomEvent(STYLE_OPEN, { detail, bubbles: true, composed: true, cancelable: true });
    if (this.dispatchEvent(event)) void this.#showStyle(kind);
  }

  /** The style of what the cursor is in: a button per target, and the open one's form. */
  #styleSection(): TemplateResult | typeof nothing {
    const targets = this.adapter?.style?.state().targets ?? [];
    if (targets.length === 0) return nothing;
    const open = targets.some((target) => target.kind === this.#styleOpen) ? this.#styleOpen : null;
    return html`<div class="style" part="style">
      <h3 class="style-title">${this.t('inspector.style')}</h3>
      <div class="style-targets">
        ${targets.map(
          (target) => html`<button
            type="button"
            data-style-target=${target.kind}
            aria-expanded=${String(open === target.kind)}
            @click=${() => this.#askStyle(target.kind)}
          >
            ${this.t(targetMessage(target.kind, targets))}
          </button>`,
        )}
      </div>
      ${
        open === null
          ? nothing
          : html`<astl-style-form .authoring=${this.authoring} .adapter=${this.adapter} .target=${open}></astl-style-form>`
      }
    </div>`;
  }

  /** The formula's form under its heading; the form loads on first use. */
  #formulaBody(): TemplateResult {
    if (!this.#formulaForm) {
      void loadFormulaDialog().then(
        () => {
          this.#formulaForm = true;
          this.requestUpdate();
        },
        () => undefined,
      );
    }
    return html`${this.#heading(TYPE_GLYPHS.get('formula'), this.t('insert.formula'), null, nothing)}
      ${
        this.#formulaForm
          ? html`<astl-formula-form .authoring=${this.authoring} .adapter=${this.adapter} exportparts="label"></astl-formula-form>`
          : nothing
      }`;
  }

  protected override render(): TemplateResult | typeof nothing {
    const { authoring, adapter } = this;
    if (authoring === null) return nothing;
    const { lang, dir } = this.ui;
    this.#formula = (adapter?.formula?.() ?? null) !== null;
    const selection = this.#formula ? null : (adapter?.getSelection() ?? null);
    const source = selection === null || adapter === null ? null : adapter.getElement(selection.id);
    // With the document: a field may list what another element holds (the words of a drop's bank).
    const model = source === null ? null : authoring.inspect(source, adapter?.getSource());
    // Outside every component: the document's own settings, under the hint.
    const document =
      selection === null && adapter !== null && !this.#formula
        ? authoring.inspectDocument(adapter.getSource())
        : null;
    this.#shown = model === null ? null : (selection?.id ?? null);
    this.#document = model === null && document !== null;
    this.#model = model ?? document;
    let body: TemplateResult;
    if (this.#formula) body = this.#formulaBody();
    else if (model === null) {
      const note =
        source !== null && selection !== null
          ? this.t('inspector.unsupported', { tag: selection.tag })
          : this.t('inspector.empty');
      body = html`<h2 class="title" id="title" part="title">${this.t('inspector.title')}</h2>
        <p class="note">${note}</p>
        ${
          document === null
            ? nothing
            : html`<div class="fields" data-tag=${document.tag}>${document.fields.map((f, i) => this.#field(f, i))}</div>`
        }`;
    } else {
      // The heading says the type; the id is beside it in a chip, outside the heading.
      // A graded element's help for students heads the card, before its fields: a form of its own, loaded on first use.
      // An opinion (`model.ungraded`) takes none.
      const manifest = authoring.descriptor(model.tag)?.manifest;
      const help = manifest?.graded === true && model.ungraded !== true;
      if (help) void loadHelpForm().catch(() => {});
      // The grading of an open answer ends it, after its fields; one a question has but does not take can go there too.
      const open = manifest !== undefined && !manifest.graded && manifest.slotKinds.length > 0;
      const rubric = open || (manifest !== undefined && HAS_RUBRIC.test(source ?? ''));
      if (rubric) void loadRubricForm().catch(() => {});
      body = html`${this.#head(model)}${this.#issues(model)}${this.#checkedBy(model)}
        ${
          help
            ? html`<astl-help-form .authoring=${authoring} .adapter=${adapter} .element=${this.#shown}
                ?inline=${manifest?.display === 'inline'} exportparts=${HELP_PARTS}></astl-help-form>`
            : nothing
        }
        <div class="fields" data-tag=${model.tag}>${model.fields.map((f, i) => this.#field(f, i))}</div>
        ${
          rubric
            ? html`<astl-rubric-form .authoring=${authoring} .adapter=${adapter} .element=${this.#shown}
                exportparts=${RUBRIC_PARTS}><slot name="rubric" slot="start"></slot></astl-rubric-form>`
            : nothing
        }`;
    }
    return html`${narrowMark}<section
      class="kit"
      part="root"
      lang=${lang}
      dir=${dir}
      aria-labelledby="title"
      data-narrow=${this.#narrow.step || nothing}
    >${body}${this.#formula ? nothing : this.#styleSection()}</section>
    ${this.#figures ? html`<astl-figure-dialog .authoring=${authoring}></astl-figure-dialog>` : nothing}`;
  }
}
