/**
 * `astl-crossword` on the engine side: validation codes and their messages (the brief's Gherkin scenario "[author]
 * crossing letters disagree"), the slots, groups and view, grading per scoring mode ("[student] word scoring"), no
 * leaks, the catalogs, and property tests over random layouts.
 */
import {
  checkCatalog,
  compareCatalogs,
  createI18n,
  type ElementNode,
  isElement,
  type Node,
} from '@astl/core';
import { leakProbe, parseHtml, refResolver } from '@astl/engine';
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { CONFORMANCE_SALT, CONFORMANCE_SECRET, conformanceEngine, getFixture } from '../testing/fixtures.js';
import { crosswordManifest } from './manifest.js';
import { crosswordMessages } from './messages.js';

const engine = conformanceEngine();
const SEED = Number(process.env.FC_SEED ?? 20261030);
const DASH = String.fromCodePoint(0x2014);

type Direction = 'across' | 'down';
const word = (
  id: string,
  answer: string,
  row: number,
  column: number,
  direction: Direction,
  clue = `Clue ${id}`,
) =>
  `<astl-crossword-word id="${id}" answer="${answer}" row="${row}" column="${column}" direction="${direction}">${clue}</astl-crossword-word>`;
const grid = (body: string, attrs = 'rows="5" columns="5"', lang = 'en') =>
  `<astl-doc lang="${lang}"><astl-crossword id="x" ${attrs}>${body}</astl-crossword></astl-doc>`;
const found = (source: string) =>
  engine.validate(source).issues.map((i) => ({ code: i.code, severity: i.severity, params: i.params }));
const errors = (source: string) =>
  engine
    .validate(source)
    .issues.filter((i) => i.severity === 'error')
    .map((i) => i.code);

function crosswordOf(view: string): ElementNode {
  const walk = (nodes: readonly Node[]): ElementNode | null => {
    for (const node of nodes) {
      if (!isElement(node)) continue;
      if (node.tag === 'astl-crossword') return node;
      const inner = walk(node.children);
      if (inner !== null) return inner;
    }
    return null;
  };
  return walk(parseHtml(view)) as ElementNode;
}

async function compile(source: string) {
  const result = await engine.compile(source, { salt: CONFORMANCE_SALT });
  if (!result.ok) throw new Error(JSON.stringify(result.issues.map((i) => i.code)));
  const el = crosswordOf(result.view);
  const words = el.children.filter((n): n is ElementNode => isElement(n, 'astl-crossword-word'));
  return { ...result, el, words };
}

const ref = refResolver(CONFORMANCE_SECRET, CONFORMANCE_SALT);

