/**
 * Numbers as people write them in a content language: read (a student's answer, a value in a chart's table) and
 * written for display. Pure functions, shared by the engine, which grades and validates with them, and the player,
 * which draws charts with them, so both read a number the same way.
 */

/** U+2212, the minus sign typeset text uses, read as a hyphen-minus. */
const MINUS_SIGN = new RegExp(String.fromCodePoint(0x2212), 'gu');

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

/** Formats a number for display in the content language: no grouping, decimal comma where the language uses one. */
export function formatNumber(value: number, lang: string): string {
  let s = String(value);
  if (/e/i.test(s) && Math.abs(value) < 1e21) s = value.toFixed(20).replace(/\.?0+$/, '');
  return usesDecimalComma(lang) ? s.replace('.', ',') : s;
}
