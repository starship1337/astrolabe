/**
 * HTML <-> core AST. Parsing follows the HTML standard (parse5, fragment mode), so the engine sees the same tree a
 * browser would build. Serialisation is deterministic: the same tree always gives the same bytes.
 */
import {
  type ElementNode,
  element,
  MAX_ATTRIBUTES_PER_ELEMENT,
  MAX_NESTING_DEPTH,
  type Node,
  text,
} from '@astrolabe/core';
import {
  type DefaultTreeAdapterMap,
  type DefaultTreeAdapterTypes,
  defaultTreeAdapter,
  parseFragment,
  type TreeAdapter,
} from 'parse5';
import { mostAttributes } from './limits.js';

type ParsedNode = DefaultTreeAdapterTypes.ChildNode;
type ParsedParent = DefaultTreeAdapterTypes.ParentNode;

/**
 * Parses HTML (a whole source or a single element snippet) into core nodes. Comments and doctypes are dropped,
 * tag and attribute names are lowercased, `<template>` content is dropped and adjacent text nodes are merged.
 *
 * The result is stable: serialising it and parsing again gives the same tree. The HTML parser alone does not promise
 * that (`<h3><table><h6>` puts the h6 inside the h3, and re-parsing `<h3><h6>` closes the h3), so the serialisation
 * is re-parsed until it stops changing; well-formed input settles after one check.
 *
 * Throws a RangeError for input nested deeper than MAX_NESTING_DEPTH elements or with an element carrying more than
 * MAX_ATTRIBUTES_PER_ELEMENT attributes (`validate` reports SOURCE_TOO_DEEP and SOURCE_TOO_COMPLEX instead).
 */
export function parseHtml(html: string): Node[] {
  if (mostAttributes(html, MAX_ATTRIBUTES_PER_ELEMENT) > MAX_ATTRIBUTES_PER_ELEMENT) {
    throw new RangeError(`HTML has an element with more than ${MAX_ATTRIBUTES_PER_ELEMENT} attributes`);
  }
  const nodes = parseSource(html);
  if (nodes === null) throw new RangeError(`HTML is nested deeper than ${MAX_NESTING_DEPTH} elements`);
  return nodes;
}

/** Like parseHtml, but returns null for input nested deeper than MAX_NESTING_DEPTH elements. */
export function parseSource(html: string): Node[] | null {
  let nodes = parseOnce(html);
  if (nodes === null) return null;
  let serialised = serializeHtml(nodes);
  for (let round = 0; round < MAX_ROUNDS; round++) {
    const again = parseOnce(serialised);
    if (again === null) return null;
    const next = serializeHtml(again);
    if (next === serialised) return nodes;
    nodes = again;
    serialised = next;
  }
  return nodes;
}

/** Each round undoes one level of misnesting; the cap only bounds pathological input. */
const MAX_ROUNDS = 8;

class TooDeep extends Error {}

/** Element ancestors of a node while parsing, plus itself, counted up to the guard's bound only. */
function depthOf(node: ParsedParent): number {
  let depth = 0;
  for (let n: ParsedParent | null = node; n !== null && 'tagName' in n; n = n.parentNode) {
    if (++depth > PARSER_BOUND) break;
  }
  return depth;
}

/**
 * The fragment parser builds its tree inside two wrapper elements (a stand-in document and a temporary `<html>`
 * root). The guard only has to bound the parser's work, so it allows them; the exact limit is checked on the finished
 * tree.
 */
const PARSER_BOUND = MAX_NESTING_DEPTH + 2;

/**
 * The default tree adapter, refusing to nest elements beyond the bound while the tree is built. The parser scans its
 * stack of open elements for many tags, so deep input (tens of thousands of nested divs) would take quadratic time
 * before any check after parsing could run.
 */
const guardedAdapter: TreeAdapter<DefaultTreeAdapterMap> = {
  ...defaultTreeAdapter,
  appendChild(parent, node) {
    if ('tagName' in node && depthOf(parent) >= PARSER_BOUND) throw new TooDeep();
    defaultTreeAdapter.appendChild(parent, node);
  },
  insertBefore(parent, node, reference) {
    if ('tagName' in node && depthOf(parent) >= PARSER_BOUND) throw new TooDeep();
    defaultTreeAdapter.insertBefore(parent, node, reference);
  },
};

/** Deepest element nesting of a parsed fragment, without recursion (the adapter does not see moved subtrees). */
function maxDepth(root: ParsedParent): number {
  let max = 0;
  const stack: [ParsedNode, number][] = root.childNodes.map((n) => [n, 1]);
  for (let entry = stack.pop(); entry !== undefined; entry = stack.pop()) {
    const [node, depth] = entry;
    if (!('tagName' in node)) continue;
    if (depth > max) max = depth;
    for (const child of node.childNodes) stack.push([child, depth + 1]);
  }
  return max;
}

function parseOnce(html: string): Node[] | null {
  let fragment: DefaultTreeAdapterTypes.DocumentFragment;
  try {
    fragment = parseFragment(html, { treeAdapter: guardedAdapter });
  } catch (e) {
    if (e instanceof TooDeep) return null;
    throw e;
  }
  return maxDepth(fragment) > MAX_NESTING_DEPTH ? null : convert(fragment.childNodes);
}

