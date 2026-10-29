import type { ComponentManifest, MessageCatalog } from '@astrolabe/core';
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

/** Widest `inline` gap, in characters: the field grows with the answer up to this, and never past the line. */
const MAX_CHARS = 40;

/** Longest answer the field takes; a `resizable` gap may grow to it (the line still caps the width). */
const MAX_LENGTH = 500;

/** Default width when a view has no `size` (views always write it). */
const DEFAULT_CHARS = 8;

/** `:host([size="n"])` rules: the rest width comes from the view's attribute, so the host is never written to. */
const SIZE_RULES = unsafeCSS(
  Array.from(
    { length: MAX_CHARS },
    (_, i) => `:host([size="${i + 1}"]) { --astl-gap-chars: ${i + 1}; }`,
  ).join('\n'),
);

/** U+2060: keeps the text right after the gap (a full stop, a comma) on the gap's line. */
const WORD_JOINER = '⁠';

/**
 * `<astl-gap>`: a text field inside running text. One slot, the element id. Editable it is an `<input>`; read-only
 * (review, handed in) it is a `<textarea readonly>` so a long answer wraps and shows in full. Variants: `inline` grows
 * with the answer up to 40 characters, `resizable` up to the whole line; neither gets narrower than `size`.
 */
export class GapElement extends SingleSlotElement {
  static override manifest: ComponentManifest = gapManifest;
  static override messages: readonly MessageCatalog[] = gapMessages;
  static override shadowRootOptions: ShadowRootInit = {
    ...LitElement.shadowRootOptions,
    delegatesFocus: true,
  };

  // Notes on the rules are JS comments between css parts: inside a css literal they would ship to every student.
  static override styles: CSSResultGroup = [
    visuallyHidden,
    verdictStyles,
    // Inline, so the field is part of the sentence: widths in percent refer to the line, the solution wraps like text
    // and a following full stop stays attached. The tail is room for the punctuation after the gap, so a full-line
    // gap keeps its full stop.
    css`
      :host {
        --astl-gap-chars: ${DEFAULT_CHARS};
        --astl-gap-edges: calc(2 * var(--astl-space-2, 0px) + 2 * var(--astl-outline-width, 0px));
        --astl-gap-icon: 0px;
        --astl-gap-tail: 1ch;
        display: inline;
      }
      :host([hidden]) {
        display: none;
      }
    `,
    // The field and its verdict icon never part.
    css`
      .field {
        white-space: nowrap;
      }
      .field.verdict {
        --astl-gap-icon: calc(1.1em + var(--astl-space-1));
      }
    `,
    // At rest: size characters, also next to a solution. Grows with the answer up to 40, never past the line.
    css`
      .control {
        box-sizing: border-box;
        min-inline-size: min(
          calc(var(--astl-gap-chars) * 1ch + var(--astl-gap-edges)),
          calc(100% - var(--astl-gap-icon) - var(--astl-gap-tail))
        );
        max-inline-size: min(
          calc(${MAX_CHARS}ch + var(--astl-gap-edges)),
          calc(100% - var(--astl-gap-icon) - var(--astl-gap-tail))
        );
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
        vertical-align: baseline;
      }
    `,
    // Resizable: no 40-character cap, the line is the limit.
    css`
      :host([variant='resizable']) .control {
        max-inline-size: calc(100% - var(--astl-gap-icon) - var(--astl-gap-tail));
      }
    `,
    // Sized by its content where supported; elsewhere size and cols follow the answer (see render).
    css`
      .control.fit {
        field-sizing: content;
      }
    `,
    // Wraps inside the field (the nowrap of .field would otherwise reach the textarea). The text after the gap (a full
    // stop) follows the answer's last line; as tall as its lines (no input minimum), so a one-line answer sits on the
    // sentence's baseline.
    css`
      textarea.control {
        overflow: hidden;
        resize: none;
        white-space: pre-wrap;
        overflow-wrap: anywhere;
        vertical-align: bottom;
        min-block-size: 0;
      }
      .control:focus-visible {
        outline: var(--astl-focus-width) solid var(--astl-focus);
        outline-offset: var(--astl-focus-offset);
      }
    `,
    // Read-only without verdicts (review): an answer written on a line, plainly not a box to type in.
    css`
      .control[readonly] {
        cursor: default;
      }
      .control[readonly]:not([data-verdict]) {
        border-color: transparent;
        border-block-end-color: var(--astl-outline);
        border-radius: 0;
        background: transparent;
      }
      .control[data-verdict] {
        border-color: var(--astl-verdict-color);
        border-style: var(--astl-verdict-border);
        background: var(--astl-verdict-soft);
      }
      .control[data-verdict='partial'] {
        border-width: var(--astl-focus-width);
      }
    `,
    // The spacing is padding, so the icon's box is exactly the room the field leaves for it.
    css`
      .field > .astl-verdict {
        padding-inline-start: var(--astl-space-1);
        vertical-align: middle;
      }
    `,
    // No end padding: the full stop after the gap follows the solution directly.
    css`
      .solution {
        margin-inline-start: var(--astl-space-1);
        padding-inline: var(--astl-space-1) 0;
        border-block-end: var(--astl-outline-width) solid var(--astl-success);
        color: var(--astl-ink);
        font-weight: 600;
        overflow-wrap: anywhere;
      }
    `,
    SIZE_RULES,
  ];

