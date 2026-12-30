/**
 * `<astl-help-form>`: the inspector's "Help for students" section of a graded element, a disclosure closed for each
 * element until it is opened (its button, a tag on the element's frame, the insert menu): closed, it says what the
 * element has ("2 hints · explanation"); open, its hints in order, each with its cost and how much it matters (Up,
 * Down, a drag, Remove, Add), its explanation and its four feedback texts. Every edit rewrites the element's help
 * (`writeHelp`) through `EditorAdapter.replaceElement`; a hint added here is a draft until it has text, so nothing empty
 * reaches the source. A module of its own, outside the editor's first load (`loadHelpForm`), with its messages;
 * `addHelp` is the insert menu's way in, `openHelp` the inspector's.
 */
import {
  type EditorAdapter,
  FEEDBACK_VARIANTS,
  type FeedbackVariant,
  HINT_IMPORTANCES,
  isUngradedElement,
  type MessageCatalog,
} from '@astl/core';
import {
  type CSSResultGroup,
  css,
  html,
  nothing,
  type PropertyDeclarations,
  type PropertyValues,
  type SVGTemplateResult,
  svg,
  type TemplateResult,
} from 'lit';
import { live } from 'lit/directives/live.js';
import type { Authoring } from '../authoring.js';
import {
  type HelpHint,
  type HelpValue,
  helpFormatted,
  helpText,
  readHelp,
  textHelp,
  writeHelp,
} from '../help.js';
import en from '../messages/help/en.json' with { type: 'json' };
import pl from '../messages/help/pl.json' with { type: 'json' };
import { EDITOR_NAMESPACE } from '../messages.js';
import { elementTree } from '../scan.js';
import { AuthoringElement } from './base.js';
import type { HelpPart } from './style-load.js';
import { addIcon, compactButtons, kitStyles } from './styles.js';

const helpMessages: readonly MessageCatalog[] = [
  { namespace: EDITOR_NAMESPACE, locale: 'en', messages: en },
  { namespace: EDITOR_NAMESPACE, locale: 'pl', messages: pl },
];

/** What the insert menu adds: a hint, the explanation, or the next feedback text the element lacks. */
export type HelpKind = 'hint' | 'explanation' | 'feedback';

/** Where a form opens: a part, a new hint (a draft), or one feedback text. */
type HelpPlace = HelpPart | 'hint-new' | `feedback-${FeedbackVariant}`;

/** The place the form of `element` on `adapter` opens at: taken by the form that shows it, now or once it does. */
let pending: { readonly adapter: EditorAdapter; readonly element: string; readonly place: HelpPlace } | null =
  null;

/** The forms on the page, so a request reaches the one that shows its element. */
const forms = new Set<AstlHelpForm>();

/**
 * Opens the help for students of `element` at `place` in the form that shows it (or will): the section opens, a new
 * hint shows as a draft, and the place's first field takes the focus.
 */
export function openHelp(adapter: EditorAdapter, element: string, place: HelpPlace): void {
  pending = { adapter, element, place };
  for (const form of forms) if (form.adapter === adapter && form.element === element) form.requestUpdate();
}

/** Whether the element (its tag and source) takes help: of a graded type, and not an opinion. */
const graded = (authoring: Authoring, tag: string, source: string): boolean => {
  const manifest = authoring.descriptor(tag)?.manifest;
  if (manifest?.graded !== true) return false;
  const names = elementTree(source)[0]?.startTag.attributes ?? [];
  return !isUngradedElement(manifest, Object.fromEntries(names.map((a) => [a.name, a.raw ?? ''])));
};

/**
 * Adds help to the graded element at the cursor: its form opens at a new hint (a draft until it has text), at its
 * explanation or at the next feedback text it lacks, writing nothing yet; or else puts the help on the page at the
 * cursor. Returns the HTML inserted on a page, or null when the element's form opened.
 */
export function addHelp(authoring: Authoring, adapter: EditorAdapter, kind: HelpKind): string | null {
  const selection = adapter.getSelection();
  const current = selection === null ? null : adapter.getElement(selection.id);
  if (selection === null || current === null || !graded(authoring, selection.tag, current)) {
    const block =
      kind === 'feedback'
        ? '<astl-feedback when="correct"><p></p></astl-feedback>'
        : `<astl-${kind}><p></p></astl-${kind}>`;
    adapter.insert(block);
    return block;
  }
  const help = readHelp(current);
  const when = FEEDBACK_ORDER.find((w) => help.feedback[w] === undefined) ?? 'correct';
  openHelp(
    adapter,
    selection.id,
    kind === 'hint' ? 'hint-new' : kind === 'explanation' ? 'explanation' : `feedback-${when}`,
  );
  return null;
}

