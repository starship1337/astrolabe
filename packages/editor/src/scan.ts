/**
 * A small, tolerant HTML tokenizer for text-based editing. It only locates tags (with exact source offsets), so edits
 * can splice the source and leave everything else byte-identical. Reading values the way a browser would (entities,
 * tree construction) is the engine's `parseHtml`.
 */
import {
  BOX_LABEL_TAG,
  BOX_TAG,
  BOX_TITLE_TAG,
  BUBBLE_TAG,
  CHART_TAG,
  COLUMN_TAG,
  COLUMNS_TAG,
  DIAGRAM_NODE_TAG,
  DIAGRAM_TAG,
  DRAWN_FIGURE_TAG,
  HELP_TAGS,
  INSTRUCTION_TAG,
  MATERIALS_TAG,
  MUSIC_TAG,
  NOTE_TAG,
  PAGE_TAG,
  REFERENCE_TAG,
  RUBRIC_TAGS,
  SCORE_BANDS_TAGS,
  STEP_TAG,
  STEP_TITLE_TAG,
  STEPS_TAG,
  STYLE_TAG,
  SUBTASK_TAG,
  TASK_LABEL_TAG,
  TASK_TAG,
} from '@astl/core';
import { parseHtml } from '@astl/engine';

export interface AttributeToken {
  /** Lowercase name. */
  readonly name: string;
  /** Value as written (entities not decoded); null for a bare attribute. */
  readonly raw: string | null;
  /** Offset of the name. */
  readonly start: number;
  /** Offset after the value (after the closing quote), or after the name of a bare attribute. */
  readonly end: number;
}

export interface TagToken {
  readonly type: 'start' | 'end';
  /** Lowercase name. */
  readonly name: string;
  /** Offset of `<`. */
  readonly start: number;
  /** Offset after `>`, or the end of the source for an unterminated tag. */
  readonly end: number;
  readonly attributes: readonly AttributeToken[];
  /** Written as `<name ... />`. */
  readonly selfClosing: boolean;
}

/** An element located in the source. `end` is after its end tag, or where it was implicitly closed. */
export interface ElementRange {
  readonly name: string;
  readonly start: number;
  readonly end: number;
  readonly startTag: TagToken;
  readonly endTag: TagToken | null;
  readonly children: readonly ElementRange[];
}

/** A page or a component found by `scanElements`. Offsets index into the scanned string. */
export interface ScannedElement {
  readonly tag: string;
  /** The `id` attribute (entities decoded), or null when absent. */
  readonly id: string | null;
  readonly start: number;
  readonly end: number;
}

/** Elements whose content the HTML parser reads as raw text: tags inside them are not tags. */
const RAW_TEXT: ReadonlySet<string> = new Set([
  'script',
  'style',
  'textarea',
  'title',
  'xmp',
  'iframe',
  'noembed',
  'noframes',
  'noscript',
]);

