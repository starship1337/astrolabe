/**
 * The view guard. A definition's `toView` must return the manifest's public shape and nothing else, and must not carry
 * the element's secrets. The built-in definitions satisfy it by construction; it exists because third-party
 * definitions are code the engine does not control, and their bugs must not reach students.
 */
import {
  type AttributeSpec,
  allAttributes,
  BADGE_TAG,
  BLOCK_TAGS,
  CAPTION_TAG,
  CONTENT_ATTRIBUTES,
  type ComponentManifest,
  DRAWN_FIGURE_TAG,
  type ElementNode,
  FIGURE_TAG,
  INK_TAG,
  INLINE_TAGS,
  isOpaqueId,
  LANGUAGE_TAG_PATTERN,
  MATH_TAG,
  MUSIC_TAG,
  type Node,
  PICTURE_TAGS,
  TABLE_TAGS,
  TAG_ATTRIBUTES,
  URL_ATTRIBUTES,
  type UrlPolicy,
} from '@astl/core';
import { cleanStyle } from '@astl/core/declarations';
import { readDrawing } from '@astl/core/drawing';
import { isMathTag, MATH_EMPTY_TAGS, MATH_TOKEN_TAGS, mathAttribute } from '@astl/core/mathml';
import { readMusic } from '@astl/core/music';
import { isHtmlWhitespace } from './html.js';

export interface GuardContext {
  /** The opaque id the view element must carry. */
  readonly id: string;
  readonly urlPolicy: UrlPolicy;
}

const DIRECTIONS: ReadonlySet<string> = new Set(['ltr', 'rtl', 'auto']);

/**
 * Throws (a definition bug) unless `view` is an allowed public view of the sanitised `source`: `id` and `v` first,
 * public and derived attributes only, declared public children only, rich inline text only inside `inline`
 * children (a rich block: rich content with its declared children in it), text only where allowed, no event
 * handlers, URLs through the URL policy, opaque ids only, and none of the element's private values.
 */
export function guardView(
  view: ElementNode,
  source: ElementNode,
  manifest: ComponentManifest,
  ctx: GuardContext,
): void {
  const fail = (why: string): never => {
    throw new Error(`Component definition ${manifest.tag}: toView ${why}`);
  };
  if (view?.type !== 'element' || view.tag !== manifest.tag) fail(`must return a <${manifest.tag}> element`);
  const names = Object.keys(view.attrs);
  if (names[0] !== 'id' || view.attrs.id !== ctx.id) fail('must write id = context.opaque() first');
  if (names[1] !== 'v' || view.attrs.v !== String(manifest.version)) {
    fail(`must write v="${manifest.version}" second`);
  }
  const checkAttributes = (el: ElementNode, specs: readonly AttributeSpec[], from: number): void => {
    for (const [name, value] of Object.entries(el.attrs).slice(from)) {
      const problem = attributeProblem(el.tag, name, value, find(specs, name), ctx.urlPolicy);
      if (problem !== null) fail(problem);
    }
  };
  checkAttributes(view, allAttributes(manifest), 2);
  const checkChild = (child: ElementNode): void => {
    const spec = manifest.children.find((c) => c.tag === child.tag);
    if (spec === undefined) fail(`writes <${child.tag}>, which is not a declared child`);
    else if (spec.visibility === 'private') fail(`keeps the private child <${child.tag}>`);
    else {
      checkAttributes(child, spec.attributes, 0);
      if (spec.content === 'text') {
        if (child.children.some((n) => n.type === 'element'))
          fail(`writes elements inside text-only <${child.tag}>`);
      } else {
        const problem = contentProblem(child.children, ctx.urlPolicy);
        if (problem !== null) fail(`${problem} inside <${child.tag}>`);
      }
    }
  };
  if (manifest.content === 'flow') {
    // Rich content as the sanitiser keeps it, with the declared children as the only custom elements.
    const problem = contentProblem(view.children, ctx.urlPolicy, { manifest, child: checkChild });
    if (problem !== null) fail(problem);
  } else {
    for (const child of view.children) {
      if (child.type === 'element') checkChild(child);
      else if (!isHtmlWhitespace(child.value)) fail('writes text directly inside the element');
    }
  }
  const [leak] = findLeaks(source, view, manifest);
  if (leak !== undefined) fail(`puts private data (${leak.what}) into the view`);
}

