import { compareCatalogs } from '@astrolabe/core';
import { leakProbe } from '@astrolabe/engine';
import { describe, expect, it } from 'vitest';
import { conformanceEngine } from '../testing/fixtures.js';
import { wordBankManifest } from './manifest.js';
import { wordBankMessages } from './messages.js';

const engine = conformanceEngine();
const word = (id: string, text: string, extra = '') => `<astl-word id="${id}"${extra}>${text}</astl-word>`;
const bank = (attrs: string, body: string) =>
  `<astl-doc lang="pl"><p>Kot <astl-drop id="d1" bank="b1" answer="kot"></astl-drop> mysz.</p>` +
  `<astl-word-bank id="b1"${attrs}>${body}</astl-word-bank></astl-doc>`;
const found = (attrs: string, body: string) =>
  engine
    .validate(bank(attrs, body))
    .issues.map((i) => ({ code: i.code, severity: i.severity, tag: i.at.tag, params: i.params }));
const codes = (source: string) => engine.validate(source).issues.map((i) => i.code);

const WORDS = word('kot', 'goni') + word('pies', 'szczeka') + word('mysz', 'śpi', ' distractor');
/** Animals of a Polish primer, in alphabetical order: a source order a shuffle must leave. */
const ANIMALS = ['bóbr', 'jeż', 'kot', 'koza', 'lis', 'mysz', 'osioł', 'pies', 'sowa', 'żaba'];

async function compile(source: string, salt = 's') {
  const result = await engine.compile(source, { salt });
  if (!result.ok) throw new Error(JSON.stringify(result.issues));
  const words = [...result.view.matchAll(/<astl-word id="(k[a-z2-7]{16})">([^<]*)/g)].map((m) => ({
    id: m[1] ?? '',
    text: m[2] ?? '',
  }));
  return { ...result, words };
}

describe('word bank validation', () => {
  it.each([
    ['an empty word', word('kot', 'goni') + word('pusty', ' \n '), 'WORD_BANK_WORD_EMPTY', { word: 'pusty' }],
    [
      'two words students cannot tell apart',
      word('kot', 'goni') + word('pies', ' Goni. '),
      'WORD_BANK_WORD_DUPLICATE',
      { text: 'Goni.' },
    ],
    [
      'a link inside a word',
      word('kot', 'goni') + word('link', '<a href="https://example.org/">szczeka</a>'),
      'WORD_BANK_WORD_LINK',
      { word: 'szczeka' },
    ],
  ])('reports %s as an error on the word', (_name, body, code, params) => {
    expect(found('', body)).toEqual([
      { code, severity: 'error', tag: 'astl-word', params: { id: 'b1', ...params } },
    ]);
  });

  it('keeps diacritics apart (żółw and zolw are two words) and takes formatting and distractors', () => {
    expect(
      found('', word('kot', 'żółw') + word('b', 'zolw') + word('c', '<em>sowa</em>', ' distractor')),
    ).toEqual([]);
  });

  it('leaves manifest rules to the engine', () => {
    // Issues come in document order: the gap before the bank.
    expect(codes(bank('', ''))).toEqual(['DROP_ANSWER_UNKNOWN', 'CHILD_COUNT']);
    const many = Array.from({ length: 31 }, (_, i) => word(i === 0 ? 'kot' : `w${i}`, `słowo ${i}`)).join('');
    expect(codes(bank('', many))).toEqual(['CHILD_COUNT']);
    expect(codes(bank(' reuse="false"', WORDS))).toEqual(['ATTRIBUTE_INVALID']);
    expect(codes(bank('', word('kot', 'A') + word('kot', 'B')))).toEqual(['ID_DUPLICATE']);
    expect(codes(bank(' points="2"', WORDS))).toEqual(['ATTRIBUTE_REMOVED']);
    // A block: between paragraphs, never inside text.
    expect(
      codes(`<astl-doc lang="pl"><p>Słowa: <astl-word-bank id="b1">${WORDS}</astl-word-bank></p></astl-doc>`),
    ).toEqual(['PLACEMENT_INVALID']);
  });

  it('is ungraded: a bank alone is a document with nothing to answer', async () => {
    const source = `<astl-doc lang="pl"><astl-word-bank id="b1">${WORDS}</astl-word-bank></astl-doc>`;
    // Components of ungraded types alone make a practice-only document: no NO_COMPONENTS warning.
    expect(engine.validate(source).issues).toEqual([]);
    const result = await compile(source);
    expect([result.key.groups, result.key.slots, result.metadata.maxScore]).toEqual([[], {}, 0]);
  });
});

describe('word bank view', () => {
  it('writes opaque word ids and reuse, never distractor tags, and leaks nothing', async () => {
    const source = bank(' reuse', WORDS);
    const result = await compile(source);
    expect(result.view).toMatch(/<astl-word-bank id="k[a-z2-7]{16}" v="1" reuse>/);
    expect(result.view).not.toContain('distractor');
    expect(result.words.map((w) => w.text).sort()).toEqual(['goni', 'szczeka', 'śpi']);
    expect(new Set(result.words.map((w) => w.id)).size).toBe(3);
    expect(leakProbe(source, result.view, engine.manifests)).toEqual([]);
  });

  it('shows the words in a keyed order, never the source order, the same for the same salt', async () => {
    const source = bank('', ANIMALS.map((a, i) => word(i === 2 ? 'kot' : `w${i}`, a)).join(''));
    const orders = new Set<string>();
    for (const salt of ['a', 'b', 'c', 'd', 'e', 'f']) {
      const texts = (await compile(source, salt)).words.map((w) => w.text);
      expect(texts.join(), salt).not.toBe(ANIMALS.join());
      expect([...texts].sort()).toEqual([...ANIMALS].sort());
      expect((await compile(source, salt)).words.map((w) => w.text)).toEqual(texts);
      orders.add(texts.join());
    }
    expect(orders.size).toBeGreaterThan(1);
    // Two words always swap; one word stays.
    expect((await compile(bank('', word('kot', 'A') + word('b', 'B')))).words.map((w) => w.text)).toEqual([
      'B',
      'A',
    ]);
    expect((await compile(bank('', word('kot', 'A')))).words.map((w) => w.text)).toEqual(['A']);
  });
});

describe('word bank messages', () => {
  const [en, pl] = wordBankMessages;

  it('are complete in English and Polish', () => {
    if (en === undefined || pl === undefined) throw new Error('missing catalog');
    expect(compareCatalogs(en, pl)).toEqual([]);
    for (const code of wordBankManifest.issues) {
      expect(en.messages[code], code).toBeDefined();
      expect(pl.messages[code], code).toBeDefined();
    }
  });

  it('render issues in the UI locale', () => {
    const [issue] = engine.validate(bank('', word('kot', 'goni') + word('b', 'goni'))).issues;
    if (issue === undefined) throw new Error('no issue');
    expect(engine.describe(issue, 'pl')).toBe(
      'Bank słów b1: dwa słowa brzmią „goni”, więc uczniowie ich nie odróżnią. Jeśli jedno słowo ma wypełniać kilka luk, włącz ponowne użycie słów.',
    );
    expect(engine.describe(issue, 'en')).toBe(
      'Word bank b1: two words say “goni”, so students cannot tell them apart. To let one word fill several gaps, turn on reuse instead.',
    );
  });
});
