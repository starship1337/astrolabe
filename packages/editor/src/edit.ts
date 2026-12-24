/**
 * Minimal text edits on one element's source HTML: set or remove an attribute, replace repeated text children, toggle
 * a flag or set a value on a child. Everything the change does not touch stays byte-identical (formatting, quotes,
 * other children).
 */
import { INSTRUCTION_TAG, isElement, TASK_LABEL_TAG, TASK_TAG, textContent } from '@astl/core';
import { parseHtml } from '@astl/engine';
import {
  applyEdits,
  attributeValue,
  type Edit,
  type ElementRange,
  elementTree,
  escapeAttribute,
  escapeText,
  spaceBefore,
  type TagToken,
} from './scan.js';

/** What an inspector control changes. Indexes count children with the same tag, from 0. */
export type InspectorChange =
  | {
      readonly kind: 'attribute';
      readonly name: string;
      /** A string sets the value, `true` writes a bare boolean attribute, `false` or null removes it. */
      readonly value: string | boolean | null;
    }
  | { readonly kind: 'text-list'; readonly tag: string; readonly values: readonly string[] }
  | {
      readonly kind: 'child-flag';
      readonly tag: string;
      readonly attribute: string;
      readonly index: number;
      readonly value: boolean;
    }
  | {
      readonly kind: 'child-choice';
      readonly tag: string;
      readonly attribute: string;
      readonly index: number;
      /** The value to write; null removes the attribute. */
      readonly value: string | null;
    }
  | {
      /** Several attributes of one child (a zone's shape and coordinates): a string sets one, null removes it. */
      readonly kind: 'child-attributes';
      readonly tag: string;
      readonly index: number;
      readonly attributes: Readonly<Record<string, string | null>>;
    }
  /**
   * A new empty child with these attributes, after the last child of its tag; else at the end, or where the manifest
   * has it lead a rich block's content, after the children that lead it before (a colour, after the prompt).
   */
  | {
      readonly kind: 'child-add';
      readonly tag: string;
      readonly attributes: Readonly<Record<string, string>>;
    }
  /** Removes one child, its content included. */
  | { readonly kind: 'child-remove'; readonly tag: string; readonly index: number }
  /** The element's whole content as this plain text (a badge's). */
  | { readonly kind: 'text'; readonly value: string };

const NAME = /^[a-z][a-z0-9-]*$/;

function attributeEdits(source: string, tag: TagToken, name: string, value: string | boolean | null): Edit[] {
  if (!NAME.test(name)) throw new TypeError(`Invalid attribute name "${name}"`);
  const written = tag.attributes.filter((a) => a.name === name);
  const first = written[0];
  if (value === null || value === false) {
    return written.map((a) => ({ start: spaceBefore(source, a.start), end: a.end, text: '' }));
  }
  if (first !== undefined) {
    const current = attributeValue(tag, name) ?? '';
    const same = value === true ? current === '' || current.toLowerCase() === name : current === value;
    if (same) return [];
  }
  const text = value === true ? name : `${name}="${escapeAttribute(value)}"`;
  if (first !== undefined) return [{ start: first.start, end: first.end, text }];
  const last = tag.attributes[tag.attributes.length - 1];
  const at = last?.end ?? tag.start + 1 + tag.name.length;
  return [{ start: at, end: at, text: ` ${text}` }];
}

/** The children with `tag` in document order, wherever they are in the element (as the inspector lists them). */
function childrenOf(root: ElementRange, tag: string): ElementRange[] {
  return root.children.flatMap((c) => (c.name === tag ? [c] : childrenOf(c, tag)));
}

/** Text of an element as the HTML parser reads it. */
function textOf(source: string, range: ElementRange): string {
  const [node] = parseHtml(source.slice(range.start, range.end));
  return isElement(node) ? textContent(node) : '';
}

/** Where content ends: before the end tag, or where the element was implicitly closed. */
function contentEnd(range: ElementRange): number {
  return range.endTag?.start ?? range.end;
}

/** The content of an element as written. */
export function contentOf(source: string, range: ElementRange): string {
  return source.slice(range.startTag.end, contentEnd(range));
}

/** Replaces the content of an element, turning `<x-y/>` into `<x-y>...</x-y>`. */
function contentEdit(source: string, range: ElementRange, html: string): Edit {
  const tag = range.startTag;
  if (tag.selfClosing && range.endTag === null) {
    const open = source.slice(tag.start, spaceBefore(source, tag.end - 2));
    return { start: range.start, end: range.end, text: `${open}>${html}</${range.name}>` };
  }
  return { start: tag.end, end: contentEnd(range), text: html };
}

/** Appends HTML at the end of an element's content. */
function appendEdit(source: string, range: ElementRange, html: string): Edit {
  const tag = range.startTag;
  if (tag.selfClosing && range.endTag === null) return contentEdit(source, range, html);
  if (range.endTag === null) return { start: range.end, end: range.end, text: `${html}</${range.name}>` };
  return { start: range.endTag.start, end: range.endTag.start, text: html };
}

/** Whitespace written between children, reused for new ones. */
function separator(source: string, root: ElementRange, children: readonly ElementRange[]): string {
  const [a, b] = children;
  if (a === undefined) return '';
  const gap =
    b === undefined
      ? source.slice(Math.max(root.startTag.end, spaceBefore(source, a.start)), a.start)
      : source.slice(a.end, b.start);
  return /^\s*$/.test(gap) ? gap : '';
}

