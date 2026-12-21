/**
 * Content format constants and the id grammar.
 *
 * Source: `<astl-doc format="1" lang="pl">` with `<astl-page>` children (or loose content = one implicit page), and any
 * number of `<astl-reference>` sheets beside them.
 * Source ids are written by authors and editors; opaque ids are written by the compiler into views.
 */

/** Current content format. Written as `format="1"` on `<astl-doc>` in sources and views. */
export const FORMAT_VERSION = 1;
export const SUPPORTED_FORMATS: readonly number[] = [1];

export const DOC_TAG = 'astl-doc';
export const PAGE_TAG = 'astl-page';
/** A reference sheet: what students look up while they work, no page (its rules: `REFERENCE_ATTRIBUTES` in content.ts). */
export const REFERENCE_TAG = 'astl-reference';

/** Largest accepted source, in UTF-16 code units. */
export const MAX_SOURCE_LENGTH = 1_000_000;

/** Author ids: a letter, then letters, digits, `_` or `-`; at most 64 characters. Unique within one document. */
export const SOURCE_ID_PATTERN: RegExp = /^[A-Za-z][A-Za-z0-9_-]{0,63}$/;

/** Opaque ids in views: `k` + 16 lowercase base32 characters (80 bits of an HMAC-SHA-256). */
export const OPAQUE_ID_PATTERN: RegExp = /^k[a-z2-7]{16}$/;

/** Custom element names that components may use (HTML custom element rules, lowercase ASCII). */
export const ELEMENT_TAG_PATTERN: RegExp = /^[a-z][a-z0-9]*-[a-z0-9-]*$/;

/** Prefix reserved for built-in Astrolabe elements. */
export const BUILT_IN_PREFIX = 'astl-';

export function isSourceId(value: string): boolean {
  return SOURCE_ID_PATTERN.test(value);
}

export function isOpaqueId(value: string): boolean {
  return OPAQUE_ID_PATTERN.test(value);
}

export type Direction = 'ltr' | 'rtl';

/** Scripts written right to left, by BCP 47 primary language subtag (enough for the markets we target). */
const RTL_LANGUAGES: ReadonlySet<string> = new Set([
  'ar',
  'arc',
  'ckb',
  'dv',
  'fa',
  'he',
  'ks',
  'ku',
  'ps',
  'sd',
  'ug',
  'ur',
  'yi',
]);

/** Writing direction for a BCP 47 tag, e.g. `he` -> `rtl`, `pl-PL` -> `ltr`. Script subtags win (`az-Arab`). */
export function directionOf(lang: string): Direction {
  const parts = lang.toLowerCase().split('-');
  if (parts.includes('arab') || parts.includes('hebr') || parts.includes('thaa') || parts.includes('syrc'))
    return 'rtl';
  if (parts.includes('latn') || parts.includes('cyrl')) return 'ltr';
  return RTL_LANGUAGES.has(parts[0] ?? '') ? 'rtl' : 'ltr';
}

/** Loose BCP 47 check: `pl`, `pl-PL`, `zh-Hant-TW`, `sr-Latn`. */
export const LANGUAGE_TAG_PATTERN: RegExp = /^[a-zA-Z]{2,3}(-[a-zA-Z0-9]{2,8})*$/;
