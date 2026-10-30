import type { Answers, ComponentManifest, MessageCatalog, Units } from '@astrolabe/core';
import { AstlElement, type ElementRegistration } from '@astrolabe/player';
import { type CSSResultGroup, css, html, svg, type TemplateResult } from 'lit';
import { blockStyles } from '../block-styles.js';
import { calloutManifest } from './manifest.js';
import { calloutUiMessages } from './ui-messages.js';

/** An icon per kind (decorative: the label says the kind): a light bulb, an "i" in a circle, a "!" in a triangle. */
const ICONS: Readonly<Record<string, TemplateResult>> = {
  tip: svg`<path d="M10 2.5a5.5 5.5 0 0 0-3.2 10V15h6.4v-2.5A5.5 5.5 0 0 0 10 2.5zM7.8 17.5h4.4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>`,
  info: svg`<circle cx="10" cy="10" r="7.5" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M10 9v5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><circle cx="10" cy="6.2" r="1.2" fill="currentColor"/>`,
  warning: svg`<path d="M10 2.8 18 16.8H2z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M10 8v4" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><circle cx="10" cy="14.4" r="1.1" fill="currentColor"/>`,
};

/**
 * `<astl-callout>`: a note beside the exercise. Its rich content is the light DOM, shown through a slot and styled by
 * the player like the page around it. A note (`role="note"`: content aside from the main text), not a landmark
 * (`aside`): an exercise may hold several, and landmarks are for the page's regions. Named by its kind label, the text
 * shown next to the icon, so screen readers announce "Tip, note". Nothing to answer.
 */
export class CalloutElement extends AstlElement {
  static override manifest: ComponentManifest = calloutManifest;
  static override messages: readonly MessageCatalog[] = calloutUiMessages;

  // The kind's colour and fill (tokens that read as text on each other, and the ink on the fill). The content's own
  // margins come from the player's canvas, an outer scope that wins over ::slotted() unless the rule is important: the
  // box's padding is the space at its edges.
  static override styles: CSSResultGroup = [
    css`
      :host {
        --astl-callout: var(--astl-accent);
        --astl-callout-soft: var(--astl-accent-soft);
      }
      :host([kind='tip']) {
        --astl-callout: var(--astl-palette-3);
        --astl-callout-soft: var(--astl-palette-3-soft);
      }
      :host([kind='warning']) {
        --astl-callout: var(--astl-warning);
        --astl-callout-soft: var(--astl-warning-soft);
      }
      .callout {
        hyphens: auto;
        padding: var(--astl-space-3) var(--astl-space-4);
        border: var(--astl-outline-width) solid var(--astl-callout);
        border-inline-start-width: var(--astl-space-2);
        border-radius: var(--astl-radius-m);
        background: var(--astl-callout-soft);
      }
      .head {
        display: flex;
        align-items: center;
        gap: var(--astl-space-2);
        margin-block: 0 var(--astl-space-2);
        color: var(--astl-callout);
        font-size: var(--astl-size-ui);
        font-weight: 700;
      }
      .icon {
        flex: none;
        inline-size: 1.4em;
        block-size: 1.4em;
      }
      ::slotted(:first-child) {
        margin-block-start: 0 !important;
      }
      ::slotted(:last-child) {
        margin-block-end: 0 !important;
      }
    `,
    blockStyles,
  ];

  get slotIds(): readonly string[] {
    return [];
  }

  getAnswers(): Answers {
    return {};
  }

  setAnswers(): void {}

  units(): Units {
    return { answered: 0, total: 0 };
  }

  protected override render(): TemplateResult {
    const kind = this.stringAttribute('kind') ?? 'info';
    const ui = this.uiLanguage;
    return html`<div class="callout" part="callout" role="note" aria-labelledby="label">
      <p class="head">
        <svg class="icon" part="icon" viewBox="0 0 20 20" aria-hidden="true" focusable="false">${ICONS[kind]}</svg>
        <span id="label" part="label" lang=${ui.lang} dir=${ui.dir}>${this.t(`ui.kind.${kind}`)}</span>
      </p>
      <div class="body" part="body"><slot></slot></div>
    </div>`;
  }
}

export const calloutElement: ElementRegistration = {
  manifest: calloutManifest,
  element: CalloutElement,
  messages: calloutUiMessages,
};