/**
 * Replaces the children of the first element in `html` that have one of `tags` with others, after its other children.
 * `added` gets the whitespace that goes before each: the line break and indent of those, when they are on lines of
 * their own.
 */
export function replaceChildren(
  html: string,
  tags: ReadonlySet<string>,
  added: (separator: string) => readonly string[],
): string {
  const replaced = elementTree(html)[0]?.children.filter((child) => tags.has(child.name)) ?? [];
  // Out first, then in: an insertion where a removal starts would shift it.
  const cleared = applyEdits(
    html,
    replaced.map((child) => ({ start: spaceBefore(html, child.start), end: child.end, text: '' })),
  );
  const root = elementTree(cleared)[0];
  if (root === undefined) return html;
  const last = root.children.at(-1);
  const sep = last === undefined ? '' : separator(cleared, root, [last]);
  const text = added(sep)
    .map((one) => sep + one)
    .join('');
  if (text === '') return cleared;
  return applyEdits(cleared, [
    last === undefined ? appendEdit(cleared, root, text) : { start: last.end, end: last.end, text },
  ]);
}

function textListEdits(source: string, root: ElementRange, tag: string, values: readonly string[]): Edit[] {
  const children = childrenOf(root, tag);
  const edits: Edit[] = [];
  children.forEach((child, i) => {
    const value = values[i];
    if (value === undefined) {
      edits.push({ start: spaceBefore(source, child.start), end: child.end, text: '' });
    } else if (textOf(source, child) !== value) {
      edits.push(contentEdit(source, child, escapeText(value)));
    }
  });
  if (values.length > children.length) {
    const sep = separator(source, root, children);
    const added = values.slice(children.length).map((v) => `<${tag}>${escapeText(v)}</${tag}>`);
    const last = children[children.length - 1] ?? leadOf(root, tag);
    if (last === undefined) edits.push(appendEdit(source, root, added.join(sep)));
    else if (last === null) {
      // First in the element: a task's first tags lead it.
      edits.push({ start: root.startTag.end, end: root.startTag.end, text: added.join(sep) });
    } else edits.push({ start: last.end, end: last.end, text: added.map((a) => sep + a).join('') });
  }
  return edits;
}

/**
 * Where the first children with `tag` go in `root` when it has none: a task's tags right after its instruction (null:
 * first, without one); elsewhere undefined, at the end.
 */
function leadOf(root: ElementRange, tag: string): ElementRange | null | undefined {
  if (root.name !== TASK_TAG || tag !== TASK_LABEL_TAG) return undefined;
  return root.children.find((child) => child.name === INSTRUCTION_TAG) ?? null;
}

/**
 * Applies one inspector change to the source HTML of one element (the first element in `html`). `lead` names the
 * children that come before the rich content of an element with that tag, in order (`place: 'lead'`).
 */
export function updateElement(
  html: string,
  change: InspectorChange,
  lead: (tag: string) => readonly string[] = () => [],
): string {
  const root = elementTree(html)[0];
  if (root === undefined) return html;
  switch (change.kind) {
    case 'attribute':
      return applyEdits(html, attributeEdits(html, root.startTag, change.name, change.value));
    case 'child-flag':
    case 'child-choice': {
      const child = childrenOf(root, change.tag)[change.index];
      if (child === undefined) return html;
      return applyEdits(html, attributeEdits(html, child.startTag, change.attribute, change.value));
    }
    case 'text-list':
      return applyEdits(html, textListEdits(html, root, change.tag, change.values));
    case 'text':
      return applyEdits(html, [contentEdit(html, root, escapeText(change.value))]);
    case 'child-attributes': {
      let out = html;
      for (const [attribute, value] of Object.entries(change.attributes)) {
        out = updateElement(out, {
          kind: 'child-choice',
          tag: change.tag,
          attribute,
          index: change.index,
          value,
        });
      }
      return out;
    }
    case 'child-add': {
      if (!NAME.test(change.tag)) throw new TypeError(`Invalid tag name "${change.tag}"`);
      const attributes = Object.entries(change.attributes).map(([name, value]) => {
        if (!NAME.test(name)) throw new TypeError(`Invalid attribute name "${name}"`);
        return ` ${name}="${escapeAttribute(value)}"`;
      });
      const added = `<${change.tag}${attributes.join('')}></${change.tag}>`;
      const children = childrenOf(root, change.tag);
      const leads = lead(root.name);
      const place = leads.indexOf(change.tag);
      const before =
        place < 0 ? root.children : root.children.filter((c) => leads.slice(0, place).includes(c.name));
      // After the last child of the tag, else after those it follows: on its own line when the children are.
      const last = children.at(-1) ?? before.at(-1);
      const sep = separator(html, root, children.length > 0 ? children : root.children);
      if (last !== undefined)
        return applyEdits(html, [{ start: last.end, end: last.end, text: sep + added }]);
      if (root.children.length === 0) return applyEdits(html, [appendEdit(html, root, added)]);
      return applyEdits(html, [{ start: root.startTag.end, end: root.startTag.end, text: sep + added }]);
    }
    case 'child-remove': {
      const child = childrenOf(root, change.tag)[change.index];
      if (child === undefined) return html;
      return applyEdits(html, [{ start: spaceBefore(html, child.start), end: child.end, text: '' }]);
    }
  }
}
