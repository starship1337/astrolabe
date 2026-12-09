import type { Answers, ComponentManifest, MessageCatalog, Units } from '@astl/core';
import { AstlElement, type ElementRegistration, verdictIcon } from '@astl/player';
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
import { optionStyles } from '../option-styles.js';
import { rems, WidthWatch } from '../width-watch.js';
import { trueFalseManifest } from './manifest.js';
import { trueFalseUiMessages } from './ui-messages.js';

/** The two answers of every statement, in the order each pair shows them. */
const VALUES = ['true', 'false'] as const;
type Value = (typeof VALUES)[number];

const isValue = (value: string | undefined): value is Value => value === 'true' || value === 'false';

/**
 * `<astl-true-false>`: one radio group per statement (a native pair "True" / "False", named by the statement text)
 * in one shadow root, so the browser provides the keyboard: Tab moves between statements, arrow keys within a pair.
 * The light-DOM `<astl-prompt>` and `<astl-statement>` children are slotted manually and never moved or changed.
 * Slots: one per statement (its id), answered `true` or `false`; an unanswered statement has no answer at all.
 * No `delegatesFocus`: a click on a statement's text must not move focus to the first statement.
 */
export class TrueFalseElement extends AstlElement {
  static override manifest: ComponentManifest = trueFalseManifest;
  static override messages: readonly MessageCatalog[] = trueFalseUiMessages;
  static override shadowRootOptions: ShadowRootInit = {
    ...LitElement.shadowRootOptions,
    slotAssignment: 'manual',
  };

  static override properties: PropertyDeclarations = {
    picked: { state: true },
    wide: { state: true },
  };

