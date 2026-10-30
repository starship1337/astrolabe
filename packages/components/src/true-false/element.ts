import type { Answers, ComponentManifest, MessageCatalog, Units } from '@astrolabe/core';
import { AstlElement, type ElementRegistration, verdictIcon } from '@astrolabe/player';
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
  };

  // Notes on the rules are JS comments between css parts: inside a css literal they would ship to every student.
  static override styles: CSSResultGroup = [
    // The rows follow the width the block gets, not the viewport (players sit in any layout).
    css`
      :host {
        container-type: inline-size;
      }
      .statements {
        display: flex;
        flex-direction: column;
        gap: var(--astl-space-2);
      }
    `,
    // Narrow: the statement, its pair across the full width under it, then its verdict and solution. Wide (see the
    // container query): the pair beside the statement, the same width in every row, at most half of it (long button
    // names wrap). A row without a verdict or a solution has no third line, so pristine rows stay compact.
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
        gap: var(--astl-space-2);
        min-inline-size: 0;
        overflow-wrap: break-word;
      }
      .text > :last-child {
        min-inline-size: 0;
      }
      .pair {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: var(--astl-space-2);
      }
      @container (min-inline-size: 36rem) {
        .statement {
          grid-template-columns: minmax(0, 1fr) fit-content(50%);
        }
      }
    `,
    // The statement's number: a column of its own, so a long statement wraps under its text, not under the number.
    css`
      .number {
        flex: none;
        min-inline-size: 1.5em;
        color: var(--astl-ink-muted);
        font-weight: 600;
        font-variant-numeric: tabular-nums;
        text-align: end;
      }
    `,
    // Selected: the theme's fill; in hc also a bar at the inline start and bold text (selected-* tokens), so the pick
    // shows without the control mark and without colour, and never looks like a verdict border.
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
        border: var(--astl-outline-width) solid var(--astl-line);
        border-radius: var(--astl-radius-m);
        background: var(--astl-surface);
        font-size: var(--astl-size-ui);
        cursor: pointer;
        overflow: clip;
      }
      .option[data-selected] {
        border-color: var(--astl-selected);
        background: var(--astl-selected-soft);
        font-weight: var(--astl-selected-weight);
      }
      .option[data-selected]::before {
        content: '';
        position: absolute;
        inset-block: 0;
        inset-inline-start: 0;
        inline-size: var(--astl-selected-bar);
        background: var(--astl-selected);
      }
    `,
    // The label keeps the width of its selected form (bold in hc): an aria-hidden copy in that weight shares its grid
    // cell, so a pick never widens its pair out of line with the other rows.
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
    // Painted radios: crisp in every theme, also when locked (a disabled native control fades out).
    css`
      input {
        appearance: none;
        flex: none;
        box-sizing: border-box;
        display: grid;
        place-content: center;
        inline-size: 1.25rem;
        block-size: 1.25rem;
        margin: 0;
        border: var(--astl-outline-width) solid var(--astl-outline);
        border-radius: 50%;
        background: var(--astl-surface);
        color: var(--astl-on-accent);
        font: inherit;
        cursor: inherit;
      }
      input:checked {
        border-color: var(--astl-accent);
        background: var(--astl-accent);
      }
      input:checked::before {
        content: '';
        inline-size: 0.5rem;
        block-size: 0.5rem;
        border-radius: 50%;
        background: currentColor;
      }
      @media (forced-colors: active) {
        input {
          appearance: auto;
        }
      }
      .note {
        grid-column: 1 / -1;
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: var(--astl-space-1) var(--astl-space-4);
        font-size: var(--astl-size-ui);
      }
      .mark {
        display: inline-flex;
        align-items: center;
        gap: var(--astl-space-1);
        color: var(--astl-success);
        font-weight: 600;
      }
      .group-verdict {
        margin-block: var(--astl-space-3) 0;
      }
    `,
    blockStyles,
  ];

  /** Answers by statement id. */
  declare protected picked: ReadonlyMap<string, Value>;

  constructor() {
    super();
    this.picked = new Map();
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
    return html`<fieldset part="true-false">
      <legend part="prompt">
        <slot data-tag="astl-prompt"></slot>
        <span class="hint" lang=${ui.lang}><bdi>${hint}</bdi></span>
      </legend>
      <div class="statements">
        ${repeat(
          statements,
          (statement) => statement.id,
          (statement, index) => this.#renderStatement(statement.id, index, names, count > 1),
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
  ): TemplateResult {
    const picked = this.picked.get(id) ?? null;
    const verdict = picked === null ? null : this.slotVerdict(id);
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
    // The number is part of the text that names the pair: "2 The Moon is a planet".
    return html`<div class="statement astl-box" part="statement" data-verdict=${ifDefined(verdict ?? undefined)}>
      <span class="text" id="text-${index}"
        >${numbered ? html`<span class="number">${index + 1}</span>` : nothing}<span
          ><slot data-statement=${id}></slot></span
      ></span>
      <div class="pair" role="radiogroup" aria-labelledby="text-${index}">
        ${VALUES.map((value) => {
          const label = labelOf(value);
          return html`<label class="option astl-ring" part="option" ?data-selected=${picked === value}>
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
            <span class="label" lang=${ifDefined(lang.lang)} dir=${ifDefined(lang.dir)}
              ><span>${label}</span><span class="sizer" aria-hidden="true">${label}</span></span
            >
          </label>`;
        })}
      </div>
      ${
        verdict === null && answer === null
          ? nothing
          : html`<div class="note">
              ${this.renderVerdict(verdict, { id: `verdict-${index}` })}
              ${
                answer === null
                  ? nothing
                  : html`<span class="mark" part="solution" id="solution-${index}" lang=${ui.lang} dir=${ui.dir}
                      >${verdictIcon('correct')}<span>${this.t('ui.solution', { answer: labelOf(answer) })}</span></span
                    >`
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
