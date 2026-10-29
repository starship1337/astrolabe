import type { InteractionManifest, MessageCatalog } from '@astrolabe/core';
import {
  type ElementRegistration,
  renderVerdict,
  SingleSlotElement,
  verdictStyles,
  visuallyHidden,
} from '@astrolabe/player';
import { type CSSResultGroup, css, html, LitElement, nothing, type TemplateResult, unsafeCSS } from 'lit';
import { ifDefined } from 'lit/directives/if-defined.js';
import { live } from 'lit/directives/live.js';
import { gapManifest } from './manifest.js';
import { gapMessages } from './messages.js';

/** Widest gap, in characters: the input grows with the answer up to this, and never past the line. */
const MAX_CHARS = 40;

/** Default width when a view has no `size` (views always write it). */
const DEFAULT_CHARS = 8;

/** `:host([size="n"])` rules: the rest width comes from the view's attribute, so the host is never written to. */
const SIZE_RULES = unsafeCSS(
  Array.from(
    { length: MAX_CHARS },
    (_, i) => `:host([size="${i + 1}"]) { --astl-gap-chars: ${i + 1}; }`,
  ).join('\n'),
);

/** `<astl-gap>`: a text input inside running text. One slot, the element id. */
export class GapElement extends SingleSlotElement {
  static override manifest: InteractionManifest = gapManifest;
  static override messages: readonly MessageCatalog[] = gapMessages;
  static override shadowRootOptions: ShadowRootInit = {
    ...LitElement.shadowRootOptions,
    delegatesFocus: true,
  };

  static override styles: CSSResultGroup = [
    visuallyHidden,
    verdictStyles,
    css`
      /*
       * At rest the gap is \`size\` characters wide (no jumps while a short answer is typed); it grows with the answer
       * up to 40 characters and never past the line. The minimum sits on the host, whose percentage refers to the
       * line, so a narrow column still wins.
       */
      :host {
        --astl-gap-chars: ${DEFAULT_CHARS};
        --astl-gap-edges: calc(2 * var(--astl-space-2, 0px) + 2 * var(--astl-outline-width, 0px));
        display: inline-block;
        max-inline-size: 100%;
        min-inline-size: min(calc(var(--astl-gap-chars) * 1ch + var(--astl-gap-edges)), 100%);
      }
      :host([hidden]) {
        display: none;
      }
      .gap {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: var(--astl-space-1);
      }
      input {
        box-sizing: border-box;
        flex: 1 1 auto;
        min-inline-size: 0;
        max-inline-size: min(100%, calc(${MAX_CHARS}ch + var(--astl-gap-edges)));
        min-block-size: 1.75em;
        margin: 0;
        padding-block: 0;
        padding-inline: var(--astl-space-2);
        border: var(--astl-outline-width) solid var(--astl-outline);
        border-radius: var(--astl-radius-s);
        background: var(--astl-surface);
        color: var(--astl-ink);
        font: inherit;
        line-height: 1.4;
      }
      input:focus-visible {
        outline: var(--astl-focus-width) solid var(--astl-focus);
        outline-offset: var(--astl-focus-offset);
      }
      /* Sized by its content where supported; elsewhere the size attribute follows the answer (see render). */
      input.fit {
        field-sizing: content;
      }
      input[readonly] {
        cursor: default;
      }
      input[data-verdict] {
        border-color: var(--astl-verdict-color);
        border-style: var(--astl-verdict-border);
        background: var(--astl-verdict-soft);
      }
      input[data-verdict='partial'] {
        border-width: var(--astl-focus-width);
      }
      .astl-verdict {
        flex: none;
      }
      .solution {
        overflow-wrap: anywhere;
        padding-inline: var(--astl-space-1);
        border-block-end: var(--astl-outline-width) solid var(--astl-success);
        color: var(--astl-ink);
        font-weight: 600;
      }
    `,
    SIZE_RULES,
  ];

  /** `field-sizing: content` support, checked per element so tests can take the fallback path. */
  readonly #fit: boolean = typeof CSS !== 'undefined' && CSS.supports('field-sizing', 'content');

  protected override render(): TemplateResult {
    const verdict = this.verdict;
    const solution = this.solutionValue;
    const { number, locale } = this.context;
    const label = number > 0 ? this.t('ui.label', { n: number }) : this.t('ui.labelPlain');
    const describedBy = [verdict === null ? '' : 'verdict', solution === null ? '' : 'solution']
      .filter((id) => id !== '')
      .join(' ');
    const lang = this.contentLang;
    const chars = this.numberAttribute('size') ?? DEFAULT_CHARS;
    // Fallback growth: a size attribute that follows the answer's length (code points), capped like the CSS.
    const size = this.#fit ? chars : Math.min(MAX_CHARS, Math.max(chars, [...this.value].length + 1));
    return html`<span class="gap" part="gap"
        ><input
          part="input"
          class=${this.#fit ? 'fit' : nothing}
          data-verdict=${ifDefined(verdict ?? undefined)}
          type="text"
          inputmode=${ifDefined(this.stringAttribute('type') === 'number' ? 'decimal' : undefined)}
          size=${size}
          maxlength="500"
          lang=${ifDefined(lang === '' ? undefined : lang)}
          spellcheck="false"
          autocomplete="off"
          autocapitalize="off"
          autocorrect="off"
          aria-label=${label}
          aria-invalid=${verdict === 'incorrect' ? 'true' : nothing}
          aria-describedby=${describedBy === '' ? nothing : describedBy}
          ?readonly=${this.disabled}
          .value=${live(this.value)}
          @input=${(event: Event) => this.updateValue((event.target as HTMLInputElement).value)}
        />${
          verdict === null
            ? nothing
            : renderVerdict(verdict, (key, params) => this.t(key, params), {
                hiddenWord: true,
                id: 'verdict',
                part: 'verdict',
              })
        }${
          solution === null
            ? nothing
            : html`<span class="solution" part="solution" id="solution"
                ><span class="astl-vh" lang=${locale}>${this.t('ui.solution', { answer: solution })}</span
                ><span aria-hidden="true">${solution}</span></span
              >`
        }</span
      >`;
  }
}

export const gapElement: ElementRegistration = {
  manifest: gapManifest,
  element: GapElement,
  messages: gapMessages,
};
