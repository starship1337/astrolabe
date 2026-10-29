import type { InteractionManifest, MessageCatalog } from '@astrolabe/core';
import {
  type ElementRegistration,
  renderVerdict,
  SingleSlotElement,
  verdictStyles,
  visuallyHidden,
} from '@astrolabe/player';
import { type CSSResultGroup, css, html, LitElement, nothing, type TemplateResult } from 'lit';
import { ifDefined } from 'lit/directives/if-defined.js';
import { live } from 'lit/directives/live.js';
import { gapManifest } from './manifest.js';
import { gapMessages } from './messages.js';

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
      :host {
        display: inline-block;
        max-inline-size: 100%;
      }
      :host([hidden]) {
        display: none;
      }
      .gap {
        display: inline-flex;
        align-items: center;
        gap: var(--astl-space-1);
        max-inline-size: 100%;
      }
      input {
        box-sizing: border-box;
        /* Shrinks below its size attribute in narrow columns instead of overflowing. */
        flex: 0 1 auto;
        min-inline-size: 0;
        max-inline-size: 100%;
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
        margin-inline-start: var(--astl-space-1);
        padding-inline: var(--astl-space-1);
        border-block-end: var(--astl-outline-width) solid var(--astl-success);
        color: var(--astl-ink);
        font-weight: 600;
      }
    `,
  ];

  protected override render(): TemplateResult {
    const verdict = this.verdict;
    const solution = this.solutionValue;
    const { number, locale } = this.context;
    const label = number > 0 ? this.t('ui.label', { n: number }) : this.t('ui.labelPlain');
    const describedBy = [verdict === null ? '' : 'verdict', solution === null ? '' : 'solution']
      .filter((id) => id !== '')
      .join(' ');
    const lang = this.contentLang;
    return html`<span class="gap" part="gap"
        ><input
          part="input"
          data-verdict=${ifDefined(verdict ?? undefined)}
          type="text"
          inputmode=${ifDefined(this.stringAttribute('type') === 'number' ? 'decimal' : undefined)}
          size=${ifDefined(this.numberAttribute('size') ?? undefined)}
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
        }</span
      >${
        solution === null
          ? nothing
          : html`<span class="solution" part="solution" id="solution"
              ><span class="astl-vh" lang=${locale}>${this.t('ui.solution', { answer: solution })}</span
              ><span aria-hidden="true">${solution}</span></span
            >`
      }`;
  }
}

export const gapElement: ElementRegistration = {
  manifest: gapManifest,
  element: GapElement,
  messages: gapMessages,
};
