/**
 * The source view of `<astl-editor>` (`part="source"`): the document's HTML (content format 1) laid out for reading
 * (`formatHtml`) in a monospace text area, and under it the errors that keep the editor in this view. A module of its
 * own, imported when the view first opens, so the editor's first load goes without it.
 */
import {
  BOX_TAG,
  COLUMN_TAG,
  COLUMNS_TAG,
  DOC_TAG,
  directionOf,
  type ElementNode,
  element,
  type Node as HtmlNode,
  type Issue,
  isElement,
  MATERIALS_TAG,
  NOTE_TAG,
  PAGE_TAG,
  REFERENCE_TAG,
  SCORE_BANDS_TAG,
  STEP_TAG,
  STEPS_TAG,
} from '@astl/core';
import { type Authoring, issueStyles, renderIssues } from '@astl/editor';
import { parseHtml, serializeHtml } from '@astl/engine';
import { css, html, type TemplateResult } from 'lit';

/** Where formatHtml puts each child element on a line of its own: elements that hold blocks, not text. */
const LAID_OUT: ReadonlySet<string> = new Set([
  DOC_TAG,
  PAGE_TAG,
  REFERENCE_TAG,
  COLUMNS_TAG,
  COLUMN_TAG,
  BOX_TAG,
  STEPS_TAG,
  MATERIALS_TAG,
  STEP_TAG,
  NOTE_TAG,
  SCORE_BANDS_TAG,
  'ul',
  'ol',
  'blockquote',
]);

const INDENT = '  ';

/** HTML inter-element white space (ASCII only, as in the HTML standard). */
const WHITE_SPACE = /^[\t\n\f\r ]*$/;

/**
 * A source laid out for reading. In the document, a page, a reference sheet, a layout, a column, a frame, steps and
 * their parts, a margin note, advice by score, a list and a quote (and at the top) that hold elements and only
 * inter-element white space, each child element goes on a line of its own, indented two spaces per level, and the end
 * tag on its own line: white space there means nothing to Astrolabe, to the editor or to a browser. Everything else
 * (paragraphs, headings, list items, figures, rules, components) is written as `serializeHtml` writes it, on one line,
 * so no white space is added where it would count: a component keeps its children as data, text included.
 *
 * Dropping the added white space gives the same tree back, and formatting twice gives the same text. A source the
 * parser refuses comes back as it is.
 */
export function formatHtml(source: string): string {
  let nodes: HtmlNode[];
  try {
    nodes = parseHtml(source);
  } catch {
    return source;
  }
  // `<plaintext>` takes the rest of the input as its text: no line may follow it.
  return nodes.some(endsInput) ? serializeHtml(nodes) : (laidOut(nodes, 0) ?? serializeHtml(nodes));
}

const endsInput = (node: HtmlNode): boolean =>
  isElement(node) && (node.tag === 'plaintext' || node.children.some(endsInput));

/** Each element of `nodes` on a line of its own, `depth` levels in; null when they hold text. */
function laidOut(nodes: readonly HtmlNode[], depth: number): string | null {
  if (nodes.some((node) => node.type === 'text' && !WHITE_SPACE.test(node.value))) return null;
  return nodes
    .filter((node): node is ElementNode => isElement(node))
    .map((node) => INDENT.repeat(depth) + formatElement(node, depth))
    .join('\n');
}

function formatElement(node: ElementNode, depth: number): string {
  const inner =
    LAID_OUT.has(node.tag) && node.children.some((child) => isElement(child))
      ? laidOut(node.children, depth + 1)
      : null;
  if (inner === null) return serializeHtml([node]);
  // The start tag as serializeHtml writes it: the element emptied, without its end tag.
  const empty = serializeHtml([element(node.tag, node.attrs)]);
  const end = `</${node.tag}>`;
  return `${empty.slice(0, -end.length)}\n${inner}\n${INDENT.repeat(depth)}${end}`;
}

// The text area grows with the laid-out source where the browser sizes fields by their content (`field-sizing`),
// so the page scrolls rather than a box in it; elsewhere it keeps its height and scrolls.
const sourceStyles = css`
  .source {
    display: grid;
    gap: var(--astl-space-2);
  }
  .source textarea {
    box-sizing: border-box;
    inline-size: 100%;
    min-block-size: 24rem;
    field-sizing: content;
    padding: var(--astl-space-3);
    border: var(--astl-outline-width) solid var(--astl-outline);
    border-radius: var(--astl-radius-l);
    background: var(--astl-surface);
    color: var(--astl-ink);
    font: var(--astl-size-small) / 1.5 var(--astl-font-mono);
  }
  .source textarea:focus-visible {
    outline: var(--astl-editor-focus-width, 2px) solid var(--astl-focus);
    outline-offset: var(--astl-editor-focus-offset, 1px);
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
