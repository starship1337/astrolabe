/**
 * Text comparison and number parsing for grading. Pure functions: a stored key grades the same way on every runtime.
 */
import type { NormalisationProfile } from '@astl/core';

/**
 * A global character class from code points. They stay numbers on purpose: formatters turn \u escapes into the raw
 * characters, and several of these are invisible or look like a plain hyphen.
 */
function anyOf(...codePoints: number[]): RegExp {
  return new RegExp(`[${String.fromCodePoint(...codePoints)}]`, 'gu');
}

const SINGLE_QUOTES = anyOf(0x2018, 0x2019, 0x201a, 0x201b, 0x2032);
const DOUBLE_QUOTES = anyOf(0x201c, 0x201d, 0x201e, 0x201f, 0x2033, 0x00ab, 0x00bb);
const DASHES = anyOf(0x2012, 0x2013, 0x2014, 0x2212);
const ELLIPSIS = anyOf(0x2026);
const MINUS_SIGN = anyOf(0x2212);
const SPACES = /\s+/gu;
const PUNCTUATION = /^\p{P}$/u;
const WHITESPACE = /^\s$/u;
const MARKS = /\p{M}/gu;

/** Letters that NFD does not decompose but that `marks: fold` must treat as their base letters. */
const FOLDED_LETTERS: Readonly<Record<string, string>> = {
  ł: 'l',
  Ł: 'L',
  ø: 'o',
  Ø: 'O',
  đ: 'd',
  Đ: 'D',
  ß: 'ss',
  æ: 'ae',
  Æ: 'AE',
  œ: 'oe',
  Œ: 'OE',
  ı: 'i',
};
const FOLDED_LETTER = /[łŁøØđĐßæÆœŒı]/g;

/**
 * Normalises typed text for comparison. Steps, each only when the profile asks for it: Unicode form, quote and
 * dash folding, space collapsing, edge punctuation, case (locale-aware, so Turkish İ and I work) and diacritics.
 * A late step can leave work for an earlier one (a dropped combining mark between two spaces, or after a final
 * full stop), so the steps repeat until the text stops changing: the result is always a fixpoint.
 */
export function normalise(text: string, profile: NormalisationProfile, lang: string): string {
  let s = text;
  for (let pass = 0; pass < MAX_PASSES; pass++) {
    const next = normaliseOnce(s, profile, lang);
    if (next === s) break;
    s = next;
  }
  return s;
}

/** Real text settles after one or two passes; the cap only bounds pathological input. */
const MAX_PASSES = 8;

function normaliseOnce(text: string, profile: NormalisationProfile, lang: string): string {
  let s = text.normalize(profile.form);
  if (profile.quotes === 'fold') {
    s = s
      .replace(SINGLE_QUOTES, "'")
      .replace(DOUBLE_QUOTES, '"')
      .replace(DASHES, '-')
      .replace(ELLIPSIS, '...');
  }
  const collapse = profile.space === 'collapse';
  if (collapse) s = s.replace(SPACES, ' ').trim();
  if (profile.punctuation === 'ignore-edge') s = stripEdgePunctuation(s, collapse);
  if (profile.case === 'insensitive') s = lowerCase(s, lang);
  if (profile.marks === 'fold') {
    s = s
      .normalize('NFD')
      .replace(MARKS, '')
      .replace(FOLDED_LETTER, (ch) => FOLDED_LETTERS[ch] ?? ch)
      .normalize('NFC');
  }
  return s;
}

/**
 * Drops punctuation at both ends (and, when trimming, the spaces it uncovers) until nothing changes. An answer made
 * only of punctuation (`?`) is kept. One scan from each end: `/\p{P}+$/` would be quadratic on `a!!!...!a`.
 */