describe('crossword validation', () => {
  const CAT = word('cat', 'CAT', 0, 0, 'across');
  it.each([
    [
      'an answer with a hyphen',
      word('a', 'T-REX', 0, 0, 'across'),
      'CROSSWORD_ANSWER_LETTERS',
      { word: 'T-REX' },
    ],
    ['an answer with a digit', word('a', 'R2D2', 0, 0, 'down'), 'CROSSWORD_ANSWER_LETTERS', { word: 'R2D2' }],
    ['a one-letter answer', word('a', 'I', 0, 0, 'across'), 'CROSSWORD_ANSWER_SHORT', { word: 'I' }],
    [
      'an empty answer, named by its clue',
      word('a', ' ', 0, 0, 'across', 'Hi'),
      'CROSSWORD_ANSWER_SHORT',
      { word: 'Hi' },
    ],
    [
      'a word running out of the grid across',
      word('a', 'TIGER', 0, 1, 'across'),
      'CROSSWORD_OUTSIDE',
      { word: 'TIGER', rows: 5, columns: 5 },
    ],
    [
      'a word starting below the last row',
      word('a', 'CAT', 6, 0, 'across'),
      'CROSSWORD_OUTSIDE',
      { word: 'CAT', rows: 5, columns: 5 },
    ],
    [
      'a clue that is only a decorative picture',
      word('a', 'CAT', 0, 0, 'across', '<img src="https://e.org/c.png" alt="">'),
      'CROSSWORD_CLUE_EMPTY',
      { word: 'CAT' },
    ],
    ['an empty clue', word('a', 'CAT', 0, 0, 'across', ' '), 'CROSSWORD_CLUE_EMPTY', { word: 'CAT' }],
    [
      'a link in a clue',
      word('a', 'CAT', 0, 0, 'across', 'See <a href="https://e.org">this</a>'),
      'CROSSWORD_CLUE_LINK',
      { clue: 'See this' },
    ],
  ])('reports %s', (_name, body, code, params) => {
    expect(found(grid(body))).toEqual([{ code, severity: 'error', params: { id: 'x', ...params } }]);
  });

  it('reports a word that runs over another in the same direction once, naming both', () => {
    const issues = found(
      grid(word('owl', 'OWL', 0, 0, 'across') + word('lark', 'LARK', 0, 1, 'across'), 'rows="2" columns="6"'),
    );
    expect(issues).toEqual([
      { code: 'CROSSWORD_OVERLAP', severity: 'error', params: { id: 'x', word: 'LARK', other: 'OWL' } },
    ]);
    // The same first square and direction is an overlap too.
    expect(errors(grid(CAT + word('cow', 'COW', 0, 0, 'across')))).toEqual(['CROSSWORD_OVERLAP']);
  });

  it('[author] given two words crossing on a square with different letters, reports both and their letters, in the UI locale', () => {
    const source = grid(
      word('zolty', 'ŻÓŁTY', 0, 0, 'across') + word('bialy', 'BIAŁY', 0, 0, 'down'),
      undefined,
      'pl',
    );
    const [issue] = engine.validate(source).issues;
    expect(issue).toMatchObject({
      code: 'CROSSWORD_CROSSING',
      severity: 'error',
      params: { id: 'x', word: 'ŻÓŁTY', letter: 'Ż', other: 'BIAŁY', otherLetter: 'B' },
      at: { path: 'astl-doc > astl-crossword#x > astl-crossword-word#bialy' },
    });
    expect(engine.describe(issue as never, 'pl')).toBe(
      'Krzyżówka x: „ŻÓŁTY” i „BIAŁY” krzyżują się w kratce, w której jedno ma „Ż”, a drugie „B”.',
    );
    expect(engine.describe(issue as never, 'en')).toBe(
      'Crossword x: “ŻÓŁTY” and “BIAŁY” cross where one has “Ż” and the other “B”.',
    );
  });

  it('compares crossing letters as the grid writes them: capitals in the content language, spaces dropped', () => {
    expect(
      found(
        grid(word('a', 'ice cream', 0, 0, 'across') + word('b', 'I', 0, 0, 'down'), 'rows="3" columns="9"'),
      ),
    ).toEqual([{ code: 'CROSSWORD_ANSWER_SHORT', severity: 'error', params: { id: 'x', word: 'I' } }]);
    expect(
      found(
        grid(word('a', 'ice cream', 0, 0, 'across') + word('b', 'Io', 0, 0, 'down'), 'rows="3" columns="8"'),
      ),
    ).toEqual([]);
    expect(
      found(grid(word('a', 'żaba', 0, 0, 'across') + word('b', 'ŻÓŁW', 0, 0, 'down'), undefined, 'pl')),
    ).toEqual([]);
  });

  it('warns about an empty prompt and accepts a picture clue with alt text', () => {
    const picture = '<img src="https://e.org/c.png" alt="A striped cat">';
    expect(found(grid(`<astl-prompt> </astl-prompt>${word('a', 'CAT', 0, 0, 'across', picture)}`))).toEqual([
      { code: 'CROSSWORD_PROMPT_EMPTY', severity: 'warning', params: { id: 'x' } },
    ]);
  });

  it('leaves manifest rules to the engine: sizes, at least one word, unique ids, positions, a known direction; a grid needs its size and every place', () => {
    expect(errors(grid(CAT, 'rows="1" columns="5"'))).toEqual(['ATTRIBUTE_INVALID']);
    expect(errors(grid(CAT, 'rows="5" columns="31"'))).toEqual(['ATTRIBUTE_INVALID']);
    expect(errors(grid(CAT, 'columns="5"'))).toEqual(['CROSSWORD_SIZE_MISSING']);
    expect(errors(grid(''))).toEqual(['CHILD_COUNT']);
    expect(errors(grid(CAT + word('cat', 'COW', 0, 0, 'down')))).toEqual(['ID_DUPLICATE']);
    expect(errors(grid(word('a', 'CAT', 0, 0, 'up' as Direction)))).toEqual(['ATTRIBUTE_INVALID']);
    expect(errors(grid(CAT.replace(' direction="across"', '')))).toEqual(['CROSSWORD_PLACE_MISSING']);
    expect(errors(grid(CAT.replace('row="0"', 'row="-1"')))).toEqual(['ATTRIBUTE_INVALID']);
    expect(errors(grid(CAT, 'rows="5" columns="5" scoring="each"'))).toEqual(['SCORING_MODE_INVALID']);
  });
});

