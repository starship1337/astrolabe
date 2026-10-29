import { DOC_TAG, isOpaqueId } from '@astrolabe/core';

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

/**
 * Parses a view into an inert fragment (template content: no scripts run, no elements upgrade).
 * Views are trusted engine output; the only check is that there is exactly one `<astl-doc>`.
 */
export function parseView(view: string): DocumentFragment {
  const template = document.createElement('template');
  template.innerHTML = view;
  const roots = Array.from(template.content.children);
  if (roots.length !== 1 || roots[0]?.localName !== DOC_TAG) throw new LoadError('view_invalid');
  return template.content;
}
