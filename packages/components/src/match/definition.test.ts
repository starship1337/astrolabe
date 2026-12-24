import { checkCatalog, compareCatalogs, createI18n, isOpaqueId } from '@astl/core';
import { describe, expect, it } from 'vitest';
import { conformanceEngine } from '../testing/fixtures.js';
import { matchManifest } from './manifest.js';
import { matchMessages } from './messages.js';

const engine = conformanceEngine();
const DASH = String.fromCodePoint(0x2014);

const row = (id: string, column: string | null, text: string) =>
  `<astl-row id="${id}"${column === null ? '' : ` column="${column}"`}>${text}</astl-row>`;
const column = (id: string, text: string) => `<astl-column id="${id}">${text}</astl-column>`;
const FRUIT_VEG = column('fruit', 'fruit') + column('veg', 'vegetable');
const task = (attrs: string, body: string) =>
  `<astl-doc lang="en"><astl-match id="m1"${attrs}>${body}</astl-match></astl-doc>`;
const found = (attrs: string, body: string) =>
  engine
    .validate(task(attrs, body))
    .issues.map((i) => ({ code: i.code, severity: i.severity, tag: i.at.tag, params: i.params }));

async function compile(attrs: string, body: string, salt = 's') {
  const result = await engine.compile(task(attrs, body), { salt });
  if (!result.ok) throw new Error(JSON.stringify(result.issues));
  const ids = (tag: string) =>
    [...result.view.matchAll(new RegExp(`<${tag} id="(k[a-z2-7]{16})"[^>]*>([^<]*)`, 'g'))].map((m) => ({
      id: m[1] ?? '',
      text: m[2] ?? '',
    }));
  return { ...result, rows: ids('astl-row'), columns: ids('astl-column') };
}

