import type { EditorStyleRule } from '@astl/core';
import { MAX_STYLE_RULES } from '@astl/core/declarations';
import { type CSSResultGroup, css, html, nothing, type PropertyValues, type TemplateResult } from 'lit';
import { styleMessages } from '../style-messages.js';
import { styleNameFrom } from '../style-placing.js';
import { AuthoringElement } from './base.js';
import { inheritTokens, kitStyles } from './styles.js';

/** The tags of "Text styles": what authors call them, and the element each rule reaches. */
const TAGS: readonly (readonly [key: string, tag: string])[] = [
  ['paragraph', 'p'],
  ['heading', 'h3'],
  ['subheading', 'h4'],
  ['quote', 'blockquote'],
  ['list', 'li'],
  ['caption', 'figcaption'],
  ['picture', 'img'],
];

/**
 * `<astl-style-rules>`: the document's rules, each opening the form that edits it. "Text styles" holds a rule per tag
 * (every paragraph, every heading of the exercise), "My styles" the named ones: add, rename, edit, delete. A deleted
 * style leaves no class behind. Everything is one undo step, undone here or in the editor. A host places it (a view of
 * its own, a card), with `authoring` and `adapter`, after `loadStyleElements`; the toolbar's style menu opens it in a
 * popup otherwise.
 */
export class AstlStyleRules extends AuthoringElement {
  static override styles: CSSResultGroup = [
    kitStyles,
    inheritTokens('astl-style-form'),
    css`
      h3 {
        margin: 0;
        font-size: 1rem;
      }
      li.row {
        display: flex;
        flex-direction: column;
        gap: var(--astl-space-2);
      }
      .line {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: var(--astl-space-1);
      }
      .line > .name {
        flex: 1 1 8rem;
        justify-content: flex-start;
      }
      .line > .name::after {
        content: '';
        margin-inline-start: auto;
        border-block: 0.3em solid transparent;
        border-inline-start: 0.45em solid currentColor;
      }
      .line > .name[aria-expanded='true']::after {
        rotate: 90deg;
      }
      .line > input {
        flex: 1 1 8rem;
        inline-size: auto;
      }
      form {
        display: grid;
        grid-template-columns: minmax(0, 1fr) auto;
        gap: var(--astl-space-2);
        align-items: end;
      }
      form label {
        grid-column: 1 / -1;
        font-weight: 600;
      }
      .undo {
        align-self: flex-start;
      }
      .summary {
        color: var(--astl-ink-muted);
        font-size: var(--astl-size-small);
      }
    `,
  ];

  /** The rule whose form is open: `for:<tag>` or `name:<name>`. */
  #open: string | null = null;
  /** The named style being renamed. */
  #renaming: string | null = null;
  #newLabel = '';

  protected override willUpdate(changed: PropertyValues<this>): void {
    super.willUpdate(changed);
    if (changed.has('authoring')) this.authoring?.addMessages(styleMessages);
  }

