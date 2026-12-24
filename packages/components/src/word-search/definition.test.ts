/**
 * `astl-word-search` on the engine side: validation codes, slots and keys, the view, no leaks, the catalogs, and
 * property tests for the grid generator (the brief's Gherkin scenario "[author] the generator is deterministic").
 */
import {
  type AnswerKey,
  checkCatalog,
  compareCatalogs,
  createI18n,
  type ElementNode,
  isElement,
  type Node,
} from '@astl/core';
import { createEngine, parseHtml } from '@astl/engine';
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { builtInDefinitions } from '../definitions.js';
import { conformanceEngine, getFixture } from '../testing/fixtures.js';
import { wordSearchManifest } from './manifest.js';
import { wordSearchMessages } from './messages.js';
import { type Cell, lineCells, parseSpan } from './span.js';

const engine = conformanceEngine();
const DASH = String.fromCodePoint(0x2014);
const textOf = (el: ElementNode) => el.children.map((n) => (n.type === 'text' ? n.value : '')).join('');
const SEED = Number(process.env.FC_SEED ?? 20261030);
/** Row and column steps by direction attribute. */
const STEPS: Readonly<Record<string, string>> = {
  right: '0,1',
  down: '1,0',
  'down-right': '1,1',
  left: '0,-1',
  up: '-1,0',
  'up-left': '-1,-1',
  'down-left': '1,-1',
  'up-right': '-1,1',
};
const DIRECTIONS = Object.keys(STEPS);

const word = (id: string, text: string, hidden?: string) =>
  `<astl-search-word id="${id}"${hidden === undefined ? '' : ` word="${hidden}"`}>${text}</astl-search-word>`;
const task = (attrs: string, body: string, lang = 'pl') =>
  `<astl-doc lang="${lang}"><astl-word-search id="ws"${attrs}>${body}</astl-word-search></astl-doc>`;
const found = (attrs: string, body: string) =>
  engine
    .validate(task(attrs, body))
    .issues.map((i) => ({ code: i.code, severity: i.severity, tag: i.at.tag, params: i.params }));

function elementOf(view: string): ElementNode {
  const walk = (nodes: readonly Node[]): ElementNode | null => {
    for (const node of nodes) {
      if (!isElement(node)) continue;
      if (node.tag === 'astl-word-search') return node;
      const inner = walk(node.children);
      if (inner !== null) return inner;
    }
    return null;
  };
  return walk(parseHtml(view)) as ElementNode;
}

/** The compiled view's grid and entries, and each entry's key spans. */
async function compile(source: string, salt = 's', compiler = engine) {
  const result = await compiler.compile(source, { salt });
  if (!result.ok) throw new Error(JSON.stringify(result.issues.map((i) => i.code)));
  const el = elementOf(result.view);
  const rows = (el.attrs.grid ?? '').split(' ').map((row) => [...row]);
  const entries = el.children.filter((n): n is ElementNode => isElement(n, 'astl-search-word'));
  const spans = entries.map(
    (entry) => (result.key.slots[entry.attrs.id ?? '']?.key.accept as string[]) ?? [],
  );
  return { ...result, el, rows, entries, spans };
}

/** Letters along a span of the grid. */
function readSpan(rows: readonly string[][], span: string): string {
  const ends = parseSpan(span) as readonly [Cell, Cell];
  return (lineCells(ends[0], ends[1], rows.length, rows[0]?.length) ?? [])
    .map(([r, c]) => rows[r]?.[c])
    .join('');
}

/**
 * How often `letters` reads in the grid in any of the 8 directions, counted independently of the generator: every
 * row, column and diagonal as a string, searched forwards and backwards (a palindrome only once per line).
 */
function count(rows: readonly string[][], letters: string): number {
  const n = rows.length;
  const lines: string[][] = [];
  for (let i = 0; i < n; i++) {
    lines.push(rows[i] as string[]);
    lines.push(rows.map((row) => row[i] as string));
  }
  for (let k = -(n - 1); k <= n - 1; k++) {
    const down: string[] = [];
    const up: string[] = [];
    for (let r = 0; r < n; r++) {
      const c = r + k;
      if (c >= 0 && c < n) down.push(rows[r]?.[c] as string);
      const a = n - 1 - r - k;
      if (a >= 0 && a < n) up.push(rows[r]?.[a] as string);
    }
    lines.push(down, up);
  }
  return occurrences(lines, letters);
}