describe('match validation', () => {
  it.each([
    [
      'an empty row',
      FRUIT_VEG + row('a', 'fruit', 'apple') + row('b', 'veg', '<em> </em>'),
      'MATCH_ROW_EMPTY',
      'error',
      'astl-row',
      { row: 'b' },
    ],
    [
      'two rows with the same text and column',
      FRUIT_VEG + row('a', 'fruit', 'Pear') + row('b', 'fruit', ' pear. '),
      'MATCH_ROW_DUPLICATE',
      'warning',
      'astl-row',
      { text: 'pear.' },
    ],
    [
      'two rows with the same text and different columns',
      FRUIT_VEG + row('a', 'fruit', 'Pear') + row('b', 'veg', 'PEAR'),
      'MATCH_ROW_AMBIGUOUS',
      'error',
      'astl-row',
      { text: 'PEAR' },
    ],
    [
      'a row matching a column that does not exist',
      FRUIT_VEG + row('a', 'fruits', 'apple'),
      'MATCH_ROW_COLUMN_UNKNOWN',
      'error',
      'astl-row',
      { row: 'apple', column: 'fruits' },
    ],
    [
      'a row matching another row',
      FRUIT_VEG + row('a', 'fruit', 'apple') + row('b', 'a', 'pear'),
      'MATCH_ROW_COLUMN_UNKNOWN',
      'error',
      'astl-row',
      { row: 'pear', column: 'a' },
    ],
    [
      'an empty column',
      column('fruit', 'fruit') + column('veg', ' ') + row('a', 'fruit', 'apple'),
      'MATCH_COLUMN_EMPTY',
      'error',
      'astl-column',
      { column: 'veg' },
    ],
    [
      'two columns with the same text',
      column('fruit', 'Fruit') + column('more', 'fruit!') + row('a', 'fruit', 'apple'),
      'MATCH_COLUMN_DUPLICATE',
      'error',
      'astl-column',
      { text: 'fruit!' },
    ],
    [
      'a link in a row',
      FRUIT_VEG + row('a', 'fruit', 'apple (<a href="https://example.org/apple">more</a>)'),
      'MATCH_LINK',
      'error',
      'astl-row',
      { text: 'apple (more)' },
    ],
    [
      'a link in a column',
      column('fruit', '<a href="https://example.org/fruit">fruit</a>') +
        column('veg', 'vegetable') +
        row('a', 'fruit', 'apple'),
      'MATCH_LINK',
      'error',
      'astl-column',
      { text: 'fruit' },
    ],
    [
      'an empty prompt',
      `<astl-prompt> </astl-prompt>${FRUIT_VEG}${row('a', 'fruit', 'apple')}`,
      'MATCH_PROMPT_EMPTY',
      'warning',
      'astl-prompt',
      {},
    ],
  ])('reports %s', (_name, body, code, severity, tag, params) => {
    expect(found('', body)).toEqual([{ code, severity, tag, params: { id: 'm1', ...params } }]);
  });

  it('accepts a valid task with both variants, a link in the prompt and a column no row uses', () => {
    const body = `<astl-prompt>See <a href="https://example.org">the list</a>.</astl-prompt>${FRUIT_VEG}${column('nut', 'nut')}${row('a', 'fruit', 'apple')}`;
    for (const attrs of ['', ' variant="grid"', ' variant="lines"']) expect(found(attrs, body)).toEqual([]);
  });

  it('leaves manifest rules to the engine: row and column counts, the required column, ids, modes, variants', () => {
    const codes = (attrs: string, body: string) => found(attrs, body).map((i) => i.code);
    const rows = (n: number) =>
      Array.from({ length: n }, (_, i) => row(`r${i}`, i % 2 ? 'fruit' : 'veg', `R${i}`)).join('');
    const columns = (n: number) => Array.from({ length: n }, (_, i) => column(`c${i}`, `C${i}`)).join('');
    expect(codes('', FRUIT_VEG)).toEqual(['CHILD_COUNT']);
    expect(codes('', FRUIT_VEG + rows(12))).toEqual([]);
    expect(codes('', FRUIT_VEG + rows(13))).toEqual(['CHILD_COUNT']);
    expect(codes('', column('fruit', 'fruit') + row('a', 'fruit', 'apple'))).toEqual(['CHILD_COUNT']);
    expect(codes('', columns(8) + row('a', 'c0', 'apple'))).toEqual([]);
    expect(codes('', columns(9) + row('a', 'c0', 'apple'))).toEqual(['CHILD_COUNT']);
    expect(codes('', FRUIT_VEG + row('a', null, 'apple'))).toEqual(['ATTRIBUTE_REQUIRED']);
    expect(codes('', FRUIT_VEG + row('fruit', 'fruit', 'apple'))).toEqual(['ID_DUPLICATE']);
    expect(codes(' scoring="half"', FRUIT_VEG + row('a', 'fruit', 'apple'))).toEqual([
      'SCORING_MODE_INVALID',
    ]);
    expect(codes(' variant="table"', FRUIT_VEG + row('a', 'fruit', 'apple'))).toEqual(['ATTRIBUTE_INVALID']);
  });
});

