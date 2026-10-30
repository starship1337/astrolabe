import { checkCatalog, compareCatalogs, createI18n, isOpaqueId } from '@astrolabe/core';
import { describe, expect, it } from 'vitest';
import { conformanceEngine } from '../testing/fixtures.js';
import { memoryManifest } from './manifest.js';
import { memoryMessages } from './messages.js';

const engine = conformanceEngine();
const DASH = String.fromCodePoint(0x2014);
const PICTURE = 'https://assets.example.org/cat.svg';

const a = (id: string, text: string) => `<astl-card-a id="${id}">${text}</astl-card-a>`;
const b = (id: string, pair: string | null, text: string) =>
  `<astl-card-b id="${id}"${pair === null ? '' : ` pair="${pair}"`}>${text}</astl-card-b>`;
/** Two pairs: cat with kitten, dog with puppy. */
const YOUNG = a('cat', 'cat') + b('kitten', 'cat', 'kitten') + a('dog', 'dog') + b('puppy', 'dog', 'puppy');
const game = (attrs: string, body: string) =>
  `<astl-doc lang="en"><astl-memory id="m1"${attrs}>${body}</astl-memory></astl-doc>`;
const found = (attrs: string, body: string) =>
  engine
    .validate(game(attrs, body))
    .issues.map((i) => ({ code: i.code, severity: i.severity, tag: i.at.tag, params: i.params }));

async function compile(attrs: string, body: string, salt = 's') {
  const result = await engine.compile(game(attrs, body), { salt });
  if (!result.ok) throw new Error(JSON.stringify(result.issues));
  const cards = [...result.view.matchAll(/<(astl-card-[ab]) id="(k[a-z2-7]{16})">([^<]*)/g)].map((m) => ({
    tag: m[1] ?? '',
    id: m[2] ?? '',
    text: m[3] ?? '',
  }));
  const of = (text: string) => cards.find((c) => c.text === text)?.id ?? '';
  return { ...result, cards, of };
}