/** How often `letters` reads in `lines`, forwards and backwards. */
function occurrences(lines: readonly string[][], letters: string): number {
  const target = [...letters];
  const palindrome = target.join('') === [...target].reverse().join('');
  let total = 0;
  for (const line of lines) {
    for (const way of palindrome ? [line] : [line, [...line].reverse()]) {
      for (let i = 0; i + target.length <= way.length; i++) {
        if (target.every((ch, j) => way[i + j] === ch)) total++;
      }
    }
  }
  return total;
}

describe('word search validation', () => {
  it.each([
    ['an entry without a word', word('a', 'kot') + word('b', ' '), 'WORD_SEARCH_WORD_EMPTY', { word: 'b' }],
    [
      'a clue with an empty hidden word',
      word('a', 'kot') + word('b', 'Szczeka', ' '),
      'WORD_SEARCH_WORD_EMPTY',
      { word: 'b' },
    ],
    [
      'a word with a space',
      word('a', 'lody waniliowe'),
      'WORD_SEARCH_WORD_LETTERS',
      { word: 'lody waniliowe' },
    ],
    ['a word with a digit', word('a', 'r2d2'), 'WORD_SEARCH_WORD_LETTERS', { word: 'r2d2' }],
    [
      'a hidden word with a hyphen',
      word('a', 'Pół człowiek', 'pół-koń'),
      'WORD_SEARCH_WORD_LETTERS',
      { word: 'pół-koń' },
    ],
    [
      'a one-letter word',
      word('a', 'kot') + word('b', 'a'),
      'WORD_SEARCH_WORD_LENGTH',
      { word: 'a', max: 20 },
    ],
    [
      'a word longer than 20 letters',
      word('a', 'dziesięciokilometrowego'),
      'WORD_SEARCH_WORD_LENGTH',
      { word: 'dziesięciokilometrowego', max: 20 },
    ],
    [
      'the same word twice, in any case',
      word('a', 'Kot') + word('b', 'Miauczy', 'KOT'),
      'WORD_SEARCH_WORD_DUPLICATE',
      { word: 'KOT' },
    ],
    [
      'a word inside another',
      word('a', 'kot') + word('b', 'kotek'),
      'WORD_SEARCH_WORD_INSIDE',
      { word: 'kot', other: 'kotek' },
    ],
    [
      'a word inside another read backwards',
      word('a', 'koala') + word('b', 'lao'),
      'WORD_SEARCH_WORD_INSIDE',
      { word: 'lao', other: 'koala' },
    ],
    [
      'a word that is another one backwards',
      word('a', 'kot') + word('b', 'tok'),
      'WORD_SEARCH_WORD_INSIDE',
      { word: 'tok', other: 'kot' },
    ],
    [
      'a clue without text',
      word('a', 'kot') + word('b', ' <em> </em> ', 'mysz'),
      'WORD_SEARCH_CLUE_EMPTY',
      { word: 'mysz' },
    ],
    [
      'a clue with only a decorative picture',
      word('a', 'kot') + word('b', '<img src="https://example.org/m.png" alt="">', 'mysz'),
      'WORD_SEARCH_CLUE_EMPTY',
      { word: 'mysz' },
    ],
    [
      'a link in a clue',
      word('a', 'kot') + word('b', 'Lubi <a href="https://example.org">ser</a>', 'mysz'),
      'WORD_SEARCH_LINK',
      { text: 'Lubi ser' },
    ],
  ])('reports %s', (_name, body, code, params) => {
    expect(found('', body)).toEqual([
      { code, severity: 'error', tag: 'astl-search-word', params: { id: 'ws', ...params } },
    ]);
  });

  it('measures words against a fixed size: at most as many letters as the grid has columns', () => {
    expect(found(' size="5"', word('a', 'kot') + word('b', 'krowy'))).toEqual([]);
    expect(found(' size="5"', word('a', 'kot') + word('b', 'kaczka'))).toEqual([
      {
        code: 'WORD_SEARCH_WORD_LENGTH',
        severity: 'error',
        tag: 'astl-search-word',
        params: { id: 'ws', word: 'kaczka', max: 5 },
      },
    ]);
  });

  it('reports words that do not fit on the element, with the size of the grid', () => {
    const body = ['abcde', 'fghij', 'klmno', 'pqrst', 'uvwxy', 'zabcd']
      .map((w, i) => word(`w${i}`, w))
      .join('');
    expect(found(' size="5"', body)).toEqual([
      {
        code: 'WORD_SEARCH_NO_FIT',
        severity: 'error',
        tag: 'astl-word-search',
        params: { id: 'ws', size: 5 },
      },
    ]);
  });

  it('[author] fits words in a line by their letters: all of them in as many letters, one letter less is an error', () => {
    const body = ['abcde', 'fghij', 'klm'].map((w, i) => word(`w${i}`, w)).join('');
    expect(found(' layout="line" length="13"', body)).toEqual([]);
    expect(found(' layout="line" length="12"', body)).toEqual([
      {
        code: 'WORD_SEARCH_LINE_NO_FIT',
        severity: 'error',
        tag: 'astl-word-search',
        params: { id: 'ws', length: 12 },
      },
    ]);
    // A word longer than the line is the one to shorten.
    expect(found(' layout="line" length="10"', word('a', 'krowa') + word('b', 'lokomotywownia'))).toEqual([
      {
        code: 'WORD_SEARCH_WORD_LENGTH',
        severity: 'error',
        tag: 'astl-search-word',
        params: { id: 'ws', word: 'lokomotywownia', max: 10 },
      },
    ]);
    // As in a grid, no word has more than 20 letters.
    expect(found(' layout="line" length="60"', word('a', 'dziesięciokilometrowego'))).toMatchObject([
      { code: 'WORD_SEARCH_WORD_LENGTH', params: { max: 20 } },
    ]);
  });

  it('warns about an empty prompt and accepts a picture clue with alt text, letters of any case and a palindrome', () => {
    const body =
      '<astl-prompt> </astl-prompt>' +
      word('a', 'Ż<b>ó</b>łw') +
      word('b', '<img src="https://example.org/k.png" alt="Śpiący kot" width="40" height="40">', 'kot') +
      word('c', 'kajak');
    expect(found('', body)).toEqual([
      { code: 'WORD_SEARCH_PROMPT_EMPTY', severity: 'warning', tag: 'astl-prompt', params: { id: 'ws' } },
    ]);
  });

  it('leaves manifest rules to the engine: word counts, ids, the size range, direction booleans, scoring', () => {
    const codes = (attrs: string, body: string) => found(attrs, body).map((i) => i.code);
    const words = (n: number) =>
      Array.from({ length: n }, (_, i) => word(`w${i}`, `ab${'cdefghijklmnoprstuwy'[i]}`)).join('');
    expect(codes('', '<astl-prompt>Nic</astl-prompt>')).toEqual(['CHILD_COUNT']);
    expect(codes('', words(20))).toEqual([]);
    expect(codes('', words(21))).toEqual(['CHILD_COUNT']);
    expect(codes(' size="4"', word('a', 'kot'))).toEqual(['ATTRIBUTE_INVALID']);
    expect(codes(' size="21"', word('a', 'kot'))).toEqual(['ATTRIBUTE_INVALID']);
    expect(codes(' up="false"', word('a', 'kot'))).toEqual(['ATTRIBUTE_INVALID']);
    expect(codes(' scoring="half"', word('a', 'kot'))).toEqual(['SCORING_MODE_INVALID']);
    expect(codes('', '<astl-search-word>kot</astl-search-word>')).toEqual(['ID_MISSING']);
    expect(codes('', word('a', 'kot') + word('a', 'pies'))).toEqual(['ID_DUPLICATE']);
    expect(codes(' layout="snake"', word('a', 'kot'))).toEqual(['ATTRIBUTE_INVALID']);
    expect(codes(' layout="line" length="9"', word('a', 'kot'))).toEqual(['ATTRIBUTE_INVALID']);
    expect(codes(' layout="line" length="201"', word('a', 'kot'))).toEqual(['ATTRIBUTE_INVALID']);
  });
});

