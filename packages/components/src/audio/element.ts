import type { Answers, ComponentManifest, MessageCatalog, Units } from '@astrolabe/core';
import { AstlElement, type ElementRegistration } from '@astrolabe/player';
import { type CSSResultGroup, css, html, LitElement, nothing, type TemplateResult } from 'lit';
import { ifDefined } from 'lit/directives/if-defined.js';
import { blockStyles } from '../block-styles.js';
import { audioManifest } from './manifest.js';
import { audioUiMessages } from './ui-messages.js';

/**
 * `<astl-audio>`: the title, the browser's audio player, and the transcript (the view's `<astl-transcript>`, slotted
 * manually and never changed) in a disclosure under it, its lines as written. Nothing is answered or stored; a
 * handed-in attempt still plays.
 */
export class AudioElement extends AstlElement {
  static override manifest: ComponentManifest = audioManifest;
  static override messages: readonly MessageCatalog[] = audioUiMessages;
  static override shadowRootOptions: ShadowRootInit = {
    ...LitElement.shadowRootOptions,
    slotAssignment: 'manual',
  };

  static override styles: CSSResultGroup = [
    css`
      .title {
        margin-block: 0 var(--astl-space-2);
        font-weight: 600;
      }
      audio {
        display: block;
        box-sizing: border-box;
        inline-size: 100%;
        border: var(--astl-outline-width) solid var(--astl-outline);
        border-radius: 2rem;
        background: var(--astl-surface-raised);
      }
      audio::-webkit-media-controls-panel {
        background-color: var(--astl-surface-raised);
      }
      details {
        margin-block-start: var(--astl-space-2);
      }
      summary {
        padding-block: calc((var(--astl-target-min) - 1lh) / 2);
        font-size: var(--astl-size-ui);
        font-weight: 600;
        cursor: pointer;
      }
      .text {
        margin-block-start: var(--astl-space-1);
        padding-block: var(--astl-space-2);
        padding-inline: var(--astl-space-4);
        border-inline-start: var(--astl-outline-width) solid var(--astl-line);
        white-space: pre-line;
        overflow-wrap: anywhere;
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
    const label = (this.stringAttribute('label') ?? '').trim();
    const transcript = Array.from(this.children).some((child) => child.localName === 'astl-transcript');
    const ui = this.uiLanguage;
    return html`<div part="audio">
      ${label === '' ? nothing : html`<p class="title" part="title" id="title">${label}</p>`}
      <audio
        part="player"
        controls
        preload="metadata"
        src=${ifDefined(this.stringAttribute('src') ?? undefined)}
        aria-labelledby=${ifDefined(label === '' ? undefined : 'title')}
      ></audio>
      ${
        transcript
          ? html`<details part="transcript">
              <summary lang=${ui.lang} dir=${ui.dir}>${this.t('ui.transcript')}</summary>
              <div class="text"><slot data-tag="astl-transcript"></slot></div>
            </details>`
          : nothing
      }
    </div>`;
  }
}

export const audioElement: ElementRegistration = {
  manifest: audioManifest,
  element: AudioElement,
  messages: audioUiMessages,
};
