import { type CSSResultGroup, css, html, nothing, type TemplateResult } from 'lit';
import { ifDefined } from 'lit/directives/if-defined.js';
import { live } from 'lit/directives/live.js';
import type { InspectorChange } from '../edit.js';
import type {
  CheckboxFieldModel,
  ChildChoiceFieldModel,
  ChildFlagFieldModel,
  ChildNumberFieldModel,
  ChildTextFieldModel,
  InspectorFieldModel,
  InspectorModel,
  NumberFieldModel,
  SelectFieldModel,
  TextFieldModel,
  TextListFieldModel,
} from '../inspect.js';
import { AuthoringElement } from './base.js';
import type { FieldChange } from './picture-field.js';
import { inheritTokens, kitStyles } from './styles.js';

/** A control to focus after the next render (text list rows come and go). */
interface PendingFocus {
  readonly field: number;
  readonly item: number | 'add';
}

const inputValue = (event: Event) => (event.target as HTMLInputElement | HTMLSelectElement).value;
const checkedOf = (event: Event) => (event.target as HTMLInputElement).checked;

/**
 * `<astl-inspector>`: a form for the component at the cursor (answers, alternatives, correct options, whether each
 * statement is true, the category of each card, scoring, points, variant, look), or, with the cursor outside every
 * component, the document's own settings (its look). Every edit goes through `authoring.update` and the adapter
 * (`replaceElement`, or `setSource` for the document), so the editor stays the source of truth.
 */
export class AstlInspector extends AuthoringElement {
  static override styles: CSSResultGroup = [
    kitStyles,
    // The picture fields redeclare the tokens on their :host: they take this element's (theme, host overrides).
    inheritTokens('astl-picture-field'),
    css`
      .fields {
        display: flex;
        flex-direction: column;
        gap: var(--astl-space-3);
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
      /* One child of a child-choice field with a select: its text above the select. */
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
      .item input {
        flex: 1 1 auto;
      }
      .item button {
        flex: none;
      }
      fieldset > button {
        align-self: flex-start;
      }
      /* One child of a child-choice field with radios: its text, then the values side by side. */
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
      .id {
        font-family: var(--astl-font-mono);
        font-size: var(--astl-size-small);
        font-weight: 400;
        color: var(--astl-ink-muted);
      }
    `,
  ];