describe('word search slots and view', () => {
  const ANIMALS =
    word('kot', 'kot') + word('pies', 'Pies') + word('mysz', 'Mała, <em>szara</em>, lubi ser', 'mysz');

  it('grades one text slot per word in list order: the span from its first letter, and back', async () => {
    const result = await compile(task('', ANIMALS));
    expect(result.key.groups[0]).toMatchObject({ rule: 'proportional', points: 1 });
    expect(Object.keys(result.key.slots)).toEqual(result.entries.map((e) => e.attrs.id));
    for (const [i, accept] of result.spans.entries()) {
      const [first, back] = accept;
      expect(readSpan(result.rows, first as string)).toBe(['KOT', 'PIES', 'MYSZ'][i]);
      const ends = parseSpan(first as string) as readonly [Cell, Cell];
      expect(back).toBe(`r${ends[1][0] + 1}c${ends[1][1] + 1}-r${ends[0][0] + 1}c${ends[0][1] + 1}`);
    }
    const slot = Object.values(result.key.slots)[0];
    expect(slot?.kind).toBe('text');
    expect(slot?.key.lang).toBe('pl');
  });

  it('writes the letters, the prompt and the entries: listed words in capitals, clues marked, nothing secret', async () => {
    const result = await compile(task(' size="7" up left', `<astl-prompt>Szukaj!</astl-prompt>${ANIMALS}`));
    expect(Object.keys(result.el.attrs)).toEqual(['id', 'v', 'grid']);
    expect(result.rows).toHaveLength(7);
    expect(result.rows.every((row) => row.length === 7)).toBe(true);
    expect(
      result.entries.map((e) => [
        Object.keys(e.attrs),
        e.children.map((n) => (n.type === 'text' ? n.value : n.tag)),
      ]),
    ).toEqual([
      [['id'], ['KOT']],
      [['id'], ['PIES']],
      [
        ['id', 'clue'],
        ['Mała, ', 'em', ', lubi ser'],
      ],
    ]);
    // Neither where the words are nor a clue's word: only the letters students read.
    expect(result.view).not.toMatch(/word=|size=|\bup\b|r\dc\d|MYSZ|mysz/);
  });

  it('keeps the grid for any secret and salt: it is generated from the source alone', async () => {
    const other = createEngine({ components: builtInDefinitions, secret: 'another-secret-of-the-host' });
    const source = task('', ANIMALS);
    const a = await compile(source, 's');
    const b = await compile(source, 'another salt', other);
    expect(b.el.attrs.grid).toBe(a.el.attrs.grid);
    expect(b.spans).toEqual(a.spans);
    expect(b.el.attrs.id).not.toBe(a.el.attrs.id);
  });

  it('changes the grid with the id, the words, the size or the directions, never with a clue text', async () => {
    const grid = async (source: string) => (await compile(source)).el.attrs.grid;
    const base = await grid(task('', ANIMALS));
    expect(await grid(task('', ANIMALS.replace('lubi ser', 'je ser')))).toBe(base);
    expect(await grid(task(' right down down-right', ANIMALS))).toBe(base);
    const others = [
      task('', ANIMALS).replace('id="ws"', 'id="ws2"'),
      task('', ANIMALS.replace('>Pies<', '>Psy<')),
      task(' size="9"', ANIMALS),
      task(' left up', ANIMALS),
    ];
    for (const source of others) expect(await grid(source)).not.toBe(base);
  });

  it('writes a line as one row of letters, and says that it is one; its length stays private', async () => {
    const result = await compile(
      task(' layout="line" length="30"', `<astl-prompt>Szukaj!</astl-prompt>${ANIMALS}`),
    );
    expect(Object.keys(result.el.attrs)).toEqual(['id', 'v', 'layout', 'grid']);
    expect(result.el.attrs.layout).toBe('line');
    expect(result.rows.map((row) => row.length)).toEqual([30]);
    expect(result.view).not.toMatch(/word=|length=|r\dc\d|MYSZ,|mysz/);
    // The same slots as in a grid: a word's first and last letter in the row, either way.
    expect(result.key.groups[0]).toMatchObject({ rule: 'proportional', points: 1 });
    for (const [i, [first, back]] of result.spans.entries()) {
      expect(readSpan(result.rows, first as string)).toBe(['KOT', 'PIES', 'MYSZ'][i]);
      expect(readSpan(result.rows, back as string)).toBe(['TOK', 'SEIP', 'ZSYM'][i]);
      expect(first).toMatch(/^r1c\d+-r1c\d+$/);
    }
  });

  it('changes a line with the id, the words, its length or its own directions; what only a grid has changes nothing', async () => {
    const line = async (attrs: string, body = ANIMALS) =>
      (await compile(task(` layout="line"${attrs}`, body))).el.attrs.grid;
    const base = await line('');
    // Twice the letters of the words: 11.
    expect(base).toHaveLength(22);
    for (const attrs of [' right', ' size="12"', ' down down-right up', ' length="22"'])
      expect(await line(attrs), attrs).toBe(base);
    for (const attrs of [' left', ' right left', ' length="23"'])
      expect(await line(attrs), attrs).not.toBe(base);
    expect(await line('', ANIMALS.replace('>Pies<', '>Psy<'))).not.toBe(base);
    // And in a grid, the length of a line.
    const grid = async (attrs: string) => (await compile(task(attrs, ANIMALS))).el.attrs.grid;
    expect(await grid(' length="40"')).toBe(await grid(''));
    expect(await grid(' layout="grid"')).toBe(await grid(''));
  });

  it('grades the reversed span the same, per word by default and all or nothing with scoring="all"', async () => {
    for (const [attrs, rule, partial] of [
      ['', 'proportional', 0.666667],
      [' scoring="all" points="3"', 'all-correct', 0],
    ] as const) {
      const result = await compile(task(attrs, ANIMALS));
      const key = result.key as AnswerKey;
      expect(key.groups[0]?.rule).toBe(rule);
      const slots = Object.keys(key.slots);
      const answers = (pick: (accept: string[]) => string) =>
        Object.fromEntries(slots.map((id, i) => [id, pick(result.spans[i] as string[])]));
      const forward = engine.grade(
        key,
        answers((a) => a[0] as string),
      );
      const backward = engine.grade(
        key,
        answers((a) => a[1] as string),
      );
      expect(backward).toEqual(forward);
      expect(forward.correct).toBe(true);
      const two = engine.grade(key, {
        [slots[0] as string]: result.spans[0]?.[1] ?? '',
        [slots[1] as string]: result.spans[1]?.[0] ?? '',
      });
      expect(two.score).toBe(partial);
      // The span of another word, a line that is not straight and an empty answer score nothing.
      const wrong = engine.grade(key, {
        [slots[0] as string]: result.spans[1]?.[0] ?? '',
        [slots[1] as string]: 'r1c1-r2c3',
      });
      expect(wrong.score).toBe(0);
    }
  });
});

