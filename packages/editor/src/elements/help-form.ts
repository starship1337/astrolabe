/**
 * `<astl-help-form>`: the inspector's "Help for students" section of a graded element: its hints in order, each with
 * its cost (Up, Down, a drag, Remove, Add), its explanation and its four feedback texts. Every edit rewrites the
 * element's help (`writeHelp`) through `EditorAdapter.replaceElement`. A module of its own, outside the editor's first
 * load (`loadHelpForm`), with its messages; `addHelp` is the insert menu's way in.
 */
import { type EditorAdapter, FEEDBACK_VARIANTS, type FeedbackVariant, type MessageCatalog } from '@astl/core';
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
import type { Authoring } from '../authoring.js';
import { type HelpValue, helpFormatted, helpText, readHelp, textHelp, writeHelp } from '../help.js';
import en from '../messages/help/en.json' with { type: 'json' };
import pl from '../messages/help/pl.json' with { type: 'json' };
import { EDITOR_NAMESPACE } from '../messages.js';
import { AuthoringElement } from './base.js';
import { kitStyles } from './styles.js';

const helpMessages: readonly MessageCatalog[] = [
  { namespace: EDITOR_NAMESPACE, locale: 'en', messages: en },
  { namespace: EDITOR_NAMESPACE, locale: 'pl', messages: pl },
];

/** What the insert menu adds: a hint, the explanation, or the next feedback text the element lacks. */
export type HelpKind = 'hint' | 'explanation' | 'feedback';

/** The field to focus once the form shows it (after an insert), by element id. */
let pending: { readonly element: string; readonly field: string } | null = null;

const graded = (authoring: Authoring, tag: string) => authoring.descriptor(tag)?.manifest.graded === true;

/**
 * Adds help to the graded element at the cursor (and asks the form to focus it), or else to the page at the cursor.
 * Returns the HTML inserted on a page, or null when the element got it.
 */
export function addHelp(authoring: Authoring, adapter: EditorAdapter, kind: HelpKind): string | null {
  const selection = adapter.getSelection();
  const current = selection === null ? null : adapter.getElement(selection.id);
  if (selection === null || current === null || !graded(authoring, selection.tag)) {
    const block =
      kind === 'feedback'
        ? '<astl-feedback when="correct"><p></p></astl-feedback>'
        : `<astl-${kind}><p></p></astl-${kind}>`;
    adapter.insert(block);
    return block;
  }
  const help = readHelp(current);
  let next: HelpValue;
  let field: string;
  if (kind === 'hint') {
    next = { ...help, hints: [...help.hints, { html: '', cost: null }] };
    field = `hint-${help.hints.length}`;
  } else if (kind === 'explanation') {
    next = { ...help, explanation: help.explanation ?? '' };
    field = 'explanation';
  } else {
    const when = FEEDBACK_ORDER.find((w) => help.feedback[w] === undefined) ?? 'correct';
    next = { ...help, feedback: { ...help.feedback, [when]: help.feedback[when] ?? '' } };
    field = `feedback-${when}`;
  }
  pending = { element: selection.id, field };
  adapter.replaceElement(selection.id, writeHelp(current, next));
  return null;
}

/** The order the menu fills feedback texts in: right and wrong first. */
const FEEDBACK_ORDER: readonly FeedbackVariant[] = ['correct', 'incorrect', 'omitted', 'partial'];

/** A cost in percent of the points (0 to 100) from a `cost` attribute, or '' when there is none or it is not one. */
const percentOf = (cost: string | null): string => {
  if (cost === null) return '0';
  const n = Number(cost);
  return Number.isFinite(n) && n >= 0 && n <= 1 ? String(Math.round(n * 100)) : '';
};

const inputValue = (event: Event) => (event.target as HTMLInputElement | HTMLTextAreaElement).value;

export class AstlHelpForm extends AuthoringElement {
  static override properties: PropertyDeclarations = {
    ...AuthoringElement.properties,
    element: {},
    inline: { type: Boolean },
  };

  static override styles: CSSResultGroup = [
    kitStyles,
    css`
      :host {
        display: block;
      }
      section {
        display: flex;
        flex-direction: column;
        gap: var(--astl-space-3);
        padding-block-start: var(--astl-space-3);
        border-block-start: var(--astl-outline-width) solid var(--astl-line);
      }
      h3 {
        margin: 0;
        font-size: 1rem;
      }
      fieldset,
      .field {
        display: flex;
        flex-direction: column;
        gap: var(--astl-space-1);
        min-inline-size: 0;
        margin: 0;
        padding: 0;
        border: 0;
      }
      legend,
      label {
        padding: 0;
        font-weight: 600;
      }
      ol {
        display: flex;
        flex-direction: column;
        gap: var(--astl-space-3);
        margin: 0;
        padding: 0;
        list-style: none;
      }
      li {
        display: flex;
        flex-direction: column;
        gap: var(--astl-space-1);
        padding: var(--astl-space-2);
        border: var(--astl-outline-width) solid var(--astl-line);
        border-radius: var(--astl-radius-s);
      }
      li[data-over] {
        border-color: var(--astl-accent);
      }
      .row {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: var(--astl-space-2);
      }
      .handle {
        cursor: grab;
        user-select: none;
      }
      .cost {
        display: flex;
        align-items: center;
        gap: var(--astl-space-1);
        font-weight: 400;
      }
      .cost input {
        inline-size: 6em;
      }
      textarea {
        field-sizing: content;
        min-block-size: 3lh;
        resize: vertical;
      }
      .delete {
        color: var(--astl-danger);
      }
    `,
  ];