  #styles() {
    return this.adapter?.style ?? null;
  }

  #toggle(key: string): void {
    this.#open = this.#open === key ? null : key;
    this.requestUpdate();
  }

  #form(rule: Pick<EditorStyleRule, 'name' | 'for'>): TemplateResult {
    return html`<astl-style-form
      .authoring=${this.authoring}
      .adapter=${this.adapter}
      .rule=${rule}
    ></astl-style-form>`;
  }

  #add(): void {
    const styles = this.#styles();
    const label = this.#newLabel.trim();
    if (styles === null || label === '') {
      this.renderRoot.querySelector<HTMLInputElement>('#new-style')?.focus();
      return;
    }
    const taken = new Set(styles.rules().flatMap((rule) => rule.name ?? []));
    const name = styleNameFrom(label, taken);
    if (styles.setRule({ name, label, style: '' })) {
      this.#newLabel = '';
      this.#open = `name:${name}`;
    }
    this.requestUpdate();
  }

  #rename(rule: EditorStyleRule, text: string): void {
    // Removing the field after Enter or Escape fires its change: that one is not a rename.
    if (this.#renaming !== rule.name) return;
    const label = text.trim();
    if (label !== '') this.#styles()?.setRule({ ...rule, label });
    this.#renaming = null;
    this.requestUpdate();
  }

  #delete(rule: EditorStyleRule): void {
    this.#styles()?.removeRule({ ...(rule.name === undefined ? {} : { name: rule.name }) });
    if (this.#open === `name:${rule.name}`) this.#open = null;
    // The row and its button are gone: the focus goes to what is next to it for sure.
    this.requestUpdate();
    void this.updateComplete.then(() => this.renderRoot.querySelector<HTMLElement>('#new-style')?.focus());
  }

  #namedRow(rule: EditorStyleRule): TemplateResult {
    const key = `name:${rule.name}`;
    const label = rule.label ?? rule.name ?? '';
    const open = this.#open === key;
    return html`<li class="row" data-style=${rule.name ?? ''}>
      <div class="line">
        ${
          this.#renaming === rule.name
            ? html`<input
                type="text"
                aria-label=${this.t('style.rules.renameField', { label })}
                .value=${label}
                @change=${(event: Event) => this.#rename(rule, (event.target as HTMLInputElement).value)}
                @keydown=${(event: KeyboardEvent) => {
                  if (event.key === 'Enter') {
                    event.preventDefault();
                    this.#rename(rule, (event.target as HTMLInputElement).value);
                  } else if (event.key === 'Escape') {
                    event.preventDefault();
                    this.#renaming = null;
                    this.requestUpdate();
                  }
                }}
              />`
            : html`<button
                type="button"
                class="name"
                data-edit
                aria-expanded=${String(open)}
                aria-label=${this.t('style.rules.edit', { label })}
                @click=${() => this.#toggle(key)}
              >
                ${label}
              </button>`
        }
        <button
          type="button"
          data-rename
          aria-label=${this.t('style.rules.rename', { label })}
          @click=${() => {
            this.#renaming = rule.name ?? null;
            this.requestUpdate();
            void this.updateComplete.then(() =>
              this.renderRoot.querySelector<HTMLInputElement>(`[data-style="${rule.name}"] input`)?.select(),
            );
          }}
        >
          ${this.t('style.rules.renameShort')}
        </button>
        <button
          type="button"
          data-delete
          aria-label=${this.t('style.rules.delete', { label })}
          @click=${() => this.#delete(rule)}
        >
          ${this.t('style.rules.deleteShort')}
        </button>
      </div>
      ${open ? this.#form({ ...(rule.name === undefined ? {} : { name: rule.name }) }) : nothing}
    </li>`;
  }

  protected override render(): TemplateResult | typeof nothing {
    if (this.authoring === null) return nothing;
    const { lang, dir } = this.ui;
    const styles = this.#styles();
    if (styles === null)
      return html`<p class="note" lang=${lang} dir=${dir}>${this.t('style.form.none')}</p>`;
    const rules = styles.rules();
    const named = rules.filter((rule) => rule.name !== undefined);
    const full = rules.length >= MAX_STYLE_RULES;
    return html`<section class="kit" part="root" lang=${lang} dir=${dir} aria-labelledby="rules-title">
      <h2 class="title" id="rules-title" part="title">${this.t('style.rules.title')}</h2>
      <h3 id="tags-title">${this.t('style.rules.tags')}</h3>
      <ul role="list" aria-labelledby="tags-title">
        ${TAGS.map(([key, tag]) => {
          const id = `for:${tag}`;
          const open = this.#open === id;
          const label = this.t(`style.tag.${key}`);
          const own = rules.find((rule) => rule.for === tag)?.style;
          return html`<li class="row" data-for=${tag}>
            <div class="line">
              <button
                type="button"
                class="name"
                data-edit
                aria-expanded=${String(open)}
                aria-label=${this.t('style.rules.edit', { label })}
                @click=${() => this.#toggle(id)}
              >
                ${label}
              </button>
            </div>
            ${own === undefined ? nothing : html`<span class="summary">${own}</span>`}
            ${open ? this.#form({ for: tag }) : nothing}
          </li>`;
        })}
      </ul>
      <h3 id="named-title">${this.t('toolbar.myStyles')}</h3>
      ${
        named.length === 0
          ? html`<p class="note">${this.t('style.rules.empty')}</p>`
          : html`<ul role="list" aria-labelledby="named-title">${named.map((rule) => this.#namedRow(rule))}</ul>`
      }
      <form
        @submit=${(event: Event) => {
          event.preventDefault();
          this.#add();
        }}
      >
        <label for="new-style">${this.t('style.rules.newLabel')}</label>
        <input
          id="new-style"
          type="text"
          autocomplete="off"
          .value=${this.#newLabel}
          @input=${(event: Event) => {
            this.#newLabel = (event.target as HTMLInputElement).value;
          }}
        />
        <button type="submit" data-add ?disabled=${full}>${this.t('style.rules.add')}</button>
      </form>
      ${
        this.adapter?.undo === undefined
          ? nothing
          : html`<button
              type="button"
              class="undo"
              data-undo
              @click=${(event: Event) => {
                const button = event.currentTarget as HTMLElement;
                this.adapter?.undo?.();
                // Undoing focuses the text a frame later; the author is still here, and in a host's view the text is
                // not on show.
                requestAnimationFrame(() => button.focus());
                this.requestUpdate();
              }}
            >
              ${this.t('toolbar.undo')}
            </button>`
      }
    </section>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'astl-style-rules': AstlStyleRules;
  }
}