describe('word search catalogs', () => {
  it('describe every issue code in English and Polish, with every plural category and no em dash', () => {
    const en = wordSearchMessages.find((c) => c.locale === 'en');
    const pl = wordSearchMessages.find((c) => c.locale === 'pl');
    if (en === undefined || pl === undefined) throw new Error('needs en and pl');
    expect(checkCatalog(en)).toEqual([]);
    expect(checkCatalog(pl)).toEqual([]);
    expect(compareCatalogs(en, pl)).toEqual([]);
    const i18n = createI18n({ catalogs: wordSearchMessages });
    for (const code of wordSearchManifest.issues) {
      for (const locale of ['en', 'pl']) {
        const text = i18n.t(locale, wordSearchManifest.messages, code, {
          id: 'ws',
          word: 'KOT',
          other: 'KOTEK',
          text: 'x',
          max: 5,
          size: 5,
          length: 12,
        });
        expect(text, `${locale} ${code}`).not.toBe(code);
      }
    }
    for (const catalog of wordSearchMessages) {
      for (const message of Object.values(catalog.messages)) expect(message).not.toContain(DASH);
    }
  });
});

// Random puzzles: 1 to 8 words of 2 to 7 letters (Latin and Polish), an automatic or fixed size, any directions, some
// words as clues. Sources with other errors than "the words do not fit" are skipped.
const LETTERS = [...'ABCDEFGHIJKLMNOPRSTUWYZĄĆĘŁŃÓŚŹŻ'];
const puzzles = fc.record({
  words: fc.uniqueArray(
    fc.array(fc.constantFrom(...LETTERS), { minLength: 2, maxLength: 7 }).map((l) => l.join('')),
    { minLength: 1, maxLength: 8 },
  ),
  size: fc.option(fc.integer({ min: 5, max: 12 }), { nil: null }),
  directions: fc.subarray(DIRECTIONS),
  clues: fc.array(fc.boolean(), { minLength: 8, maxLength: 8 }),
  id: fc.stringMatching(/^[a-z][a-z0-9-]{0,6}$/),
});
type Puzzle = typeof puzzles extends fc.Arbitrary<infer T> ? T : never;

