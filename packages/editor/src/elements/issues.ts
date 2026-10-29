import type { Issue } from '@astrolabe/core';
import { type CSSResultGroup, html, nothing, type PropertyValues, type TemplateResult } from 'lit';
import { AuthoringElement } from './base.js';
import { issueStyles, renderIssues } from './issue-list.js';
import { kitStyles } from './styles.js';

/** Validation waits this long after the last change, so typing is not interrupted. */
export const VALIDATION_DELAY_MS = 300;

/**
 * `<astl-issues>`: live validation of the whole document in the UI locale, errors first. Selecting an issue moves the
 * editor's cursor to its element (`adapter.select`).
 */
export class AstlIssues extends AuthoringElement {
  static override styles: CSSResultGroup = [kitStyles, issueStyles];

  #issues: readonly Issue[] | null = null;
  #timer: ReturnType<typeof setTimeout> | undefined;

  /** The issues on screen (null before the first validation). */
  get issues(): readonly Issue[] | null {
    return this.#issues;
  }

  /** Validates now instead of waiting for the debounce. */
  validate(): void {
    clearTimeout(this.#timer);
    this.#timer = undefined;
    const { authoring, adapter } = this;
    this.#issues =
      authoring === null || adapter === null ? null : authoring.validate(adapter.getSource()).issues;
    this.requestUpdate();
  }

  override connectedCallback(): void {
    super.connectedCallback();
    // Back in the document: the source may have changed while we were not listening.
    if (this.hasUpdated) this.validate();
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    clearTimeout(this.#timer);
    this.#timer = undefined;
  }

  protected override willUpdate(changed: PropertyValues<this>): void {
    super.willUpdate(changed);
    if (changed.has('authoring') || changed.has('adapter')) {
      const { authoring, adapter } = this;
      this.#issues =
        authoring === null || adapter === null ? null : authoring.validate(adapter.getSource()).issues;
    }
  }

  protected override sourceChanged(): void {
    clearTimeout(this.#timer);
    this.#timer = setTimeout(() => this.validate(), VALIDATION_DELAY_MS);
  }

  protected override selectionChanged(): void {
    // The list does not depend on the cursor.
  }

  protected override render(): TemplateResult | typeof nothing {
    const { authoring, adapter } = this;
    if (authoring === null) return nothing;
    const issues = this.#issues;
    const { lang, dir } = this.ui;
    let summary: string;
    if (issues === null) summary = this.t('issues.loading');
    else if (issues.length === 0) summary = this.t('issues.none');
    else {
      const errors = issues.filter((i) => i.severity === 'error').length;
      summary = this.t('issues.summary', {
        errors: this.t('issues.errors', { count: errors }),
        warnings: this.t('issues.warnings', { count: issues.length - errors }),
      });
    }
    return html`<section class="kit" part="root" lang=${lang} dir=${dir} aria-labelledby="title">
      <h2 class="title" id="title" part="title">${this.t('issues.title')}</h2>
      <p class="note summary" role="status">${summary}</p>
      ${issues === null ? nothing : renderIssues(issues, authoring, adapter)}
    </section>`;
  }
}