describe('memory validation', () => {
  it.each([
    [
      'an empty card',
      a('cat', 'cat') + b('kitten', 'cat', '<em> </em>') + a('dog', 'dog') + b('puppy', 'dog', 'puppy'),
      'MEMORY_CARD_EMPTY',
      'error',
      'astl-card-b',
      { card: 'kitten' },
    ],
    [
      'a card with only a decorative picture',
      a('cat', `<img src="${PICTURE}" alt="">`) +
        b('kitten', 'cat', 'kitten') +
        YOUNG.slice(YOUNG.indexOf('<astl-card-a id="dog"')),
      'MEMORY_CARD_EMPTY',
      'error',
      'astl-card-a',
      { card: 'cat' },
    ],
    [
      'two cards of set A with the same face',
      a('cat', 'Cat') + b('kitten', 'cat', 'kitten') + a('dog', ' cat. ') + b('puppy', 'dog', 'puppy'),
      'MEMORY_CARD_DUPLICATE',
      'error',
      'astl-card-a',
      { text: 'cat.' },
    ],
    [
      'two cards of set B with the same picture description',
      a('cat', 'cat') +
        b('kitten', 'cat', `<img src="${PICTURE}" alt="A small animal">`) +
        a('dog', 'dog') +
        b('puppy', 'dog', `<img src="${PICTURE}" alt="a small animal">`),
      'MEMORY_CARD_DUPLICATE',
      'error',
      'astl-card-b',
      { text: 'a small animal' },
    ],
    [
      'a link in a card',
      a('cat', 'cat (<a href="https://example.org/cat">more</a>)') +
        YOUNG.slice(YOUNG.indexOf('<astl-card-b')),
      'MEMORY_CARD_LINK',
      'error',
      'astl-card-a',
      { card: 'cat (more)' },
    ],
    [
      'a set B card that belongs with no set A card',
      a('cat', 'cat') +
        b('kitten', 'cat', 'kitten') +
        a('dog', 'dog') +
        b('puppy', 'dgo', 'puppy') +
        b('pup', 'dog', 'pup'),
      'MEMORY_PAIR_UNKNOWN',
      'error',
      'astl-card-b',
      { card: 'puppy', pair: 'dgo' },
    ],
    [
      'a set B card that belongs with another set B card',
      YOUNG + b('kitty', 'kitten', 'kitty'),
      'MEMORY_PAIR_UNKNOWN',
      'error',
      'astl-card-b',
      { card: 'kitty', pair: 'kitten' },
    ],
    [
      'two set B cards with one set A card',
      YOUNG + b('kitty', 'cat', 'kitty'),
      'MEMORY_PAIR_TAKEN',
      'error',
      'astl-card-b',
      { card: 'cat' },
    ],
    [
      'a set A card without a partner',
      YOUNG + a('cow', 'cow'),
      'MEMORY_PAIR_MISSING',
      'error',
      'astl-card-a',
      { card: 'cow' },
    ],
    [
      'an empty prompt',
      `<astl-prompt> </astl-prompt>${YOUNG}`,
      'MEMORY_PROMPT_EMPTY',
      'warning',
      'astl-prompt',
      {},
    ],
  ])('reports %s', (_name, body, code, severity, tag, params) => {
    expect(found('', body)).toEqual([{ code, severity, tag, params: { id: 'm1', ...params } }]);
  });

  it('accepts a picture with alt text as a face, the same face in both sets, and a link in the prompt', () => {
    const body =
      '<astl-prompt>See <a href="https://example.org">the animals</a>.</astl-prompt>' +
      a('cat', `<img src="${PICTURE}" alt="A cat">`) +
      b('kitten', 'cat', 'A cat') +
      a('dog', 'dog') +
      b('puppy', 'dog', `<img src="${PICTURE}" alt=""> dog`);
    expect(found('', body)).toEqual([]);
    expect(found(' scoring="all" points="5"', body)).toEqual([]);
  });

  it('leaves manifest rules to the engine: card counts, the required pair, ids, scoring modes', () => {
    const codes = (attrs: string, body: string) => found(attrs, body).map((i) => i.code);
    const pairs = (n: number) =>
      Array.from({ length: n }, (_, i) => a(`a${i}`, `A${i}`) + b(`b${i}`, `a${i}`, `B${i}`)).join('');
    expect(codes('', pairs(1))).toEqual(['CHILD_COUNT', 'CHILD_COUNT']);
    expect(codes('', pairs(2))).toEqual([]);
    expect(codes('', pairs(15))).toEqual([]);
    expect(codes('', pairs(16))).toEqual(['CHILD_COUNT', 'CHILD_COUNT']);
    expect(
      codes(
        '',
        a('cat', 'cat') + b('kitten', null, 'kitten') + YOUNG.slice(YOUNG.indexOf('<astl-card-a id="dog"')),
      ),
    ).toEqual(['ATTRIBUTE_REQUIRED']);
    expect(codes('', YOUNG.replace('id="puppy"', 'id="cat"'))).toEqual(['ID_DUPLICATE']);
    expect(codes(' scoring="half"', YOUNG)).toEqual(['SCORING_MODE_INVALID']);
  });
});

