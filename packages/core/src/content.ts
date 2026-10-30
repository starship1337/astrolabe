/**
 * The rich-text allow-list of content format 1, shared by the engine (sanitiser, view guard) and the player
 * (defensive pass when mounting a view). One list, so both sides can never disagree.
 */
import type { UrlPolicy } from './engine.js';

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

/** `img` is a picture: inline, so it can sit in text, prompts, options and cards. */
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
  'img',
]);

/**
 * A picture with a caption: a block directly in a page (or the document), holding exactly one `img` and at most one
 * `figcaption` (rich inline text), nothing else. A `figcaption` anywhere else is unwrapped.
 */
export const FIGURE_TAG = 'figure';
export const CAPTION_TAG = 'figcaption';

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

/**
 * Extra attributes allowed on specific rich-text elements. A picture: `src` and `alt` (required; `alt=""` marks
 * decoration), `width` and `height` (positive integers, so the layout does not jump while it loads).
 */
export const TAG_ATTRIBUTES: Readonly<Record<string, readonly string[]>> = {
  a: ['href'],
  ol: ['start'],
  img: ['src', 'alt', 'width', 'height'],
};

/** The attribute of a rich-text element that holds a URL, checked by the URL policy. */
export const URL_ATTRIBUTES: Readonly<Record<string, string>> = { a: 'href', img: 'src' };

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

/**
 * A host's URL policy as engines, players and the authoring kit use it: a URL passes only when the policy returns
 * `true`. A policy that throws, or returns anything else (the Promise of an async function, say), blocks the URL.
 */
export function strictUrlPolicy(policy: UrlPolicy): UrlPolicy {
  if (policy === isSafeUrl) return isSafeUrl;
  return (url, context) => {
    try {
      return policy(url, context) === true;
    } catch {
      return false;
    }
  };
}