function stripEdgePunctuation(value: string, trim: boolean): string {
  const strip = (codePoint: number): boolean => {
    const ch = String.fromCodePoint(codePoint);
    return PUNCTUATION.test(ch) || (trim && WHITESPACE.test(ch));
  };
  let start = 0;
  let end = value.length;
  while (start < end) {
    const codePoint = value.codePointAt(start) ?? 0;
    if (!strip(codePoint)) break;
    start += codePoint > 0xffff ? 2 : 1;
  }
  while (end > start) {
    let last = end - 1;
    const unit = value.charCodeAt(last);
    if (unit >= 0xdc00 && unit <= 0xdfff && last > start) {
      const high = value.charCodeAt(last - 1);
      if (high >= 0xd800 && high <= 0xdbff) last--;
    }
    if (!strip(value.codePointAt(last) ?? 0)) break;
    end = last;
  }
  if (start === end) return value;
  return start === 0 && end === value.length ? value : value.slice(start, end);
}

function lowerCase(value: string, lang: string): string {
  try {
    return value.toLocaleLowerCase(lang);
  } catch {
    // A malformed language tag in a stored key must not break grading.
    return value.toLowerCase();
  }
}

/** Languages that write a decimal comma (`0,5`), by primary subtag. */
const COMMA_DECIMAL: ReadonlySet<string> = new Set([
  'pl',
  'de',
  'fr',
  'es',
  'it',
  'pt',
  'ru',
  'uk',
  'cs',
  'sk',
  'sl',
  'hr',
  'sr',
  'bg',
  'ro',
  'hu',
  'lt',
  'lv',
  'et',
  'fi',
  'sv',
  'nb',
  'nn',
  'da',
  'nl',
  'tr',
  'el',
  'id',
  'vi',
  'be',
  'kk',
  'az',
]);

/** True when the content language writes a decimal comma. */
export function usesDecimalComma(lang: string): boolean {
  return COMMA_DECIMAL.has(lang.toLowerCase().split('-')[0] ?? '');
}

/** Decimal-comma languages that group thousands with a dot (`1.234`), by primary subtag (CLDR). */
const DOT_GROUPING: ReadonlySet<string> = new Set([
  'de',
  'es',
  'it',
  'pt',
  'sl',
  'hr',
  'sr',
  'ro',
  'da',
  'nl',
  'tr',
  'el',
  'id',
  'vi',
  'az',
]);

const PLAIN_NUMBER = /^[+-]?(\d+(\.\d*)?|\.\d+)$/;
const COMMA_GROUPED = /^[+-]?\d{1,3}(,\d{3})+(\.\d*)?$/;
const DOT_GROUPED = /^[+-]?\d{1,3}(\.\d{3})+(,\d*)?$/;
const DOT_GROUPED_INTEGER = /^[+-]?\d{1,3}(\.\d{3})+$/;

/**
 * Parses a number as a student types it in the content language. Spaces may group digits; U+2212 is a minus sign.
 * Decimal-comma languages accept `0,5`, `1.234,5` and a dot as the only separator: `1.234.567` is grouped, and a
 * single `1.234` is grouped where the language groups with dots (German) but a decimal elsewhere (Polish). Other
 * languages accept `0.5` and `1,234.5`. Returns null for anything else.
 */
export function parseNumber(text: string, lang: string): number | null {
  let s = text
    .trim()
    .replace(/(\d)\s+(?=\d)/gu, '$1')
    .replace(MINUS_SIGN, '-');
  const commas = count(s, ',');
  const dots = count(s, '.');
  const primary = lang.toLowerCase().split('-')[0] ?? '';
  if (COMMA_DECIMAL.has(primary)) {
    if (commas > 0 && dots > 0) {
      if (commas > 1 || !DOT_GROUPED.test(s)) return null;
      s = s.replace(/\./g, '').replace(',', '.');
    } else if (commas === 1) {
      s = s.replace(',', '.');
    } else if (commas > 1) {
      return null;
    } else if (dots > 0 && DOT_GROUPED_INTEGER.test(s) && (dots > 1 || DOT_GROUPING.has(primary))) {
      s = s.replace(/\./g, '');
    } else if (dots > 1) {
      return null;
    }
  } else if (commas > 0) {
    if (!COMMA_GROUPED.test(s)) return null;
    s = s.replace(/,/g, '');
  }
  if (!PLAIN_NUMBER.test(s)) return null;
  const value = Number(s);
  return Number.isFinite(value) ? value : null;
}