  // Notes on the rules are JS comments between css parts: inside a css literal they would ship to every student.
  static override styles: CSSResultGroup = [
    // The rows follow the width the block gets (`data-wide` from 36rem, measured: see `wide`), not the viewport
    // (players sit in any layout).
    css`
      .statements {
        display: flex;
        flex-direction: column;
        gap: var(--astl-space-2);
      }
    `,
    // Narrow: the statement, its pair across the full width under it, then its verdict and solution. The two buttons
    // share the row in equal halves while both names fit whole, else one per row (a column of a layout can be narrower
    // than the pair): a name never hyphenates and breaks inside a word only when that word is wider than the row. Wide
    // (`data-wide`): the pair beside the statement, the same width in every row, at most half of it (long
    // button names wrap between words). A row without a verdict or a solution has no third line, so pristine rows stay
    // compact.
    css`
      .statement {
        box-sizing: border-box;
        display: grid;
        grid-template-columns: minmax(0, 1fr);
        align-items: center;
        gap: var(--astl-space-2) var(--astl-space-4);
        padding: var(--astl-space-3);
        border: var(--astl-outline-width) solid var(--astl-line);
        border-radius: var(--astl-radius-m);
        background: var(--astl-surface);
      }
      .text {
        display: flex;
        align-items: baseline;
        gap: var(--astl-space-3);
        min-inline-size: 0;
        overflow-wrap: break-word;
      }
      .text > :last-child {
        min-inline-size: 0;
      }
      .pair {
        display: flex;
        flex-wrap: wrap;
        gap: var(--astl-space-2);
      }
      .pair .option {
        flex: 1 1 0;
        max-inline-size: 100%;
        hyphens: manual;
        overflow-wrap: break-word;
      }
      .statements[data-wide] .statement {
        grid-template-columns: minmax(0, 1fr) fit-content(50%);
      }
      .statements[data-wide] .pair {
        display: grid;
        grid-template-columns: 1fr 1fr;
      }
    `,
    // The statement's number: a column of its own, so a long statement wraps under its text, not under the number. A
    // ring sets it apart from the text, which may start with a number too (a bare "2" before "7 · 1 = 1" reads as
    // "27"). It sits on the first line's baseline. In a block of ten statements or more every ring is a pill as wide as
    // two digits, so the texts of all rows start on one line.
    css`
      .number {
        flex: none;
        display: inline-grid;
        place-items: center;
        box-sizing: border-box;
        min-inline-size: 1.75em;
        block-size: 1.75em;
        padding-inline: 0.3em;
        border: var(--astl-outline-width) solid var(--astl-outline);
        border-radius: var(--astl-radius-pill);
        background: var(--astl-surface);
        font-size: var(--astl-size-ui);
        font-weight: 700;
        font-variant-numeric: tabular-nums;
        line-height: 1;
      }
      .statements[data-digits='2'] .number {
        min-inline-size: calc(2ch + 0.6em + 2 * var(--astl-outline-width));
      }
    `,
    // Selected: the fill and the bar of optionStyles; in hc also bold text (selected-weight).
    css`
      .option {
        position: relative;
        box-sizing: border-box;
        display: flex;
        align-items: center;
        gap: var(--astl-space-2);
        min-block-size: var(--astl-target-min);
        padding-block: var(--astl-space-1);
        padding-inline: var(--astl-space-3);
        border: var(--astl-outline-width) solid var(--astl-outline);
        border-radius: var(--astl-radius-m);
        background: var(--astl-surface);
        font-size: var(--astl-size-ui);
        cursor: pointer;
        overflow: clip;
      }
      .option[data-selected] {
        font-weight: var(--astl-selected-weight);
      }
    `,
    // The label keeps the width of the wider name in its selected form (bold in hc): aria-hidden copies of both names
    // in that weight share its grid cell, so the two buttons are equal halves until they stack, and a pick never
    // widens its pair out of line with the other rows.
    css`
      .label {
        display: inline-grid;
      }
      .label > * {
        grid-area: 1 / 1;
      }
      .sizer {
        visibility: hidden;
        font-weight: var(--astl-selected-weight);
      }
      .option:has(input:disabled) {
        cursor: default;
      }
    `,
    // Under the pair: the verdict and the solution line (block-styles.ts).
    css`
      .note {
        grid-column: 1 / -1;
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: var(--astl-space-1) var(--astl-space-4);
        font-size: var(--astl-size-ui);
      }
      .group-verdict {
        margin-block: var(--astl-space-3) 0;
      }
    `,
    // The table: a frame like a content table's (a thin outline, rounded), its head row tinted, bold and at UI size,
    // naming the columns: the statement, then one column per answer, as wide as its name or a target, whichever is
    // wider. Head and rows share the columns (subgrid), so the answers stand in columns on a phone too; the rows stand
    // 2px apart, so two rows' verdict frames never meet. The head is decoration: each row is a radio group named by its
    // statement, and each radio carries its column's name.
    css`
      .statements[data-table] {
        display: grid;
        grid-template-columns: minmax(0, 1fr) repeat(2, minmax(var(--astl-target-min), auto));
        gap: 2px 0;
        border: 1px solid var(--astl-outline);
        border-radius: var(--astl-radius-m);
        overflow: clip;
      }
      .statements[data-table] > :is(.head, .statement) {
        grid-column: 1 / -1;
        display: grid;
        grid-template-columns: subgrid;
        gap: 0;
      }
      .head > * {
        padding: var(--astl-space-2) var(--astl-space-3);
        border-block-end: 1px solid var(--astl-outline);
        background: var(--astl-accent-soft);
        font-size: var(--astl-size-ui);
        font-weight: 700;
        overflow-wrap: break-word;
        hyphens: auto;
      }
      .head > :not(:first-child) {
        padding-inline: var(--astl-space-1);
        border-inline-start: 1px solid var(--astl-line);
        text-align: center;
      }
    `,
    // A row keeps a border of its own for its verdict (the boxes' rule colours and draws it, the fill too), clear until
    // then; rows after the first show a hairline above them, drawn outside the layout. The verdict's icon sits on the
    // corner of the pick's radio box and the solution's tick on the right answer's (in a tall row too), so an answered
    // row keeps its height when checked; "no answer" follows the statement. A
    // statement hyphenates, as an option's text does: on a phone its column is narrow beside the answers. An answer's
    // cell is the radio alone, boxed only when picked (the options' selected look).
    css`
      .statements[data-table] > .statement {
        grid-template-rows: auto;
        align-items: center;
        padding: 0;
        border-radius: 0;
      }

      .statements[data-table] > .statement:not([data-verdict]) {
        border-color: transparent;
      }
      .statements[data-table] > .statement + .statement {
        box-shadow: 0 -1px 0 0 var(--astl-line);
      }
      .lead {
        grid-area: 1 / 1;
        display: flex;
        align-items: baseline;
        justify-content: space-between;
        gap: var(--astl-space-2);
        padding: var(--astl-space-2) var(--astl-space-3);
        hyphens: auto;
      }
      .lead > .astl-verdict {
        flex: none;
      }
      .col {
        grid-row: 1 / -1;
        align-self: stretch;
        display: grid;
        place-items: center;
        border-inline-start: 1px solid var(--astl-line);
      }
      .cell {
        position: relative;
        display: grid;
        margin: var(--astl-space-1);
      }
      .answer-mark {
        position: absolute;
        inset-block-start: calc(-1 * var(--astl-space-1));
        inset-inline-end: calc(-1 * var(--astl-space-1));
        display: grid;
        place-items: center;
        padding: 1px;
        border-radius: 50%;
        background: var(--astl-surface);
        line-height: 1;
      }
      .answer-mark .astl-verdict-icon {
        margin: 0;
        vertical-align: 0;
      }
      .statements[data-table] .option {
        justify-content: center;
        min-inline-size: var(--astl-target-min);
        padding: 0;
      }
      .statements[data-table] .option:not([data-selected]) {
        border-color: transparent;
        background: transparent;
      }
    `,
    optionStyles,
    blockStyles,
  ];

