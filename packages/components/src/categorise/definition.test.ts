import { checkCatalog, compareCatalogs, createI18n, isOpaqueId } from '@astl/core';
import { describe, expect, it } from 'vitest';
import { conformanceEngine } from '../testing/fixtures.js';
import { categoriseManifest } from './manifest.js';
import { categoriseMessages } from './messages.js';

const engine = conformanceEngine();
const DASH = String.fromCodePoint(0x2014);

const category = (id: string, text: string) => `<astl-category id="${id}">${text}</astl-category>`;
const card = (id: string, group: string | null, text: string) =>
  `<astl-card id="${id}"${group === null ? '' : ` category="${group}"`}>${text}</astl-card>`;
const BIRDS_FISH = category('birds', 'Birds') + category('fish', 'Fish');
const task = (attrs: string, body: string) =>
  `<astl-doc lang="en"><astl-categorise id="c1"${attrs}>${body}</astl-categorise></astl-doc>`;
const found = (attrs: string, body: string) =>
  engine
    .validate(task(attrs, body))
    .issues.map((i) => ({ code: i.code, severity: i.severity, tag: i.at.tag, params: i.params }));

async function compile(attrs: string, body: string, salt = 's') {
  const result = await engine.compile(task(attrs, body), { salt });
  if (!result.ok) throw new Error(JSON.stringify(result.issues));
  const ids = (tag: string) =>
    [...result.view.matchAll(new RegExp(`<${tag} id="(k[a-z2-7]{16})">([^<]*)`, 'g'))].map((m) => ({
      id: m[1] ?? '',
      text: m[2] ?? '',
    }));
  return { ...result, categories: ids('astl-category'), cards: ids('astl-card') };
}

