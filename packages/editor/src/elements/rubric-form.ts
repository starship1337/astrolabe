/**
 * `<astl-rubric-form>`: the inspector's "Grading" section of an open answer: its model answer, its criteria with what
 * each is worth and their sum, and the notes for the grader. Every edit rewrites the question's rubric (`writeRubric`)
 * through `EditorAdapter.replaceElement`; a criterion added here is a draft until it has text, so nothing empty reaches
 * the source. A module of its own, outside the editor's first load (`loadRubricForm`), with its messages.
 *
 * A model answer in plain text (that of an attached file too) is a field here. Any other, a drawing or formatted text,
 * is made with the student's own tool over the whole window (`PlayerElementApi.openWindow`), written into the source as
 * it changes: the question alone plays in an `<astl-player>` out of sight, which brings its picture, formulas and
 * styles. The card shows the answer as the student will see it beside their own, a locked copy of the question's
 * element (`ElementContext.model`).
 *
 * Whether the question takes a rubric, and what kind of answer, the engine says (`questionAlone`). One that takes none
 * but has one (another type, a worked example) gets a button that removes it.
 *
 * Slot `start`: the host's own element before the fields (a tool that proposes criteria, say), for a question that takes
 * a rubric.
 */
import {
  type ChangeDetail,
  DRAWING_SLOT_KIND,
  type ElementContext,
  FILE_SLOT_KIND,
  type MessageCatalog,
  OPEN_SLOT_KIND,
  type PlayerElementApi,
  PlayerEvent,
} from '@astl/core';
import type { AstlPlayer } from '@astl/player';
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
import { helpFormatted, helpText, textHelp } from '../help.js';
import en from '../messages/rubric/en.json' with { type: 'json' };
import pl from '../messages/rubric/pl.json' with { type: 'json' };
import { EDITOR_NAMESPACE } from '../messages.js';
import {
  CRITERION_POINTS,
  hasRubric,
  type QuestionAlone,
  questionAlone,
  type RubricCriterion,
  type RubricValue,
  readRubric,
  rubricPoints,
  writeRubric,
} from '../rubric.js';
import { AuthoringElement } from './base.js';
import { keepPlayerEvents, registerPlayer } from './play.js';
import { addIcon, binShape, compactButtons, inheritTokens, kitStyles, pageSizes } from './styles.js';

export { setRubric } from '../rubric.js';

export const rubricMessages: readonly MessageCatalog[] = [
  { namespace: EDITOR_NAMESPACE, locale: 'en', messages: en },
  { namespace: EDITOR_NAMESPACE, locale: 'pl', messages: pl },
];

type PlayerElement = HTMLElement & PlayerElementApi;

/** The question as the section last read it. */
interface Question {
  readonly html: string;
  readonly rubric: RubricValue;
  readonly alone: QuestionAlone;
}

/** Why the student's tool did not open: errors in the question, or what draws it did not load. */
type Trouble = 'broken' | 'failed' | null;

const NONE: RubricValue = { criteria: [], modelAnswer: '', graderNote: '' };

/** The model answer is drawn again once the question has stayed as it is for this long. */
const PAUSE_MS = 250;

const pen = svg`<path d="M3.4 16.6l.8-3.4 9.5-9.5a1.6 1.6 0 0 1 2.2 0l.4.4a1.6 1.6 0 0 1 0 2.2l-9.5 9.5z"/>`;
const icon = (shape: SVGTemplateResult): TemplateResult =>
  html`<svg class="glyph" viewBox="0 0 20 20" aria-hidden="true" focusable="false">${shape}</svg>`;

const inputValue = (event: Event) => (event.target as HTMLInputElement | HTMLTextAreaElement).value;

/** The theme around an element, through the shadow roots it is in: the kit's elements have it as an attribute. */
function themeAround(element: Element): string {
  const theme = element.closest('[data-theme]')?.getAttribute('data-theme');
  const root = element.getRootNode();
  return theme ?? (root instanceof ShadowRoot ? themeAround(root.host) : 'light');
}

export class AstlRubricForm extends AuthoringElement {
  static override properties: PropertyDeclarations = {
    ...AuthoringElement.properties,
    element: {},
  };