function find(specs: readonly AttributeSpec[], name: string): AttributeSpec | undefined {
  return specs.find((s) => s.name === name);
}

function attributeProblem(
  tag: string,
  name: string,
  value: string,
  spec: AttributeSpec | undefined,
  urlPolicy: UrlPolicy,
): string | null {
  if (/^on/i.test(name)) return `writes the event handler ${name} on <${tag}>`;
  if (name === 'style') {
    return cleanStyle(value).removed.length === 0 ? null : `writes a style the format refuses on <${tag}>`;
  }
  if (CONTENT_ATTRIBUTES.has(name)) {
    const valid = name === 'lang' ? LANGUAGE_TAG_PATTERN.test(value) : DIRECTIONS.has(value);
    return valid ? null : `writes an invalid ${name} on <${tag}>`;
  }
  if (spec === undefined || spec.visibility === 'private') {
    return `writes the attribute ${name} on <${tag}>, which is not public or derived`;
  }
  if (spec.type === 'id' && !isOpaqueId(value)) return `writes the source id ${value} on <${tag}>`;
  if (spec.type === 'url' && !urlPolicy(value, { tag, attribute: name })) {
    return `writes a blocked URL in ${name} on <${tag}>`;
  }
  return null;
}

/** A rich block's content: its type and how to check one of its declared (inline) children. */
interface Flow {
  readonly manifest: ComponentManifest;
  readonly child: (el: ElementNode) => void;
}

/**
 * The rich-text allow-list as the sanitiser applies it (a picture keeps its `src` or `drawing` and its `alt`): inline
 * tags, and in a rich block's content (`flow`) also its declared children and, outside inline tags, blocks and figures.
 */
function contentProblem(
  nodes: readonly Node[],
  urlPolicy: UrlPolicy,
  flow?: Flow,
  blocks: boolean = flow !== undefined,
): string | null {
  for (const node of nodes) {
    if (node.type === 'text') continue;
    if (flow?.manifest.children.some((c) => c.tag === node.tag)) {
      flow.child(node);
      continue;
    }
    if (node.tag === MATH_TAG) {
      const problem = mathProblem(node, urlPolicy);
      if (problem !== null) return problem;
      continue;
    }
    const inline = INLINE_TAGS.has(node.tag) || node.tag === BADGE_TAG || node.tag === INK_TAG;
    const block =
      BLOCK_TAGS.has(node.tag) ||
      node.tag === FIGURE_TAG ||
      node.tag === CAPTION_TAG ||
      TABLE_TAGS.has(node.tag);
    if (!inline && !(blocks && block)) return `writes <${node.tag}>`;
    if (node.tag === BADGE_TAG && node.children.some((child) => child.type !== 'text'))
      return `writes an element in <${BADGE_TAG}>`;
    if (node.tag === INK_TAG && outOfMark(node.children))
      return `writes a link, picture, badge or mark in <${INK_TAG}>`;
    const extra = Object.hasOwn(TAG_ATTRIBUTES, node.tag) ? (TAG_ATTRIBUTES[node.tag] ?? []) : [];
    for (const [name, value] of Object.entries(node.attrs)) {
      if (/^on/i.test(name)) return `writes the event handler ${name} on <${node.tag}>`;
      if (CONTENT_ATTRIBUTES.has(name)) {
        const problem = attributeProblem(node.tag, name, value, undefined, urlPolicy);
        if (problem !== null) return problem;
      } else if (!extra.includes(name)) {
        return `writes the attribute ${name} on <${node.tag}>`;
      } else if (name === URL_ATTRIBUTES[node.tag] && !urlPolicy(value, { tag: node.tag, attribute: name })) {
        return `writes a blocked URL in ${name} on <${node.tag}>`;
      }
    }
    if (node.tag === 'img' && !(Object.hasOwn(node.attrs, 'src') && Object.hasOwn(node.attrs, 'alt'))) {
      return 'writes <img> without src or alt';
    }
    if (node.tag === DRAWN_FIGURE_TAG) {
      if (readDrawing(node.attrs.drawing ?? '') === null || !Object.hasOwn(node.attrs, 'alt'))
        return `writes <${DRAWN_FIGURE_TAG}> without a drawing or alt`;
      if (node.children.length > 0) return `writes content in <${DRAWN_FIGURE_TAG}>`;
    }
    if (node.tag === MUSIC_TAG) {
      if (readMusic(node.attrs.music ?? '').music === null || !Object.hasOwn(node.attrs, 'alt'))
        return `writes <${MUSIC_TAG}> without music or alt`;
      if (node.children.length > 0) return `writes content in <${MUSIC_TAG}>`;
    }
    const nested = contentProblem(node.children, urlPolicy, flow, blocks && !inline);
    if (nested !== null) return nested;
  }
  return null;
}

