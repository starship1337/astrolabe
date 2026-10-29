import { DEFAULT_PROFILE, type NormalisationProfile } from '@astrolabe/core';
import { describe, expect, it } from 'vitest';
import { formatNumber, normalise, parseNumber } from './text.js';

/** Characters by code point: invisible ones and look-alikes of "-" are never written raw. */
const cp = (...points: number[]): string => String.fromCodePoint(...points);
const NBSP = cp(0xa0);
const NARROW_NBSP = cp(0x202f);
const MINUS = cp(0x2212);

const STRICT: NormalisationProfile = {
  form: 'NFC',
  space: 'strict',
  case: 'sensitive',
  marks: 'strict',
  punctuation: 'strict',
  quotes: 'strict',
};
const only = (flags: Partial<NormalisationProfile>): NormalisationProfile => ({ ...STRICT, ...flags });

describe('normalise', () => {
  it('changes nothing with an all-strict profile', () => {
    expect(normalise('  Żółw, „x” ', STRICT, 'pl')).toBe('  Żółw, „x” ');
  });

  it('applies the Unicode form first', () => {
    expect(normalise(`z${cp(0x307)}`, STRICT, 'pl')).toBe(cp(0x17c));
    expect(normalise(`${cp(0xfb01)}x`, STRICT, 'en')).toBe(`${cp(0xfb01)}x`);
    expect(normalise(`${cp(0xfb01)}x`, only({ form: 'NFKC' }), 'en')).toBe('fix');
  });

  it('folds typographic quotes, dashes and ellipses', () => {
    const fold = only({ quotes: 'fold' });
    const single = `${cp(0x2018)}a${cp(0x2019)} ${cp(0x201a)}b${cp(0x201b)} ${cp(0x2032)}`;
    expect(normalise(single, fold, 'en')).toBe("'a' 'b' '");
    const double = `${cp(0x201c)}a${cp(0x201d)} ${cp(0x201e)}b${cp(0x201f)} ${cp(0x2033)} ${cp(0xab)}c${cp(0xbb)}`;
    expect(normalise(double, fold, 'en')).toBe('"a" "b" " "c"');
    const dashes = `a${cp(0x2013)}b${cp(0x2014)}c${cp(0x2012)}d${MINUS}e${cp(0x2026)}`;
    expect(normalise(dashes, fold, 'en')).toBe('a-b-c-d-e...');
  });

  it('collapses every kind of space and trims', () => {
    expect(normalise(` a ${NBSP}${NARROW_NBSP} b\t\nc `, only({ space: 'collapse' }), 'en')).toBe('a b c');
  });

  it('drops punctuation at both ends, repeatedly, but keeps an answer made only of punctuation', () => {
    const edge = only({ punctuation: 'ignore-edge', space: 'collapse' });
    expect(normalise('Ssak.', edge, 'pl')).toBe('Ssak');
    expect(normalise('¿Qué? !', edge, 'es')).toBe('Qué');
    expect(normalise('"(x)" .', edge, 'en')).toBe('x');
    expect(normalise('e-mail', edge, 'en')).toBe('e-mail');
    expect(normalise('?!', edge, 'en')).toBe('?!');
  });

  it('lower-cases with the content language', () => {
    const lower = only({ case: 'insensitive' });
    expect(normalise('ISTANBUL', lower, 'tr')).toBe('ıstanbul');
    expect(normalise('İSTANBUL', lower, 'tr')).toBe('istanbul');
    expect(normalise('ISTANBUL', lower, 'en')).toBe('istanbul');
    expect(normalise('ŻÓŁW', lower, 'pl')).toBe('żółw');
  });

  it('folds diacritics and special letters', () => {
    const marks = only({ marks: 'fold' });
    expect(normalise('żółw ąę', marks, 'pl')).toBe('zolw ae');
    expect(normalise('Łódź', marks, 'pl')).toBe('Lodz');
    expect(normalise('Straße Øre đ æ Æ œ Œ ı', marks, 'de')).toBe('Strasse Ore d ae AE oe OE i');
  });

  it('is a fixpoint when a dropped mark exposes spaces or punctuation', () => {
    const all = { ...DEFAULT_PROFILE, marks: 'fold' as const };
    expect(normalise(`a ${cp(0x308)} b`, all, 'en')).toBe('a b');
    expect(normalise(`kot.${cp(0x301)}`, all, 'pl')).toBe('kot');
  });

  it('strips edge punctuation in linear time', () => {
    const time = (input: string) => {
      const started = performance.now();
      normalise(input, DEFAULT_PROFILE, 'en');
      return performance.now() - started;
    };
    // A regular expression for trailing punctuation is quadratic on a long run that does not reach the end.
    expect(time(`a${'!'.repeat(100_000)}a`)).toBeLessThan(100);
    expect(time(`${'! '.repeat(50_000)}a${' !'.repeat(50_000)}`)).toBeLessThan(100);
    expect(normalise(`${'! '.repeat(50_000)}a${' !'.repeat(50_000)}`, DEFAULT_PROFILE, 'en')).toBe('a');
  });

  it('with the default profile accepts Ssak. for ssak but not zolw for żółw', () => {
    const n = (s: string) => normalise(s, DEFAULT_PROFILE, 'pl');
    expect(n(' Ssak. ')).toBe(n('ssak'));
    expect(n('zolw')).not.toBe(n('żółw'));
    expect(n(`don${cp(0x2019)}t`)).toBe(n("don't"));
  });

  it('does not throw on a malformed language tag', () => {
    expect(normalise('ABC', only({ case: 'insensitive' }), 'en-12')).toBe('abc');
  });
});