describe('match pictures', () => {
  const picture = (alt: string) => `<img src="https://assets.example.org/ball.svg" alt="${alt}">`;
  const codes = (body: string) => found('', body).map((i) => i.code);
  const THINGS = column('ball', 'a ball') + column('cube', 'a cube');

  it.each(['', ' variant="lines"'])(
    'takes a picture with alt text as a whole row or a whole column (%s)',
    (attrs) => {
      // Rows alone, columns alone, both sides, and pictures beside words.
      const rows = row('a', 'ball', picture('Round and blue')) + row('b', 'cube', picture('Square and red'));
      const columns = column('ball', picture('A ball')) + column('cube', picture('A cube'));
      expect(found(attrs, THINGS + rows)).toEqual([]);
      expect(found(attrs, columns + row('a', 'ball', 'It is round.'))).toEqual([]);
      expect(found(attrs, columns + rows)).toEqual([]);
      expect(found(attrs, THINGS + row('a', 'ball', `${picture('')} round`))).toEqual([]);
    },
  );

  it('needs alt text on a picture that is the whole row or the whole column', () => {
    expect(found('', THINGS + row('a', 'ball', picture('')))).toEqual([
      { code: 'MATCH_ROW_ALT_EMPTY', severity: 'error', tag: 'astl-row', params: { id: 'm1', row: 'a' } },
    ]);
    expect(
      found('', column('ball', 'a ball') + column('cube', picture(' ')) + row('a', 'ball', 'It is round.')),
    ).toEqual([
      {
        code: 'MATCH_COLUMN_ALT_EMPTY',
        severity: 'error',
        tag: 'astl-column',
        params: { id: 'm1', column: 'cube' },
      },
    ]);
  });

  it('compares rows and columns as students perceive them: a picture by its alt text', () => {
    // Two pictures alike, and a picture named "Ball" beside the word "ball".
    for (const twin of [picture('Ball'), 'ball']) {
      const pair = (to: string) => THINGS + row('a', 'ball', picture('Ball')) + row('b', to, twin);
      expect(codes(pair('cube')), twin).toEqual(['MATCH_ROW_AMBIGUOUS']);
      expect(codes(pair('ball')), twin).toEqual(['MATCH_ROW_DUPLICATE']);
      expect(
        codes(column('ball', picture('Ball')) + column('cube', twin) + row('a', 'ball', 'It is round.')),
        twin,
      ).toEqual(['MATCH_COLUMN_DUPLICATE']);
    }
  });

  it('says in English and in Polish what a picture without alt text needs', () => {
    const texts = (body: string, locale: string) =>
      engine.validate(task('', body)).issues.map((issue) => engine.describe(issue, locale));
    const bare = THINGS + row('a', 'ball', picture(''));
    const columns = column('ball', 'a ball') + column('cube', picture('')) + row('a', 'ball', 'round');
    expect(texts(bare, 'en')).toEqual([
      'Matching task m1: row a shows only a picture, and its alt text is empty. Describe the picture in its alt text, so every student can tell what the row shows.',
    ]);
    expect(texts(bare, 'pl')).toEqual([
      'Dopasowywanie m1: wiersz a to sam obrazek z pustym tekstem alternatywnym. Opisz obrazek w tekście alternatywnym, żeby każdy uczeń wiedział, co jest w wierszu.',
    ]);
    expect(texts(columns, 'en')).toEqual([
      'Matching task m1: column cube shows only a picture, and its alt text is empty. Describe the picture in its alt text, so every student can tell what the column shows.',
    ]);
    expect(texts(columns, 'pl')).toEqual([
      'Dopasowywanie m1: kolumna cube to sam obrazek z pustym tekstem alternatywnym. Opisz obrazek w tekście alternatywnym, żeby każdy uczeń wiedział, co jest w kolumnie.',
    ]);
  });
});