function sourceOf(p: Puzzle): string {
  const attrs = (p.size === null ? '' : ` size="${p.size}"`) + p.directions.map((d) => ` ${d}`).join('');
  const body = p.words
    .map((w, i) => (p.clues[i] ? word(`w${i}`, `Wskazówka ${i + 1}`, w.toLowerCase()) : word(`w${i}`, w)))
    .join('');
  return `<astl-doc lang="pl"><astl-word-search id="${p.id}"${attrs}>${body}</astl-word-search></astl-doc>`;
}

const runs = (numRuns: number) => ({ seed: SEED, numRuns });

describe('word search generator', () => {
  it('[author] given 8 words and the default directions, the same source always gives the same grid, every word once', async () => {
    const source = getFixture('word-search/word-search-polish').source;
    const other = createEngine({ components: builtInDefinitions, secret: 'another-secret-of-the-host' });
    const compiled = await Promise.all([
      compile(source, 'a'),
      compile(source, 'b'),
      compile(source, 'c', other),
    ]);
    expect(new Set(compiled.map((c) => c.el.attrs.grid)).size).toBe(1);
    const [first] = compiled;
    expect(first?.entries).toHaveLength(8);
    for (const entry of first?.entries ?? []) expect(count(first?.rows ?? [], textOf(entry))).toBe(1);
    // Only the default directions: right, down and down-right.
    for (const [span] of first?.spans ?? []) {
      const [[r1, c1], [r2, c2]] = parseSpan(span as string) as readonly [Cell, Cell];
      expect([Math.sign(r2 - r1), Math.sign(c2 - c1)].join()).toMatch(/^(0,1|1,0|1,1)$/);
    }
  });
});