describe('parseNumber', () => {
  it('reads Polish numbers', () => {
    expect(parseNumber('0,5', 'pl')).toBe(0.5);
    expect(parseNumber(' -3,25 ', 'pl')).toBe(-3.25);
    expect(parseNumber(`${MINUS}3`, 'pl')).toBe(-3);
    expect(parseNumber('1 234,5', 'pl')).toBe(1234.5);
    expect(parseNumber(`1${NBSP}000${NARROW_NBSP}000`, 'pl-PL')).toBe(1_000_000);
    expect(parseNumber('1.234,5', 'pl')).toBe(1234.5);
    expect(parseNumber('1.234.567', 'pl')).toBe(1_234_567);
  });

  it('reads a lone dot as a decimal in Polish, which groups with spaces', () => {
    expect(parseNumber('0.5', 'pl')).toBe(0.5);
    expect(parseNumber('1.234', 'pl')).toBe(1.234);
  });

  it('rejects malformed Polish numbers', () => {
    for (const s of ['1,234.5', '1,2,3', '1.23.4', '12.34,5', 'pół', '', ',', '1 , 5', '1e3'])
      expect(parseNumber(s, 'pl'), s).toBeNull();
  });

  it('reads English numbers with optional thousands commas', () => {
    expect(parseNumber('0.5', 'en')).toBe(0.5);
    expect(parseNumber('.5', 'en')).toBe(0.5);
    expect(parseNumber('5.', 'en')).toBe(5);
    expect(parseNumber('+2', 'en-GB')).toBe(2);
    expect(parseNumber('1,234.5', 'en')).toBe(1234.5);
    expect(parseNumber('1,234,567', 'en')).toBe(1_234_567);
    for (const s of ['1,5', '12,34', '1,2345', 'Infinity', 'NaN', '0x10', '1e3', '--1'])
      expect(parseNumber(s, 'en'), s).toBeNull();
  });

  it('reads German numbers, where a dot groups thousands', () => {
    expect(parseNumber('3,14', 'de')).toBe(3.14);
    expect(parseNumber('3,14', 'de-AT')).toBe(3.14);
    expect(parseNumber('1.234', 'de')).toBe(1234);
    expect(parseNumber('1.5', 'de')).toBe(1.5);
    expect(parseNumber('12.3456', 'de')).toBe(12.3456);
    expect(parseNumber('3,14', 'en')).toBeNull();
  });
});

describe('formatNumber', () => {
  it('uses the decimal comma where the language does and never groups', () => {
    expect(formatNumber(0.5, 'pl')).toBe('0,5');
    expect(formatNumber(1234.5, 'en')).toBe('1234.5');
    expect(formatNumber(-2, 'de')).toBe('-2');
    expect(formatNumber(1e-7, 'en')).toBe('0.0000001');
  });
});
