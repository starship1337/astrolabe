import type { ComponentManifest, MessageCatalog } from '@astrolabe/core';
import { type ElementRegistration, renderVerdict, SingleSlotElement, verdictStyles } from '@astrolabe/player';
import { type CSSResultGroup, css, html, nothing, type TemplateResult } from 'lit';
import { yesNoManifest } from './manifest.js';
import { yesNoUiMessages } from './ui-messages.js';

export class AcmeYesNo extends SingleSlotElement {
  static override manifest: ComponentManifest = yesNoManifest;
  static override messages: readonly MessageCatalog[] = yesNoUiMessages;
  static override styles: CSSResultGroup = [
    verdictStyles,
    css`
      fieldset {
        border: var(--astl-outline-width) solid var(--astl-line);
        border-radius: var(--astl-radius-m);
        background: var(--astl-surface);
      }
      label {
        display: flex;
        align-items: center;
        gap: var(--astl-space-2);
        min-block-size: var(--astl-target-min);
      }
    `,
  ];

  override render(): TemplateResult {
    const verdict = this.verdict;
    const solution = this.solutionValue;
    return html`<fieldset part="statement">
      <legend><slot></slot></legend>
      ${['yes', 'no'].map(
        (option) =>
          html`<label part="option">
            <input
              type="radio"
              name="answer"
              .checked=${this.value === option}
              ?disabled=${this.disabled}
              @change=${() => this.updateValue(option)}
            />
            ${this.t(`ui.${option}`)}
          </label>`,
      )}
      ${verdict === null ? nothing : renderVerdict(verdict, (key, params) => this.t(key, params))}
      ${solution === null ? nothing : html`<p>${this.t('ui.solution', { answer: this.t(`ui.${solution}`) })}</p>`}
    </fieldset>`;
  }
}

export const yesNoElement: ElementRegistration = {
  manifest: yesNoManifest,
  element: AcmeYesNo,
  messages: yesNoUiMessages,
};