  /** `field-sizing: content` support, checked per element so tests can take the fallback path. */
  readonly #fit: boolean = typeof CSS !== 'undefined' && CSS.supports('field-sizing', 'content');

  protected override render(): TemplateResult {
    const verdict = this.verdict;
    // A correct answer needs no correction: the solution shows for wrong and empty slots only.
    const solution = verdict === 'correct' ? null : this.solutionValue;
    const { number } = this.context;
    const ui = this.uiLanguage;
    const label = number > 0 ? this.t('ui.label', { n: number }) : this.t('ui.labelPlain');
    const describedBy = [verdict === null ? '' : 'verdict', solution === null ? '' : 'solution']
      .filter((id) => id !== '')
      .join(' ');
    const lang = this.contentLang;
    const chars = this.numberAttribute('size') ?? DEFAULT_CHARS;
    const length = [...this.value].length;
    // Fallback growth without field-sizing: the input's size follows the answer's length in code points, capped like
    // the CSS (a resizable input only by the line). The locked textarea wraps, so in both variants its columns stay
    // within 40 and its rows follow them; a wider resizable textarea would get one row for several lines of text.
    const cap = this.stringAttribute('variant') === 'resizable' ? MAX_LENGTH : MAX_CHARS;
    const typed = Math.min(cap, Math.max(chars, length + 1));
    const grown = Math.min(MAX_CHARS, Math.max(chars, length + 1));
    const common = {
      lang: lang === '' ? undefined : lang,
      describedBy: describedBy === '' ? undefined : describedBy,
    };
    const control = this.disabled
      ? html`<textarea
          part="input"
          class=${this.#fit ? 'control fit' : 'control'}
          data-verdict=${ifDefined(verdict ?? undefined)}
          rows=${this.#fit ? 1 : Math.max(1, Math.ceil(length / grown))}
          cols=${this.#fit ? chars : grown}
          maxlength=${MAX_LENGTH}
          lang=${ifDefined(common.lang)}
          spellcheck="false"
          readonly
          aria-label=${label}
          aria-invalid=${verdict === 'incorrect' ? 'true' : nothing}
          aria-describedby=${ifDefined(common.describedBy)}
          .value=${live(this.value)}
        ></textarea>`
      : html`<input
          part="input"
          class=${this.#fit ? 'control fit' : 'control'}
          data-verdict=${ifDefined(verdict ?? undefined)}
          type="text"
          inputmode=${ifDefined(this.stringAttribute('type') === 'number' ? 'decimal' : undefined)}
          size=${this.#fit ? chars : typed}
          maxlength=${MAX_LENGTH}
          lang=${ifDefined(common.lang)}
          spellcheck="false"
          autocomplete="off"
          autocapitalize="off"
          autocorrect="off"
          aria-label=${label}
          aria-invalid=${verdict === 'incorrect' ? 'true' : nothing}
          aria-describedby=${ifDefined(common.describedBy)}
          .value=${live(this.value)}
          @input=${(event: Event) => this.updateValue((event.target as HTMLInputElement).value)}
        />`;
    return html`<span class="gap" part="gap"
        ><span class=${verdict === null ? 'field' : 'field verdict'}
          >${control}${
            verdict === null
              ? nothing
              : renderVerdict(verdict, (key, params) => this.t(key, params), {
                  hiddenWord: true,
                  id: 'verdict',
                  part: 'verdict',
                  lang: ui.lang,
                  dir: ui.dir,
                })
          }</span
        >${
          solution === null
            ? nothing
            : html`<span class="solution" part="solution" id="solution"
                ><span class="astl-vh" lang=${ui.lang} dir=${ui.dir}>${this.t('ui.solution', { answer: solution })}</span
                ><span aria-hidden="true">${solution}</span></span
              >`
        }</span
      >${WORD_JOINER}`;
  }
}

export const gapElement: ElementRegistration = {
  manifest: gapManifest,
  element: GapElement,
  messages: gapMessages,
};