  /** Source id of the element shown: edits go to it. */
  #shown: string | null = null;
  /** The document's settings are shown: edits go to the start tag of `<astl-doc>`. */
  #document = false;
  #model: InspectorModel | null = null;
  #focus: PendingFocus | null = null;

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
    const next = authoring.update(current, change);
    if (next !== current) adapter.replaceElement(id, next);
  }

  protected override updated(): void {
    const focus = this.#focus;
    if (focus === null) return;
    this.#focus = null;
    const item = focus.item === 'add' ? '[data-add]' : `[data-item="${focus.item}"]`;
    this.renderRoot.querySelector<HTMLElement>(`[data-field="${focus.field}"]${item}`)?.focus();
  }

  #help(field: InspectorFieldModel, i: number): TemplateResult | typeof nothing {
    return field.help === null ? nothing : html`<p class="help" id="help-${i}">${field.help}</p>`;
  }

  #describedBy(field: InspectorFieldModel, i: number): string | undefined {
    return field.help === null ? undefined : `help-${i}`;
  }

  #text(field: TextFieldModel, i: number): TemplateResult {
    const commit = (event: Event) => {
      const value = inputValue(event);
      this.#apply({
        kind: 'attribute',
        name: field.name,
        value: value === '' && !field.required ? null : value,
      });
    };
    return html`<div class="field">
      <label for="field-${i}">${field.label}</label>
      <input
        id="field-${i}"
        type="text"
        dir="auto"
        autocomplete="off"
        data-name=${field.name}
        .value=${live(field.value)}
        ?required=${field.required}
        aria-describedby=${ifDefined(this.#describedBy(field, i))}
        @input=${commit}
      />
      ${this.#help(field, i)}
    </div>`;
  }

  #number(field: NumberFieldModel, i: number): TemplateResult {
    // Numbers commit on change (blur, Enter, arrows): half-typed values like "0." never reach the source.
    const commit = (event: Event) => {
      const value = inputValue(event);
      this.#apply({ kind: 'attribute', name: field.name, value: value === '' ? null : value });
    };
    return html`<div class="field">
      <label for="field-${i}">${field.label}</label>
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
    return html`<div class="field">
      <label class="check">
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

  #select(field: SelectFieldModel, i: number): TemplateResult {
    const commit = (event: Event) => {
      const value = inputValue(event);
      this.#apply({ kind: 'attribute', name: field.name, value: value === '' ? null : value });
    };
    return html`<div class="field">
      <label for="field-${i}">${field.label}</label>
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
    return html`<fieldset data-tag=${field.tag}>
      <legend>${field.label}</legend>
      ${this.#help(field, i)}
      ${
        values.length === 0
          ? nothing
          : html`<ul role="list">
            ${values.map(
              (value, j) => html`<li class="item">
                <input
                  type="text"
                  dir="auto"
                  autocomplete="off"
                  data-field=${i}
                  data-item=${j}
                  aria-label=${this.t('inspector.item', { label: field.label, n: j + 1 })}
                  aria-describedby=${ifDefined(this.#describedBy(field, i))}
                  .value=${live(value)}
                  @input=${(event: Event) => set(values.map((v, k) => (k === j ? inputValue(event) : v)))}
                />
                <button
                  type="button"
                  aria-label=${this.t('inspector.removeItem', { label: field.label, n: j + 1 })}
                  @click=${() => remove(j)}
                >
                  ${this.t('inspector.remove')}
                </button>
              </li>`,
            )}
          </ul>`
      }
      <button type="button" data-field=${i} data-add ?disabled=${full} @click=${add}>${this.t('inspector.add')}</button>
    </fieldset>`;
  }

  #childFlags(field: ChildFlagFieldModel, i: number): TemplateResult {
    return html`<fieldset data-tag=${field.tag} aria-describedby=${ifDefined(this.#describedBy(field, i))}>
      <legend>${field.label}</legend>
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

  /**
   * An input per child, labelled by the child's text: free text as typed (e.g. the word each clue hides), or a number
   * committed on change like the number fields (e.g. the palette slot of each group); empty removes the value.
   */
  #childValues(field: ChildTextFieldModel | ChildNumberFieldModel, i: number): TemplateResult {
    const number = field.kind === 'child-number' ? field : null;
    return html`<fieldset data-tag=${field.tag} aria-describedby=${ifDefined(this.#describedBy(field, i))}>
      <legend>${field.label}</legend>
      ${this.#help(field, i)}
      ${field.children.map((child) => {
        const commit = (event: Event) =>
          this.#apply({
            kind: 'child-attributes',
            tag: field.tag,
            index: child.index,
            attributes: { [field.attribute]: inputValue(event) || null },
          });
        return html`<div class="pick">
          <label for="field-${i}-${child.index}" dir="auto">${child.label}</label>
          <input
            id="field-${i}-${child.index}"
            type=${number === null ? 'text' : 'number'}
            dir=${ifDefined(number === null ? 'auto' : undefined)}
            autocomplete="off"
            data-index=${child.index}
            min=${ifDefined(number?.min ?? undefined)}
            max=${ifDefined(number?.max ?? undefined)}
            step=${ifDefined(number?.step)}
            .value=${live(child.value)}
            @input=${number === null ? commit : nothing}
            @change=${number === null ? nothing : commit}
          />
        </div>`;
      })}
    </fieldset>`;
  }

  /**
   * One control per child, named by the child's text: a radio group of the attribute's values (e.g. True / False for
   * each statement), or a select of the ids of other children (e.g. the group of each card).
   */
  #childChoices(field: ChildChoiceFieldModel, i: number): TemplateResult {
    const choose = (index: number, value: string | null) =>
      this.#apply({ kind: 'child-choice', tag: field.tag, attribute: field.attribute, index, value });
    return html`<fieldset data-tag=${field.tag} aria-describedby=${ifDefined(this.#describedBy(field, i))}>
      <legend>${field.label}</legend>
      ${this.#help(field, i)}
      ${field.children.map((child) =>
        field.control === 'radios'
          ? html`<fieldset class="choice" data-index=${child.index}>
              <legend dir="auto">${child.label}</legend>
              <div class="values">
                ${child.options.map(
                  (option) => html`<label class="check">
                    <input
                      type="radio"
                      name="choice-${i}-${child.index}"
                      value=${option.value}
                      .checked=${live(child.value === option.value)}
                      @change=${() => choose(child.index, option.value)}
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
      case 'child-number':
        return this.#childValues(field, i);
      case 'child-choice':
        return this.#childChoices(field, i);
      case 'attribute':
        switch (field.control) {
          case 'text':
            return this.#text(field, i);
          case 'number':
            return this.#number(field, i);
          case 'checkbox':
            return this.#checkbox(field, i);
          case 'select':
            return this.#select(field, i);
        }
    }
  }

  protected override render(): TemplateResult | typeof nothing {
    const { authoring, adapter } = this;
    if (authoring === null) return nothing;
    const selection = adapter?.getSelection() ?? null;
    const source = selection === null || adapter === null ? null : adapter.getElement(selection.id);
    // With the document: a field may list what another element holds (the words of a drop's bank).
    const model = source === null ? null : authoring.inspect(source, adapter?.getSource());
    // Outside every component: the document's own settings, under the hint.
    const document =
      selection === null && adapter !== null ? authoring.inspectDocument(adapter.getSource()) : null;
    this.#shown = model === null ? null : (selection?.id ?? null);
    this.#document = model === null && document !== null;
    this.#model = model ?? document;
    const { lang, dir } = this.ui;
    let body: TemplateResult;
    if (model === null) {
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
      body = html`<h2 class="title" id="title" part="title">
          ${model.label} ${model.id === null ? nothing : html`<span class="id">${model.id}</span>`}
        </h2>
        <div class="fields" data-tag=${model.tag}>${model.fields.map((f, i) => this.#field(f, i))}</div>`;
    }
    return html`<section class="kit" part="root" lang=${lang} dir=${dir} aria-labelledby="title">${body}</section>`;
  }
}