/**
 * A formula as the sanitiser keeps it (`@astl/core/mathml`): elements of the subset only, no formula in another, text
 * only in token elements, nothing in empty ones, attributes as the subset reads them.
 */
function mathProblem(el: ElementNode, urlPolicy: UrlPolicy): string | null {
  for (const [name, value] of Object.entries(el.attrs)) {
    if (CONTENT_ATTRIBUTES.has(name) || /^on/i.test(name)) {
      const problem = attributeProblem(el.tag, name, value, undefined, urlPolicy);
      if (problem !== null) return problem;
    } else if (mathAttribute(el.tag, name, value) !== value) {
      return `writes the attribute ${name} on <${el.tag}>`;
    }
  }
  for (const child of el.children) {
    if (child.type === 'text') {
      if (MATH_EMPTY_TAGS.has(el.tag) && !isHtmlWhitespace(child.value)) return `writes text in <${el.tag}>`;
      continue;
    }
    if (MATH_TOKEN_TAGS.has(el.tag) || MATH_EMPTY_TAGS.has(el.tag)) return `writes an element in <${el.tag}>`;
    if (child.tag === MATH_TAG || !isMathTag(child.tag)) return `writes <${child.tag}> in a formula`;
    const nested = mathProblem(child, urlPolicy);
    if (nested !== null) return nested;
  }
  return null;
}

/**
 * Whether a mark's content holds what a mark may not: a link, a picture, a badge, a formula or another mark, however
 * deep.
 */
function outOfMark(nodes: readonly Node[]): boolean {
  return nodes.some(
    (node) =>
      node.type === 'element' &&
      (node.tag === 'a' ||
        PICTURE_TAGS.has(node.tag) ||
        node.tag === BADGE_TAG ||
        node.tag === INK_TAG ||
        node.tag === MATH_TAG ||
        outOfMark(node.children)),
  );
}

export interface LeakFinding {
  readonly kind: 'value' | 'attribute' | 'child';
  /** What leaks: `@answer`, `astl-alt`, `astl-option@correct`. */
  readonly what: string;
  /** The leaked value, for value leaks. */
  readonly value?: string;
}

/**
 * Private data of one component found in its view element: private attributes or children that are present, and
 * secret values (private strings and private child texts) that appear in the view's text or free-text attributes.
 * A value the author also wrote in the element's public content is not a leak.
 */