describe('match slots and view', () => {
  const CITIES =
    column('pl', 'Poland') +
    row('waw', 'pl', 'Warsaw') +
    row('krk', 'pl', 'Kraków') +
    column('de', 'Germany') +
    row('ber', 'de', 'Berlin') +
    column('fr', 'France');

  it('grades one choice slot per row, keyed by the opaque id of its column, in view order', async () => {
    const result = await compile('', CITIES);
    const [poland, germany] = result.columns;
    expect(result.columns.map((c) => c.text)).toEqual(['Poland', 'Germany', 'France']);
    expect(Object.keys(result.key.slots)).toEqual(result.rows.map((r) => r.id));
    expect(Object.values(result.key.slots).map((s) => [s.kind, s.key.correct])).toEqual(
      result.rows.map((r) => ['choice', r.text === 'Berlin' ? germany?.id : poland?.id]),
    );
    expect(result.key.groups[0]).toMatchObject({ rule: 'proportional', points: 1 });
    expect([...result.rows, ...result.columns].every((c) => isOpaqueId(c.id))).toBe(true);
  });

  it('writes the prompt, the rows and then the columns in authored order, without the answers', async () => {
    const result = await compile(
      ' variant="lines"',
      `${CITIES}<astl-prompt>Join <em>them</em>.</astl-prompt>`,
    );
    const element = /<astl-match[^>]*>(.*)<\/astl-match>/s.exec(result.view)?.[1] ?? '';
    const tags = [...element.matchAll(/<(astl-[a-z]+)/g)].map((m) => m[1]);
    expect(tags).toEqual(['astl-prompt', ...Array(3).fill('astl-row'), ...Array(3).fill('astl-column')]);
    expect(result.view).toContain('<astl-prompt>Join <em>them</em>.</astl-prompt>');
    expect(result.view).toContain('variant="lines"');
    expect(result.view).not.toMatch(/column=|"pl"|waw"/);
  });

  it('shuffles the rows with a keyed permutation: never the authored order, the same for a salt', async () => {
    const names = ['Ann', 'Bob', 'Cid', 'Dan', 'Eve'];
    const body = FRUIT_VEG + names.map((t, i) => row(`r${i}`, i % 2 ? 'fruit' : 'veg', t)).join('');
    const orders = new Set<string>();
    for (const salt of ['a', 'b', 'c', 'd', 'e', 'f']) {
      const result = await compile('', body, salt);
      const texts = result.rows.map((r) => r.text);
      expect([...texts].sort()).toEqual(names);
      expect(texts.join()).not.toBe(names.join());
      orders.add(texts.join());
      expect((await compile('', body, salt)).view).toBe(result.view);
    }
    expect(orders.size).toBeGreaterThan(1);
  });

  it('grades per row by default and all or nothing with scoring="all", the same in both variants', async () => {
    for (const variant of ['grid', 'lines']) {
      for (const [scoring, rule, expected] of [
        ['', 'proportional', [2, 3, 'partial']],
        [' scoring="all"', 'all-correct', [0, 3, 'incorrect']],
      ] as const) {
        const result = await compile(`${scoring} points="3" variant="${variant}"`, CITIES);
        const [poland, germany] = result.columns;
        // Every row right except Kraków, put in Germany.
        const answers = Object.fromEntries(
          result.rows.map((r) => [r.id, (r.text === 'Warsaw' ? poland : germany)?.id ?? '']),
        );
        const graded = engine.grade(result.key, answers);
        expect(result.key.groups[0]?.rule).toBe(rule);
        expect([graded.score, graded.max, graded.groups[0]?.verdict]).toEqual(expected);
        // Row verdicts only where the rule shows them: all-or-nothing groups show the group verdict alone.
        expect(Object.keys(graded.slots)).toHaveLength(rule === 'proportional' ? 3 : 0);
        expect(engine.grade(result.key, engine.solution(result.key)).score).toBe(3);
      }
    }
  });
});

describe('match with several answers in a row', () => {
  const ANIMALS = column('owl', 'Owl') + column('camel', 'Camel') + column('fox', 'Fox');
  const PLACES =
    row('forest', 'owl fox', 'Forest') + row('desert', 'camel fox', 'Desert') + row('sea', '', 'Sea');
  const codes = (attrs: string, body: string) => found(attrs, body).map((i) => i.code);

  it('takes any number of columns for a row, none included, in the grid', () => {
    for (const attrs of [' multiple', ' multiple variant="grid"', ' multiple scoring="per-cell"'])
      expect(found(attrs, ANIMALS + PLACES)).toEqual([]);
    // Written twice, a column counts once.
    expect(found(' multiple', ANIMALS + row('forest', 'owl  owl fox', 'Forest'))).toEqual([]);
  });

  it('refuses several columns, or none, for a row that takes one answer', () => {
    expect(found('', ANIMALS + row('forest', 'owl fox', 'Forest'))).toEqual([
      {
        code: 'MATCH_ROW_MANY_COLUMNS',
        severity: 'error',
        tag: 'astl-row',
        params: { id: 'm1', row: 'Forest' },
      },
    ]);
    expect(found('', ANIMALS + row('sea', '', 'Sea'))).toEqual([
      {
        code: 'MATCH_ROW_COLUMN_UNKNOWN',
        severity: 'error',
        tag: 'astl-row',
        params: { id: 'm1', row: 'Sea', column: '' },
      },
    ]);
  });

  it('refuses lines, a grid where nothing fits, and an id that names no column', () => {
    expect(found(' multiple variant="lines"', ANIMALS + PLACES)).toEqual([
      { code: 'MATCH_MULTIPLE_LINES', severity: 'error', tag: 'astl-match', params: { id: 'm1' } },
    ]);
    expect(found(' multiple', ANIMALS + row('sea', '', 'Sea') + row('moon', '', 'Moon'))).toEqual([
      { code: 'MATCH_CORRECT_MISSING', severity: 'error', tag: 'astl-match', params: { id: 'm1' } },
    ]);
    expect(found(' multiple', ANIMALS + row('forest', 'owl wolf', 'Forest'))).toEqual([
      {
        code: 'MATCH_ROW_COLUMN_UNKNOWN',
        severity: 'error',
        tag: 'astl-row',
        params: { id: 'm1', row: 'Forest', column: 'wolf' },
      },
    ]);
  });

  it('compares rows with the same text by all their columns, in any order', () => {
    const twins = (one: string, other: string) =>
      codes(' multiple', ANIMALS + row('a', one, 'Forest') + row('b', other, 'forest'));
    expect(twins('owl fox', 'fox owl')).toEqual(['MATCH_ROW_DUPLICATE']);
    expect(twins('owl fox', 'owl')).toEqual(['MATCH_ROW_AMBIGUOUS']);
    expect(twins('owl', '')).toEqual(['MATCH_ROW_AMBIGUOUS']);
  });

  it('has a flag slot per cell, row by row in view order; the view names the cells and never the answers', async () => {
    const result = await compile(' multiple', ANIMALS + PLACES);
    const cells = [...result.view.matchAll(/ cells="([^"]*)"/g)].map((m) => (m[1] ?? '').split(' '));
    expect(cells.map((row) => row.length)).toEqual([3, 3, 3]);
    expect(cells.flat().every(isOpaqueId)).toBe(true);
    expect(Object.keys(result.key.slots)).toEqual(cells.flat());
    const right = { Forest: [true, false, true], Desert: [false, true, true], Sea: [false, false, false] };
    expect(
      cells.map((row) => row.map((cell) => [result.key.slots[cell]?.kind, result.key.slots[cell]?.key])),
    ).toEqual(
      result.rows.map((r) => right[r.text as keyof typeof right].map((correct) => ['flag', { correct }])),
    );
    expect(result.view).not.toMatch(/ column=/);
    expect(result.metadata.slots).toBe(9);
  });

  it('counts the rows by default, the cells with scoring="per-cell", and all or nothing with scoring="all"', async () => {
    // The forest right, the desert with a cell missing, the sea rightly blank: 2 of 3 rows, 8 of 9 cells.
    for (const [scoring, score, verdict] of [
      ['', 4, 'partial'],
      [' scoring="per-row"', 4, 'partial'],
      [' scoring="per-cell"', 16 / 3, 'partial'],
      [' scoring="all"', 0, 'incorrect'],
    ] as const) {
      const result = await compile(` multiple points="6"${scoring}`, ANIMALS + PLACES);
      const cells = Object.fromEntries(
        [...result.view.matchAll(/<astl-row [^>]*cells="([^"]*)"[^>]*>([^<]*)/g)].map((m) => [
          m[2] ?? '',
          (m[1] ?? '').split(' '),
        ]),
      );
      const [owl, , fox] = cells.Forest ?? [];
      const camel = cells.Desert?.[1];
      const answers = Object.fromEntries([owl, fox, camel].map((cell) => [cell ?? '', 'true']));
      const graded = engine.grade(result.key, answers);
      expect(graded.max, scoring).toBe(6);
      expect(graded.groups[0]?.score, scoring).toBeCloseTo(score, 6);
      expect(graded.groups[0]?.verdict, scoring).toBe(verdict);
      // By the row, the rows have verdicts; by the cell, the ticked cells; all or nothing shows neither.
      const byRow = scoring === '' || scoring === ' scoring="per-row"';
      const ids = Object.fromEntries(result.rows.map((r) => [r.text, r.id]));
      expect(graded.groups[0]?.items, scoring).toEqual(
        byRow
          ? { [ids.Forest ?? '']: 'correct', [ids.Desert ?? '']: 'incorrect', [ids.Sea ?? '']: 'correct' }
          : undefined,
      );
      expect(Object.values(graded.slots), scoring).toEqual(
        scoring === ' scoring="per-cell"' ? ['correct', 'correct', 'correct'] : [],
      );
      const solved = engine.grade(result.key, engine.solution(result.key));
      expect([solved.score, solved.correct], scoring).toEqual([6, true]);
    }
  });

  it('says in English and in Polish what several answers need', () => {
    const texts = (attrs: string, body: string, locale: string) =>
      engine.validate(task(attrs, body)).issues.map((issue) => engine.describe(issue, locale));
    const several = ANIMALS + row('forest', 'owl fox', 'Forest');
    expect(texts('', several, 'en')).toEqual([
      'Matching task m1: the row “Forest” matches several columns. Let students tick several answers in a row, or leave it one column.',
    ]);
    expect(texts('', several, 'pl')).toEqual([
      'Dopasowywanie m1: wiersz „Forest” pasuje do kilku kolumn. Pozwól zaznaczać kilka odpowiedzi w wierszu albo zostaw mu jedną kolumnę.',
    ]);
  });
});