describe('categorise validation', () => {
  it.each([
    [
      'a card in a group that does not exist',
      BIRDS_FISH + card('a', 'birds', 'Sparrow') + card('b', 'fishes', 'Trout') + card('c', 'fish', 'Shark'),
      'CATEGORISE_CARD_CATEGORY_UNKNOWN',
      'error',
      'astl-card',
      { card: 'Trout', category: 'fishes' },
    ],
    [
      'a card in a group named after another card',
      BIRDS_FISH + card('a', 'birds', 'Sparrow') + card('b', 'a', 'Trout') + card('c', 'fish', 'Shark'),
      'CATEGORISE_CARD_CATEGORY_UNKNOWN',
      'error',
      'astl-card',
      { card: 'Trout', category: 'a' },
    ],
    [
      'a group without a name',
      category('birds', 'Birds') +
        category('fish', '<em> </em>') +
        card('a', 'birds', 'A') +
        card('b', 'fish', 'B'),
      'CATEGORISE_CATEGORY_EMPTY',
      'error',
      'astl-category',
      { category: 'fish' },
    ],
    [
      'two groups with the same name',
      category('birds', 'Birds') +
        category('more', ' birds. ') +
        card('a', 'birds', 'A') +
        card('b', 'more', 'B'),
      'CATEGORISE_CATEGORY_DUPLICATE',
      'error',
      'astl-category',
      { text: 'birds.' },
    ],
    [
      'a group no card belongs to',
      BIRDS_FISH + category('reptiles', 'Reptiles') + card('a', 'birds', 'A') + card('b', 'fish', 'B'),
      'CATEGORISE_CATEGORY_UNUSED',
      'warning',
      'astl-category',
      { category: 'Reptiles' },
    ],
    [
      'an empty card',
      BIRDS_FISH + card('a', 'birds', 'A') + card('b', 'fish', '<b> </b>'),
      'CATEGORISE_CARD_EMPTY',
      'error',
      'astl-card',
      { card: 'b' },
    ],
    [
      'two cards with the same text in one group',
      BIRDS_FISH + card('a', 'birds', 'Owl') + card('b', 'birds', ' owl ') + card('c', 'fish', 'Eel'),
      'CATEGORISE_CARD_DUPLICATE',
      'warning',
      'astl-card',
      { text: 'owl' },
    ],
    [
      'two cards with the same text in different groups',
      BIRDS_FISH + card('a', 'birds', 'Owl') + card('b', 'fish', 'OWL'),
      'CATEGORISE_CARD_AMBIGUOUS',
      'error',
      'astl-card',
      { text: 'OWL' },
    ],
    [
      'a link in a card (a card is a button)',
      BIRDS_FISH +
        card('a', 'birds', 'Owl (<a href="https://example.org/owl">more</a>)') +
        card('b', 'fish', 'Eel'),
      'CATEGORISE_CARD_LINK',
      'error',
      'astl-card',
      { card: 'Owl (more)' },
    ],
    [
      'an empty prompt',
      `<astl-prompt> </astl-prompt>${BIRDS_FISH}${card('a', 'birds', 'A')}${card('b', 'fish', 'B')}`,
      'CATEGORISE_PROMPT_EMPTY',
      'warning',
      'astl-prompt',
      {},
    ],
  ])('reports %s', (_name, body, code, severity, tag, params) => {
    expect(found('', body)).toEqual([{ code, severity, tag, params: { id: 'c1', ...params } }]);
  });

  it('accepts links in group names and in the prompt', () => {
    const link = '<a href="https://example.org/birds">Birds</a>';
    expect(
      found(
        '',
        `<astl-prompt>Sort, see ${link}.</astl-prompt>${category('birds', link)}${category('fish', 'Fish')}${card('a', 'birds', 'A')}${card('b', 'fish', 'B')}`,
      ),
    ).toEqual([]);
  });

  it('accepts a valid task without issues', () => {
    expect(
      found(
        '',
        `<astl-prompt>Sort.</astl-prompt>${BIRDS_FISH}${card('a', 'birds', 'A')}${card('b', 'fish', 'B')}`,
      ),
    ).toEqual([]);
  });

  it('leaves manifest rules to the engine: group and card counts, the required category, ids, modes', () => {
    const codes = (attrs: string, body: string) => found(attrs, body).map((i) => i.code);
    const cards = (n: number) =>
      Array.from({ length: n }, (_, i) => card(`k${i}`, i % 2 ? 'birds' : 'fish', `C${i}`));
    expect(codes('', category('birds', 'Birds') + card('a', 'birds', 'A') + card('b', 'birds', 'B'))).toEqual(
      ['CHILD_COUNT'],
    );
    const seven = Array.from({ length: 7 }, (_, i) => category(`g${i}`, `G${i}`)).join('');
    const sevenCards = Array.from({ length: 7 }, (_, i) => card(`c${i}`, `g${i}`, `C${i}`)).join('');
    expect(codes('', seven + sevenCards)).toEqual(['CHILD_COUNT']);
    expect(codes('', BIRDS_FISH + cards(1).join(''))).toEqual(['CHILD_COUNT']);
    expect(codes('', BIRDS_FISH + cards(24).join(''))).toEqual([]);
    expect(codes('', BIRDS_FISH + cards(25).join(''))).toEqual(['CHILD_COUNT']);
    expect(codes('', BIRDS_FISH + card('a', null, 'A') + card('b', 'fish', 'B'))).toEqual([
      'ATTRIBUTE_REQUIRED',
    ]);
    expect(codes('', BIRDS_FISH + card('birds', 'birds', 'A') + card('b', 'fish', 'B'))).toEqual([
      'ID_DUPLICATE',
    ]);
    expect(codes(' scoring="half"', BIRDS_FISH + card('a', 'birds', 'A') + card('b', 'fish', 'B'))).toEqual([
      'SCORING_MODE_INVALID',
    ]);
    expect(codes('', `${BIRDS_FISH}${card('a', 'birds', 'A')}${card('b', 'fish', 'B')}<p>x</p>`)).toEqual([
      'CHILD_UNEXPECTED',
    ]);
  });
});