function convert(nodes: readonly ParsedNode[]): Node[] {
  const out: Node[] = [];
  for (const node of nodes) {
    if (node.nodeName === '#text') {
      appendText(out, (node as DefaultTreeAdapterTypes.TextNode).value);
    } else if ('tagName' in node) {
      const attrs: Record<string, string> = {};
      for (const a of node.attrs) {
        const name = (a.prefix ? `${a.prefix}:${a.name}` : a.name).toLowerCase();
        // defineProperty keeps names such as `__proto__` as plain own attributes.
        if (!Object.hasOwn(attrs, name))
          Object.defineProperty(attrs, name, {
            value: a.value,
            enumerable: true,
            writable: true,
            configurable: true,
          });
      }
      const children = node.nodeName === 'template' ? [] : convert(node.childNodes);
      out.push(element(node.tagName.toLowerCase(), attrs, children));
    }
    // Comments and doctypes are dropped.
  }
  return out;
}

/** Appends text, merging it into a preceding text node. */
export function appendText(out: Node[], value: string): void {
  const last = out[out.length - 1];
  if (last?.type === 'text') out[out.length - 1] = text(last.value + value);
  else if (value !== '') out.push(text(value));
}

const VOID_ELEMENTS: ReadonlySet<string> = new Set([
  'area',
  'base',
  'br',
  'col',
  'embed',
  'hr',
  'img',
  'input',
  'link',
  'meta',
  'source',
  'track',
  'wbr',
]);

/** Elements whose text the parser reads raw (no entity decoding), so it must be written raw too. */
const RAW_TEXT_ELEMENTS: ReadonlySet<string> = new Set([
  'script',
  'style',
  'xmp',
  'iframe',
  'noembed',
  'noframes',
  'plaintext',
  'noscript',
]);

/** The parser drops a newline right after these start tags, so one is written back when the text starts with one. */
const LEADING_NEWLINE: ReadonlySet<string> = new Set(['pre', 'textarea', 'listing']);

/** SVG and MathML elements whose content the parser reads as HTML again. */
const SVG_HTML_POINTS: ReadonlySet<string> = new Set(['foreignobject', 'desc', 'title']);
const MATHML_HTML_POINTS: ReadonlySet<string> = new Set(['mi', 'mo', 'mn', 'ms', 'mtext']);

type Namespace = 'html' | 'svg' | 'math';

/**
 * Serialises nodes to HTML. Text escapes `&`, `<`, `>` and U+00A0 (`&nbsp;`); attribute values escape `&`, `"` and
 * U+00A0; empty attributes are written bare (`multiple`); void elements have no end tag. Text is kept as is.
 * Parsing the output gives the same tree back (a fixpoint), including the parser's special cases: raw text elements,
 * the newline after `<pre>`, `<plaintext>` (which never ends) and SVG / MathML content.
 */
export function serializeHtml(nodes: readonly Node[]): string {
  const state = { ended: false };
  return serializeList(nodes, 'html', false, state);
}

function serializeList(
  nodes: readonly Node[],
  ns: Namespace,
  raw: boolean,
  state: { ended: boolean },
): string {
  let out = '';
  for (const node of nodes) {
    if (state.ended) break;
    out +=
      node.type === 'text' ? (raw ? node.value : escapeText(node.value)) : serializeElement(node, ns, state);
  }
  return out;
}

function serializeElement(node: ElementNode, parentNs: Namespace, state: { ended: boolean }): string {
  const tag = node.tag;
  const ns: Namespace = parentNs === 'html' && (tag === 'svg' || tag === 'math') ? tag : parentNs;
  let out = `<${tag}`;
  for (const [name, value] of Object.entries(node.attrs)) {
    out += value === '' ? ` ${name}` : ` ${name}="${escapeAttribute(value)}"`;
  }
  out += '>';
  if (ns === 'html' && VOID_ELEMENTS.has(tag)) return out;
  const first = node.children[0];
  if (ns === 'html' && LEADING_NEWLINE.has(tag) && first?.type === 'text' && first.value.startsWith('\n'))
    out += '\n';
  out += serializeList(
    node.children,
    childNamespace(node, ns),
    ns === 'html' && RAW_TEXT_ELEMENTS.has(tag),
    state,
  );
  // Nothing can follow <plaintext>: the parser reads the rest of the input as its text.
  if (ns === 'html' && tag === 'plaintext') state.ended = true;
  return state.ended ? out : `${out}</${tag}>`;
}

function childNamespace(node: ElementNode, ns: Namespace): Namespace {
  if (ns === 'svg' && SVG_HTML_POINTS.has(node.tag)) return 'html';
  if (ns === 'math' && MATHML_HTML_POINTS.has(node.tag)) return 'html';
  if (ns === 'math' && node.tag === 'annotation-xml') {
    const encoding = (node.attrs.encoding ?? '').toLowerCase();
    if (encoding === 'text/html' || encoding === 'application/xhtml+xml') return 'html';
  }
  return ns;
}

const NBSP = String.fromCodePoint(0xa0);
const TEXT_SPECIALS = new RegExp(`[&<>${NBSP}]`, 'g');
const ATTRIBUTE_SPECIALS = new RegExp(`[&"${NBSP}]`, 'g');
const ENTITIES: Readonly<Record<string, string>> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  [NBSP]: '&nbsp;',
};

function escapeText(value: string): string {
  return value.replace(TEXT_SPECIALS, (ch) => ENTITIES[ch] ?? ch);
}

function escapeAttribute(value: string): string {
  return value.replace(ATTRIBUTE_SPECIALS, (ch) => ENTITIES[ch] ?? ch);
}

/** HTML inter-element whitespace (ASCII only, as in the HTML standard). */
export function isHtmlWhitespace(value: string): boolean {
  return /^[\t\n\f\r ]*$/.test(value);
}