  static override styles: CSSResultGroup = [
    kitStyles,
    compactButtons,
    inheritTokens('astl-player'),
    pageSizes('.tool astl-player'),
    css`
      section {
        display: flex;
        flex-direction: column;
        gap: var(--astl-space-3);
        padding-block-start: var(--astl-space-3);
        border-block-start: var(--astl-outline-width) solid var(--astl-line);
        overflow-wrap: anywhere;
      }
      h3 {
        margin: 0;
        font-size: 1rem;
      }
      .about {
        margin: 0;
        color: var(--astl-ink-muted);
        font-size: var(--astl-size-small);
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
      fieldset > * {
        margin-block-start: var(--astl-space-1);
      }
      :is(section, fieldset) > button {
        align-self: flex-start;
      }
      [role='status']:empty {
        position: absolute;
      }
      .glyph {
        flex: none;
        fill: none;
        stroke: currentColor;
        stroke-width: 1.8;
        stroke-linecap: round;
        stroke-linejoin: round;
      }
      textarea {
        field-sizing: content;
        min-block-size: 3lh;
        resize: vertical;
      }
    `,
    // The model answer as the student sees it, in the card's own text size; a drawing opens at a press, too.
    css`
      .picture {
        --astl-outline: var(--astl-line);
        --astl-size-content: var(--astl-size-ui);
        --astl-model-inset: var(--astl-space-2) var(--astl-space-3);
      }
      .picture:empty {
        min-block-size: 6rem;
      }
      .picture > * {
        display: block;
        margin: 0;
      }
      .picture[role] {
        cursor: pointer;
      }
    `,
    // A row: what the points are for, how many, and the bin. The text wraps as it grows and takes no line breaks.
    css`
      ul {
        gap: var(--astl-space-2);
      }
      li {
        display: grid;
        grid-template-columns: minmax(0, 1fr) 3.75rem auto;
        align-items: center;
        gap: var(--astl-space-1);
      }
      li > textarea {
        min-block-size: var(--astl-target-min);
        padding-block: calc((var(--astl-target-min) - 1lh) / 2 - var(--astl-outline-width));
        resize: none;
        overflow: hidden;
      }
      @supports not (field-sizing: content) {
        li > textarea {
          resize: vertical;
          overflow: auto;
        }
      }
      li > .about {
        grid-column: 1 / -1;
      }
      .bin {
        justify-content: center;
        padding: 0;
        block-size: var(--astl-target-min);
        inline-size: 2.125rem;
      }
      .sum {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: space-between;
        gap: var(--astl-space-1) var(--astl-space-2);
      }
      output {
        font-weight: 700;
      }
    `,
    // The player with the student's tool: as wide as the window, so the tool is itself, and out of sight. What opens in
    // the whole window is not in here any more, for the eyes; its place is not hidden, as that would hide it as well.
    css`
      .tool {
        position: fixed;
        inset-block-start: 0;
        inset-inline: 0;
        block-size: 0;
        overflow: clip;
      }
    `,
  ];

  /** Source id of the element whose rubric this is. */
  declare element: string | null;

  #question: Question | null = null;
  /** What the engine said last of a question alone, for the sources it was asked with. */
  #asked: { readonly source: string; readonly html: string; readonly alone: QuestionAlone } | null = null;
  /** The kind of the question's answers as last known: errors in the question keep the engine from saying. */
  #kind: string | null = null;
  /** What the author is typing in a field, by field: the source has it cleaned, the field keeps it as typed. */
  #drafts = new Map<string, string>();
  /** A criterion added and not yet written, with the points given to it: it goes into the source with its first text. */
  #draft: { readonly points: string } | null = null;
  /** The field to focus once the form shows it. */
  #focus: string | null = null;

  /** The question's element in the player out of sight, for the question alone as it was loaded. */
  #tool: { readonly source: string; readonly element: Promise<PlayerElement | null> } | null = null;
  /** The player is there: it comes with the first model answer to draw, or to make. */
  #plays = false;
  /** The slot whose answer is being made in the whole window, and the question it is written into. */
  #making: { readonly slot: string; readonly element: string } | null = null;
  #trouble: Trouble = null;
  /** The question's element has no window for its text: a field takes it. */
  #plain = false;
  /** The answer as the card shows it, and what it was drawn from; its copy is null for what the element does not take. */
  #picture: { readonly from: string; readonly copy: HTMLElement | null } | null = null;
  #drawing: string | null = null;
  #later: ReturnType<typeof setTimeout> | undefined;