describe('word search generator (properties)', () => {
  it('[author] the same source always gives the same grid, and validation and compilation agree on "fits"', async () => {
    await fc.assert(
      fc.asyncProperty(puzzles, fc.string({ maxLength: 8 }), async (p, salt) => {
        const source = sourceOf(p);
        const issues = engine.validate(source).issues.filter((i) => i.severity === 'error');
        fc.pre(issues.every((i) => i.code === 'WORD_SEARCH_NO_FIT'));
        const compiled = await engine.compile(source, { salt });
        expect(compiled.ok).toBe(issues.length === 0);
        if (!compiled.ok) {
          expect(compiled.issues.map((i) => i.code)).toEqual(['WORD_SEARCH_NO_FIT']);
          return;
        }
        const again = await compile(source, `${salt}!`);
        expect(elementOf(compiled.view).attrs.grid).toBe(again.el.attrs.grid);
      }),
      runs(150),
    );
  });

  it('[author] every word reads exactly once in any of the 8 directions, where its key says, in an allowed direction', async () => {
    let compiled = 0;
    await fc.assert(
      fc.asyncProperty(puzzles, async (p) => {
        const source = sourceOf(p);
        fc.pre(engine.validate(source).issues.every((i) => i.severity !== 'error'));
        const { rows, spans } = await compile(source);
        compiled++;
        const allowed = (p.directions.length > 0 ? p.directions : ['right', 'down', 'down-right']).map(
          (d) => STEPS[d],
        );
        for (const [i, w] of p.words.entries()) {
          expect(count(rows, w), `${w} in\n${rows.map((r) => r.join('')).join('\n')}`).toBe(1);
          const [first] = spans[i] as string[];
          expect(readSpan(rows, first as string)).toBe(w);
          const [[r1, c1], [r2, c2]] = parseSpan(first as string) as readonly [Cell, Cell];
          const steps = Math.max(Math.abs(r2 - r1), Math.abs(c2 - c1));
          expect(allowed).toContain([(r2 - r1) / steps, (c2 - c1) / steps].join());
        }
      }),
      runs(150),
    );
    expect(compiled).toBeGreaterThan(100);
  });

  it('fills free cells with A to Z and the letters of the words only, in a square of the expected size', async () => {
    await fc.assert(
      fc.asyncProperty(puzzles, async (p) => {
        const source = sourceOf(p);
        fc.pre(engine.validate(source).issues.every((i) => i.severity !== 'error'));
        const { rows } = await compile(source);
        const letters = p.words.reduce((n, w) => n + [...w].length, 0);
        const longest = Math.max(...p.words.map((w) => [...w].length));
        const size = p.size ?? Math.min(20, Math.max(6, longest + 1, Math.ceil(Math.sqrt(2 * letters))));
        expect(rows.map((r) => r.length)).toEqual(Array(size).fill(size));
        const alphabet = new Set([...'ABCDEFGHIJKLMNOPQRSTUVWXYZ', ...p.words.join('')]);
        expect(rows.flat().filter((ch) => !alphabet.has(ch))).toEqual([]);
      }),
      runs(100),
    );
  });

  it('grades the reversed span of every word the same as its span', async () => {
    await fc.assert(
      fc.asyncProperty(puzzles, fc.array(fc.boolean(), { minLength: 8, maxLength: 8 }), async (p, back) => {
        const source = sourceOf(p);
        fc.pre(engine.validate(source).issues.every((i) => i.severity !== 'error'));
        const { key, spans } = await compile(source);
        const ids = Object.keys(key.slots);
        const forward = Object.fromEntries(ids.map((id, i) => [id, spans[i]?.[0] ?? '']));
        const mixed = Object.fromEntries(ids.map((id, i) => [id, spans[i]?.[back[i] ? 1 : 0] ?? '']));
        expect(engine.grade(key, mixed)).toEqual(engine.grade(key, forward));
      }),
      runs(100),
    );
  });
});

