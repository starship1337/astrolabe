import type { ComponentManifest, MessageCatalog } from '@astl/core';
import { type ElementRegistration, SingleSlotElement } from '@astl/player';
import { paperCss } from '@astl/tokens';
import { type CSSResultGroup, css, html, LitElement, nothing, type TemplateResult, unsafeCSS } from 'lit';
import { ifDefined } from 'lit/directives/if-defined.js';
import { live } from 'lit/directives/live.js';
import { blockStyles } from '../block-styles.js';
import { longAnswerManifest } from './manifest.js';
import { longAnswerUiMessages } from './ui-messages.js';

/** MAX_OPEN_ANSWER_LENGTH of @astl/core, in the UTF-16 units `maxlength` counts: never more code points. */
const MAX_LENGTH = 2000;

/** The counter is announced once typing pauses this long, never on every key. */
const PAUSE_MS = 1000;

/** Papers that rule the box; `plain` draws none. */
const PAPERS: ReadonlySet<string> = new Set(['lines', 'squares', 'dots']);

/**
 * `textarea[rows="n"]` rules (and the same for a worked example's box): the lines a box shows at least, from its rows,
 * so the host is never written to.
 */
const LINE_RULES = unsafeCSS(
  Array.from(
    { length: 20 },
    (_, i) => `textarea[rows="${i + 1}"], .example[data-rows="${i + 1}"] { --astl-paper-lines: ${i + 1}; }`,
  ).join('\n'),
);

/**
 * `<astl-long-answer>`: a native text area labelled by the slotted prompt, with a character counter and, below a
 * minimum, how many more to write; both describe the box. The author's maximum is the box's own `maxlength`. One open
 * slot, the element id: no verdict and no solution, read-only once handed in.
 */
export class LongAnswerElement extends SingleSlotElement {
  static override manifest: ComponentManifest = longAnswerManifest;
  static override messages: readonly MessageCatalog[] = longAnswerUiMessages;
  static override shadowRootOptions: ShadowRootInit = {
    ...LitElement.shadowRootOptions,
    delegatesFocus: true,
  };

  static override styles: CSSResultGroup = [
    css`
      label,
      .prompt {
        display: block;
      }
      .prompt {
        margin-block-end: var(--astl-space-3);
        font-weight: 600;
      }
      textarea {
        box-sizing: border-box;
        display: block;
        inline-size: 100%;
        margin: 0;
        padding-block: 0;
        padding-inline: var(--astl-space-3);
        border: var(--astl-outline-width) solid var(--astl-outline);
        border-radius: var(--astl-radius-s);
        background: var(--astl-surface);
        color: var(--astl-ink);
        font: inherit;
        resize: vertical;
      }
      textarea::placeholder {
        color: var(--astl-ink-muted);
        opacity: 1;
      }
    `,
    // Handed in or in review, the answer shows in full: the box grows with it instead of scrolling.
    css`
      textarea[readonly] {
        field-sizing: content;
        resize: none;
        cursor: default;
      }
      .notes {
        display: flex;
        flex-wrap: wrap;
        gap: var(--astl-space-1) var(--astl-space-4);
        margin-block-start: var(--astl-space-2);
        color: var(--astl-ink-muted);
        font-size: var(--astl-size-ui);
      }
      .notes p {
        margin-block: 0;
      }
      .counter {
        margin-inline-start: auto;
      }
    `,
    // Paper: the line height is the spacing of the rules, so the text sits on them (each rule a little under the
    // baseline of its line); the box is at least its lines high and grows by whole lines, the rules moving with the
    // text where it scrolls instead (no field-sizing). Rules in the paper's own colour (grey in hc), printed as drawn:
    // the sheet a page's and a frame's paper share (tokens' paper.ts), with the dots on the rules, where one writes.
    unsafeCSS(
      paperCss(
        {
          any: 'textarea[data-paper],.example[data-paper]',
          lines: "textarea[data-paper='lines'],.example[data-paper='lines']",
          squares: "textarea[data-paper='squares'],.example[data-paper='squares']",
          dots: "textarea[data-paper='dots'],.example[data-paper='dots']",
        },
        '1.75em',
        'rules',
      ),
    ),
    css`
      textarea[data-paper],
      .example[data-paper] {
        min-block-size: calc(var(--astl-paper-lines, 5) * var(--astl-paper-line) + 2 * var(--astl-outline-width));
        line-height: var(--astl-paper-line);
        field-sizing: content;
        resize: none;
        background-attachment: local;
      }
    `,
    // A worked example: the box of the answer with its answer written in, by hand, in the example ink; nothing to type.
    css`
      .example {
        box-sizing: border-box;
        min-block-size: calc(var(--astl-paper-lines, 5) * 1lh + 2 * var(--astl-outline-width));
        margin: 0;
        padding-inline: var(--astl-space-3);
        border: var(--astl-outline-width) solid var(--astl-outline);
        border-radius: var(--astl-radius-s);
        background-color: var(--astl-surface);
        color: var(--astl-example-ink);
        font: inherit;
        font-family: var(--astl-font-hand);
        white-space: pre-wrap;
        overflow-wrap: anywhere;
      }
    `,
    LINE_RULES,
    blockStyles,
  ];

