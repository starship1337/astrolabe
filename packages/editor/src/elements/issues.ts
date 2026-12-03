import type { Issue } from '@astl/core';
import { type CSSResultGroup, html, nothing, type PropertyValues, type TemplateResult } from 'lit';
import { AuthoringElement } from './base.js';
import { issueStyles, renderIssues } from './issue-list.js';
import { kitStyles, NarrowCard, narrowCard, narrowMark } from './styles.js';

/** Validation waits this long after the last change, so typing is not interrupted. */
export const VALIDATION_DELAY_MS = 300;

/**
 * `<astl-issues>`: live validation of the whole document in the UI locale, errors first. Selecting an issue moves the
 * editor's cursor to its element (`adapter.select`).
 */
export class AstlIssues extends AuthoringElement {
  static override styles: CSSResultGroup = [kitStyles, narrowCard, issueStyles];

  #narrow = new NarrowCard(this);
  #issues: readonly Issue[] | null = null;
  /** The source the issues are about. */
  #source = '';
  #timer: ReturnType<typeof setTimeout> | undefined;

  /** The issues on screen (null before the first validation). */
  get issues(): readonly Issue[] | null {
    return this.#issues;
  }

  /** Validates now instead of waiting for the debounce. */
  validate(): void {
    clearTimeout(this.#timer);
    this.#timer = undefined;
    this.#check();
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
    if (changed.has('authoring') || changed.has('adapter')) this.#check();
  }

  #check(): void {
    const { authoring, adapter } = this;
    this.#source = adapter?.getSource() ?? '';
    this.#issues = authoring === null || adapter === null ? null : authoring.validate(this.#source).issues;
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
    // Validation is synchronous: no issues means no adapter (no editor yet, or one that failed to load), so there is
    // no document to check and nothing to say.
    const issues = adapter === null ? null : this.#issues;
    const { lang, dir } = this.ui;
    let summary = '';
    if (issues !== null && issues.length === 0) summary = this.t('issues.none');
    else if (issues !== null) {
      const errors = issues.filter((i) => i.severity === 'error').length;
      summary = this.t('issues.summary', {
        errors: this.t('issues.errors', { count: errors }),
        warnings: this.t('issues.warnings', { count: issues.length - errors }),
      });
    }
    return html`${narrowMark}<section
      class="kit"
      part="root"
      lang=${lang}
      dir=${dir}
      aria-labelledby="title"
      data-narrow=${this.#narrow.step || nothing}
    >
      <h2 class="title" id="title" part="title">${this.t('issues.title')}</h2>
      <p class="note summary" role="status" ?hidden=${issues === null}>${summary}</p>
      ${issues === null ? nothing : renderIssues(issues, authoring, adapter, this.#source)}
    </section>`;
  }
}