/** The order the menu fills feedback texts in: right and wrong first. */
const FEEDBACK_ORDER: readonly FeedbackVariant[] = ['correct', 'incorrect', 'omitted', 'partial'];

/** The costs the card offers ('0': free, no attribute); a cost the source has besides stays as an option of its own. */
const COSTS: readonly string[] = ['0', '0.1', '0.25', '0.5'];

/** A hint's cost as one of the select's values: '0' without one, else as written. */
const costOf = (cost: string | null): string => cost ?? '0';

/** A hint's importance as one of the select's values: the first (a usual hint) without one, else as written. */
const importanceOf = (importance: string | null): string => importance ?? HINT_IMPORTANCES[0];

/** What a hint not written yet has: what was picked for it, no text. */
type HintDraft = Omit<HelpHint, 'html'>;
const NEW_HINT: HintDraft = { cost: null, importance: null };

/** Rounds points for display, to at most 2 decimals. */
const round = (n: number): number => Math.round(n * 100) / 100;

const inputValue = (event: Event) => (event.target as HTMLInputElement | HTMLTextAreaElement).value;

/** The icons of the section: shapes only, stroked by the `.glyph` rule. */
const ICONS = {
  chevron: svg`<path d="M8 5l5 5-5 5"/>`,
  up: svg`<path d="M10 16V4M5 9l5-5 5 5"/>`,
  down: svg`<path d="M10 4v12M5 11l5 5 5-5"/>`,
  remove: svg`<path d="M5 5l10 10M15 5L5 15"/>`,
} satisfies Readonly<Record<string, SVGTemplateResult>>;

const icon = (name: keyof typeof ICONS): TemplateResult =>
  html`<svg class="glyph" viewBox="0 0 20 20" aria-hidden="true" focusable="false">${ICONS[name]}</svg>`;

export class AstlHelpForm extends AuthoringElement {
  static override properties: PropertyDeclarations = {
    ...AuthoringElement.properties,
    element: {},
    inline: { type: Boolean },
  };