describe('crossword slots, groups and view', () => {
  const ANIMALS = getFixture('crossword/crossword-animals').source;

  it('grades one letter slot per open square in reading order, keyed by row and column from 0', async () => {
    const { key, el } = await compile(ANIMALS);
    const squares = [
      '0-0',
      '0-1',
      '0-2',
      '1-2',
      '2-2',
      '2-4',
      '3-1',
      '3-2',
      '3-3',
      '3-4',
      '4-2',
      '4-4',
      '5-4',
    ];
    const ids = await Promise.all(squares.map((s) => ref(`zoo/${s}`)));
    expect(Object.keys(key.slots)).toEqual(ids);
    expect(Object.values(key.slots).map((s) => [s.kind, s.key.letter, s.key.lang])).toEqual(
      [...'CATIGFDEERROG'].map((letter) => ['letter', letter, 'en']),
    );
    expect(el.attrs.cells?.split(' ')).toEqual(ids);
  });

  it('makes one all-correct group per word in clue order by default, one per-slot group for letter, one for whole', async () => {
    const { key } = await compile(ANIMALS);
    const square = (s: string) => ref(`zoo/${s}`);
    expect(key.groups.map((g) => [g.id, g.rule, g.points, g.slots])).toEqual([
      [await ref('zoo/cat'), 'all-correct', 1, await Promise.all(['0-0', '0-1', '0-2'].map(square))],
      [await ref('zoo/deer'), 'all-correct', 1, await Promise.all(['3-1', '3-2', '3-3', '3-4'].map(square))],
      [
        await ref('zoo/tiger'),
        'all-correct',
        1,
        await Promise.all(['0-2', '1-2', '2-2', '3-2', '4-2'].map(square)),
      ],
      [await ref('zoo/frog'), 'all-correct', 1, await Promise.all(['2-4', '3-4', '4-4', '5-4'].map(square))],
    ]);
    for (const [scoring, rule] of [
      ['letter', 'per-slot'],
      ['whole', 'all-correct'],
    ] as const) {
      const { key: other, metadata } = await compile(
        ANIMALS.replace('columns="5"', `columns="5" scoring="${scoring}" points="2"`),
      );
      expect(other.groups.map((g) => [g.id, g.rule, g.slots.length])).toEqual([[await ref('zoo'), rule, 13]]);
      expect(metadata.maxScore).toBe(scoring === 'letter' ? 26 : 2);
    }
  });

  it('lists the clues across, then down, numbered by first square in reading order, with their lengths', async () => {
    const { words } = await compile(ANIMALS);
    expect(
      words.map((w) => [w.attrs.number, w.attrs.direction, w.attrs.row, w.attrs.column, w.attrs.length]),
    ).toEqual([
      ['1', 'across', '0', '0', '3'],
      ['4', 'across', '3', '1', '4'],
      ['2', 'down', '0', '2', '5'],
      ['3', 'down', '2', '4', '4'],
    ]);
    // Two words starting on one square share its number; a word starting inside another gets its own.
    const shared = await compile(
      grid(word('a', 'SUN', 0, 0, 'across') + word('b', 'SKY', 0, 0, 'down') + word('c', 'NO', 0, 2, 'down')),
    );
    expect(shared.words.map((w) => `${w.attrs.number} ${w.attrs.direction}`)).toEqual([
      '1 across',
      '1 down',
      '2 down',
    ]);
  });

  it('keeps answers out of the view: no answer attribute, letters only in the key', async () => {
    for (const name of ['crossword-animals', 'crossword-polish', 'crossword-pictures', 'crossword-largest']) {
      const fixture = getFixture(`crossword/${name}`);
      const { view, words } = await compile(fixture.source);
      expect(leakProbe(fixture.source, view, engine.manifests), name).toEqual([]);
      expect(
        words.every((w) => !Object.hasOwn(w.attrs, 'answer')),
        name,
      ).toBe(true);
      expect(Object.keys(words[0]?.attrs ?? {})).toEqual([
        'id',
        'row',
        'column',
        'direction',
        'number',
        'length',
      ]);
    }
  });

  it('[student] given scoring word, 1 across right and 2 down with one wrong letter grade 1 across correct and 2 down incorrect', async () => {
    const { key } = await compile(ANIMALS);
    const answers: Record<string, string> = {};
    for (const [square, letter] of Object.entries({
      '0-0': 'c',
      '0-1': 'a',
      '0-2': 't',
      '1-2': 'o',
      '2-2': 'g',
      '3-2': 'e',
      '4-2': 'r',
    }))
      answers[await ref(`zoo/${square}`)] = letter;
    const result = engine.grade(key, answers);
    const byId = new Map(result.groups.map((g) => [g.id, g.verdict]));
    expect(byId.get(await ref('zoo/cat'))).toBe('correct');
    expect(byId.get(await ref('zoo/tiger'))).toBe('incorrect');
    // Each word is its own group: the shared T counts in both, and no square's verdict shows. 4 across, DEER, has only
    // the E it shares with 2 down, which says nothing of the student's answer to it.
    expect(byId.get(await ref('zoo/deer'))).toBe('empty');
    expect(byId.get(await ref('zoo/frog'))).toBe('empty');
    expect([result.score, result.max, result.slots]).toEqual([1, 4, {}]);
  });
});

