import type { ComponentManifest, MessageCatalog } from '@astrolabe/core';
import { type ElementRegistration, SingleSlotElement } from '@astrolabe/player';
import { type CSSResultGroup, css, html, LitElement, nothing, type TemplateResult } from 'lit';
import { ifDefined } from 'lit/directives/if-defined.js';
import { live } from 'lit/directives/live.js';
import { blockStyles } from '../block-styles.js';
import { longAnswerManifest } from './manifest.js';
import { longAnswerUiMessages } from './ui-messages.js';

/** MAX_OPEN_ANSWER_LENGTH of @astrolabe/core, in the UTF-16 units `maxlength` counts: never more code points. */
const MAX_LENGTH = 2000;

/** The counter is announced once typing pauses this long, never on every key. */
const PAUSE_MS = 1000;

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
    const rows = this.numberAttribute('rows') ?? 5;
    const { counter, hint } = this.#notes();
    const ui = this.uiLanguage;
    // The label holds the prompt and the box: the prompt names it, and the whole label is a target that focuses it.
    return html`<div part="long-answer">
      <label>
        <span class="prompt" part="prompt"><slot></slot></span>
        <textarea
          part="input"
          rows=${rows}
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
