import {
  allAttributes,
  BLOCK_TAGS,
  CAPTION_TAG,
  CONTENT_ATTRIBUTES,
  type ComponentManifest,
  DOC_ATTRIBUTES,
  DOC_TAG,
  FIGURE_TAG,
  INLINE_TAGS,
  isOpaqueId,
  isSafeUrl,
  PAGE_ATTRIBUTES,
  PAGE_TAG,
  REMOVED_WITH_CONTENT,
  TAG_ATTRIBUTES,
  URL_ATTRIBUTES,
  type UrlPolicy,
} from '@astrolabe/core';

/** A load failure with a message code (`error.<code>` in the player catalog). */
export class LoadError extends Error {
  readonly code: string;

  constructor(code: string) {
    super(code);
    this.name = 'LoadError';
    this.code = code;
  }
}

/** Lowercase hex SHA-256 of the UTF-8 text; null where WebCrypto is unavailable (insecure contexts). */
export async function sha256Hex(text: string): Promise<string | null> {
  const subtle = globalThis.crypto?.subtle;
  if (subtle === undefined) return null;
  const digest = await subtle.digest('SHA-256', new TextEncoder().encode(text));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}

/** A light-DOM `<astl-doc>` is a compiled view when every id on a custom element in it is opaque. */
export function isView(doc: Element): boolean {
  return Array.from(doc.querySelectorAll('[id]'))
    .filter((el) => el.localName.includes('-'))
    .every((el) => isOpaqueId(el.id));
}

/** Attributes an unknown custom element keeps: enough for the "unsupported" notice. */
const UNKNOWN_ATTRIBUTES: readonly string[] = ['id', 'v', 'lang', 'dir'];

const NONE: ReadonlySet<string> = new Set();
const POSITIVE_INTEGER = /^[1-9]\d*$/;

/** What a cleaning pass needs: the manifests of the registered elements and the URL policy. */
interface Cleaning {
  readonly manifests: ReadonlyMap<string, ComponentManifest>;
  readonly urlPolicy: UrlPolicy;
}

/** Removes every attribute not in `allowed`, and URL attributes whose URL the policy blocks. */
function keepAttributes(
  el: Element,
  allowed: Iterable<string>,
  policy: UrlPolicy = isSafeUrl,
  urls: ReadonlySet<string> = NONE,
): void {
  const names = new Set(allowed);
  const tag = el.localName;
  for (const { name, value } of Array.from(el.attributes)) {
    if (!names.has(name) || (urls.has(name) && !policy(value, { tag, attribute: name }))) {
      el.removeAttribute(name);
    }
  }
}

/**
 * A picture keeps `src` (when the policy allows it), `alt`, and `width` and `height` when they are positive integers;
 * one without `src` or `alt` is removed. The player adds lazy loading, asynchronous decoding and no referrer (the
 * picture's host learns nothing of the page, an attempt id in its address say): they are never authored. Returns
 * false when the picture is gone.
 */
function cleanPicture(el: Element, policy: UrlPolicy): boolean {
  keepAttributes(el, [...CONTENT_ATTRIBUTES, ...(TAG_ATTRIBUTES.img ?? [])], policy, new Set(['src']));
  for (const name of ['width', 'height']) {
    if (!POSITIVE_INTEGER.test(el.getAttribute(name) ?? '1')) el.removeAttribute(name);
  }
  if (!el.getAttribute('src') || !el.hasAttribute('alt')) {
    el.remove();
    return false;
  }
  el.replaceChildren();
  el.setAttribute('loading', 'lazy');
  el.setAttribute('decoding', 'async');
  el.setAttribute('referrerpolicy', 'no-referrer');
  return true;
}

/** A figure keeps its picture and its caption (rich inline text, and inline components), nothing else. */
function cleanFigure(el: Element, cleaning: Cleaning): void {
  keepAttributes(el, CONTENT_ATTRIBUTES);
  for (const node of Array.from(el.childNodes)) {
    if (node.nodeType === Node.TEXT_NODE) continue;
    const child = node as Element;
    if (node.nodeType !== Node.ELEMENT_NODE) node.remove();
    else if (child.localName === 'img') cleanPicture(child, cleaning.urlPolicy);
    else if (child.localName === CAPTION_TAG) {
      keepAttributes(child, CONTENT_ATTRIBUTES);
      cleanContent(child, cleaning, true, true);
    } else child.remove();
  }
}

/**
 * Rich text and components, recursively. `inline` content (an option, a prompt) keeps inline tags only, and with
 * `components` (a caption) inline components too. Dangerous elements go with their content; other unknown HTML is
 * unwrapped; unknown custom elements stay (with no content) so the player can show its "unsupported" notice in their
 * place.
 */
