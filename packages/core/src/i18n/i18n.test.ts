import { describe, expect, it } from 'vitest';
import { checkCatalog, compareCatalogs } from './check.js';
import { createI18n, negotiateLocale } from './i18n.js';

describe('negotiateLocale', () => {
  const available = ['en', 'pl', 'pt-BR'];
  it('matches exact tags, prefixes and same-language tags', () => {
    expect(negotiateLocale(['pl-PL'], available, 'en')).toBe('pl');
    expect(negotiateLocale(['PL'], available, 'en')).toBe('pl');
    expect(negotiateLocale(['pt'], available, 'en')).toBe('pt-BR');
    expect(negotiateLocale(['uk', 'pl'], available, 'en')).toBe('pl');
    expect(negotiateLocale(['uk'], available, 'en')).toBe('en');
  });
});

describe('createI18n', () => {
  const i18n = createI18n({
    catalogs: [
      {
        namespace: 'astl.player',
        locale: 'en',
        messages: { check: 'Check', next: 'Next', page: 'Page {n} of {total}' },
      },
      {
        namespace: 'astl.player',
        locale: 'pl',
        messages: { check: 'Sprawdź', page: 'Strona {n} z {total}' },
      },
    ],
  });

  it('formats in the best locale and falls back to English, then to the key', () => {
    expect(i18n.t('pl-PL', 'astl.player', 'check')).toBe('Sprawdź');
    expect(i18n.t('pl', 'astl.player', 'next')).toBe('Next');
    expect(i18n.t('pl', 'astl.player', 'missing')).toBe('missing');
    expect(i18n.t('pl', 'astl.unknown', 'check')).toBe('check');
    expect(i18n.translator('pl', 'astl.player')('page', { n: 2, total: 3 })).toBe('Strona 2 z 3');
  });

  it('treats prototype member names as missing keys', () => {
    expect(i18n.t('pl', 'astl.player', 'constructor')).toBe('constructor');
    expect(i18n.t('pl', 'astl.player', 'toString')).toBe('toString');
    const tricky = createI18n({
      catalogs: [{ namespace: 'x', locale: 'en', messages: JSON.parse('{"__proto__": "p", "a": "A"}') }],
    });
    expect(tricky.t('en', 'x', '__proto__')).toBe('p');
    expect(tricky.t('en', 'x', 'a')).toBe('A');
  });

  it('lets later catalogs override earlier ones without mutating the original', () => {
    const more = i18n.with([
      { namespace: 'astl.player', locale: 'pl', messages: { check: 'Sprawdź odpowiedzi' } },
    ]);
    expect(more.t('pl', 'astl.player', 'check')).toBe('Sprawdź odpowiedzi');
    expect(i18n.t('pl', 'astl.player', 'check')).toBe('Sprawdź');
    expect([...more.locales('astl.player')].sort()).toEqual(['en', 'pl']);
  });
});

describe('catalog checks', () => {
  const en = {
    namespace: 'x',
    locale: 'en',
    messages: { a: '{n, plural, one {# gap} other {# gaps}}', b: 'Hi {name}' },
  };

  it('accepts a complete Polish translation', () => {
    const pl = {
      namespace: 'x',
      locale: 'pl',
      messages: {
        a: '{n, plural, one {# luka} few {# luki} many {# luk} other {# luki}}',
        b: 'Cześć {name}',
      },
    };
    expect(compareCatalogs(en, pl)).toEqual([]);
  });

  it('reports missing plural categories, parameter drift, missing and extra keys', () => {
    const pl = {
      namespace: 'x',
      locale: 'pl',
      messages: { a: '{n, plural, one {# luka} other {# luki}}', c: 'x {y' },
    };
    const kinds = compareCatalogs(en, pl).map((p) => `${p.key}:${p.kind}`);
    expect(kinds).toContain('a:plural');
    expect(kinds).toContain('b:missing');
    expect(kinds).toContain('c:extra');
    expect(kinds).toContain('c:syntax');
    const drift = compareCatalogs(en, {
      namespace: 'x',
      locale: 'en-GB',
      messages: { ...en.messages, b: 'Hi {who}' },
    });
    expect(drift.map((p) => p.kind)).toEqual(['params']);
  });

  it('checks a single catalog for syntax', () => {
    expect(
      checkCatalog({ namespace: 'x', locale: 'en', messages: { ok: 'fine', bad: '{' } }).map((p) => p.key),
    ).toEqual(['bad']);
  });
});