describe('memory slots and view', () => {
  const FOUR =
    YOUNG + a('cow', 'cow') + b('calf', 'cow', 'calf') + a('hen', 'hen') + b('chick', 'hen', 'chick');

  it('grades one choice slot per set A card, keyed by the opaque id of its set B card, in view order', async () => {
    const result = await compile('', FOUR);
    const lefts = result.cards.filter((c) => c.tag === 'astl-card-a');
    expect(Object.keys(result.key.slots)).toEqual(lefts.map((c) => c.id));
    const partner = { cat: 'kitten', dog: 'puppy', cow: 'calf', hen: 'chick' } as Record<string, string>;
    expect(Object.values(result.key.slots).map((s) => [s.kind, s.key.correct])).toEqual(
      lefts.map((c) => ['choice', result.of(partner[c.text] ?? '')]),
    );
    expect(result.key.groups[0]).toMatchObject({ rule: 'proportional', points: 1 });
    expect(result.cards.every((c) => isOpaqueId(c.id))).toBe(true);
  });

  it('writes the prompt, then every card of both sets in one shuffle, without the pairs', async () => {
    const result = await compile('', `${FOUR}<astl-prompt>Find <em>the young</em>.</astl-prompt>`);
    const element = /<astl-memory[^>]*>(.*)<\/astl-memory>/s.exec(result.view)?.[1] ?? '';
    const tags = [...element.matchAll(/<(astl-[a-z-]+)/g)].map((m) => m[1]);
    expect(tags[0]).toBe('astl-prompt');
    expect(tags.slice(1).sort()).toEqual([...Array(4).fill('astl-card-a'), ...Array(4).fill('astl-card-b')]);
    // Both sets are mixed: the view does not list one set and then the other.
    expect(tags.slice(1, 5).every((t) => t === tags[1])).toBe(false);
    expect(result.view).toContain('<astl-prompt>Find <em>the young</em>.</astl-prompt>');
    expect(result.view).not.toMatch(/pair=|"cat"|"kitten"/);
  });

  it('shuffles the cards with a keyed permutation: never the authored order, the same for a salt', async () => {
    const authored = ['cat', 'kitten', 'dog', 'puppy', 'cow', 'calf', 'hen', 'chick'];
    const orders = new Set<string>();
    for (const salt of ['a', 'b', 'c', 'd', 'e', 'f']) {
      const result = await compile('', FOUR, salt);
      const texts = result.cards.map((c) => c.text);
      expect([...texts].sort()).toEqual([...authored].sort());
      expect(texts.join()).not.toBe(authored.join());
      orders.add(texts.join());
      expect((await compile('', FOUR, salt)).view).toBe(result.view);
    }
    expect(orders.size).toBeGreaterThan(1);
  });

  it('grades per pair by default and all or nothing with scoring="all"', async () => {
    for (const [scoring, rule, expected] of [
      ['', 'proportional', [1.5, 3, 'partial']],
      [' scoring="all"', 'all-correct', [0, 3, 'incorrect']],
    ] as const) {
      const result = await compile(`${scoring} points="3"`, FOUR);
      const answers = {
        [result.of('cat')]: result.of('kitten'),
        [result.of('dog')]: result.of('puppy'),
        // The cow and the hen swapped.
        [result.of('cow')]: result.of('chick'),
        [result.of('hen')]: result.of('calf'),
      };
      const graded = engine.grade(result.key, answers);
      expect(result.key.groups[0]?.rule).toBe(rule);
      expect([graded.score, graded.max, graded.groups[0]?.verdict]).toEqual(expected);
      // Pair verdicts only where the rule shows them: all-or-nothing groups show the group verdict alone.
      expect(Object.keys(graded.slots)).toHaveLength(rule === 'proportional' ? 4 : 0);
      expect(engine.grade(result.key, engine.solution(result.key)).score).toBe(3);
    }
  });
});

describe('memory messages', () => {
  const [en, pl] = memoryMessages;

  it('are complete in English and Polish, with every issue code and no em dash', () => {
    if (en === undefined || pl === undefined) throw new Error('missing catalog');
    expect(checkCatalog(en)).toEqual([]);
    expect(compareCatalogs(en, pl)).toEqual([]);
    for (const code of memoryManifest.issues) {
      expect(en.messages[code], code).toBeDefined();
      expect(pl.messages[code], code).toBeDefined();
    }
    for (const message of [...Object.values(en.messages), ...Object.values(pl.messages)])
      expect(message).not.toContain(DASH);
  });

  it('announce in the UI locale with typographic quotes', () => {
    const i18n = createI18n({ catalogs: memoryMessages });
    const t = (locale: string, key: string, params: Record<string, string | number>) =>
      i18n.t(locale, 'astl.memory', key, params);
    const pair = { number: 1, a: 'kot', b: 'kocię', paired: 1, total: 3 };
    expect(t('pl', 'ui.announce.pair', pair)).toBe('Para 1: „kot” i „kocię”. Pary: 1 z 3.');
    expect(t('en', 'ui.announce.pair', pair)).toBe('Pair 1: “kot” and “kocię”. Pairs: 1 of 3.');
    expect(t('pl', 'ui.card', { number: 3, set: 'B' })).toBe('Karta 3, zestaw B');
  });

  it('render issues in the UI locale', () => {
    const [issue] = engine.validate(game('', YOUNG + a('cow', 'cow'))).issues;
    if (issue === undefined) throw new Error('no issue');
    expect(engine.describe(issue, 'pl')).toBe('Gra memory m1: żadna karta z zestawu B nie pasuje do „cow”.');
    expect(engine.describe(issue, 'en')).toBe('Memory game m1: no card of set B belongs with “cow”.');
  });
});
