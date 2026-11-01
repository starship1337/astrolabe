/**
 * The source view of `<astl-editor>` (`part="source"`): the document's HTML (content format 1) in a monospace text
 * area, and under it the errors that keep the editor in this view. A module of its own, imported when the view first
 * opens, so the editor's first load goes without it.
 */
import { directionOf, type Issue } from '@astl/core';
import { type Authoring, issueStyles, renderIssues } from '@astl/editor';
import { css, html, type TemplateResult } from 'lit';

const sourceStyles = css`
  .source {
    display: grid;
    gap: var(--astl-space-2);
  }
  .source textarea {
    box-sizing: border-box;
    inline-size: 100%;
    min-block-size: 24rem;
    padding: var(--astl-space-3);
    border: var(--astl-outline-width) solid var(--astl-outline);
    border-radius: var(--astl-radius-l);
    background: var(--astl-surface);
    color: var(--astl-ink);
    font: var(--astl-size-small) / 1.5 var(--astl-font-mono);
  }
  .source textarea:focus-visible {
    outline: var(--astl-focus-width) solid var(--astl-focus);
    outline-offset: var(--astl-focus-offset);
  }
`;

/** Adopts the view's stylesheets into the shadow root holding `node`, once. */
function adopt(node: Node): void {
  const root = node.getRootNode() as Partial<DocumentOrShadowRoot>;
  const sheets = [issueStyles.styleSheet, sourceStyles.styleSheet];
  if (root.adoptedStyleSheets === undefined || sheets.includes(undefined)) return;
  const missing = sheets.filter((sheet) => sheet !== undefined && !root.adoptedStyleSheets?.includes(sheet));
  if (missing.length > 0)
    root.adoptedStyleSheets = [...root.adoptedStyleSheets, ...(missing as CSSStyleSheet[])];
}

/**
 * The view for `text` (what the author is editing) with `errors` listed under it (sentences of `describe`, nothing
 * focusable); `onInput` gets each edit.
 */
export function renderSource(
  root: Node,
  authoring: Authoring,
  text: string,
  errors: readonly Issue[],
  onInput: (text: string) => void,
): TemplateResult {
  adopt(root);
  const lang = authoring.locale;
  return html`<div class="source" part="source" lang=${lang} dir=${directionOf(lang)}>
    <label for="source">${authoring.t('astl.editor', 'view.sourceLabel')}</label>
    <textarea id="source" dir="ltr" spellcheck="false" .value=${text} aria-invalid=${errors.length > 0}
      @input=${(event: Event) => onInput((event.target as HTMLTextAreaElement).value)}></textarea>
    ${renderIssues(errors, authoring, null, text)}
  </div>`;
}