describe('categorise palette and pictures', () => {
  const picture = (alt: string) => `<img src="https://assets.example.org/eagle.svg" alt="${alt}">`;
  const codes = (body: string) => found('', body).map((i) => i.code);
  const palette = (slot: string) =>
    `<astl-category id="birds" palette="${slot}">Birds</astl-category>${category('fish', 'Fish')}`;

  it('counts a picture with alt text as a card, and compares cards as students perceive them', () => {
    expect(codes(BIRDS_FISH + card('a', 'birds', picture('Eagle')) + card('b', 'fish', 'Trout'))).toEqual([]);
    // A picture named "Trout" and the word "Trout" look alike to a student.
    expect(codes(BIRDS_FISH + card('a', 'birds', picture('Trout')) + card('b', 'fish', 'Trout'))).toEqual([
      'CATEGORISE_CARD_AMBIGUOUS',
    ]);
  });

  it('needs alt text on a picture that is the whole card', () => {
    expect(found('', BIRDS_FISH + card('a', 'birds', picture('')) + card('b', 'fish', 'Trout'))).toEqual([
      {
        code: 'CATEGORISE_CARD_ALT_EMPTY',
        severity: 'error',
        tag: 'astl-card',
        params: { id: 'c1', card: 'a' },
      },
    ]);
  });

  it('takes a palette slot from 1 to 8 on a group, and keeps it in the view', async () => {
    for (const slot of ['1', '8'])
      expect(codes(palette(slot) + card('a', 'birds', 'A') + card('b', 'fish', 'B'))).toEqual([]);
    for (const slot of ['0', '9', '2.5', 'blue'])
      expect(codes(palette(slot) + card('a', 'birds', 'A') + card('b', 'fish', 'B')), slot).toEqual([
        'ATTRIBUTE_INVALID',
      ]);
    const { view } = await compile('', palette('3') + card('a', 'birds', 'A') + card('b', 'fish', 'B'));
    expect(view).toMatch(/<astl-category id="k[a-z2-7]{16}" palette="3">Birds<\/astl-category>/);
  });

  it('describes the alt issue in English and Polish', () => {
    const issue = engine.validate(
      task('', BIRDS_FISH + card('a', 'birds', picture('')) + card('b', 'fish', 'B')),
    ).issues[0];
    if (issue === undefined) throw new Error('no issue');
    expect(engine.describe(issue, 'en')).toBe(
      'Sorting task c1: card a shows only a picture, and its alt text is empty. Describe the picture in its alt text, so every student can tell what the card shows.',
    );
    expect(engine.describe(issue, 'pl')).toBe(
      'Sortowanie c1: karta a to sam obrazek z pustym tekstem alternatywnym. Opisz obrazek w tekście alternatywnym, żeby każdy uczeń wiedział, co jest na karcie.',
    );
  });
});