  /** Answers by statement id. */
  declare protected picked: ReadonlyMap<string, Value>;
  /**
   * The block is 36rem wide or more. Measured, not queried: as a size container the element took no width in a float
   * or in any other box sized by its content (0 px).
   */
  declare protected wide: boolean;
  readonly #width = new WidthWatch((width) => {
    this.wide = rems(width) >= 36;
  });

  constructor() {
    super();
    this.picked = new Map();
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

  /** `<astl-statement>` children in view order. */
  get statements(): readonly HTMLElement[] {
    return this.childElements('astl-statement');
  }

  get slotIds(): readonly string[] {
    return this.statements.map((statement) => statement.id);
  }

  getAnswers(): Answers {
    const answers: Record<string, string> = {};
    for (const id of this.slotIds) {
      const value = this.picked.get(id);
      if (value !== undefined) answers[id] = value;
    }
    return answers;
  }

  setAnswers(answers: Answers): void {
    const next = new Map(this.picked);
    for (const id of this.slotIds) {
      const value = answers[id];
      if (value === undefined) continue;
      // `''` clears; anything but `true` or `false` cannot be shown, so it clears too.
      if (isValue(value)) next.set(id, value);
      else next.delete(id);
    }
    this.picked = next;
  }

  /** One unit per statement: "2 empty answers" means two statements nobody marked. */
  units(): Units {
    const ids = this.slotIds;
    return { answered: ids.filter((id) => this.picked.has(id)).length, total: ids.length };
  }

  /** The author's names of the two buttons (content), or null for the UI's "True" and "False": both or neither. */
  get #names(): Readonly<Record<Value, string>> | null {
    const [yes = '', no = ''] = VALUES.map((value) => (this.getAttribute(`${value}-label`) ?? '').trim());
    return yes !== '' && no !== '' ? { true: yes, false: no } : null;
  }

  protected override render(): TemplateResult {
    const statements = this.statements;
    const [only] = statements.length === 1 ? statements : [];
    // A single statement that shows its verdict already says what the block line would repeat.
    const repeated = only !== undefined && this.picked.has(only.id) && this.slotVerdict(only.id) !== null;
    const ui = this.uiLanguage;
    const names = this.#names;
    const count = statements.length;
    const hint =
      names === null
        ? this.t('ui.hint', { count })
        : this.t('ui.hintNamed', { count, yes: names.true, no: names.false });
    const table = this.stringAttribute('variant') === 'table';
    // The author's names are content and keep its language; the UI's carry the UI language.
    const lang = names === null ? ui : { lang: undefined, dir: undefined };
    return html`<div class="astl-width-mark"></div><fieldset part="true-false">
      <legend part="prompt">
        <slot data-tag="astl-prompt"></slot>
        <span class="hint" lang=${ui.lang}><bdi>${hint}</bdi></span>
      </legend>
      <div class="statements" data-digits=${String(count).length} ?data-wide=${this.wide} ?data-table=${table}>
        ${
          table
            ? html`<div class="head" part="head" aria-hidden="true">
                <span lang=${ui.lang} dir=${ui.dir}>${this.t('ui.statement')}</span>${VALUES.map(
                  (value) =>
                    html`<span lang=${ifDefined(lang.lang)} dir=${ifDefined(lang.dir)}
                      >${names?.[value] ?? this.t(`ui.${value}`)}</span
                    >`,
                )}
              </div>`
            : nothing
        }
        ${repeat(
          statements,
          (statement) => statement.id,
          (statement, index) => this.#renderStatement(statement.id, index, names, count > 1, table),
        )}
      </div>
      ${this.renderGroupVerdict(repeated ? null : this.groupVerdict)}
    </fieldset>`;
  }

  #renderStatement(
    id: string,
    index: number,
    names: Readonly<Record<Value, string>> | null,
    numbered: boolean,
    table: boolean,
  ): TemplateResult {
    const picked = this.picked.get(id) ?? null;
    // Where statements are marked one by one, an unanswered one shows "no answer" (dotted), as in every type.
    const marked = Object.keys(this.feedback?.slots ?? {}).length > 0;
    const verdict = picked === null ? (marked ? 'empty' : null) : this.slotVerdict(id);
    const shown = this.solution?.[id];
    // One clear indicator: a statement whose answer shows "correct" needs no solution line.
    const answer = isValue(shown) && verdict !== 'correct' ? shown : null;
    const ui = this.uiLanguage;
    // The author's names are content and keep its language; the UI's carry the UI language.
    const lang = names === null ? ui : { lang: undefined, dir: undefined };
    const labelOf = (value: Value) => names?.[value] ?? this.t(`ui.${value}`);
    const describedBy = [
      verdict === null ? '' : `verdict-${index}`,
      answer === null ? '' : `solution-${index}`,
    ]
      .filter((ref) => ref !== '')
      .join(' ');
    // In a table the radio alone shows: its name is its column's, said to screen readers (the head is decoration).
    const options = VALUES.map((value) => {
      const label = labelOf(value);
      const option = html`<label class="option astl-ring" part="option" ?data-selected=${picked === value}>
        <input
          part="control"
          type="radio"
          name=${id}
          value=${value}
          .checked=${live(picked === value)}
          ?disabled=${this.disabled}
          aria-describedby=${describedBy === '' ? nothing : describedBy}
          @change=${() => this.#pick(id, value)}
        />
        ${
          table
            ? html`<span class="astl-vh" lang=${ifDefined(lang.lang)} dir=${ifDefined(lang.dir)}>${label}</span>`
            : html`<span class="label" lang=${ifDefined(lang.lang)} dir=${ifDefined(lang.dir)}
              ><span>${label}</span>${VALUES.map(
                (name) => html`<span class="sizer" aria-hidden="true">${labelOf(name)}</span>`,
              )}</span
            >`
        }
      </label>`;
      if (!table) return option;
      // A table marks in its answer cells, as a pen marks a test: the verdict on the pick's radio box, the solution's
      // tick on the right answer's, each with its words for screen readers. The row keeps its height.
      const judged =
        picked === value && (verdict === 'correct' || verdict === 'incorrect')
          ? html`<span class="answer-mark">${this.renderVerdict(verdict, { hiddenWord: true, id: `verdict-${index}` })}</span>`
          : nothing;
      const mark =
        answer === value
          ? html`<span class="answer-mark astl-solution" part="solution" id="solution-${index}" lang=${ui.lang} dir=${ui.dir}
              >${verdictIcon('correct')}<span class="astl-vh astl-solution-label"
                >${this.t('ui.solution')} <bdi lang=${ifDefined(names === null ? undefined : this.contentLang || undefined)}
                  >${label}</bdi
                ></span
              ></span
            >`
          : nothing;
      return html`<span class="col"><span class="cell">${option}${judged}${mark}</span></span>`;
    });
    const text = html`<span class="text" id="text-${index}"
      >${numbered ? html`<span class="number">${index + 1}</span>` : nothing}<span
        ><slot data-statement=${id}></slot></span
    ></span>`;
    // The number is part of the text that names the pair: "2 The Moon is a planet". A table's row is the group itself.
    return html`<div
      class="statement astl-box"
      part="statement"
      role=${table ? 'radiogroup' : nothing}
      aria-labelledby=${table ? `text-${index}` : nothing}
      data-verdict=${ifDefined(verdict ?? undefined)}
    >
      ${
        table
          ? // "No answer" has no pick to mark: its icon follows the statement, outside the text that names the row.
            html`<span class="lead"
              >${text}${verdict === 'empty' ? this.renderVerdict(verdict, { hiddenWord: true, id: `verdict-${index}` }) : nothing}</span
            >`
          : text
      }
      ${table ? options : html`<div class="pair" role="radiogroup" aria-labelledby="text-${index}">${options}</div>`}
      ${
        table || (verdict === null && answer === null)
          ? nothing
          : html`<div class="note">
              ${this.renderVerdict(verdict, { id: `verdict-${index}` })}
              ${
                answer === null
                  ? nothing
                  : // A UI sentence around the answer's name, which keeps its own language.
                    html`<p class="astl-solution" part="solution" id="solution-${index}" lang=${ui.lang} dir=${ui.dir}>
                      ${verdictIcon('correct')}<span class="astl-solution-label">${this.t('ui.solution')}</span>
                      <bdi lang=${ifDefined(names === null ? undefined : this.contentLang || undefined)}>${labelOf(answer)}</bdi>
                    </p>`
              }
            </div>`
      }
    </div>`;
  }

  #pick(id: string, value: Value): void {
    if (this.disabled || this.picked.get(id) === value) return;
    const next = new Map(this.picked);
    next.set(id, value);
    this.picked = next;
    this.emitChange({ [id]: value });
  }
}

export const trueFalseElement: ElementRegistration = {
  manifest: trueFalseManifest,
  element: TrueFalseElement,
  messages: trueFalseUiMessages,
};
