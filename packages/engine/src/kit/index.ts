/**
 * Helpers for component definitions. Elements reaching a definition are already sanitised and validated against
 * the manifest, so the readers below only parse; they never report.
 */
import {
  allAttributes,
  type ChildSpec,
  CONTENT_ATTRIBUTES,
  type CompileContext,
  type ComponentManifest,
  childElements,
  type ElementNode,
  element,
  type Node,
  PICTURE_TAGS,
  textContent,
} from '@astl/core';
import { parseDecimalValue, parseIntegerValue } from './attributes.js';

/** The attribute value, or null when absent. */
export function stringAttr(el: ElementNode, name: string): string | null {
  return Object.hasOwn(el.attrs, name) ? (el.attrs[name] ?? null) : null;
}

/**
 * A `url` attribute, or null when absent or blank. The sanitiser has already passed it through the engine's URL
 * policy, so a blocked URL never reaches a definition.
 */
export function urlAttr(el: ElementNode, name: string): string | null {
  const value = stringAttr(el, name);
  return value === null || value.trim() === '' ? null : value;
}

/** HTML boolean attribute: present = true. */
export function boolAttr(el: ElementNode, name: string): boolean {
  return Object.hasOwn(el.attrs, name);
}

/** A decimal number (dot separator), or null when absent or not a number. */
export function numberAttr(el: ElementNode, name: string): number | null {
  const value = stringAttr(el, name);
  return value === null ? null : parseDecimalValue(value);
}

/** An integer, or null when absent or not an integer. */
export function intAttr(el: ElementNode, name: string): number | null {
  const value = stringAttr(el, name);
  return value === null ? null : parseIntegerValue(value);
}

/** One of `values`, else `fallback` (absent or unknown value). */
export function enumAttr<T extends string>(
  el: ElementNode,
  name: string,
  values: readonly T[],
  fallback: T,
): T {
  const value = stringAttr(el, name);
  return value !== null && (values as readonly string[]).includes(value) ? (value as T) : fallback;
}

/** Element children with the given tag, in order. */
export function children(el: ElementNode, tag: string): ElementNode[] {
  return childElements(el, tag);
}

/** Elements with the given tag anywhere inside `el`, in document order: the inline children of a rich block. */
export function descendants(el: ElementNode, tag: string): ElementNode[] {
  return el.children.flatMap((n) =>
    n.type !== 'element' ? [] : n.tag === tag ? [n, ...descendants(n, tag)] : descendants(n, tag),
  );
}

/** Text of an element and its descendants, as written. */
export function text(el: ElementNode): string {
  return textContent(el);
}

/**
 * What an element says to a student: its text with each picture's `alt` in its place (screen readers read it out),
 * whitespace runs collapsed, trimmed. Empty when there is no text and every picture is decorative (`alt=""`), so
 * definitions can tell an option or a card that shows only a picture from an empty one.
 */
export function label(el: ElementNode): string {
  const parts: string[] = [];
  const visit = (node: Node): void => {
    if (node.type === 'text') parts.push(node.value);
    else if (PICTURE_TAGS.has(node.tag)) parts.push(` ${node.attrs.alt ?? ''} `);
    else for (const child of node.children) visit(child);
  };
  visit(el);
  return parts.join('').replace(/\s+/gu, ' ').trim();
}

/** Whether the element shows a picture (an `img` or a drawn figure anywhere inside it). */
export function hasPicture(el: ElementNode): boolean {
  return el.children.some((n) => n.type === 'element' && (PICTURE_TAGS.has(n.tag) || hasPicture(n)));
}

/**
 * The generic public view of an element: `id` (opaque) and `v` (manifest version) first, then the public attributes
 * as written plus `lang` and `dir`; private attributes and private children are dropped; public children keep their
 * public attributes (local `id`-typed values become opaque ids) and their sanitised content. A rich block
 * (`content: 'flow'`) keeps its content, with the same rules for the children in it. Definitions add derived
 * attributes or reorder children on top of it.
 */
export function publicView(el: ElementNode, manifest: ComponentManifest, ctx: CompileContext): ElementNode {
  const specs = allAttributes(manifest);
  const attrs: Record<string, string> = { id: ctx.opaque(), v: String(manifest.version) };
  for (const [name, value] of Object.entries(el.attrs)) {
    if (name === 'id' || name === 'v') continue;
    if (CONTENT_ATTRIBUTES.has(name)) {
      attrs[name] = value;
      continue;
    }
    const spec = specs.find((s) => s.name === name);
    if (spec?.visibility === 'public') attrs[name] = spec.type === 'id' ? ctx.opaque(value) : value;
  }
  const flow = manifest.content === 'flow';
  const content = (nodes: readonly Node[]): Node[] =>
    nodes.flatMap((child): Node[] => {
      if (child.type !== 'element') return flow ? [child] : [];
      const spec = manifest.children.find((c) => c.tag === child.tag);
      if (spec !== undefined) return spec.visibility === 'public' ? [publicChild(child, spec, ctx)] : [];
      return flow ? [element(child.tag, child.attrs, content(child.children))] : [];
    });
  return element(manifest.tag, attrs, content(el.children));
}

function publicChild(child: ElementNode, spec: ChildSpec, ctx: CompileContext): ElementNode {
  const attrs: Record<string, string> = {};
  for (const [name, value] of Object.entries(child.attrs)) {
    if (CONTENT_ATTRIBUTES.has(name)) {
      attrs[name] = value;
      continue;
    }
    const attr = spec.attributes.find((a) => a.name === name);
    if (attr?.visibility === 'public') attrs[name] = attr.type === 'id' ? ctx.opaque(value) : value;
  }
  return element(child.tag, attrs, child.children);
}
