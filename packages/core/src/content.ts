/**
 * The rich-text allow-list of content format 1, shared by the engine (sanitiser, view guard) and the player
 * (defensive pass when mounting a view). One list, so both sides can never disagree.
 */

export const BLOCK_TAGS: ReadonlySet<string> = new Set([
  'p',
  'h2',
  'h3',
  'h4',
  'ul',
  'ol',
  'li',
  'blockquote',
]);

export const INLINE_TAGS: ReadonlySet<string> = new Set([
  'strong',
  'em',
  'b',
  'i',
  'u',
  's',
  'sub',
  'sup',
  'code',
  'mark',
  'span',
  'a',
  'br',
]);

/** Dropped together with their content: active content, embeds, media and form controls. */
export const REMOVED_WITH_CONTENT: ReadonlySet<string> = new Set([
  'script',
  'style',
  'template',
  'iframe',
  'object',
  'embed',
  'noscript',
  'svg',
  'math',
  'img',
  'video',
  'audio',
  'form',
  'input',
  'select',
  'textarea',
  'button',
]);

/** Attributes allowed on every content element. */
export const CONTENT_ATTRIBUTES: ReadonlySet<string> = new Set(['lang', 'dir']);

/** Extra attributes allowed on specific rich-text elements. */
export const TAG_ATTRIBUTES: Readonly<Record<string, readonly string[]>> = { a: ['href'], ol: ['start'] };

/** Attributes the document and page elements may carry in a view. */
export const DOC_ATTRIBUTES: readonly string[] = ['format', 'lang', 'dir', 'style-template'];
export const PAGE_ATTRIBUTES: readonly string[] = ['id', 'label', 'lang', 'dir'];

/** Most attributes one element may carry in a source (beyond it: SOURCE_TOO_COMPLEX, checked before parsing). */
export const MAX_ATTRIBUTES_PER_ELEMENT = 256;

/** Deepest element nesting a source may have (beyond it: SOURCE_TOO_DEEP). */
export const MAX_NESTING_DEPTH = 100;

const SAFE_SCHEMES: ReadonlySet<string> = new Set(['http', 'https', 'mailto']);

/** The default URL policy: absolute `http:`, `https:` and `mailto:` URLs (tabs and newlines ignored, as browsers do). */
export function isSafeUrl(url: string): boolean {
  const scheme = /^([a-z][a-z0-9+.-]*):/i.exec(url.replace(/[\t\n\r]/g, '').trim());
  return scheme !== null && SAFE_SCHEMES.has((scheme[1] ?? '').toLowerCase());
}