describe('two overlapping sets (variant="venn")', () => {
  const PLANETS = category('earth', 'Earth') + category('mars', 'Mars');
  const venn = (cards: string, attrs = ' variant="venn"') => found(attrs, PLANETS + cards);
  const OCEANS = card('oceans', 'earth', 'has oceans');
  const RED = card('red', 'mars', 'is red');
  const MOON = card('moon', 'earth mars', 'has a moon');
  const STAR = card('star', '', 'shines');
  const OUTSIDE = ' variant="venn" outside';

  it('takes cards of one set, of both and, with a place outside, of neither', () => {
    expect(venn(OCEANS + RED + MOON)).toEqual([]);
    expect(venn(OCEANS + RED + MOON + STAR, OUTSIDE)).toEqual([]);
  });

  it('takes exactly two groups', () => {
    const three = PLANETS + category('venus', 'Venus');
    const cards = OCEANS + RED + card('hot', 'venus', 'is hot');
    const report = {
      code: 'CATEGORISE_VENN_CATEGORIES',
      severity: 'error',
      tag: 'astl-categorise',
      params: { id: 'c1', count: 3 },
    };
    expect(found(' variant="venn"', three + cards)).toEqual([report]);
    expect(found('', three + cards)).toEqual([]);
  });

  it.each([
    [
      'belongs to neither set without a place outside',
      STAR,
      ' variant="venn"',
      'CATEGORISE_CARD_OUTSIDE',
      {},
    ],
    [
      'names a set that does not exist beside one that does',
      card('star', 'earth sun', 'shines'),
      OUTSIDE,
      'CATEGORISE_CARD_CATEGORY_UNKNOWN',
      { category: 'sun' },
    ],
    [
      'belongs to two groups of a task without sets',
      card('star', 'earth mars', 'shines'),
      '',
      'CATEGORISE_CARD_MANY_CATEGORIES',
      {},
    ],
    [
      'belongs to no group of a task without sets',
      STAR,
      '',
      'CATEGORISE_CARD_CATEGORY_UNKNOWN',
      { category: '' },
    ],
  ])('reports a card that %s', (_name, wrong, attrs, code, params) => {
    expect(venn(OCEANS + RED + wrong, attrs)).toEqual([
      { code, severity: 'error', tag: 'astl-card', params: { id: 'c1', card: 'shines', ...params } },
    ]);
  });

  it('tells cards with the same text apart by their place, whatever the order of its sets', () => {
    const twin = (sets: string) =>
      venn(OCEANS + RED + MOON + card('twin', sets, 'Has a moon')).map((i) => i.code);
    expect(twin('mars earth')).toEqual(['CATEGORISE_CARD_DUPLICATE']);
    expect(twin('earth')).toEqual(['CATEGORISE_CARD_AMBIGUOUS']);
  });

  it('counts a card of both sets as a card of each', () => {
    const cards = MOON + card('sun', 'earth mars', 'goes round the Sun');
    expect(venn(cards)).toEqual([]);
    expect(venn(cards + OCEANS)).toEqual([]);
    expect(venn(OCEANS + card('life', 'earth', 'has life')).map((i) => [i.code, i.params.category])).toEqual([
      ['CATEGORISE_CATEGORY_UNUSED', 'Mars'],
    ]);
  });

  it('writes the ids of the other places on the view, opaque, and no answer', async () => {
    const places = (view: string) => {
      const attrs = /<astl-categorise ([^>]*)>/.exec(view)?.[1] ?? '';
      const of = (name: string) => new RegExp(` ${name}="([^"]*)"`).exec(` ${attrs}`)?.[1];
      return { both: of('both'), neither: of('neither'), outside: / outside(?=[\s=>]|$)/.test(` ${attrs}`) };
    };
    const sets = places((await compile(' variant="venn"', PLANETS + OCEANS + RED + MOON)).view);
    expect(sets).toEqual({ both: expect.any(String), neither: undefined, outside: false });
    const result = await compile(OUTSIDE, PLANETS + OCEANS + RED + MOON + STAR);
    const { both = '', neither = '', outside } = places(result.view);
    expect(outside).toBe(true);
    const ids = [...result.categories.map((c) => c.id), both, neither];
    expect(ids.every(isOpaqueId)).toBe(true);
    expect(new Set(ids).size).toBe(4);
    expect(result.view).not.toMatch(/category=|0\.(both|neither)/);
    // A task with groups has no other places, whatever is left of its attributes from another layout.
    const groups = await compile(' outside', PLANETS + OCEANS + RED);
    expect(places(groups.view)).toMatchObject({ both: undefined, neither: undefined });
  });

  it('grades a card of both, and one of neither, by its place: older graders need nothing new', async () => {
    const result = await compile(`${OUTSIDE} points="4"`, PLANETS + OCEANS + RED + MOON + STAR);
    const [earth, mars] = result.categories.map((c) => c.id);
    const id = (text: string) => result.cards.find((c) => c.text === text)?.id ?? '';
    const both = / both="([^"]*)"/.exec(result.view)?.[1] ?? '';
    const neither = / neither="([^"]*)"/.exec(result.view)?.[1] ?? '';
    expect(Object.values(result.key.slots).every((slot) => slot.kind === 'choice')).toBe(true);
    expect(engine.solution(result.key)).toEqual({
      [id('has oceans')]: earth,
      [id('is red')]: mars,
      [id('has a moon')]: both,
      [id('shines')]: neither,
    });
    const graded = engine.grade(result.key, {
      [id('has oceans')]: earth ?? '',
      [id('has a moon')]: earth ?? '',
      [id('shines')]: neither,
    });
    expect(graded.score).toBe(2);
    expect(graded.slots[id('has a moon')]).toBe('incorrect');
    expect(graded.slots[id('shines')]).toBe('correct');
  });

  it('describes its issues in English and Polish', () => {
    const [none] = engine.validate(task(' variant="venn"', PLANETS + OCEANS + RED + STAR)).issues;
    const [many] = engine.validate(task('', PLANETS + OCEANS + RED + MOON)).issues;
    if (none === undefined || many === undefined) throw new Error('no issue');
    expect(engine.describe(none, 'en')).toBe(
      'Sorting task c1: the card “shines” belongs to neither set, and there is no place outside them. Choose its set, or add a place outside the sets.',
    );
    expect(engine.describe(none, 'pl')).toBe(
      'Sortowanie c1: karta „shines” nie należy do żadnego zbioru, a poza zbiorami nie ma miejsca. Wybierz jej zbiór albo dodaj miejsce poza zbiorami.',
    );
    expect(engine.describe(many, 'pl')).toBe(
      'Sortowanie c1: karta „has a moon” należy do kilku grup. Zostaw jej jedną grupę albo wybierz układ z dwoma zbiorami, w którym część wspólna jest na karty z obu.',
    );
  });
});