/** A word of a crossword in rows: no place, a key. */
const row = (id: string, answer: string, key: number | null, clue = `Clue ${id}`) =>
  `<astl-crossword-word id="${id}" answer="${answer}"${key === null ? '' : ` key="${key}"`}>${clue}</astl-crossword-word>`;
const rows = (body: string, attrs = '', lang = 'pl') =>
  `<astl-doc lang="${lang}"><astl-crossword id="x" layout="rows"${attrs ? ` ${attrs}` : ''}>${body}</astl-crossword></astl-doc>`;
const SPACE = row('k', 'KOMETA', 2) + row('m', 'MERKURY', 3) + row('b', 'BOLID', 1);

describe('a crossword in rows, and its keyword', () => {
  it('[author] shifts the rows so the key letters stand in one column, numbers them 1 to n, and sizes the grid', async () => {
    const { el, words } = await compile(rows(SPACE));
    // O (2 of KOMETA), R (3 of MERKURY) and B (1 of BOLID) all stand in column 2.
    expect(
      words.map((w) => [w.attrs.number, w.attrs.row, w.attrs.column, w.attrs.direction, w.attrs.key]),
    ).toEqual([
      ['1', '0', '1', 'across', '2'],
      ['2', '1', '0', 'across', '3'],
      ['3', '2', '2', 'across', '1'],
    ]);
    expect([el.attrs.layout, el.attrs.rows, el.attrs.columns]).toEqual(['rows', '3', '7']);
  });

  it('grades each square as a grid does, keyed by the rows the engine placed', async () => {
    const { key } = await compile(rows(SPACE, 'scoring="letter"'));
    const ids = await Promise.all(['0-1', '0-2', '1-0', '1-1', '1-2', '2-2'].map((sq) => ref(`x/${sq}`)));
    expect(Object.keys(key.slots).filter((id) => ids.includes(id))).toEqual(ids);
    expect(ids.map((id) => key.slots[id]?.key.letter)).toEqual(['K', 'O', 'M', 'E', 'R', 'B']);
  });

  it.each([
    [
      'a word without a key',
      rows(row('k', 'KOMETA', 2) + row('m', 'MERKURY', null)),
      'CROSSWORD_KEY_MISSING',
      { word: 'MERKURY' },
    ],
    [
      'a key outside the word',
      rows(row('k', 'KOMETA', 2) + row('b', 'BOLID', 7)),
      'CROSSWORD_KEY_OUTSIDE',
      { word: 'BOLID', key: 7, length: 5 },
    ],
    ['a grid without its size', grid(word('a', 'CAT', 0, 0, 'across'), ''), 'CROSSWORD_SIZE_MISSING', {}],
    [
      'a grid word without a row',
      grid(
        '<astl-crossword-word id="a" answer="CAT" column="0" direction="across">Pet</astl-crossword-word>',
      ),
      'CROSSWORD_PLACE_MISSING',
      { word: 'CAT' },
    ],
    [
      'rows wider than 30 columns',
      rows(row('a', 'ABCDEFGHIJKLMNOPQRST', 20) + row('b', 'ABCDEFGHIJKLMNOPQRST', 1)),
      'CROSSWORD_ROWS_WIDE',
      { rows: 2, columns: 39 },
    ],
  ])('reports %s', (_name, source, code, params) => {
    const issue = found(source).find((i) => i.code === code);
    expect(issue?.severity).toBe('error');
    expect(issue?.params).toMatchObject({ id: 'x', ...params });
  });

  it('[author] checks the keyword: at least two key letters, and the word they spell when the author gives it', () => {
    const one = grid(
      `${word('a', 'CAT', 0, 0, 'across').replace('direction', 'key="1" direction')}`,
      'rows="3" columns="3" keyword="auto"',
    );
    expect(found(one).find((i) => i.code === 'CROSSWORD_KEYWORD_KEYS')?.params).toMatchObject({ keys: 1 });
    expect(errors(rows(SPACE, 'keyword="auto" keyword-answer="orb"'))).toEqual([]);
    expect(
      found(rows(SPACE, 'keyword="type" keyword-answer="OKO"')).find(
        (i) => i.code === 'CROSSWORD_KEYWORD_MISMATCH',
      )?.params,
    ).toMatchObject({ keyword: 'OKO', letters: 'ORB' });
  });

  it('[student] keyword auto: under scoring word, one group more holding the key squares; nothing new to type', async () => {
    const { key, el } = await compile(rows(SPACE, 'keyword="auto" keyword-answer="ORB"'));
    const keyword = key.groups.at(-1);
    expect(keyword?.id).toBe(await ref('x/30-keyword'));
    expect(keyword?.slots).toEqual(await Promise.all(['0-2', '1-2', '2-2'].map((sq) => ref(`x/${sq}`))));
    expect(key.groups).toHaveLength(4);
    expect(el.attrs['keyword-group']).toBe(await ref('x/30-keyword'));
    expect(el.attrs['keyword-cells']).toBeUndefined();
    // The answer to check never reaches the view.
    expect(Object.hasOwn(el.attrs, 'keyword-answer')).toBe(false);
  });

  it('[student] keyword type: a letter slot per box after the squares, its group of them, and their ids in the view', async () => {
    const { key, el, metadata } = await compile(rows(SPACE, 'keyword="type"'));
    const boxes = await Promise.all(['30-0', '30-1', '30-2'].map((sq) => ref(`x/${sq}`)));
    expect(Object.keys(key.slots).slice(-3)).toEqual(boxes);
    expect(boxes.map((id) => key.slots[id]?.key.letter)).toEqual(['O', 'R', 'B']);
    expect(key.groups.at(-1)?.slots).toEqual(boxes);
    expect(el.attrs['keyword-cells']?.split(' ')).toEqual(boxes);
    expect(metadata.maxScore).toBe(4);
    // Scoring letter: three more points; no keyword group, so no id for one.
    const letters = await compile(rows(SPACE, 'keyword="type" scoring="letter"'));
    // 18 squares and 3 boxes.
    expect(letters.metadata.maxScore).toBe(18 + 3);
    expect(letters.el.attrs['keyword-group']).toBeUndefined();
  });

  it('[student] keyword in a grid: the key squares in reading order, each once where two words mark it', async () => {
    const marked = (w: string, key: number) => w.replace('direction=', `key="${key}" direction=`);
    const source = grid(
      marked(word('a', 'SUN', 0, 0, 'across'), 3) +
        marked(word('b', 'NOD', 0, 2, 'down'), 1) +
        marked(word('c', 'SKY', 0, 0, 'down'), 2),
      'rows="3" columns="3" keyword="type"',
    );
    expect(errors(source)).toEqual([]);
    const { key } = await compile(source);
    const boxes = await Promise.all(['30-0', '30-1'].map((sq) => ref(`x/${sq}`)));
    // N at 0-2 (marked twice) comes before K at 1-0.
    expect(boxes.map((id) => key.slots[id]?.key.letter)).toEqual(['N', 'K']);
  });
});

