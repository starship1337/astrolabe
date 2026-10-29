/**
 * Conformance helpers for fixture suites (pure, no file access): a leak probe for compiled views and a resolver from
 * fixture refs to opaque ids.
 */
import {
  type AttributeSpec,
  allAttributes,
  type ElementNode,
  type InteractionManifest,
  type Node,
  textContent,
} from '@astrolabe/core';
import { parseHtml } from './html.js';
import { createHmac, elementPath, idMessage, opaqueId, secretBytes } from './ids.js';

export interface Leak {
  /** Interaction tag. */
  readonly tag: string;
  /** Source id of the interaction, when known. */
  readonly element: string | null;
  /**
   * - `value`: a private attribute value or private child text appears in the interaction's view element;
   * - `attribute` / `child`: a private attribute or private child tag is present in the view;
   * - `structure`: source and view interactions do not line up.
   */
  readonly kind: 'value' | 'attribute' | 'child' | 'structure';
  readonly detail: string;
}

function interactionsOf(
  nodes: readonly Node[],
  tags: ReadonlySet<string>,
  out: ElementNode[] = [],
): ElementNode[] {
  for (const node of nodes) {
    if (node.type !== 'element') continue;
    if (tags.has(node.tag)) out.push(node);
    else interactionsOf(node.children, tags, out);
  }
  return out;
}

function descendants(el: ElementNode): ElementNode[] {
  const out: ElementNode[] = [];
  const walk = (nodes: readonly Node[]): void => {
    for (const node of nodes) {
      if (node.type !== 'element') continue;
      out.push(node);
      walk(node.children);
    }
  };
  walk(el.children);
  return out;
}

/**
 * Secret values of a source interaction: private string attributes (answers) and private child texts (alternatives).
 * Private numbers, enums and booleans are settings, not secrets, and short values like `2` would match by chance.
 */
function secretValues(el: ElementNode, manifest: InteractionManifest): { what: string; value: string }[] {
  const out: { what: string; value: string }[] = [];
  const add = (what: string, value: string | undefined): void => {
    const v = value?.trim() ?? '';
    if (v !== '') out.push({ what, value: v });
  };
  const secret = (spec: AttributeSpec) => spec.visibility === 'private' && spec.type === 'string';
  for (const spec of allAttributes(manifest)) {
    if (secret(spec) && Object.hasOwn(el.attrs, spec.name)) add(`@${spec.name}`, el.attrs[spec.name]);
  }
  for (const child of el.children) {
    if (child.type !== 'element') continue;
    const spec = manifest.children.find((c) => c.tag === child.tag);
    if (spec === undefined) continue;
    if (spec.visibility === 'private') add(child.tag, textContent(child));
    for (const attr of spec.attributes) {
      if (secret(attr) && Object.hasOwn(child.attrs, attr.name))
        add(`${child.tag}@${attr.name}`, child.attrs[attr.name]);
    }
  }
  return out;
}

/** Values of public attributes in a view element and its declared children, except ids and `v`. */
function publicValues(view: ElementNode, manifest: InteractionManifest): string[] {
  const isPublic = (specs: readonly AttributeSpec[], name: string) =>
    specs.some((s) => s.name === name && s.visibility === 'public' && s.type !== 'id' && name !== 'v');
  const out = Object.entries(view.attrs)
    .filter(([name]) => isPublic(allAttributes(manifest), name))
    .map(([, value]) => value);
  for (const el of descendants(view)) {
    const spec = manifest.children.find((c) => c.tag === el.tag);
    if (spec === undefined) continue;
    for (const [name, value] of Object.entries(el.attrs))
      if (isPublic(spec.attributes, name)) out.push(value);
  }
  return out;
}

function containsToken(haystack: string, needle: string): boolean {
  const escaped = needle.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`(?<![\\p{L}\\p{N}])${escaped}(?![\\p{L}\\p{N}])`, 'u').test(haystack);
}

/**
 * Looks for answer data in a compiled view. Interactions are matched by document order. A leak is a secret value of a
 * source interaction (see `secretValues`) that equals a public attribute value or appears as a whole token in the
 * text of the matching view element, or a private attribute or private child tag present in the view. Derived
 * attributes are the definition's own output (e.g. a width taken from the answer length) and are not compared.
 */
export function leakProbe(source: string, view: string, manifests: readonly InteractionManifest[]): Leak[] {
  const byTag = new Map(manifests.map((m) => [m.tag, m]));
  const tags = new Set(byTag.keys());
  const sources = interactionsOf(parseHtml(source), tags);
  const views = interactionsOf(parseHtml(view), tags);
  const leaks: Leak[] = [];
  if (sources.length !== views.length) {
    const detail = `${sources.length} interactions in the source, ${views.length} in the view`;
    leaks.push({ tag: '', element: null, kind: 'structure', detail });
  }
  for (let i = 0; i < Math.min(sources.length, views.length); i++) {
    const src = sources[i] as ElementNode;
    const out = views[i] as ElementNode;
    const element = Object.hasOwn(src.attrs, 'id') ? (src.attrs.id ?? null) : null;
    const manifest = byTag.get(src.tag) as InteractionManifest;
    if (out.tag !== src.tag) {
      leaks.push({ tag: src.tag, element, kind: 'structure', detail: `view has <${out.tag}> here` });
      continue;
    }
    const values = publicValues(out, manifest);
    const viewText = textContent(out);
    for (const { what, value } of secretValues(src, manifest)) {
      if (values.includes(value) || containsToken(viewText, value)) {
        leaks.push({ tag: src.tag, element, kind: 'value', detail: `${what} "${value}"` });
      }
    }
    for (const spec of allAttributes(manifest)) {
      if (spec.visibility === 'private' && Object.hasOwn(out.attrs, spec.name)) {
        leaks.push({ tag: src.tag, element, kind: 'attribute', detail: `@${spec.name}` });
      }
    }
    for (const el of descendants(out)) {
      const spec = manifest.children.find((c) => c.tag === el.tag);
      if (spec === undefined) continue;
      if (spec.visibility === 'private') leaks.push({ tag: src.tag, element, kind: 'child', detail: el.tag });
      for (const attr of spec.attributes) {
        if (attr.visibility === 'private' && Object.hasOwn(el.attrs, attr.name)) {
          leaks.push({ tag: src.tag, element, kind: 'attribute', detail: `${el.tag}@${attr.name}` });
        }
      }
    }
  }
  return leaks;
}

/** Maps a fixture ref to the opaque id the compiler gives it. */
export type RefResolver = (ref: string) => Promise<string>;

/**
 * Resolves fixture refs for a secret and compile salt: `g1` (an element: its group or single slot), `q1/a` (a local
 * id: an option or its flag slot), `page:p1` (a page) and `page:#0` (the implicit page).
 */
export function refResolver(secret: string | Uint8Array, salt = ''): RefResolver {
  const hmac = createHmac(secretBytes(secret));
  return async (ref) => {
    const slash = ref.indexOf('/');
    const path = ref.startsWith('page:')
      ? ref
      : slash < 0
        ? elementPath(ref)
        : elementPath(ref.slice(0, slash), ref.slice(slash + 1));
    return opaqueId(await hmac(idMessage(salt, path)));
  };
}
