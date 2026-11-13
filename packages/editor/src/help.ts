/**
 * The help for students of one graded element, read from and written to its source HTML: its hints (in order, each
 * with its cost), its explanation and its feedback texts, its direct children. Writing replaces them all, after the
 * element's other children, and leaves everything else byte-identical. The help form edits plain text: a text becomes
 * paragraphs (text alone in an element in a line of text); a text not edited keeps its HTML.
 */
import {
  type ElementNode,
  EXPLANATION_TAG,
  FEEDBACK_TAG,
  FEEDBACK_VARIANTS,
  type FeedbackVariant,
  HELP_TAGS,
  HINT_TAG,
  isElement,
  type Node,
  textContent,
} from '@astl/core';
import { parseHtml } from '@astl/engine';
import {
  applyEdits,
  attributeValue,
  type ElementRange,
  elementTree,
  escapeAttribute,
  escapeText,
  spaceBefore,
} from './scan.js';

export interface HelpHint {
  /** Its content as written. */
  readonly html: string;
  /** Its `cost` attribute as written, null when it has none (free). */
  readonly cost: string | null;
}

/** An element's help. Contents are HTML as written; an absent explanation or feedback text is null or missing. */
export interface HelpValue {
  readonly hints: readonly HelpHint[];
  readonly explanation: string | null;
  readonly feedback: Readonly<Partial<Record<FeedbackVariant, string>>>;
}

const inner = (source: string, range: ElementRange): string =>
  range.endTag === null && range.startTag.selfClosing
    ? ''
    : source.slice(range.startTag.end, range.endTag?.start ?? range.end);

const helpChildren = (root: ElementRange): ElementRange[] =>
  root.children.filter((c) => HELP_TAGS.has(c.name));

const isVariant = (value: string | null): value is FeedbackVariant =>
  FEEDBACK_VARIANTS.includes(value as FeedbackVariant);

/** The help of the first element in `html`. Later duplicates of an explanation or a feedback text are left out. */
export function readHelp(html: string): HelpValue {
  const root = elementTree(html)[0];
  const hints: HelpHint[] = [];
  let explanation: string | null = null;
  const feedback: Partial<Record<FeedbackVariant, string>> = {};
  for (const child of root === undefined ? [] : helpChildren(root)) {
    const content = inner(html, child);
    if (child.name === HINT_TAG) hints.push({ html: content, cost: attributeValue(child.startTag, 'cost') });
    else if (child.name === EXPLANATION_TAG) explanation ??= content;
    else {
      const when = attributeValue(child.startTag, 'when');
      if (isVariant(when)) feedback[when] ??= content;
    }
  }
  return { hints, explanation, feedback };
}

/** The help as source: hints, the explanation, then the feedback texts in the order of `FEEDBACK_VARIANTS`. */
function helpSource(help: HelpValue): string[] {
  const cost = (value: string | null) => (value === null ? '' : ` cost="${escapeAttribute(value)}"`);
  return [
    ...help.hints.map((h) => `<${HINT_TAG}${cost(h.cost)}>${h.html}</${HINT_TAG}>`),
    ...(help.explanation === null ? [] : [`<${EXPLANATION_TAG}>${help.explanation}</${EXPLANATION_TAG}>`]),
    ...FEEDBACK_VARIANTS.flatMap((when) => {
      const text = help.feedback[when];
      return text === undefined ? [] : [`<${FEEDBACK_TAG} when="${when}">${text}</${FEEDBACK_TAG}>`];
    }),
  ];
}

/** Replaces the help of the first element in `html` with `help`, after its other children. */
export function writeHelp(html: string, help: HelpValue): string {
  const first = elementTree(html)[0];
  if (first === undefined) return html;
  // Out first, then in: an insertion where a removal starts would shift it.
  const cleared = applyEdits(
    html,
    helpChildren(first).map((c) => ({ start: spaceBefore(html, c.start), end: c.end, text: '' })),
  );
  const added = helpSource(help);
  const root = elementTree(cleared)[0];
  if (root === undefined || added.length === 0) return cleared;
  const last = root.children.at(-1);
  if (last === undefined) {
    const at = root.endTag?.start ?? root.end;
    const closed = root.endTag === null && root.startTag.selfClosing;
    return closed
      ? `${cleared.slice(0, root.start)}${cleared.slice(root.start, spaceBefore(cleared, root.startTag.end - 2))}>${added.join('')}</${root.name}>${cleared.slice(root.end)}`
      : applyEdits(cleared, [{ start: at, end: at, text: added.join('') }]);
  }
  // On their own lines when the children are.
  const gap = cleared.slice(spaceBefore(cleared, last.start), last.start);
  const sep = /^\s*$/.test(gap) ? gap : '';
  return applyEdits(cleared, [{ start: last.end, end: last.end, text: added.map((a) => sep + a).join('') }]);
}

/** The text of a node with its line breaks, as a field shows them (`textHelp` writes them back as `<br>`). */
const lines = (node: Node): string =>
  !isElement(node) ? textContent(node) : node.tag === 'br' ? '\n' : node.children.map(lines).join('');

/** What a help text says, for a text field: its paragraphs apart by a blank line, its line breaks kept. */
export function helpText(html: string): string {
  const blocks = (nodes: readonly Node[]): string[] =>
    nodes.flatMap((node) => {
      if (!isElement(node)) return [textContent(node)];
      return node.tag === 'p' || node.tag === 'li' ? [`\n\n${lines(node).trim()}\n\n`] : [lines(node)];
    });
  return blocks(parseHtml(html))
    .join('')
    .replace(/[ \t]+/g, ' ')
    .split(/\n{2,}/)
    .map((part) => part.trim())
    .filter(Boolean)
    .join('\n\n');
}

/**
 * Whether a help text holds more than its field writes back (paragraphs of plain text, or text alone for an element in
 * a line of text): a change in the field keeps the words and drops the rest, so the form says so first.
 */
export function helpFormatted(html: string, inline: boolean): boolean {
  // What a field writes: paragraphs holding text and line breaks; text alone in a line of text.
  const plain = (node: ElementNode, depth: number): boolean =>
    !inline &&
    Object.keys(node.attrs).length === 0 &&
    (depth === 0 ? node.tag === 'p' : depth === 1 && node.tag === 'br');
  const formatted = (nodes: readonly Node[], depth: number): boolean =>
    nodes.some((node) => isElement(node) && (!plain(node, depth) || formatted(node.children, depth + 1)));
  return formatted(parseHtml(html), 0);
}

/** HTML from a field's text: paragraphs (blank lines part them), or text alone for an element in a line of text. */
export function textHelp(text: string, inline: boolean): string {
  if (inline) return escapeText(text.replace(/\s+/g, ' ').trim());
  return text
    .split(/\n\s*\n/)
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => `<p>${escapeText(part).replace(/\n/g, '<br>')}</p>`)
    .join('');
}