export function findLeaks(
  source: ElementNode,
  view: ElementNode,
  manifest: ComponentManifest,
): LeakFinding[] {
  const findings: LeakFinding[] = [];
  for (const spec of allAttributes(manifest)) {
    if (spec.visibility === 'private' && Object.hasOwn(view.attrs, spec.name)) {
      findings.push({ kind: 'attribute', what: `@${spec.name}` });
    }
  }
  for (const el of descendants(view)) {
    const spec = manifest.children.find((c) => c.tag === el.tag);
    if (spec === undefined) continue;
    if (spec.visibility === 'private') findings.push({ kind: 'child', what: el.tag });
    for (const attr of spec.attributes) {
      if (attr.visibility === 'private' && Object.hasOwn(el.attrs, attr.name)) {
        findings.push({ kind: 'attribute', what: `${el.tag}@${attr.name}` });
      }
    }
  }
  const viewText = wordsOf([view]);
  const viewValues = freeTextValues(view, manifest);
  const publicText = wordsOf(publicContent(source, manifest));
  const publicValues = freeTextValues(source, manifest, true);
  for (const { what, value } of secretValues(source, manifest)) {
    // One character (a digit in a box, a letter) matches a short value or a word by chance: a gap of one box answered
    // 1 writes boxes="1". It gives little away, so only longer secrets are looked for.
    if ([...value].length < 2) continue;
    const inValues = viewValues.includes(value) && !publicValues.includes(value);
    const inText = containsToken(viewText, value) && !containsToken(publicText, value);
    if (inValues || inText) findings.push({ kind: 'value', what, value });
  }
  return findings;
}

const isChild = (node: Node, manifest: ComponentManifest, visibility: 'public' | 'private'): boolean =>
  node.type === 'element' && manifest.children.some((c) => c.tag === node.tag && c.visibility === visibility);

/** What the author wrote for students: the public children, or a rich block's content without private children. */
function publicContent(source: ElementNode, manifest: ComponentManifest): Node[] {
  if (manifest.content !== 'flow') return source.children.filter((c) => isChild(c, manifest, 'public'));
  const strip = (nodes: readonly Node[]): Node[] =>
    nodes.flatMap((n): Node[] =>
      n.type === 'text'
        ? [n]
        : isChild(n, manifest, 'private')
          ? []
          : [{ ...n, children: strip(n.children) }],
    );
  return strip(source.children);
}

/** Element descendants, without recursion. */
export function descendants(el: ElementNode): ElementNode[] {
  const out: ElementNode[] = [];
  const stack: Node[] = [...el.children].reverse();
  for (let node = stack.pop(); node !== undefined; node = stack.pop()) {
    if (node.type !== 'element') continue;
    out.push(node);
    for (let i = node.children.length - 1; i >= 0; i--) stack.push(node.children[i] as Node);
  }
  return out;
}

/**
 * All text of the nodes, one space between text nodes, so tokens never join across elements. A picture's `alt` is text
 * too (screen readers read it out), and so are the addresses of pictures and links, as written and decoded: a picture
 * loads by itself, so a value in its address reaches whoever serves it.
 */
export function wordsOf(nodes: readonly Node[]): string {
  const parts: string[] = [];
  const stack: Node[] = [...nodes].reverse();
  for (let node = stack.pop(); node !== undefined; node = stack.pop()) {
    if (node.type === 'text') parts.push(node.value);
    else {
      if (PICTURE_TAGS.has(node.tag) && Object.hasOwn(node.attrs, 'alt')) parts.push(node.attrs.alt ?? '');
      const url = URL_ATTRIBUTES[node.tag];
      if (url !== undefined && Object.hasOwn(node.attrs, url))
        parts.push(...addressWords(node.attrs[url] ?? ''));
      for (let i = node.children.length - 1; i >= 0; i--) stack.push(node.children[i] as Node);
    }
  }
  return parts.join(' ');
}

/** An address as written and with its escapes decoded (`%63at` and `+` for a space), where it decodes. */
function addressWords(url: string): string[] {
  try {
    const decoded = decodeURIComponent(url.replace(/\+/g, ' '));
    return decoded === url ? [url] : [url, decoded];
  } catch {
    return [url];
  }
}