function cleanContent(parent: Element, cleaning: Cleaning, inline: boolean, components = !inline): void {
  const { manifests, urlPolicy } = cleaning;
  for (const node of Array.from(parent.childNodes)) {
    if (node.nodeType === Node.TEXT_NODE) continue;
    if (node.nodeType !== Node.ELEMENT_NODE) {
      node.remove();
      continue;
    }
    const el = node as Element;
    const tag = el.localName;
    if (REMOVED_WITH_CONTENT.has(tag)) {
      el.remove();
    } else if (tag === PAGE_TAG && !inline) {
      keepAttributes(el, PAGE_ATTRIBUTES);
      cleanContent(el, cleaning, false);
    } else if (tag === 'img') {
      cleanPicture(el, urlPolicy);
    } else if (tag === FIGURE_TAG && !inline) {
      cleanFigure(el, cleaning);
    } else if (INLINE_TAGS.has(tag) || (BLOCK_TAGS.has(tag) && !inline)) {
      const url = URL_ATTRIBUTES[tag];
      const allowed = [...CONTENT_ATTRIBUTES, ...(TAG_ATTRIBUTES[tag] ?? [])];
      keepAttributes(el, allowed, urlPolicy, url === undefined ? NONE : new Set([url]));
      cleanContent(el, cleaning, inline, components);
    } else if (
      components &&
      manifests.has(tag) &&
      (!inline || (manifests.get(tag) as ComponentManifest).display === 'inline')
    ) {
      cleanComponent(el, manifests.get(tag) as ComponentManifest, cleaning);
    } else if (tag.includes('-') && tag !== DOC_TAG && tag !== PAGE_TAG) {
      keepAttributes(el, UNKNOWN_ATTRIBUTES);
      el.replaceChildren();
    } else {
      cleanContent(el, cleaning, inline, components);
      el.replaceWith(...Array.from(el.childNodes));
    }
  }
}

/**
 * A component keeps `id`, `v`, `lang`, `dir` and its public and derived attributes, and only its declared public
 * children (with `lang`, `dir` and their own public attributes): the engine's view keeps a component's language.
 */
function cleanComponent(el: Element, manifest: ComponentManifest, cleaning: Cleaning): void {
  const attributes = allAttributes(manifest).filter((a) => a.visibility !== 'private');
  keepAttributes(
    el,
    [...CONTENT_ATTRIBUTES, ...attributes.map((a) => a.name)],
    cleaning.urlPolicy,
    new Set(attributes.filter((a) => a.type === 'url').map((a) => a.name)),
  );
  for (const node of Array.from(el.childNodes)) {
    if (node.nodeType === Node.TEXT_NODE) continue;
    const child = node as Element;
    const spec = manifest.children.find((c) => c.tag === child.localName && c.visibility === 'public');
    if (node.nodeType !== Node.ELEMENT_NODE || spec === undefined) {
      node.remove();
      continue;
    }
    const childAttributes = spec.attributes.filter((a) => a.visibility !== 'private');
    keepAttributes(
      child,
      [...CONTENT_ATTRIBUTES, ...childAttributes.map((a) => a.name)],
      cleaning.urlPolicy,
      new Set(childAttributes.filter((a) => a.type === 'url').map((a) => a.name)),
    );
    if (spec.content === 'text') child.textContent = child.textContent ?? '';
    else cleanContent(child, cleaning, true);
  }
}

/**
 * Parses a view into an inert fragment (template content: no scripts run, nothing loads, no elements upgrade) that
 * holds one `<astl-doc>`. Not cleaned yet: the manifests of its lazy elements may still have to load.
 */
export function readView(view: string): DocumentFragment {
  const template = document.createElement('template');
  template.innerHTML = view;
  const roots = Array.from(template.content.children);
  const doc = roots[0];
  if (roots.length !== 1 || doc === undefined || doc.localName !== DOC_TAG)
    throw new LoadError('view_invalid');
  for (const node of Array.from(template.content.childNodes)) if (node !== doc) node.remove();
  return template.content;
}

/** The custom element tags in a read view: the lazy elements to load before it is cleaned. */
export function viewTags(fragment: DocumentFragment): Set<string> {
  return new Set(
    Array.from(fragment.querySelectorAll('*'), (el) => el.localName).filter((tag) => tag.includes('-')),
  );
}

/**
 * Cleans a read view in place. Views are engine output; the cleaning is defence in depth against a tampered or
 * hand-edited view: the content format's allow-list (`@astrolabe/core` content.ts), each registered component's
 * manifest and the URL policy (the engine's, so the URLs it kept stay).
 */
export function cleanView(
  fragment: DocumentFragment,
  manifests: ReadonlyMap<string, ComponentManifest>,
  urlPolicy: UrlPolicy = isSafeUrl,
): DocumentFragment {
  const doc = fragment.firstElementChild as Element;
  keepAttributes(doc, DOC_ATTRIBUTES);
  cleanContent(doc, { manifests, urlPolicy }, false);
  return fragment;
}

/** `readView` and `cleanView` in one step, for views whose elements are all loaded. */
export function parseView(
  view: string,
  manifests: ReadonlyMap<string, ComponentManifest>,
  urlPolicy: UrlPolicy = isSafeUrl,
): DocumentFragment {
  return cleanView(readView(view), manifests, urlPolicy);
}