const VOID: ReadonlySet<string> = new Set([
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

const DOC_TAG = 'astl-doc';

function isSpace(code: number): boolean {
  return code === 32 || code === 9 || code === 10 || code === 12 || code === 13;
}

function isAsciiLetter(code: number): boolean {
  return (code >= 65 && code <= 90) || (code >= 97 && code <= 122);
}

/** Offset after a comment that starts at `at` (`<!--`). */
function commentEnd(source: string, at: number): number {
  if (source.startsWith('<!-->', at)) return at + 5;
  if (source.startsWith('<!--->', at)) return at + 6;
  const ends = [source.indexOf('-->', at + 4), source.indexOf('--!>', at + 4)].filter((i) => i >= 0);
  if (ends.length === 0) return source.length;
  const end = Math.min(...ends);
  return end + (source.startsWith('-->', end) ? 3 : 4);
}

/** Offset after the next `>` (bogus comments, doctypes), or the end. */
function afterNextGt(source: string, from: number): number {
  const gt = source.indexOf('>', from);
  return gt < 0 ? source.length : gt + 1;
}

/** Offset of the end tag that closes a raw text element, or the end of the source. */
function rawTextEnd(source: string, from: number, name: string): number {
  const re = new RegExp(`</${name}(?=[\\t\\n\\f\\r />])`, 'gi');
  re.lastIndex = from;
  return re.exec(source)?.index ?? source.length;
}

function readTag(source: string, start: number, type: 'start' | 'end'): TagToken {
  const n = source.length;
  let i = start + (type === 'end' ? 2 : 1);
  const nameStart = i;
  while (i < n) {
    const c = source.charCodeAt(i);
    if (isSpace(c) || c === 47 /* / */ || c === 62 /* > */) break;
    i++;
  }
  const name = source.slice(nameStart, i).toLowerCase();
  const attributes: AttributeToken[] = [];
  const done = (end: number, selfClosing: boolean): TagToken => ({
    type,
    name,
    start,
    end,
    attributes,
    selfClosing,
  });
  while (i < n) {
    const c = source.charCodeAt(i);
    if (isSpace(c)) {
      i++;
      continue;
    }
    if (c === 62) return done(i + 1, false);
    if (c === 47) {
      if (source.charCodeAt(i + 1) === 62) return done(i + 2, true);
      i++;
      continue;
    }
    // Attribute name: up to space, `/`, `>` or `=` (a leading `=` belongs to the name, as in the HTML tokenizer).
    const attrStart = i;
    i++;
    while (i < n) {
      const d = source.charCodeAt(i);
      if (isSpace(d) || d === 47 || d === 62 || d === 61 /* = */) break;
      i++;
    }
    const attrName = source.slice(attrStart, i).toLowerCase();
    let j = i;
    while (j < n && isSpace(source.charCodeAt(j))) j++;
    if (source.charCodeAt(j) !== 61) {
      attributes.push({ name: attrName, raw: null, start: attrStart, end: i });
      continue;
    }
    j++;
    while (j < n && isSpace(source.charCodeAt(j))) j++;
    const quote = source[j];
    if (quote === '"' || quote === "'") {
      const close = source.indexOf(quote, j + 1);
      const end = close < 0 ? n : close + 1;
      attributes.push({
        name: attrName,
        raw: source.slice(j + 1, close < 0 ? n : close),
        start: attrStart,
        end,
      });
      i = end;
    } else {
      let k = j;
      while (k < n && !isSpace(source.charCodeAt(k)) && source.charCodeAt(k) !== 62) k++;
      attributes.push({ name: attrName, raw: source.slice(j, k), start: attrStart, end: k });
      i = k;
    }
  }
  return done(n, false);
}

/**
 * Start and end tags in source order. Comments, doctypes and bogus comments are skipped, and so is the content of raw
 * text elements (`script`, `style`, `textarea`, ...). A `<` that does not start a tag is text.
 */
export function tokenize(source: string): TagToken[] {
  const out: TagToken[] = [];
  const n = source.length;
  let i = 0;
  while (i < n) {
    const lt = source.indexOf('<', i);
    if (lt < 0) break;
    i = lt;
    const next = source.charCodeAt(i + 1);
    if (source.startsWith('<!--', i)) {
      i = commentEnd(source, i);
    } else if (next === 33 /* ! */ || next === 63 /* ? */) {
      i = afterNextGt(source, i + 2);
    } else if (next === 47 /* / */) {
      const c = source.charCodeAt(i + 2);
      if (isAsciiLetter(c)) {
        const tag = readTag(source, i, 'end');
        out.push(tag);
        i = tag.end;
      } else {
        i = c === 62 ? i + 3 : afterNextGt(source, i + 2);
      }
    } else if (isAsciiLetter(next)) {
      const tag = readTag(source, i, 'start');
      out.push(tag);
      i = tag.end;
      if (RAW_TEXT.has(tag.name)) i = rawTextEnd(source, i, tag.name);
      else if (tag.name === 'plaintext') i = n;
    } else {
      i++;
    }
  }
  return out;
}

interface OpenElement {
  readonly name: string;
  readonly start: number;
  readonly startTag: TagToken;
  readonly children: ElementRange[];
}

function isCustom(name: string): boolean {
  return name.includes('-');
}

/**
 * The element tree of `source` with offsets. Tolerant: an end tag closes the nearest open element of its name (and
 * everything opened inside it); stray end tags are ignored; elements still open at the end close there. Custom
 * elements written `<x-y ... />` count as closed (the author's intent; HTML would leave them open).
 */
export function elementTree(source: string): ElementRange[] {
  const roots: ElementRange[] = [];
  const stack: OpenElement[] = [];
  const add = (range: ElementRange) => (stack[stack.length - 1]?.children ?? roots).push(range);
  const close = (open: OpenElement, end: number, endTag: TagToken | null) =>
    add({
      name: open.name,
      start: open.start,
      end,
      startTag: open.startTag,
      endTag,
      children: open.children,
    });
  for (const tag of tokenize(source)) {
    if (tag.type === 'start') {
      if (VOID.has(tag.name) || (tag.selfClosing && isCustom(tag.name))) {
        add({ name: tag.name, start: tag.start, end: tag.end, startTag: tag, endTag: null, children: [] });
      } else {
        stack.push({ name: tag.name, start: tag.start, startTag: tag, children: [] });
      }
      continue;
    }
    let index = stack.length - 1;
    while (index >= 0 && stack[index]?.name !== tag.name) index--;
    if (index < 0) continue;
    while (stack.length - 1 > index) close(stack.pop() as OpenElement, tag.start, null);
    close(stack.pop() as OpenElement, tag.end, tag);
  }
  while (stack.length > 0) close(stack.pop() as OpenElement, source.length, null);
  return roots;
}

/** Decodes entities in an attribute value, exactly as the HTML parser does. */
export function decodeAttribute(raw: string): string {
  if (!raw.includes('&')) return raw;
  const [node] = parseHtml(`<b title="${raw.replaceAll('"', '&quot;')}"></b>`);
  return node?.type === 'element' ? (node.attrs.title ?? raw) : raw;
}

/** Decoded value of the first attribute called `name`; '' for a bare attribute, null when absent. */
export function attributeValue(tag: TagToken, name: string): string | null {
  const attribute = tag.attributes.find((a) => a.name === name);
  if (attribute === undefined) return null;
  return attribute.raw === null ? '' : decodeAttribute(attribute.raw);
}

export interface ScannedElementRange extends ScannedElement {
  readonly range: ElementRange;
}

/**
 * Pages, reference sheets and components with their ranges (internal form of `scanElements`), and the figures an author
 * drew and the music they wrote, which are in the text of a component too.
 */
export function scanRanges(source: string): ScannedElementRange[] {
  const out: ScannedElementRange[] = [];
  const add = (range: ElementRange) => {
    const { name, start, end } = range;
    out.push({ tag: name, id: attributeValue(range.startTag, 'id'), start, end, range });
  };
  const figures = (ranges: readonly ElementRange[]) => {
    for (const range of ranges) {
      if (range.name === DRAWN_FIGURE_TAG || range.name === MUSIC_TAG) add(range);
      else figures(range.children);
    }
  };
  const walk = (ranges: readonly ElementRange[]) => {
    for (const range of ranges) {
      const { name } = range;
      // Neither a named style nor a layout nor a frame nor a diagram nor a chart nor steps nor a speech bubble nor a
      // margin note are a component; what a layout, a frame, a diagram's box, a chart's table, a step, a bubble or a
      // note holds is on its page, and so is what follows a self-closed named style, which HTML reads as its content.
      // Nor is a task's head or one of its sub-tasks: what they hold is in the task.
      // Nor is help for students on a page, or advice by score, or a rubric outside a question: what they hold (a
      // component, wrongly) is on the page too.
      if (
        name === STYLE_TAG ||
        name === COLUMNS_TAG ||
        name === COLUMN_TAG ||
        name === BOX_TAG ||
        name === BOX_TITLE_TAG ||
        name === BOX_LABEL_TAG ||
        name === DIAGRAM_TAG ||
        name === DIAGRAM_NODE_TAG ||
        name === CHART_TAG ||
        name === INSTRUCTION_TAG ||
        name === TASK_LABEL_TAG ||
        name === SUBTASK_TAG ||
        name === STEPS_TAG ||
        name === MATERIALS_TAG ||
        name === STEP_TAG ||
        name === STEP_TITLE_TAG ||
        name === BUBBLE_TAG ||
        name === NOTE_TAG ||
        HELP_TAGS.has(name) ||
        SCORE_BANDS_TAGS.has(name) ||
        RUBRIC_TAGS.has(name)
      ) {
        walk(range.children);
        continue;
      }
      if (name === PAGE_TAG || (isCustom(name) && name !== DOC_TAG)) {
        add(range);
        // Components do not nest: custom elements inside one are its children (options, alternatives), but for figures
        // and music.
        // A page, a reference sheet and a task hold components.
        if (name !== PAGE_TAG && name !== REFERENCE_TAG && name !== TASK_TAG) {
          figures(range.children);
          continue;
        }
      }
      walk(range.children);
    }
  };
  walk(elementTree(source));
  return out;
}

/**
 * Pages (`astl-page`), reference sheets (`astl-reference`), tasks (`astl-task`) and components in document order, with
 * offsets into `source`, for text-based adapters. A component is any custom element outside another component (so a
 * misspelt tag is found too), but for the tags of the format: a layout, a frame, a diagram and its boxes, a task's head
 * and sub-tasks, steps, a speech bubble, a margin note and what is in them are looked through, named styles are skipped;
 * custom elements inside a component are its children, and inside a page, a sheet or a task what they hold. A figure
 * (`astl-figure`) and music (`astl-music`) are found wherever they stand, in the text of a component too. Tolerant of
 * messy input: comments, quoted `>` in attributes, any case, unclosed or self-closed elements.
 */
export function scanElements(source: string): ScannedElement[] {
  return scanRanges(source).map(({ tag, id, start, end }) => ({ tag, id, start, end }));
}

/** Every `id` attribute value in the source (pages, reference sheets, components and local child ids). */
export function usedIds(source: string): Set<string> {
  const ids = new Set<string>();
  for (const tag of tokenize(source)) {
    if (tag.type !== 'start') continue;
    const id = attributeValue(tag, 'id');
    if (id !== null) ids.add(id);
  }
  return ids;
}

/** The first of `prefix-1`, `prefix-2`, ... that nothing has. */
export function freshId(prefix: string, used: ReadonlySet<string>): string {
  for (let n = 1; ; n++) {
    const id = `${prefix}-${n}`;
    if (!used.has(id)) return id;
  }
}

const NBSP = String.fromCodePoint(0xa0);
const TEXT_SPECIALS = new RegExp(`[&<>${NBSP}]`, 'g');
const ATTRIBUTE_SPECIALS = new RegExp(`[&"<>${NBSP}]`, 'g');
const HTML_SPECIALS = new RegExp(`[&<>"'${NBSP}]`, 'g');
const ENTITIES: Readonly<Record<string, string>> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
  [NBSP]: '&nbsp;',
};
const entity = (ch: string) => ENTITIES[ch] ?? ch;

export function escapeText(value: string): string {
  return value.replace(TEXT_SPECIALS, entity);
}

export function escapeAttribute(value: string): string {
  return value.replace(ATTRIBUTE_SPECIALS, entity);
}

/** Safe in text and in quoted attribute values. */
export function escapeHtml(value: string): string {
  return value.replace(HTML_SPECIALS, entity);
}

export interface Edit {
  readonly start: number;
  readonly end: number;
  readonly text: string;
}

/** Applies non-overlapping edits. */
export function applyEdits(source: string, edits: readonly Edit[]): string {
  let out = source;
  for (const edit of [...edits].sort((a, b) => b.start - a.start)) {
    out = out.slice(0, edit.start) + edit.text + out.slice(edit.end);
  }
  return out;
}

/** Start of the whitespace run that ends at `at` (or `at` itself). */
export function spaceBefore(source: string, at: number): number {
  let i = at;
  while (i > 0 && isSpace(source.charCodeAt(i - 1))) i--;
  return i;
}