describe('categorise slots and view', () => {
  const ANIMALS =
    category('birds', 'Birds') +
    card('sparrow', 'birds', 'Sparrow') +
    card('eagle', 'birds', 'Eagle') +
    category('fish', 'Fish') +
    card('trout', 'fish', 'Trout') +
    card('shark', 'fish', 'Shark');

  it('grades one choice slot per card, keyed by the opaque id of its category, in view order', async () => {
    const result = await compile('', ANIMALS);
    const [birds, fish] = result.categories;
    expect(result.categories.map((c) => c.text)).toEqual(['Birds', 'Fish']);
    expect(Object.keys(result.key.slots)).toEqual(result.cards.map((c) => c.id));
    const correct = Object.values(result.key.slots).map((s) => [s.kind, s.key.correct]);
    expect(correct).toEqual(
      result.cards.map((c) => ['choice', ['Sparrow', 'Eagle'].includes(c.text) ? birds?.id : fish?.id]),
    );
    expect(result.key.groups[0]).toMatchObject({ rule: 'proportional', points: 1 });
    expect([...result.categories, ...result.cards].every((c) => isOpaqueId(c.id))).toBe(true);
  });

  it('writes the prompt, the categories and then the cards, whatever the source order, without the answers', async () => {
    const result = await compile('', `${ANIMALS}<astl-prompt>Sort <em>them</em>.</astl-prompt>`);
    const element = /<astl-categorise[^>]*>(.*)<\/astl-categorise>/s.exec(result.view)?.[1] ?? '';
    const tags = [...element.matchAll(/<(astl-[a-z]+)/g)].map((m) => m[1]);
    expect(tags).toEqual(['astl-prompt', 'astl-category', 'astl-category', ...Array(4).fill('astl-card')]);
    expect(result.view).toContain('<astl-prompt>Sort <em>them</em>.</astl-prompt>');
    expect(result.view).not.toMatch(/category=|birds"|sparrow"/);
  });

  it('shuffles the cards with a keyed permutation: never the source order, the same for a salt', async () => {
    const body =
      BIRDS_FISH +
      ['Ann', 'Bob', 'Cid', 'Dan', 'Eve'].map((t, i) => card(`c${i}`, i % 2 ? 'fish' : 'birds', t)).join('');
    const orders = new Set<string>();
    for (const salt of ['a', 'b', 'c', 'd', 'e', 'f']) {
      const result = await compile('', body, salt);
      const texts = result.cards.map((c) => c.text);
      expect([...texts].sort()).toEqual(['Ann', 'Bob', 'Cid', 'Dan', 'Eve']);
      expect(texts.join()).not.toBe('Ann,Bob,Cid,Dan,Eve');
      orders.add(texts.join());
      expect((await compile('', body, salt)).view).toBe(result.view);
    }
    expect(orders.size).toBeGreaterThan(1);
  });

  it('grades per card by default and all or nothing with scoring="all"', async () => {
    const perCard = await compile(' points="3"', ANIMALS);
    const all = await compile(' scoring="all" points="3"', ANIMALS);
    for (const [result, rule] of [
      [perCard, 'proportional'],
      [all, 'all-correct'],
    ] as const) {
      const [birds, fish] = result.categories;
      // Every card right except the shark, put with the birds.
      const group = (text: string) => (['Sparrow', 'Eagle', 'Shark'].includes(text) ? birds : fish);
      const answers = Object.fromEntries(result.cards.map((c) => [c.id, group(c.text)?.id ?? '']));
      const graded = engine.grade(result.key, answers);
      expect(result.key.groups[0]?.rule).toBe(rule);
      expect([graded.score, graded.max, graded.groups[0]?.verdict]).toEqual(
        rule === 'proportional' ? [2.25, 3, 'partial'] : [0, 3, 'incorrect'],
      );
      // Per-card verdicts only where the rule shows them: all-or-nothing groups show the group verdict alone.
      expect(Object.keys(graded.slots)).toHaveLength(rule === 'proportional' ? 4 : 0);
      expect(engine.grade(result.key, engine.solution(result.key)).score).toBe(3);
    }
  });
});

