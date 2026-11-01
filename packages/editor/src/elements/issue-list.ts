import type { EditorAdapter, Issue, Severity } from '@astl/core';
import { type CSSResult, css, html, nothing, svg, type TemplateResult } from 'lit';
import type { Authoring } from '../authoring.js';
import { EDITOR_NAMESPACE } from '../messages.js';

/** The severity icons (shapes with their own stroke), for the issue list and the inspector's banners. */
export const SEVERITY_ICONS: Readonly<Record<Severity, TemplateResult>> = {
  error: svg`<circle cx="10" cy="10" r="7.5" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M7 7l6 6m0-6l-6 6" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>`,
  warning: svg`<path d="M10 2.8l7.6 13.4H2.4z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M10 8v3.6" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><circle cx="10" cy="14" r="1.1" fill="currentColor"/>`,
};

/** Errors first, then warnings; document order within each. */
export function sortIssues(issues: readonly Issue[]): Issue[] {
  return [...issues].sort((a, b) => Number(a.severity !== 'error') - Number(b.severity !== 'error'));
}

/** Source id an issue can jump to: its component, else its page. */
export function issueTarget(issue: Issue): string | null {
  return issue.at.element ?? issue.at.page;
}

export const issueStyles: CSSResult = css`
  .issue > button,
  .issue > .static {
    box-sizing: border-box;
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: var(--astl-space-1) var(--astl-space-2);
    inline-size: 100%;
    min-block-size: var(--astl-target-min);
    padding-block: var(--astl-space-2);
    padding-inline: var(--astl-space-3);
    border: var(--astl-outline-width) solid var(--astl-line);
    border-inline-start-width: var(--astl-space-1);
    border-radius: var(--astl-radius-m);
    background: var(--astl-surface);
    color: var(--astl-ink);
    text-align: start;
  }
  .issue[data-severity='error'] > * {
    border-inline-start-color: var(--astl-danger);
  }
  .issue[data-severity='warning'] > * {
    border-inline-start-color: var(--astl-warning);
  }
  .severity {
    display: inline-flex;
    align-items: center;
    gap: var(--astl-space-1);
    font-weight: 700;
  }
  .issue[data-severity='error'] .severity {
    color: var(--astl-danger);
  }
  .issue[data-severity='warning'] .severity {
    color: var(--astl-warning);
  }
  .message {
    flex: 1 1 12rem;
    min-inline-size: 0;
  }
`;

/**
 * One issue: severity icon + word + message; a button that selects its element when it has one. With the document the
 * issue is about (`source`), the message names components as authors see them, not by id.
 */
export function renderIssue(
  issue: Issue,
  authoring: Authoring,
  adapter: EditorAdapter | null,
  source?: string,
): TemplateResult {
  const target = issueTarget(issue);
  const label = authoring.t(EDITOR_NAMESPACE, `severity.${issue.severity}`);
  const text = authoring.describe(issue, source);
  const content = html`<span class="severity"
      ><svg class="icon" viewBox="0 0 20 20" aria-hidden="true" focusable="false">${SEVERITY_ICONS[issue.severity]}</svg
      >${label}<span class="astl-vh">:</span></span
    >
    <span class="message">${text}</span>`;
  return html`<li class="issue" data-code=${issue.code} data-severity=${issue.severity}>
    ${
      target === null || adapter === null
        ? html`<div class="static">${content}</div>`
        : html`<button type="button" data-target=${target} aria-label=${authoring.t(EDITOR_NAMESPACE, 'label.text', { label, text })} @click=${() => adapter.select(target)}>${content}</button>`
    }
  </li>`;
}

/** A list of issues, or nothing when empty. */
export function renderIssues(
  issues: readonly Issue[],
  authoring: Authoring,
  adapter: EditorAdapter | null,
  source?: string,
): TemplateResult | typeof nothing {
  if (issues.length === 0) return nothing;
  return html`<ul class="issues" role="list">
    ${sortIssues(issues).map((issue) => renderIssue(issue, authoring, adapter, source))}
  </ul>`;
}