  constructor() {
    super();
    this.element = null;
  }

  protected override createRenderRoot(): HTMLElement | DocumentFragment {
    const root = super.createRenderRoot();
    root.addEventListener(PlayerEvent.change, (event) => {
      if (this.#making === null) return;
      const { slot, element } = this.#making;
      const value = (event as CustomEvent<ChangeDetail>).detail.answers[slot];
      if (value !== undefined) this.#write((rubric) => ({ ...rubric, modelAnswer: value }), element);
    });
    keepPlayerEvents(root);
    return root;
  }

  override connectedCallback(): void {
    super.connectedCallback();
    // Moved on its page, it draws what it was about to draw before.
    this.requestUpdate();
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    clearTimeout(this.#later);
    this.#drawing = null;
  }

  protected override willUpdate(changed: PropertyValues<this>): void {
    super.willUpdate(changed);
    if (changed.has('authoring')) this.authoring?.addMessages(rubricMessages);
    if (changed.has('element') || changed.has('authoring')) {
      this.#drafts.clear();
      this.#draft = null;
      this.#kind = null;
      this.#tool = null;
      this.#trouble = null;
      this.#plain = false;
      this.#picture = null;
      this.#drawing = null;
    }
    this.#question = this.#read();
    this.#kind = this.#question?.alone.kind ?? this.#kind;
  }

  protected override updated(): void {
    this.#draw();
    if (this.#focus === null) return;
    const field = this.renderRoot.querySelector<HTMLElement>(`[data-rubric="${this.#focus}"]`);
    if (field === null) return;
    this.#focus = null;
    field.focus();
  }

  // ------------------------------------------------------------------------------------------------- the source

  #read(): Question | null {
    const { authoring, adapter, element } = this;
    const html = element === null ? null : (adapter?.getElement(element) ?? null);
    if (authoring === null || adapter === null || html === null) return null;
    const source = adapter.getSource();
    if (this.#asked?.source !== source || this.#asked.html !== html)
      this.#asked = { source, html, alone: questionAlone(authoring, source, html) };
    return { html, rubric: readRubric(html), alone: this.#asked.alone };
  }

  #write(change: (rubric: RubricValue) => RubricValue, element: string | null = this.element): void {
    const { adapter } = this;
    const html = element === null ? null : (adapter?.getElement(element) ?? null);
    if (adapter === null || element === null || html === null) return;
    const next = writeRubric(html, change(readRubric(html)));
    if (next !== html) adapter.replaceElement(element, next);
  }

  #setCriterion(index: number, change: Partial<RubricCriterion>): void {
    this.#write((rubric) => ({
      ...rubric,
      criteria: rubric.criteria.map((criterion, i) =>
        i === index ? { ...criterion, ...change } : criterion,
      ),
    }));
  }

  // ------------------------------------------------------------------------------------------------- the student's tool

  /** The question alone in the player out of sight: its element, or null when it does not compile. */
  #load(source: string): Promise<PlayerElement | null> {
    if (this.#tool?.source === source) return this.#tool.element;
    const element = this.#play(source);
    this.#tool = { source, element };
    element.catch(() => {
      // A chunk that failed (offline, a new deployment) may load the next time.
      if (this.#tool?.element === element) this.#tool = null;
    });
    return element;
  }

  async #play(source: string): Promise<PlayerElement | null> {
    const { authoring } = this;
    if (authoring === null) return null;
    registerPlayer(authoring);
    const result = await authoring.preview(source);
    if (!result.ok) return null;
    this.#plays = true;
    this.requestUpdate();
    await this.updateComplete;
    const player = this.renderRoot.querySelector<AstlPlayer>('astl-player');
    if (player === null) return null;
    await player.load({ view: result.view, checker: result.checker, snapshot: null });
    const tags = authoring.descriptors.map(({ manifest }) => manifest.tag);
    return player.renderRoot.querySelector<PlayerElement>(tags.join());
  }

  /** Opens the whole window of the student's tool with the model answer in it, until the author is done. */
  async #make(): Promise<void> {
    const { element } = this;
    if (element === null || this.#question === null || this.#making !== null) return;
    const { alone, rubric } = this.#question;
    clearTimeout(this.#later);
    this.#trouble = null;
    let trouble: Trouble = null;
    let plain = false;
    try {
      const tool = await this.#load(alone.source);
      const slot = tool?.slotIds[0];
      // While the tool was loading, another question was selected, or a second press opened it.
      if (this.element !== element || this.#making !== null) return;
      if (tool === null || slot === undefined) trouble = 'broken';
      else if (tool.openWindow) {
        tool.setAnswers({ [slot]: '' });
        tool.setAnswers({ [slot]: rubric.modelAnswer });
        this.#making = { slot, element };
        this.requestUpdate();
        await this.updateComplete;
        await tool.openWindow();
        // The window goes with the element's next render: until then nothing under it takes the focus.
        await (tool as PlayerElement & { readonly updateComplete?: Promise<unknown> }).updateComplete;
      } else plain = true;
    } catch {
      trouble = 'failed';
    }
    this.#making = null;
    if (this.element === element) {
      this.#trouble = trouble;
      this.#plain ||= plain;
      this.#focus = 'model';
    }
    this.requestUpdate();
  }

  /** Has the answer drawn when it or its question is another one: at once the first time, then after a pause. */
  #draw(): void {
    if (this.#question === null || this.#making !== null || !this.#shows) return;
    const { alone, rubric } = this.#question;
    const from = `${alone.source}\n${rubric.modelAnswer}`;
    if (from === this.#drawing) return;
    this.#drawing = from;
    clearTimeout(this.#later);
    this.#later = setTimeout(
      () => {
        void this.#load(alone.source).then(
          (element) => {
            if (this.#drawing !== from || element === null) return;
            this.#picture = { from, copy: this.#copy(element, alone.lang, rubric.modelAnswer) };
            this.requestUpdate();
          },
          () => undefined,
        );
      },
      this.#picture === null ? 0 : PAUSE_MS,
    );
  }

  /** The question's element again, with the model answer in it and nothing to do; null when it does not take it. */
  #copy(element: PlayerElement, lang: string, answer: string): HTMLElement | null {
    const { context } = element as PlayerElement & { readonly context?: ElementContext };
    const [slot] = element.slotIds;
    if (context === undefined || slot === undefined) return null;
    const copy = element.cloneNode(true) as PlayerElement;
    // Its place and look on the page are not the card's.
    copy.removeAttribute('style');
    if (lang !== '') copy.lang = lang;
    copy.dir = element.closest<HTMLElement>('[dir]')?.dir ?? '';
    copy.attach({ ...context, model: this.t('rubric.model') });
    copy.disabled = true;
    copy.inert = this.#kind === DRAWING_SLOT_KIND;
    copy.setAnswers({ [slot]: answer });
    return copy.units().answered > 0 ? copy : null;
  }

  /** Whether the card shows the model answer as the student sees it: there is one, and it is no plain text. */
  get #shows(): boolean {
    return !this.#isPlain && this.#question?.rubric.modelAnswer !== '';
  }

  /**
   * The model answer is written in a field: it is plain text, or as good as that until errors are corrected. That of an
   * attached file is text too: what the student's work should have.
   */
  get #isPlain(): boolean {
    const kind = this.#kind ?? this.#slotKind;
    return this.#plain || kind === OPEN_SLOT_KIND || kind === FILE_SLOT_KIND;
  }

  /** The first kind of answer the question's type has. */
  get #slotKind(): string | undefined {
    const tag = /^\s*<([\w-]+)/.exec(this.#question?.html ?? '')?.[1]?.toLowerCase() ?? '';
    return this.authoring?.descriptor(tag)?.manifest.slotKinds[0];
  }

  // ------------------------------------------------------------------------------------------------- the fields

  /** Focuses a field once the form shows it again. */
  #refocus(field: string): void {
    this.#focus = field;
    this.requestUpdate();
  }

  #typed(field: string, event: Event): string {
    const value = inputValue(event);
    this.#drafts.set(field, value);
    return value;
  }

  #done(field: string): void {
    this.#drafts.delete(field);
    this.requestUpdate();
  }

  /** A field of plain text over several lines. */
  #area(field: string, value: string, described: string | null, set: (text: string) => void): TemplateResult {
    return html`<textarea
      id=${field}
      data-rubric=${field}
      lang=${this.#question?.alone.lang || nothing}
      dir="auto"
      aria-describedby=${described ?? nothing}
      .value=${live(this.#drafts.get(field) ?? value)}
      @input=${(event: Event) => set(this.#typed(field, event))}
      @change=${() => this.#done(field)}
    ></textarea>`;
  }

  #model({ rubric, alone }: Question): TemplateResult {
    const name = this.t('rubric.model');
    if (this.#isPlain)
      return html`<div class="field">
        <label for="model">${name}</label>
        ${this.#area('model', rubric.modelAnswer, null, (modelAnswer) => this.#write((r) => ({ ...r, modelAnswer })))}
      </div>`;
    const kind = this.#kind ?? this.#slotKind ?? '';
    const drawn = kind === DRAWING_SLOT_KIND;
    const has = this.#shows && this.#picture?.copy !== null;
    const broken = alone.kind === null || this.#trouble === 'broken';
    // Its place is kept while it is drawn for the first time; errors in the question keep it from being drawn.
    const pictured = has && (this.#picture !== null || !broken);
    const trouble = broken ? this.t('rubric.broken') : this.#trouble === null ? '' : this.t('rubric.failed');
    const make = () => {
      if (alone.kind !== null) void this.#make();
    };
    return html`<fieldset>
      <legend>${name}</legend>
      ${
        pictured
          ? html`<div class="picture" part="rubric-picture" role=${drawn ? 'img' : nothing}
              aria-label=${drawn ? name : nothing} @click=${drawn ? make : null}>${this.#picture?.copy ?? nothing}</div>`
          : nothing
      }
      <button type="button" data-rubric="model" part="rubric-tool"
        aria-disabled=${alone.kind === null ? 'true' : nothing}
        aria-describedby=${trouble === '' ? nothing : 'trouble'} @click=${make}>
        ${icon(pen)}${this.t(has ? 'rubric.change' : 'rubric.write', { kind })}
      </button>
      <p class="about" id="trouble" role="status">${trouble}</p>
    </fieldset>`;
  }

  /** The row after this one, or a new one. */
  #next(index: number, rows: number): void {
    if (index + 1 === rows) this.#draft ??= { points: '1' };
    this.#refocus(`criterion-${index + 1}`);
  }

  /** The draft goes without a trace: left empty, or removed. */
  #dropDraft(field: string): void {
    this.#draft = null;
    this.#drafts.delete(field);
    this.requestUpdate();
  }

  #criterion({ rubric, alone }: Question, index: number, rows: number): TemplateResult {
    const { criteria } = rubric;
    const draft = index === criteria.length;
    const criterion: RubricCriterion = criteria[index] ?? {
      id: null,
      html: '',
      points: this.#draft?.points ?? null,
    };
    const n = index + 1;
    const field = `criterion-${index}`;
    const formatted = helpFormatted(criterion.html, true) ? `${field}-formatted` : null;
    const remove = this.t('rubric.removeN', { n });
    return html`<li
      @focusout=${(event: FocusEvent) => {
        // A draft left empty goes: the focus is outside its row, and it has no text yet.
        const row = event.currentTarget as HTMLElement;
        if (draft && this.#draft !== null && !row.contains(event.relatedTarget as Node | null))
          this.#dropDraft(field);
      }}
    >
      <textarea
        rows="1"
        data-rubric=${field}
        lang=${alone.lang || nothing}
        dir="auto"
        aria-label=${this.t('rubric.criterionN', { n })}
        aria-describedby=${formatted ?? nothing}
        .value=${live(this.#drafts.get(field) ?? helpText(criterion.html))}
        @keydown=${(event: KeyboardEvent) => {
          if (event.key !== 'Enter' || event.isComposing) return;
          event.preventDefault();
          if (!draft) this.#next(index, rows);
        }}
        @input=${(event: Event) => {
          const text = textHelp(this.#typed(field, event), true);
          if (!draft) this.#setCriterion(index, { html: text });
          else if (text !== '') {
            this.#draft = null;
            this.#write((r) => ({ ...r, criteria: [...r.criteria, { ...criterion, html: text }] }));
          }
        }}
        @change=${() => this.#done(field)}
      ></textarea>
      <input
        type="number"
        min=${CRITERION_POINTS.min}
        max=${CRITERION_POINTS.max}
        step="any"
        data-rubric=${`points-${index}`}
        aria-label=${this.t('rubric.pointsN', { n })}
        .value=${live(criterion.points ?? '1')}
        @change=${(event: Event) => {
          const value = inputValue(event);
          const points = value === '' ? '1' : String(Number(value));
          if (draft) this.#draft = { points };
          else this.#setCriterion(index, { points });
          this.requestUpdate();
        }}
      />
      <button type="button" class="bin" part="rubric-remove" aria-label=${remove} title=${remove}
        @click=${() => {
          this.#dropDraft(field);
          this.#drafts.clear();
          if (!draft) this.#write((r) => ({ ...r, criteria: r.criteria.filter((_, i) => i !== index) }));
          this.#refocus(rows === 1 ? 'add' : `criterion-${Math.max(0, index - 1)}`);
        }}>${icon(binShape)}</button>
      ${formatted === null ? nothing : html`<p class="about" id=${formatted}>${this.t('rubric.formatted')}</p>`}
    </li>`;
  }

  #criteria(question: Question): TemplateResult {
    const { criteria } = question.rubric;
    const rows = criteria.length + (this.#draft === null ? 0 : 1);
    const points = rubricPoints(criteria);
    return html`<fieldset>
      <legend>${this.t('rubric.criteria')}</legend>
      ${
        rows === 0
          ? nothing
          : html`<ul role="list">${Array.from({ length: rows }, (_, i) => this.#criterion(question, i, rows))}</ul>`
      }
      <div class="sum">
        <button type="button" data-rubric="add" part="rubric-add"
          @mousedown=${(event: Event) => {
            // The focus stays in an empty draft, which would go from under the pointer.
            event.preventDefault();
          }}
          @click=${() => this.#next(criteria.length - 1, criteria.length)}>
          ${addIcon}${this.t('rubric.addCriterion')}
        </button>
        <output part="rubric-total"
          >${criteria.length === 0 || points === null ? nothing : this.t('rubric.total', { points })}</output
        >
      </div>
    </fieldset>`;
  }

  #body(question: Question): TemplateResult {
    if (!question.alone.takes)
      return html`<p class="about">${this.t('rubric.unused')}</p>
        <button type="button" part="rubric-clear" @click=${() => this.#write(() => NONE)}>
          ${icon(binShape)}${this.t('rubric.remove')}
        </button>`;
    return html`<slot name="start"></slot>${this.#model(question)}${this.#criteria(question)}
      <div class="field">
        <label for="note">${this.t('rubric.graderNote')}</label>
        ${this.#area('note', question.rubric.graderNote, 'note-about', (graderNote) => this.#write((r) => ({ ...r, graderNote })))}
        <p class="about" id="note-about">${this.t('rubric.graderNoteAbout')}</p>
      </div>`;
  }

  protected override render(): TemplateResult | typeof nothing {
    const question = this.#question;
    if (question === null || !(question.alone.takes || hasRubric(question.html))) return nothing;
    const { lang, dir } = this.ui;
    return html`<section part="rubric" lang=${lang} dir=${dir} aria-labelledby="title">
        <div>
          <h3 id="title">${this.t('rubric.title')}</h3>
          ${question.alone.takes ? html`<p class="about">${this.t('rubric.about')}</p>` : nothing}
        </div>
        ${this.#body(question)}
      </section>
      ${
        this.#plays
          ? html`<div class="tool" ?inert=${this.#making === null}>
              <astl-player locale=${lang} theme=${themeAround(this)}></astl-player>
            </div>`
          : nothing
      }`;
  }
}