describe('crossword catalogs', () => {
  it('describe every issue code in English and Polish, with every plural category and no em dash', () => {
    const en = crosswordMessages.find((c) => c.locale === 'en');
    const pl = crosswordMessages.find((c) => c.locale === 'pl');
    if (en === undefined || pl === undefined) throw new Error('needs en and pl');
    expect(checkCatalog(en)).toEqual([]);
    expect(checkCatalog(pl)).toEqual([]);
    expect(compareCatalogs(en, pl)).toEqual([]);
    const i18n = createI18n({ catalogs: crosswordMessages });
    const params = {
      id: 'x',
      word: 'KOT',
      other: 'KURA',
      clue: 'Mruczy',
      letter: 'K',
      otherLetter: 'P',
      rows: 5,
      columns: 5,
    };
    for (const code of crosswordManifest.issues) {
      for (const locale of ['en', 'pl']) {
        expect(i18n.t(locale, crosswordManifest.messages, code, params), `${locale} ${code}`).not.toBe(code);
      }
    }
    for (const catalog of crosswordMessages) {
      for (const message of Object.values(catalog.messages)) expect(message).not.toContain(DASH);
    }
  });
});

// Random layouts: a grid of random letters (Latin and Polish), and words cut out of it, so crossing letters always
// agree; words of one direction never share a square.
const LETTERS = [...'ABCDEGHIJKLMNOPRSTUWYZĄĆĘŁŃÓŚŹŻ'];
const layouts = fc
  .record({
    rows: fc.integer({ min: 2, max: 8 }),
    columns: fc.integer({ min: 2, max: 8 }),
    seed: fc.array(fc.constantFrom(...LETTERS), { minLength: 64, maxLength: 64 }),
    words: fc.array(
      fc.record({
        row: fc.nat(7),
        column: fc.nat(7),
        direction: fc.constantFrom<Direction>('across', 'down'),
        length: fc.integer({ min: 2, max: 8 }),
      }),
      { minLength: 1, maxLength: 8 },
    ),
    lower: fc.boolean(),
  })
  .map(({ rows, columns, seed, words, lower }) => {
    const letter = (r: number, c: number) => seed[(r * 8 + c) % 64] as string;
    const taken = new Set<string>();
    const placed = words.flatMap((w, i) => {
      const squares = Array.from({ length: w.length }, (_, k) =>
        w.direction === 'across' ? [w.row, w.column + k] : [w.row + k, w.column],
      ) as [number, number][];
      if (squares.some(([r, c]) => r >= rows || c >= columns || taken.has(`${w.direction} ${r}-${c}`)))
        return [];
      for (const [r, c] of squares) taken.add(`${w.direction} ${r}-${c}`);
      const answer = squares.map(([r, c]) => letter(r, c)).join('');
      return [{ ...w, id: `w${i}`, answer: lower ? answer.toLowerCase() : answer, squares }];
    });
    return { rows, columns, words: placed, letter };
  })
  .filter((l) => l.words.length > 0);

