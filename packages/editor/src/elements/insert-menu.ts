import type { EditorDescriptor } from '@astrolabe/core';
import { type CSSResultGroup, css, html, nothing, svg, type TemplateResult } from 'lit';
import { repeat } from 'lit/directives/repeat.js';
import { scanElements } from '../scan.js';
import { AuthoringElement } from './base.js';
import { kitStyles } from './styles.js';

/** Generic glyphs by display (hosts restyle `::part(icon)`; `data-icon` carries the descriptor's icon name). */
const GLYPHS = {
  inline: svg`<rect x="2.5" y="6.5" width="15" height="7" rx="1.5" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M6 10h5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>`,
  block: svg`<path d="M3.5 5h13M3.5 10h13M3.5 15h8" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>`,
};

/**
 * `<astl-insert-menu>`: one button per component type (its name is the label and the description, as shown); a
 * press inserts a fresh instance at the cursor.
 */
export class AstlInsertMenu extends AuthoringElement {
  static override styles: CSSResultGroup = [
    kitStyles,
    css`
      .insert {
        inline-size: 100%;
        align-items: flex-start;
      }
      .text {
        display: flex;
        flex-direction: column;
        gap: var(--astl-space-1);
        min-inline-size: 0;
      }
      .label {
        font-weight: 600;
      }
      .description {
        color: var(--astl-ink-muted);
        font-size: var(--astl-size-small);
      }
      button:disabled .description {
        color: inherit;
      }
    `,
  ];

  /**
   * Inserts a new element of `tag` at the cursor, and its companion at the end of the document when it has none yet
   * (the word bank of a first gap; the cursor stays on the new element). Returns its source HTML, or null without
   * authoring or adapter.
   */
  insert(tag: string): string | null {
    const { authoring, adapter } = this;
    if (authoring === null || adapter === null) return null;
    const source = authoring.instantiate(tag, adapter.getSource());
    adapter.insert(source);
    const next = authoring.withCompanion(tag, adapter.getSource());
    const id = scanElements(source)[0]?.id;
    if (next !== null) {
      adapter.setSource(next);
      if (id) adapter.select(id);
    }
    return source;
  }

  #button(descriptor: EditorDescriptor): TemplateResult {
    const authoring = this.authoring;
    if (authoring === null) return html``;
    const { manifest } = descriptor;
    const t = (key: string) => authoring.t(manifest.messages, key);
    return html`<li>
      <button
        type="button"
        class="insert"
        part="button"
        data-tag=${manifest.tag}
        ?disabled=${this.adapter === null}
        @click=${() => this.insert(manifest.tag)}
      >
        <svg class="icon" part="icon" data-icon=${descriptor.icon} viewBox="0 0 20 20" aria-hidden="true" focusable="false">
          ${GLYPHS[manifest.display]}
        </svg>
        <span class="text">
          <span class="label">${t(descriptor.label)}<span class="astl-vh">:</span></span>
          <span class="description">${t(descriptor.description)}</span>
        </span>
      </button>
    </li>`;
  }

  protected override render(): TemplateResult | typeof nothing {
    const authoring = this.authoring;
    if (authoring === null) return nothing;
    const { lang, dir } = this.ui;
    return html`<section class="kit" part="root" lang=${lang} dir=${dir} aria-labelledby="title">
      <h2 class="title" id="title" part="title">${this.t('insert.title')}</h2>
      <ul role="list">
        ${repeat(
          authoring.descriptors,
          (d) => d.manifest.tag,
          (d) => this.#button(d),
        )}
      </ul>
    </section>`;
  }
}