function count(value: string, ch: string): number {
  let n = 0;
  for (const c of value) if (c === ch) n++;
  return n;
}

/**
 * A fraction as a student types it: `3/4`, `-1/2`, or a whole number, spaces and a fraction (`1 1/2`, `-2 3/4`); U+2212
 * is a minus sign and spaces may stand around the slash. Returns its value, or null for anything else (a zero
 * denominator included). Decimals are parseNumber's.
 */
export function parseFraction(text: string): number | null {
  const s = text.trim().replace(MINUS_SIGN, '-');
  const match = /^([+-]?)(?:(\d+)\s+)?(\d+)\s*\/\s*(\d+)$/u.exec(s);
  if (match === null) return null;
  const [, sign = '', whole = '0', top = '0', bottom = '0'] = match;
  if (Number(bottom) === 0) return null;
  const value = Number(whole) + Number(top) / Number(bottom);
  return sign === '-' ? -value : value;
}

/**
 * A fraction as a fraction gap writes it: `n/d`, a mixed number `w n/d`, or a whole number `w`, a minus first for a
 * negative one (U+2212 too), digits only. Its parts as integers (exact at any size), or null for anything else (a zero
 * denominator included).
 */
export interface FractionParts {
  readonly negative: boolean;
  readonly whole: bigint;
  readonly numerator: bigint;
  readonly denominator: bigint;
}

export function readFraction(text: string): FractionParts | null {
  const s = text.trim().replace(MINUS_SIGN, '-');
  const match = /^(-?)(?:(\d+)(?:\s+(\d+)\s*\/\s*(\d+))?|(\d+)\s*\/\s*(\d+))$/u.exec(s);
  if (match === null) return null;
  const [, sign = '', whole, top, bottom, alone, under] = match;
  const parts =
    alone !== undefined
      ? { whole: 0n, numerator: BigInt(alone), denominator: BigInt(under ?? '1') }
      : { whole: BigInt(whole ?? '0'), numerator: BigInt(top ?? '0'), denominator: BigInt(bottom ?? '1') };
  if (parts.denominator === 0n) return null;
  return { negative: sign === '-', ...parts };
}

/** A fraction's parts as a fraction gap writes them: `3/8`, `1 1/2`, `-3/8`, `2`. */
export function formatFraction(parts: FractionParts): string {
  const sign = parts.negative ? '-' : '';
  if (parts.numerator === 0n && parts.denominator === 1n) return `${sign}${parts.whole}`;
  return parts.whole === 0n
    ? `${sign}${parts.numerator}/${parts.denominator}`
    : `${sign}${parts.whole} ${parts.numerator}/${parts.denominator}`;
}

/** Whether two fractions are equal in value (6/16 = 3/8, 1 1/2 = 3/2). */
export function sameFractionValue(a: FractionParts, b: FractionParts): boolean {
  const top = (f: FractionParts) => (f.negative ? -1n : 1n) * (f.whole * f.denominator + f.numerator);
  return top(a) * b.denominator === top(b) * a.denominator;
}

/** Whether two fractions are written with the same numbers (a whole part of 0 is no whole part; -0 is 0). */
export function sameFractionForm(a: FractionParts, b: FractionParts): boolean {
  const zero = (f: FractionParts) => f.whole === 0n && f.numerator === 0n;
  return (
    (a.negative === b.negative || (zero(a) && zero(b))) &&
    a.whole === b.whole &&
    a.numerator === b.numerator &&
    a.denominator === b.denominator
  );
}

/** Formats a number for display in the content language: no grouping, decimal comma where the language uses one. */
export function formatNumber(value: number, lang: string): string {
  let s = String(value);
  if (/e/i.test(s) && Math.abs(value) < 1e21) s = value.toFixed(20).replace(/\.?0+$/, '');
  return usesDecimalComma(lang) ? s.replace('.', ',') : s;
}
