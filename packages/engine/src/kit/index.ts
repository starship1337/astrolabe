/**
 * Helpers for interaction definitions. Elements reaching a definition are already sanitised and validated against
 * the manifest, so the readers below only parse; they never report.
 */
import {
  allAttributes,
  type ChildSpec,
  CONTENT_ATTRIBUTES,
  type CompileContext,
  childElements,
  type ElementNode,
  element,
  type InteractionManifest,
  type Node,
  textContent,
} from '@astrolabe/core';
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

/** Text of an element and its descendants, as written. */
export function text(el: ElementNode): string {
  return textContent(el);
}

/**
 * The generic public view of an element: `id` (opaque) and `v` (manifest version) first, then the public attributes
 * as written plus `lang` and `dir`; private attributes and private children are dropped; public children keep their
 * public attributes (local `id`-typed values become opaque ids) and their sanitised content. Definitions add derived
 * attributes or reorder children on top of it.
 */
export function publicView(el: ElementNode, manifest: InteractionManifest, ctx: CompileContext): ElementNode {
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
  const kids: Node[] = [];
  for (const child of el.children) {
    if (child.type !== 'element') continue;
    const spec = manifest.children.find((c) => c.tag === child.tag);
    if (spec?.visibility === 'public') kids.push(publicChild(child, spec, ctx));
  }
  return element(manifest.tag, attrs, kids);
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