type Layout = typeof layouts extends fc.Arbitrary<infer T> ? T : never;
const sourceOf = (l: Layout, scoring = 'word') =>
  `<astl-doc lang="pl"><astl-crossword id="x" rows="${l.rows}" columns="${l.columns}" scoring="${scoring}">${l.words
    .map((w) => word(w.id, w.answer, w.row, w.column, w.direction))
    .join('')}</astl-crossword></astl-doc>`;

describe('crossword layouts (properties)', () => {
  it('slots are the distinct squares of the words in reading order, holding the letters the words write there', async () => {
    await fc.assert(
      fc.asyncProperty(layouts, async (l) => {
        const { key, el } = await compile(sourceOf(l));
        const squares = [...new Set(l.words.flatMap((w) => w.squares.map(([r, c]) => `${r}-${c}`)))].sort(
          (a, b) => {
            const [r1, c1] = a.split('-').map(Number) as [number, number];
            const [r2, c2] = b.split('-').map(Number) as [number, number];
            return r1 - r2 || c1 - c2;
          },
        );
        expect(Object.keys(key.slots)).toEqual(await Promise.all(squares.map((s) => ref(`x/${s}`))));
        expect(Object.values(key.slots).map((s) => s.key.letter)).toEqual(
          squares.map((s) => l.letter(...(s.split('-').map(Number) as [number, number]))),
        );
        expect(el.attrs.cells?.split(' ')).toEqual(Object.keys(key.slots));
      }),
      { seed: SEED, numRuns: 60 },
    );
  });

  it('numbers distinct first squares 1 to n in reading order and lists across before down, by number', async () => {
    await fc.assert(
      fc.asyncProperty(layouts, async (l) => {
        const { words } = await compile(sourceOf(l));
        const starts = [...new Set(l.words.map((w) => w.row * 100 + w.column))].sort((a, b) => a - b);
        for (const w of words) {
          const start = Number(w.attrs.row) * 100 + Number(w.attrs.column);
          expect(Number(w.attrs.number)).toBe(starts.indexOf(start) + 1);
        }
        const order = words.map(
          (w) => [w.attrs.direction === 'down' ? 1 : 0, Number(w.attrs.number)] as const,
        );
        expect(order).toEqual([...order].sort((a, b) => a[0] - b[0] || a[1] - b[1]));
      }),
      { seed: SEED, numRuns: 60 },
    );
  });

  it('the solution, in small or capital letters, scores every point in every mode, and nothing scores nothing', async () => {
    await fc.assert(
      fc.asyncProperty(layouts, fc.constantFrom('word', 'letter', 'whole'), async (l, scoring) => {
        const { key } = await compile(sourceOf(l, scoring));
        const solution = engine.solution(key);
        const small = Object.fromEntries(
          Object.entries(solution).map(([id, v]) => [id, v.toLocaleLowerCase('pl')]),
        );
        const squares = Object.keys(key.slots).length;
        const max = scoring === 'word' ? l.words.length : scoring === 'letter' ? squares : 1;
        for (const answers of [solution, small]) {
          const result = engine.grade(key, answers);
          expect([result.score, result.max, result.correct]).toEqual([max, max, true]);
        }
        const none = engine.grade(key, {});
        expect([none.score, none.counts.empty === none.counts.total]).toEqual([0, true]);
      }),
      { seed: SEED, numRuns: 60 },
    );
  });

  it('a word has no answer until every square of it holds a letter, whatever the words that cross it left there', async () => {
    await fc.assert(
      fc.asyncProperty(
        layouts,
        // Each square, in the order of the slots: left empty, the right letter or a wrong one.
        fc.array(fc.constantFrom('', 'right', 'wrong'), { minLength: 64, maxLength: 64 }),
        async (l, plan) => {
          const { key } = await compile(sourceOf(l));
          const solution = engine.solution(key);
          const ids = Object.keys(key.slots);
          const of = new Map(ids.map((id, i) => [id, plan[i % plan.length] as string]));
          const answers = Object.fromEntries(
            ids.flatMap((id) => {
              const right = solution[id] as string;
              const what = of.get(id);
              return what === '' ? [] : [[id, what === 'right' ? right : right === 'Q' ? 'X' : 'Q']];
            }),
          );
          const result = engine.grade(key, answers);
          for (const [i, group] of key.groups.entries()) {
            const squares = group.slots.map((id) => of.get(id));
            const expected = squares.includes('')
              ? 'empty'
              : squares.includes('wrong')
                ? 'incorrect'
                : 'correct';
            const { verdict, score } = result.groups[i] ?? {};
            expect([verdict, score]).toEqual([expected, expected === 'correct' ? 1 : 0]);
          }
        },
      ),
      { seed: SEED, numRuns: 60 },
    );
  });
});