describe('match messages', () => {
  const [en, pl] = matchMessages;

  it('are complete in English and Polish, with every issue code and no em dash', () => {
    if (en === undefined || pl === undefined) throw new Error('missing catalog');
    expect(checkCatalog(en)).toEqual([]);
    expect(compareCatalogs(en, pl)).toEqual([]);
    for (const code of matchManifest.issues) {
      expect(en.messages[code], code).toBeDefined();
      expect(pl.messages[code], code).toBeDefined();
    }
    for (const message of [...Object.values(en.messages), ...Object.values(pl.messages)])
      expect(message).not.toContain(DASH);
  });

  it('announce in the UI locale with typographic quotes', () => {
    const i18n = createI18n({ catalogs: matchMessages });
    const t = (locale: string, key: string, params: Record<string, string | number>) =>
      i18n.t(locale, 'astl.match', key, params);
    const join = { row: 'Warszawa', column: 'Polska', joined: 1, total: 3 };
    expect(t('pl', 'ui.announce.join', join)).toBe('Połączono „Warszawa” z „Polska”, 1 z 3');
    expect(t('en', 'ui.announce.join', join)).toBe('Joined “Warszawa” with “Polska”, 1 of 3');
    expect(t('pl', 'ui.option', { row: 'Warszawa', column: 'Polska' })).toBe('Warszawa: Polska');
  });

  it('render issues in the UI locale', () => {
    const [issue] = engine.validate(
      task('', FRUIT_VEG + row('a', 'fruit', 'Pear') + row('b', 'veg', 'pear')),
    ).issues;
    if (issue === undefined) throw new Error('no issue');
    expect(engine.describe(issue, 'pl')).toBe(
      'Dopasowywanie m1: dwa wiersze brzmią „pear”, ale pasują do różnych kolumn, więc uczniowie ich nie odróżnią.',
    );
    expect(engine.describe(issue, 'en')).toBe(
      'Matching task m1: two rows say “pear” but match different columns, so students cannot tell which is which.',
    );
  });
});
