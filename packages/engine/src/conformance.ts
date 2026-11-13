/**
 * Conformance helpers for fixture suites (pure, no file access): a leak probe for compiled views and a resolver from
 * fixture refs to opaque ids.
 */
import { type ComponentManifest, type ElementNode, HELP_TAGS, type Node } from '@astl/core';
import { containsToken, descendants, findLeaks, wordsOf } from './guard.js';
import { parseHtml } from './html.js';
import { createHmac, elementPath, idMessage, opaqueId, secretBytes } from './ids.js';

export interface Leak {
  /** Component tag. */
  readonly tag: string;
  /** Source id of the component, when known. */
  readonly element: string | null;
  /**
   * - `value`: a private attribute value or private child text appears in the component's view element, or the text
   *   of a hint, an explanation or a feedback text appears in the view;
   * - `attribute` / `child`: a private attribute or private child tag is present in the view, or a help element;
   * - `structure`: source and view components do not line up.
   */
  readonly kind: 'value' | 'attribute' | 'child' | 'structure';
  readonly detail: string;
}

/** Component elements in document order, without recursion. */
function componentsOf(nodes: readonly Node[], tags: ReadonlySet<string>): ElementNode[] {
  const out: ElementNode[] = [];
  const stack: Node[] = [...nodes].reverse();
  for (let node = stack.pop(); node !== undefined; node = stack.pop()) {
    if (node.type !== 'element') continue;
    if (tags.has(node.tag)) out.push(node);
    else for (let i = node.children.length - 1; i >= 0; i--) stack.push(node.children[i] as Node);
  }
  return out;
}

/** The nodes without help elements (and their content), recursively. */
function withoutHelp(nodes: readonly Node[]): Node[] {
  return nodes.flatMap((n): Node[] =>
    n.type === 'text' ? [n] : HELP_TAGS.has(n.tag) ? [] : [{ ...n, children: withoutHelp(n.children) }],
  );
}

/**
 * Help is key data wherever it is (in an interaction or on a page): a view holds no help element, and none of their
 * texts unless the author also wrote that text outside help.
 */
function helpLeaks(source: readonly Node[], view: readonly Node[]): Leak[] {
  const leaks: Leak[] = [];
  const all = (nodes: readonly Node[]) =>
    nodes.flatMap((n) => (n.type === 'element' ? [n, ...descendants(n)] : []));
  for (const el of all(view)) {
    if (HELP_TAGS.has(el.tag)) leaks.push({ tag: el.tag, element: null, kind: 'child', detail: el.tag });
  }
  const viewText = wordsOf(view);
  const outside = wordsOf(withoutHelp(source));
  for (const el of all(source)) {
    if (!HELP_TAGS.has(el.tag)) continue;
    const text = wordsOf(el.children).trim();
    if (text !== '' && containsToken(viewText, text) && !containsToken(outside, text)) {
      leaks.push({ tag: el.tag, element: null, kind: 'value', detail: `${el.tag} "${text}"` });
    }
  }
  return leaks;
}

/**
 * Looks for answer data in a compiled view, with the same rules the compiler enforces (see `findLeaks` in the view
 * guard): components are matched by document order; a leak is a private attribute or child present in the view, or
 * a secret value (private strings, private child texts) found in the view's text or free-text attributes that the
 * author did not also write in the element's public content. Help (hints, explanations, feedback texts) never
 * reaches a view: a help element there is a leak, and so is the text of one the author did not also write outside it.
 */
export function leakProbe(source: string, view: string, manifests: readonly ComponentManifest[]): Leak[] {
  const byTag = new Map(manifests.map((m) => [m.tag, m]));
  const tags = new Set(byTag.keys());
  const sourceNodes = parseHtml(source);
  const viewNodes = parseHtml(view);
  const sources = componentsOf(withoutHelp(sourceNodes), tags);
  const views = componentsOf(viewNodes, tags);
  const leaks: Leak[] = helpLeaks(sourceNodes, viewNodes);
  if (sources.length !== views.length) {
    const detail = `${sources.length} components in the source, ${views.length} in the view`;
    leaks.push({ tag: '', element: null, kind: 'structure', detail });
  }
  for (let i = 0; i < Math.min(sources.length, views.length); i++) {
    const src = sources[i] as ElementNode;
    const out = views[i] as ElementNode;
    const element = Object.hasOwn(src.attrs, 'id') ? (src.attrs.id ?? null) : null;
    if (out.tag !== src.tag) {
      leaks.push({ tag: src.tag, element, kind: 'structure', detail: `view has <${out.tag}> here` });
      continue;
    }
    for (const found of findLeaks(src, out, byTag.get(src.tag) as ComponentManifest)) {
      const detail = found.value === undefined ? found.what : `${found.what} "${found.value}"`;
      leaks.push({ tag: src.tag, element, kind: found.kind, detail });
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