describe('categorise messages', () => {
  const [en, pl] = categoriseMessages;

  it('are complete in English and Polish, with every Polish plural category and no em dash', () => {
    if (en === undefined || pl === undefined) throw new Error('missing catalog');
    expect(checkCatalog(en)).toEqual([]);
    expect(compareCatalogs(en, pl)).toEqual([]);
    for (const code of categoriseManifest.issues) {
      expect(en.messages[code], code).toBeDefined();
      expect(pl.messages[code], code).toBeDefined();
    }
    for (const message of [...Object.values(en.messages), ...Object.values(pl.messages)])
      expect(message).not.toContain(DASH);
  });

  it('announce in the UI locale with typographic quotes and Polish plurals', () => {
    const i18n = createI18n({ catalogs: categoriseMessages });
    const t = (locale: string, key: string, params: Record<string, string | number>) =>
      i18n.t(locale, 'astl.categorise', key, params);
    expect(t('pl', 'ui.announce.drop', { card: 'Sparrow', group: 'Birds', placed: 3, total: 6 })).toBe(
      'Umieszczono „Sparrow” w grupie „Birds”, 3 z 6',
    );
    expect(t('en', 'ui.announce.drop', { card: 'Sparrow', group: 'Birds', placed: 3, total: 6 })).toBe(
      'Placed “Sparrow” in “Birds”, 3 of 6',
    );
    expect(
      [0, 1, 2, 5, 22, 25].map((count) => t('pl', 'ui.announce.target', { group: 'Ptaki', count })),
    ).toEqual([
      '„Ptaki”, brak kart',
      '„Ptaki”, 1 karta',
      '„Ptaki”, 2 karty',
      '„Ptaki”, 5 kart',
      '„Ptaki”, 22 karty',
      '„Ptaki”, 25 kart',
    ]);
    expect([0, 1, 2].map((count) => t('en', 'ui.announce.target', { group: 'Birds', count }))).toEqual([
      '“Birds”, no cards',
      '“Birds”, 1 card',
      '“Birds”, 2 cards',
    ]);
    // The places of two sets are no groups to be "in": the name follows as it is.
    const place = (locale: string, key: string) => t(locale, key, { group: 'Mars' });
    const drop = (locale: string) =>
      t(locale, 'ui.announce.drop.venn', {
        card: 'is red',
        group: place(locale, 'ui.only'),
        placed: 1,
        total: 5,
      });
    expect(drop('pl')).toBe('Umieszczono „is red”: Tylko Mars, 1 z 5');
    expect(drop('en')).toBe('Placed “is red”: Only Mars, 1 of 5');
  });

  it('render issues in the UI locale', () => {
    const [issue] = engine.validate(
      task('', BIRDS_FISH + card('a', 'birds', 'Owl') + card('b', 'fish', 'Owl')),
    ).issues;
    if (issue === undefined) throw new Error('no issue');
    expect(engine.describe(issue, 'pl')).toBe(
      'Sortowanie c1: dwie karty brzmią „Owl”, ale należą do różnych grup, więc uczniowie nie wiedzą, gdzie położyć każdą z nich.',
    );
    expect(engine.describe(issue, 'en')).toBe(
      'Sorting task c1: two cards say “Owl” but belong to different groups, so students cannot tell where each goes.',
    );
  });
});