  // A label beside a select keeps its word whole and the select gives way (it ellipsizes): the card's text may break
  // anywhere, for an author's long word or address, which let "Koszt" shrink into "Kosz" and "t" on a phone.
  static override styles: CSSResultGroup = [
    kitStyles,
    compactButtons,
    css`
      :host {
        display: block;
      }
      section {
        display: flex;
        flex-direction: column;
        gap: var(--astl-space-3);
        padding-block: var(--astl-space-2);
        padding-inline: var(--astl-space-3);
        border-block-start: var(--astl-outline-width) solid var(--astl-line);
      }
      h3 {
        margin: 0;
        font-size: 1rem;
      }
      .toggle {
        inline-size: 100%;
        flex-wrap: wrap;
        gap: 0 var(--astl-space-2);
        padding-inline: var(--astl-space-1);
        border-color: transparent;
        background: transparent;
        color: var(--astl-ink);
        font-size: 1rem;
        font-weight: 700;
      }
      .toggle .glyph {
        flex: none;
        transition: rotate 0.15s;
      }
      .toggle[aria-expanded='true'] .glyph {
        rotate: 90deg;
      }
      .toggle:dir(rtl) .glyph {
        scale: -1 1;
      }
      .toggle:dir(rtl)[aria-expanded='true'] .glyph {
        rotate: -90deg;
      }
      .summary {
        color: var(--astl-ink-muted);
        font-weight: 400;
      }
      .body {
        display: flex;
        flex-direction: column;
        gap: var(--astl-space-3);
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
        gap: var(--astl-space-2);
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
      li[data-draft] {
        border-style: dashed;
      }
      .row {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: var(--astl-space-1) var(--astl-space-2);
      }
      .tools {
        display: flex;
        gap: var(--astl-space-1);
        margin-inline-start: auto;
      }
      .handle {
        cursor: grab;
        user-select: none;
      }
      .icon {
        justify-content: center;
        padding: 0;
      }
      .glyph {
        inline-size: 1.25rem;
        block-size: 1.25rem;
        fill: none;
        stroke: currentColor;
        stroke-width: 1.8;
        stroke-linecap: round;
        stroke-linejoin: round;
      }
      .choice {
        display: flex;
        align-items: center;
        gap: var(--astl-space-1);
        min-inline-size: 0;
        max-inline-size: 100%;
        font-weight: 400;
        overflow-wrap: break-word;
      }
      .choice select {
        inline-size: auto;
        min-inline-size: 0;
        max-inline-size: 100%;
        text-overflow: ellipsis;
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
  /** The question's points as last worked out, for its source then; and the source being worked out now. */
  #points: { readonly html: string; readonly value: number | null } | null = null;
  #counting: string | null = null;
  #dragged: number | null = null;
  /** Whether the section is open: closed for each element until it is opened. */
  #open = false;
  /** A hint added and not yet written, as picked for it so far: it goes into the source with its first text. */
  #draft: HintDraft | null = null;
  /** The field to focus once the form shows it. */
  #focus: string | null = null;

  constructor() {
    super();
    this.element = null;
    this.inline = false;
  }

  override connectedCallback(): void {
    super.connectedCallback();
    forms.add(this);
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    forms.delete(this);
  }

  protected override willUpdate(changed: PropertyValues<this>): void {
    super.willUpdate(changed);
    if (changed.has('authoring')) this.authoring?.addMessages(helpMessages);
    if (changed.has('element')) {
      this.#drafts.clear();
      this.#open = false;
      this.#draft = null;
    }
    this.#take();
  }

  protected override updated(): void {
    if (this.#focus === null) return;
    const field = this.renderRoot.querySelector<HTMLElement>(`[data-help="${this.#focus}"]`);
    if (field === null) return;
    this.#focus = null;
    field.focus();
  }

  /** Takes a request to open this form: the section opens at its place, a new hint as a draft. */
  #take(): void {
    if (pending === null || pending.adapter !== this.adapter || pending.element !== this.element) return;
    const { place } = pending;
    const current = this.#help();
    if (current === null) return;
    pending = null;
    const { help } = current;
    this.#open = true;
    if (place === 'hint-new') this.#draft ??= NEW_HINT;
    if (place === 'hints') this.#focus = help.hints.length > 0 ? 'hint-0' : 'add-hint';
    else if (place === 'hint-new') this.#focus = `hint-${help.hints.length}`;
    else if (place === 'feedback')
      this.#focus = `feedback-${FEEDBACK_VARIANTS.find((w) => help.feedback[w] !== undefined) ?? 'correct'}`;
    else this.#focus = place;
  }

  #help(): { readonly html: string; readonly help: HelpValue } | null {
    const html = this.element === null ? null : (this.adapter?.getElement(this.element) ?? null);
    return html === null ? null : { html, help: readHelp(html) };
  }

  /**
   * The question's points, from a compilation of the element alone (its points, scoring and parts as the engine counts
   * them): null until known, or when it does not compile on its own; then the costs say only their share.
   */
  #pointsOf(html: string): number | null {
    if (this.#points?.html === html) return this.#points.value;
    const authoring = this.authoring;
    if (this.#counting !== html && authoring !== null) {
      this.#counting = html;
      const inline = authoring.descriptor(elementTree(html)[0]?.name ?? '')?.manifest.display === 'inline';
      void authoring.engine
        .compile(`<astl-doc lang="en">${inline ? `<p>${html}</p>` : html}</astl-doc>`)
        .then(
          (result) => (result.ok ? result.metadata.maxScore : null),
          () => null,
        )
        .then((value) => {
          if (this.#counting !== html) return;
          this.#points = { html, value };
          this.requestUpdate();
        });
    }
    return null;
  }

  /** The cost select's options: free, a share of the points (in points where known), and the source's own cost. */
  #costs(cost: string | null, points: number | null): { readonly value: string; readonly label: string }[] {
    const own = costOf(cost);
    const values = COSTS.includes(own) ? COSTS : [...COSTS, own].sort((a, b) => Number(a) - Number(b));
    return values.map((value) => {
      const share = Number(value);
      if (value === '0') return { value, label: this.t('help.costFree') };
      if (!Number.isFinite(share)) return { value, label: value };
      const percent = round(share * 100);
      return {
        value,
        label:
          points === null || points <= 0
            ? this.t('help.costShare', { percent })
            : this.t('help.costPoints', { percent, points: round(share * points), max: points }),
      };
    });
  }

  /** The importance select's options: the levels, and one the source has besides as it is written. */
  #importances(importance: string | null): { readonly value: string; readonly label: string }[] {
    const own = importanceOf(importance);
    const known: readonly string[] = HINT_IMPORTANCES;
    return [
      ...known.map((value) => ({ value, label: this.t(`help.importance.${value}`) })),
      ...(known.includes(own) ? [] : [{ value: own, label: own }]),
    ];
  }

  /**
   * What the element has, as the closed section says it: "2 hints (1 important) · explanation · feedback", or "none".
   */
  #summary(help: HelpValue): string {
    const key = help.hints.filter((hint) => hint.importance === 'key').length;
    const hints = this.t('surface.helpHints', { n: help.hints.length });
    const parts = [
      ...(help.hints.length === 0
        ? []
        : [key === 0 ? hints : this.t('help.summaryImportant', { hints, n: key })]),
      ...(help.explanation !== null ? [this.t('help.summaryExplanation')] : []),
      ...(Object.keys(help.feedback).length > 0 ? [this.t('help.summaryFeedback')] : []),
    ];
    return parts.length === 0 ? this.t('help.summaryNone') : parts.join(' · ');
  }

  #write(change: (help: HelpValue) => HelpValue): void {
    const current = this.#help();
    if (current === null || this.element === null || this.adapter === null) return;
    const next = writeHelp(current.html, change(current.help));
    if (next !== current.html) this.adapter.replaceElement(this.element, next);
  }

  /** Focuses a field once the form shows it again. */
  #refocus(field: string): void {
    this.#focus = field;
    this.requestUpdate();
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

  /** "Add a hint": a draft row (one at a time), focused. */
  #addHint(help: HelpValue): void {
    this.#draft ??= NEW_HINT;
    this.#refocus(`hint-${help.hints.length}`);
  }

  /** The draft goes without a trace: left empty, or removed. */
  #dropDraft(field: string): void {
    this.#draft = null;
    this.#drafts.delete(field);
    this.requestUpdate();
  }

  /** A small button with an icon, named and with a tooltip by its text. */
  #iconButton(name: 'up' | 'down' | 'remove', label: string, off: boolean, run: () => void): TemplateResult {
    return html`<button type="button" class=${name === 'remove' ? 'icon delete' : 'icon'}
      part=${name === 'remove' ? 'help-remove' : 'help-move'} aria-label=${label} title=${label}
      aria-disabled=${off ? 'true' : nothing}
      @click=${() => {
        if (!off) run();
      }}>${icon(name)}</button>`;
  }

  #hint(help: HelpValue, index: number, points: number | null): TemplateResult {
    const draft = index === help.hints.length;
    const hint: HelpHint = draft
      ? { ...(this.#draft ?? NEW_HINT), html: '' }
      : (help.hints[index] as HelpHint);
    const n = index + 1;
    const field = `hint-${index}`;
    const last = index === help.hints.length - 1;
    const formatted = this.#formatted(field, hint.html);
    /** What a select of the hint picks: kept with a draft, else written at once. */
    const pick = (picked: Partial<HintDraft>) => {
      if (draft) this.#draft = { ...(this.#draft ?? NEW_HINT), ...picked };
      else
        this.#write((h) => ({
          ...h,
          hints: h.hints.map((x, i) => (i === index ? { ...x, ...picked } : x)),
        }));
    };
    const over = (event: DragEvent, on: boolean) => {
      if (this.#dragged === null || draft) return;
      event.preventDefault();
      (event.currentTarget as HTMLElement).toggleAttribute('data-over', on);
    };
    return html`<li
      ?data-draft=${draft}
      @dragover=${(e: DragEvent) => over(e, true)}
      @dragleave=${(e: DragEvent) => over(e, false)}
      @drop=${(e: DragEvent) => {
        over(e, false);
        if (this.#dragged !== null && !draft) this.#move(this.#dragged, index);
        this.#dragged = null;
      }}
      @focusout=${(e: FocusEvent) => {
        // A draft left empty goes: the focus is outside its row, and it has no text yet.
        const row = e.currentTarget as HTMLElement;
        if (draft && this.#draft !== null && !row.contains(e.relatedTarget as Node | null))
          this.#dropDraft(field);
      }}
    >
      <div class="row">
        <span
          class="handle"
          draggable=${draft ? 'false' : 'true'}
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
        <span class="tools">
          ${
            draft
              ? nothing
              : html`${this.#iconButton('up', this.t('help.upN', { n }), index === 0, () => this.#move(index, index - 1))}
                ${this.#iconButton('down', this.t('help.downN', { n }), last, () => this.#move(index, index + 1))}`
          }
          ${this.#iconButton('remove', this.t('help.removeN', { n }), false, () => {
            if (draft) {
              this.#dropDraft(field);
              this.#refocus('add-hint');
              return;
            }
            this.#drafts.clear();
            this.#write((h) => ({ ...h, hints: h.hints.filter((_, i) => i !== index) }));
            this.#refocus(help.hints.length > 1 ? `hint-${Math.max(0, index - 1)}` : 'add-hint');
          })}
        </span>
      </div>
      <textarea
        id=${field}
        data-help=${field}
        dir="auto"
        aria-describedby=${formatted === null ? nothing : `${field}-formatted`}
        .value=${live(this.#text(field, hint.html))}
        @input=${(e: Event) => {
          const text = this.#typed(field, e);
          if (!draft) {
            this.#write((h) => ({
              ...h,
              hints: h.hints.map((x, i) => (i === index ? { ...x, html: text } : x)),
            }));
            return;
          }
          // The draft's first text writes it, with what was picked for it.
          if (inputValue(e).trim() === '') return;
          const picked = this.#draft ?? NEW_HINT;
          this.#draft = null;
          this.#write((h) => ({ ...h, hints: [...h.hints, { ...picked, html: text }] }));
        }}
        @change=${() => this.#done(field)}
      ></textarea>
      ${formatted ?? nothing}
      <div class="row choices">
        ${this.#choice(
          `cost-${index}`,
          this.t('help.cost'),
          this.t('help.costN', { n }),
          costOf(hint.cost),
          this.#costs(hint.cost, points),
          (value) => pick({ cost: value === '0' ? null : value }),
        )}
        ${this.#choice(
          `importance-${index}`,
          this.t('help.importance'),
          this.t('help.importanceN', { n }),
          importanceOf(hint.importance),
          this.#importances(hint.importance),
          (value) => pick({ importance: value === HINT_IMPORTANCES[0] ? null : value }),
        )}
      </div>
    </li>`;
  }

  /** A select of a hint, its label short beside it, its name (`name`) with the hint's number. */
  #choice(
    field: string,
    label: string,
    name: string,
    value: string,
    options: readonly { readonly value: string; readonly label: string }[],
    set: (value: string) => void,
  ): TemplateResult {
    return html`<label class="choice">
      ${label}
      <select aria-label=${name} data-help=${field} @change=${(e: Event) => set(inputValue(e))}>
        ${options.map((o) => html`<option value=${o.value} ?selected=${o.value === value}>${o.label}</option>`)}
      </select>
    </label>`;
  }

  /**
   * A text field of the help: the explanation or a feedback text. An empty field is none; while the element has it,
   * "Remove" beside its label takes it away.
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
      <div class="row">
        <label for=${field}>${label}</label>
        ${
          value === null || value === undefined
            ? nothing
            : html`<span class="tools">${this.#iconButton('remove', remove, false, () => {
                this.#drafts.delete(field);
                // The field stays, empty: the focus goes back to it.
                set(null);
                this.#refocus(field);
              })}</span>`
        }
      </div>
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
    </div>`;
  }

  #body(source: string, help: HelpValue): TemplateResult {
    const rows = help.hints.length + (this.#draft === null ? 0 : 1);
    const points = this.#pointsOf(source);
    return html`<div class="body" id="help-body" part="help-body">
      <fieldset aria-describedby="hints-note">
        <legend>${this.t('help.hints')}</legend>
        <p class="note" id="hints-note">${this.t('help.hintsNote')}</p>
        ${
          rows === 0
            ? nothing
            : html`<ol>${Array.from({ length: rows }, (_, i) => this.#hint(help, i, points))}</ol>`
        }
        <div class="row">
          <button type="button" data-help="add-hint" data-add part="help-add" @click=${() => this.#addHint(help)}>
            ${addIcon}${this.t('help.addHint')}
          </button>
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
    </div>`;
  }

  protected override render(): TemplateResult | typeof nothing {
    const current = this.#help();
    if (current === null || this.authoring === null) return nothing;
    const { help } = current;
    const { lang, dir } = this.ui;
    const open = this.#open;
    return html`<section class="kit" part="help" lang=${lang} dir=${dir} aria-labelledby="help-title">
      <h3>
        <button type="button" class="toggle" part="help-toggle" aria-expanded=${String(open)}
          aria-controls=${open ? 'help-body' : nothing}
          @click=${() => {
            this.#open = !open;
            if (open) this.#draft = null;
            this.requestUpdate();
          }}>
          ${icon('chevron')}<span id="help-title">${this.t('help.title')}</span>
          ${open ? nothing : html`<span class="summary" part="help-summary">${this.#summary(help)}</span>`}
        </button>
      </h3>
      ${open ? this.#body(current.html, help) : nothing}
    </section>`;
  }
}