  #pause: ReturnType<typeof setTimeout> | undefined;

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    clearTimeout(this.#pause);
  }

  /** What describes the box: the counter, and how many more to write while the minimum is not reached. */
  #notes(): { readonly counter: string; readonly hint: string | null } {
    const max = this.numberAttribute('maxlength') ?? MAX_LENGTH;
    const count = this.value.length;
    const more = (this.numberAttribute('minlength') ?? 0) - count;
    return {
      counter: count >= max ? this.t('ui.full', { max }) : this.t('ui.count', { count, max }),
      hint: more > 0 && !this.disabled ? this.t('ui.more', { count: more }) : null,
    };
  }

  protected override render(): TemplateResult {
    const rows = this.numberAttribute('lines') ?? this.numberAttribute('rows') ?? 5;
    const paper = this.stringAttribute('paper') ?? 'plain';
    if (this.example !== null) return this.#renderExample(this.example, rows, paper);
    const { counter, hint } = this.#notes();
    const ui = this.uiLanguage;
    // The label holds the prompt and the box: the prompt names it, and the whole label is a target that focuses it.
    return html`<div part="long-answer">
      <label>
        <span class="prompt" part="prompt"><slot></slot></span>
        <textarea
          part="input"
          rows=${rows}
          data-paper=${ifDefined(PAPERS.has(paper) ? paper : undefined)}
          maxlength=${this.numberAttribute('maxlength') ?? MAX_LENGTH}
          placeholder=${ifDefined(this.stringAttribute('placeholder') ?? undefined)}
          lang=${ifDefined(this.contentLang || undefined)}
          spellcheck="false"
          ?readonly=${this.disabled}
          aria-describedby=${hint === null ? 'counter' : 'counter hint'}
          .value=${live(this.value)}
          @input=${(event: Event) => this.#write((event.target as HTMLTextAreaElement).value)}
          @keydown=${(event: KeyboardEvent) => {
            // One row is a single-line answer.
            if (rows === 1 && event.key === 'Enter') event.preventDefault();
          }}
          @blur=${() => clearTimeout(this.#pause)}
        ></textarea>
      </label>
      <div class="notes" lang=${ui.lang} dir=${ui.dir}>
        ${hint === null ? nothing : html`<p id="hint" part="hint">${hint}</p>`}
        <p class="counter" id="counter" part="counter">${counter}</p>
      </div>
    </div>`;
  }

  /** A worked example: the prompt, then its answer in the box, by hand; screen readers read "Example: <answer>". */
  #renderExample(example: string, rows: number, paper: string): TemplateResult {
    const ui = this.uiLanguage;
    return html`<div part="long-answer">
      <span class="prompt" part="prompt"><slot></slot></span>
      <span class="astl-vh" lang=${ui.lang} dir=${ui.dir}>${this.t('example.label', { answer: example })}</span>
      <div
        class="example"
        part="example"
        aria-hidden="true"
        data-rows=${rows}
        data-paper=${ifDefined(PAPERS.has(paper) ? paper : undefined)}
        lang=${ifDefined(this.contentLang || undefined)}
      >${example}</div>
    </div>`;
  }

  #write(value: string): void {
    this.updateValue(value);
    clearTimeout(this.#pause);
    this.#pause = setTimeout(() => {
      // Handed in meanwhile (a deadline): the player's result is what to hear.
      if (this.disabled) return;
      const { counter, hint } = this.#notes();
      this.announce(hint === null ? counter : `${counter} ${hint}`);
    }, PAUSE_MS);
  }
}

export const longAnswerElement: ElementRegistration = {
  manifest: longAnswerManifest,
  element: LongAnswerElement,
  messages: longAnswerUiMessages,
};