/** Values of free-text attributes (`string`, `url`) of an element and its declared children. */
function freeTextValues(el: ElementNode, manifest: ComponentManifest, publicOnly = false): string[] {
  const keep = (spec: AttributeSpec | undefined) =>
    spec !== undefined &&
    (spec.type === 'string' || spec.type === 'url') &&
    (publicOnly ? spec.visibility === 'public' : spec.visibility !== 'private');
  const out: string[] = [];
  const specs = allAttributes(manifest);
  for (const [name, value] of Object.entries(el.attrs)) if (keep(find(specs, name))) out.push(value);
  for (const child of descendants(el)) {
    const spec = manifest.children.find((c) => c.tag === child.tag);
    if (spec === undefined || (publicOnly && spec.visibility !== 'public')) continue;
    for (const [name, value] of Object.entries(child.attrs))
      if (keep(find(spec.attributes, name))) out.push(value);
  }
  return out;
}

/**
 * Secrets of a source element: its type's private string attributes (answers) and private child texts
 * (alternatives). Common settings (`scoring`, `points`) and private numbers, enums and booleans are not secrets,
 * and short values such as `2` would match by chance.
 */
function secretValues(el: ElementNode, manifest: ComponentManifest): { what: string; value: string }[] {
  const out: { what: string; value: string }[] = [];
  const add = (what: string, value: string | undefined): void => {
    const v = value?.trim() ?? '';
    if (v !== '') out.push({ what, value: v });
  };
  const secret = (spec: AttributeSpec) => spec.visibility === 'private' && spec.type === 'string';
  for (const spec of manifest.attributes) {
    if (secret(spec) && Object.hasOwn(el.attrs, spec.name)) add(`@${spec.name}`, el.attrs[spec.name]);
  }
  // Anywhere inside: a rich block's children sit in its text.
  for (const child of descendants(el)) {
    const spec = manifest.children.find((c) => c.tag === child.tag);
    if (spec === undefined) continue;
    if (spec.visibility === 'private') add(child.tag, wordsOf(child.children));
    for (const attr of spec.attributes) {
      if (secret(attr) && Object.hasOwn(child.attrs, attr.name)) {
        add(`${child.tag}@${attr.name}`, child.attrs[attr.name]);
      }
    }
  }
  return out;
}

const WORD = /^[\p{L}\p{N}]$/u;

function isWordAt(text: string, index: number, before: boolean): boolean {
  if (index < 0 || index >= text.length) return false;
  let at = index;
  // Step back to the start of a surrogate pair that ends at `index`.
  const unit = text.charCodeAt(at);
  if (before && unit >= 0xdc00 && unit <= 0xdfff && at > 0) {
    const high = text.charCodeAt(at - 1);
    if (high >= 0xd800 && high <= 0xdbff) at--;
  }
  return WORD.test(String.fromCodePoint(text.codePointAt(at) ?? 0));
}

/**
 * Whether `needle` occurs in `haystack` as a whole token (not inside a longer word or number). Knuth-Morris-Pratt,
 * so the time stays linear for any input; a regular expression would be quadratic on repetitive text.
 */
export function containsToken(haystack: string, needle: string): boolean {
  const m = needle.length;
  if (m === 0 || m > haystack.length) return false;
  const fail = new Int32Array(m);
  for (let i = 1, k = 0; i < m; i++) {
    while (k > 0 && needle[i] !== needle[k]) k = fail[k - 1] ?? 0;
    if (needle[i] === needle[k]) k++;
    fail[i] = k;
  }
  for (let i = 0, k = 0; i < haystack.length; i++) {
    while (k > 0 && haystack[i] !== needle[k]) k = fail[k - 1] ?? 0;
    if (haystack[i] === needle[k]) k++;
    if (k === m) {
      const start = i - m + 1;
      if (!isWordAt(haystack, start - 1, true) && !isWordAt(haystack, i + 1, false)) return true;
      k = fail[k - 1] ?? 0;
    }
  }
  return false;
}