// Lines: 1 to 8 of the words above, an automatic length or one that holds them all, from none to 40 letters to spare.
const linePuzzles = fc.record({
  words: fc.uniqueArray(
    fc.array(fc.constantFrom(...LETTERS), { minLength: 2, maxLength: 7 }).map((l) => l.join('')),
    { minLength: 1, maxLength: 8 },
  ),
  spare: fc.option(fc.integer({ min: 0, max: 40 }), { nil: null }),
  directions: fc.subarray(DIRECTIONS),
});
const lettersIn = (words: readonly string[]) => words.reduce((n, w) => n + [...w].length, 0);

describe('word search line generator (properties)', () => {
  it('[author] a line holds its words whenever it has their letters: each reads once, where its key says, in an allowed direction, and no two share a letter', async () => {
    let compiled = 0;
    await fc.assert(
      fc.asyncProperty(linePuzzles, async ({ words, spare, directions }) => {
        const letters = lettersIn(words);
        const length = spare === null ? null : Math.max(10, letters + spare);
        const attrs = [
          ' layout="line"',
          ...(length === null ? [] : [`length="${length}"`]),
          ...directions,
        ].join(' ');
        const source = task(attrs, words.map((w, i) => word(`w${i}`, w)).join(''));
        const errors = engine.validate(source).issues.filter((i) => i.severity === 'error');
        // Two random words may stand in one another; that they fit is never the question.
        fc.pre(errors.every((i) => i.code !== 'WORD_SEARCH_WORD_INSIDE'));
        expect(errors).toEqual([]);
        const { rows, spans } = await compile(source);
        compiled++;
        expect(rows.map((row) => row.length)).toEqual([length ?? Math.min(200, Math.max(10, 2 * letters))]);
        const alphabet = new Set([...'ABCDEFGHIJKLMNOPQRSTUVWXYZ', ...words.join('')]);
        expect(rows.flat().filter((ch) => !alphabet.has(ch))).toEqual([]);
        const own = directions.filter((d) => d === 'right' || d === 'left');
        const allowed = own.length > 0 ? own : ['right'];
        const taken = new Set<number>();
        for (const [i, w] of words.entries()) {
          expect(occurrences(rows, w), `${w} in ${rows[0]?.join('')}`).toBe(1);
          const [first] = spans[i] as string[];
          expect(readSpan(rows, first as string)).toBe(w);
          const [[, from], [, to]] = parseSpan(first as string) as readonly [Cell, Cell];
          expect(allowed).toContain(to > from ? 'right' : 'left');
          for (let c = Math.min(from, to); c <= Math.max(from, to); c++) {
            expect(taken.has(c), `letter ${c + 1} in two words`).toBe(false);
            taken.add(c);
          }
        }
      }),
      runs(200),
    );
    expect(compiled).toBeGreaterThan(150);
  });

  it('[author] both directions written: some words read back, some forth', async () => {
    const words = ['banan', 'gruszka', 'jabłko', 'malina', 'porzeczka', 'truskawka', 'wiśnia', 'śliwka'];
    const { spans } = await compile(
      task(' layout="line" right left', words.map((w, i) => word(`w${i}`, w)).join('')),
    );
    const ways = spans.map(([first]) => {
      const [[, from], [, to]] = parseSpan(first as string) as readonly [Cell, Cell];
      return to > from ? 'right' : 'left';
    });
    expect(new Set(ways)).toEqual(new Set(['right', 'left']));
  });
});