  /** Source id of the element whose help this is. */
  declare element: string | null;
  /** The element sits in a line of text: its help holds text, not paragraphs. */
  declare inline: boolean;
  /** What the author is typing in a field, by field: the source has it cleaned, the field keeps it as typed. */
  #drafts = new Map<string, string>();
  #dragged: number | null = null;

  constructor() {
    super();
    this.element = null;
    this.inline = false;
  }

  protected override willUpdate(changed: PropertyValues<this>): void {
    super.willUpdate(changed);
    if (changed.has('authoring')) this.authoring?.addMessages(helpMessages);
    if (changed.has('element')) this.#drafts.clear();
  }

  protected override updated(): void {
    if (pending === null || pending.element !== this.element) return;
    const field = this.renderRoot.querySelector<HTMLElement>(`[data-help="${pending.field}"]`);
    if (field === null) return;
    pending = null;
    field.focus();
  }

  #help(): { readonly html: string; readonly help: HelpValue } | null {
    const html = this.element === null ? null : (this.adapter?.getElement(this.element) ?? null);
    return html === null ? null : { html, help: readHelp(html) };
  }

  #write(change: (help: HelpValue) => HelpValue): void {
    const current = this.#help();
    if (current === null || this.element === null || this.adapter === null) return;
    const next = writeHelp(current.html, change(current.help));
    if (next !== current.html) this.adapter.replaceElement(this.element, next);
  }

  /** A text field's value: as typed while it is being edited, else what the source says. */
  #text(field: string, html: string): string {
    return this.#drafts.get(field) ?? helpText(html);
  }

  /** The note under a field whose text has formatting a change there would drop; null when there is none. */
  #formatted(field: string, source: string): TemplateResult | null {
    return helpFormatted(source, this.inline)
      ? html`<p class="note" id=${`${field}-formatted`}>${this.t('help.formatted')}</p>`
      : null;
  }

  #typed(field: string, event: Event): string {
    const value = inputValue(event);
    this.#drafts.set(field, value);
    return textHelp(value, this.inline);
  }

  #done(field: string): void {
    this.#drafts.delete(field);
    this.requestUpdate();
  }

  #move(from: number, to: number): void {
    this.#write((help) => {
      if (to < 0 || to >= help.hints.length || from === to) return help;
      const hints = [...help.hints];
      const [moved] = hints.splice(from, 1);
      if (moved !== undefined) hints.splice(to, 0, moved);
      return { ...help, hints };
    });
    this.#drafts.clear();
  }

  #hint(help: HelpValue, index: number): TemplateResult {
    const hint = help.hints[index] as HelpValue['hints'][number];
    const n = index + 1;
    const field = `hint-${index}`;
    const last = index === help.hints.length - 1;
    const formatted = this.#formatted(field, hint.html);
    const over = (event: DragEvent, on: boolean) => {
      if (this.#dragged === null) return;
      event.preventDefault();
      (event.currentTarget as HTMLElement).toggleAttribute('data-over', on);
    };
    return html`<li
      @dragover=${(e: DragEvent) => over(e, true)}
      @dragleave=${(e: DragEvent) => over(e, false)}
      @drop=${(e: DragEvent) => {
        over(e, false);
        if (this.#dragged !== null) this.#move(this.#dragged, index);
        this.#dragged = null;
      }}
    >
      <div class="row">
        <span
          class="handle"
          draggable="true"
          aria-hidden="true"
          title=${this.t('help.drag')}
          @dragstart=${(e: DragEvent) => {
            this.#dragged = index;
            e.dataTransfer?.setData('text/plain', String(n));
          }}
          @dragend=${() => {
            this.#dragged = null;
          }}
          >⠿</span
        >
        <label for=${field}>${this.t('help.hintN', { n })}</label>
      </div>
      <textarea
        id=${field}
        data-help=${field}
        dir="auto"
        aria-describedby=${formatted === null ? nothing : `${field}-formatted`}
        .value=${live(this.#text(field, hint.html))}
        @input=${(e: Event) => {
          const text = this.#typed(field, e);
          this.#write((h) => ({
            ...h,
            hints: h.hints.map((x, i) => (i === index ? { ...x, html: text } : x)),
          }));
        }}
        @change=${() => this.#done(field)}
      ></textarea>
      ${formatted ?? nothing}
      <div class="row">
        <label class="cost">
          ${this.t('help.cost')}
          <input
            type="number"
            aria-label=${this.t('help.costN', { n })}
            min="0"
            max="100"
            step="5"
            inputmode="numeric"
            data-help=${`cost-${index}`}
            .value=${live(percentOf(hint.cost))}
            @change=${(e: Event) => {
              const percent = Number(inputValue(e));
              if (!Number.isFinite(percent) || percent < 0 || percent > 100) return;
              const cost = percent === 0 ? null : String(Math.round(percent) / 100);
              this.#write((h) => ({
                ...h,
                hints: h.hints.map((x, i) => (i === index ? { ...x, cost } : x)),
              }));
            }}
          />
        </label>
        <button type="button" aria-label=${this.t('help.upN', { n })} aria-disabled=${String(index === 0)}
          @click=${() => this.#move(index, index - 1)}>${this.t('help.up')}</button>
        <button type="button" aria-label=${this.t('help.downN', { n })} aria-disabled=${String(last)}
          @click=${() => this.#move(index, index + 1)}>${this.t('help.down')}</button>
        <button type="button" class="delete" aria-label=${this.t('help.removeN', { n })}
          @click=${() => {
            this.#drafts.clear();
            this.#write((h) => ({ ...h, hints: h.hints.filter((_, i) => i !== index) }));
            pending = {
              element: this.element ?? '',
              field: help.hints.length > 1 ? `hint-${Math.max(0, index - 1)}` : 'add-hint',
            };
          }}>${this.t('inspector.remove')}</button>
      </div>
    </li>`;
  }

  /**
   * A text field of the help: the explanation or a feedback text. While the element has it, "Remove" takes it away:
   * one the menu added stays empty, so clearing the field would not.
   */
  #area(
    field: string,
    label: string,
    remove: string,
    value: string | null | undefined,
    set: (html: string | null) => void,
  ): TemplateResult {
    const formatted = this.#formatted(field, value ?? '');
    return html`<div class="field">
      <label for=${field}>${label}</label>
      <textarea
        id=${field}
        data-help=${field}
        dir="auto"
        aria-describedby=${formatted === null ? nothing : `${field}-formatted`}
        .value=${live(this.#text(field, value ?? ''))}
        @input=${(e: Event) => {
          const text = this.#typed(field, e);
          set(text === '' ? null : text);
        }}
        @change=${() => this.#done(field)}
      ></textarea>
      ${formatted ?? nothing}
      ${
        value === null || value === undefined
          ? nothing
          : html`<div class="row">
            <button type="button" class="delete" aria-label=${remove}
              @click=${() => {
                this.#drafts.delete(field);
                // The field stays, empty: the focus goes back to it.
                pending = { element: this.element ?? '', field };
                set(null);
              }}>${this.t('inspector.remove')}</button>
          </div>`
      }
    </div>`;
  }

  protected override render(): TemplateResult | typeof nothing {
    const current = this.#help();
    if (current === null || this.authoring === null) return nothing;
    const { help } = current;
    const { lang, dir } = this.ui;
    return html`<section class="kit" part="help" lang=${lang} dir=${dir} aria-labelledby="help-title">
      <h3 id="help-title">${this.t('help.title')}</h3>
      <fieldset aria-describedby="hints-note">
        <legend>${this.t('help.hints')}</legend>
        <p class="note" id="hints-note">${this.t('help.hintsNote')}</p>
        ${help.hints.length === 0 ? nothing : html`<ol>${help.hints.map((_, i) => this.#hint(help, i))}</ol>`}
        <div class="row">
          <button type="button" data-help="add-hint"
            @click=${() => {
              pending = { element: this.element ?? '', field: `hint-${help.hints.length}` };
              this.#write((h) => ({ ...h, hints: [...h.hints, { html: '', cost: null }] }));
            }}>${this.t('help.addHint')}</button>
        </div>
      </fieldset>
      ${this.#area(
        'explanation',
        this.t('insert.explanation'),
        this.t('help.removeExplanation'),
        help.explanation,
        (text) => this.#write((h) => ({ ...h, explanation: text })),
      )}
      <p class="note">${this.t('help.explanationNote')}</p>
      <fieldset aria-describedby="feedback-note">
        <legend>${this.t('insert.feedback')}</legend>
        <p class="note" id="feedback-note">${this.t('help.feedbackNote')}</p>
        ${FEEDBACK_VARIANTS.map((when) =>
          this.#area(
            `feedback-${when}`,
            this.t(`help.when.${when}`),
            this.t('help.removeFeedback', { when: this.t(`help.when.${when}`) }),
            help.feedback[when],
            (text) =>
              this.#write((h) => {
                const feedback: Partial<Record<FeedbackVariant, string>> = { ...h.feedback };
                if (text === null) delete feedback[when];
                else feedback[when] = text;
                return { ...h, feedback };
              }),
          ),
        )}
      </fieldset>
    </section>`;
  }
}
