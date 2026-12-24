import { type Answers, compareCatalogs, createI18n } from '@astl/core';
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { conformanceEngine } from '../testing/fixtures.js';
import { orderEditor } from './editor.js';
import { orderManifest } from './manifest.js';
import { orderMessages } from './messages.js';

const SEED = Number(process.env.FC_SEED ?? 20261029);
const engine = conformanceEngine();
const item = (id: string, text: string) => `<astl-item id="${id}">${text}</astl-item>`;
const order = (attrs: string, body: string, lang = 'en') =>
  `<astl-doc lang="${lang}"><astl-order id="o1"${attrs}>${body}</astl-order></astl-doc>`;
const items = (texts: readonly string[]) => texts.map((t, i) => item(`i${i}`, t)).join('');
const picture = (alt: string) => `<img src="https://example.org/picture.svg" alt="${alt}">`;
/** Every layout, as the attribute an author writes; the first is the default, left out. */
const LAYOUTS = [
  '',
  ' variant="vertical"',
  ' variant="horizontal"',
  ' variant="numbers"',
  ' variant="chain"',
];
const found = (attrs: string, body: string, lang = 'en') =>
  engine
    .validate(order(attrs, body, lang))
    .issues.map((i) => ({ code: i.code, severity: i.severity, tag: i.at.tag, params: i.params }));

async function compile(attrs: string, body: string, salt = 's') {
  const result = await engine.compile(order(attrs, body), { salt });
  if (!result.ok) throw new Error(JSON.stringify(result.issues));
  const shown = [...result.view.matchAll(/<astl-item id="(k[a-z2-7]{16})">([^<]*)/g)].map((m) => ({
    id: m[1] ?? '',
    text: m[2] ?? '',
  }));
  return { ...result, shown };
}

/** Opaque item ids by source text, for answers that place items by their text. */
const idsByText = (shown: readonly { id: string; text: string }[]) =>
  new Map(shown.map((s) => [s.text, s.id]));

describe('order validation', () => {
  it.each([
    [
      'an empty item',
      items(['Wake up', 'Get dressed']) + item('b', ' <em> </em> '),
      'ORDER_ITEM_EMPTY',
      { item: 'b' },
    ],
    [
      'two items that read the same',
      items(['The', 'dog', 'chased', 'the', 'cat']),
      'ORDER_ITEM_DUPLICATE',
      { text: 'the' },
    ],
    [
      'the same text with edge punctuation',
      items(['mat', 'on the', 'mat.']),
      'ORDER_ITEM_DUPLICATE',
      { text: 'mat.' },
    ],
    [
      'the same text in other quotes',
      items(['“yes”', 'no', '"yes"']),
      'ORDER_ITEM_DUPLICATE',
      { text: '"yes"' },
    ],
    [
      'the same text in other spacing',
      items(['a  big dog', 'cat', 'a big dog']),
      'ORDER_ITEM_DUPLICATE',
      { text: 'a big dog' },
    ],
    [
      'a link in an item',
      items(['Read', 'Mix']) + item('b', 'the <a href="https://example.org">recipe</a>'),
      'ORDER_ITEM_LINK',
      { item: 'b' },
    ],
    [
      'a picture with nothing to name it',
      items([picture('A seed'), picture('A plant')]) + item('b', picture('')),
      'ORDER_ITEM_ALT_EMPTY',
      { item: 'b' },
    ],
    [
      'two pictures described alike',
      items([picture('A bean'), picture('A pot'), picture('a bean.')]),
      'ORDER_ITEM_DUPLICATE',
      { text: 'a bean.' },
    ],
  ])('reports %s', (_name, body, code, params) => {
    const tag = 'astl-item';
    expect(found('', body)).toEqual([{ code, severity: 'error', tag, params: { id: 'o1', ...params } }]);
  });

  it('takes pictures alone and pictures beside a text, which may leave their alt text empty', () => {
    expect(found('', items([picture('A seed'), picture('A sprout'), picture('A plant')]))).toEqual([]);
    expect(found('', items([`${picture('')} seed`, `${picture('')} sprout`, 'plant']))).toEqual([]);
  });

  it('keeps diacritics apart and lets a link without an address through', () => {
    expect(found('', items(['żółw', 'zolw', 'żaba']), 'pl')).toEqual([]);
    expect(found('', items(['Read', 'the <a>recipe</a>', 'Bake']))).toEqual([]);
  });

  it('leaves manifest rules to the engine: 3 to 20 items, ids, scoring modes, variants', () => {
    const codes = (attrs: string, body: string) => found(attrs, body).map((i) => i.code);
    const numbers = (n: number) => items(Array.from({ length: n }, (_, i) => String(i + 1)));
    // 2 items would always need the same swap (the view never shows the source order).
    for (const n of [1, 2, 21]) expect(codes('', numbers(n)), `${n} items`).toEqual(['CHILD_COUNT']);
    expect(found('', numbers(2))[0]?.params).toMatchObject({ child: 'astl-item', min: 3, max: 20, count: 2 });
    expect(codes('', numbers(3))).toEqual([]);
    expect(codes('', numbers(20))).toEqual([]);
    expect(codes('', `<astl-prompt>P</astl-prompt><astl-prompt>Q</astl-prompt>${numbers(3)}`)).toEqual([
      'CHILD_COUNT',
    ]);
    expect(codes('', item('a', 'A') + item('a', 'B') + item('c', 'C'))).toEqual(['ID_DUPLICATE']);
    expect(codes(' scoring="per-item"', numbers(3))).toEqual(['SCORING_MODE_INVALID']);
    expect(codes(' variant="grid"', numbers(3))).toEqual(['ATTRIBUTE_INVALID']);
    for (const variant of LAYOUTS)
      expect(codes(`${variant} scoring="per-position"`, numbers(20)), variant).toEqual([]);
  });
});

describe('order slots and view', () => {
  const steps = ['Mix', 'Knead', 'Rise', 'Shape', 'Bake'];

  it('grades one number slot per item, in view order, keyed by its place in the source', async () => {
    const result = await compile(
      ' points="2"',
      `<astl-prompt>Bake <em>bread</em></astl-prompt>${items(steps)}`,
    );
    expect(Object.keys(result.key.slots)).toEqual(result.shown.map((s) => s.id));
    expect(Object.values(result.key.slots).map((s) => [s.kind, s.key])).toEqual(
      result.shown.map((s) => ['number', { values: [steps.indexOf(s.text) + 1], tolerance: 0, lang: 'en' }]),
    );
    expect(result.key.groups[0]).toMatchObject({ rule: 'all-correct', points: 2 });
    expect(result.view).toMatch(
      /^<astl-doc[^>]*><astl-page id="k[a-z2-7]{16}"><astl-order id="k[a-z2-7]{16}" v="1"><astl-prompt>Bake <em>bread<\/em><\/astl-prompt><astl-item/,
    );
    expect(result.view).not.toMatch(/points|scoring|correct/);
  });

  it('maps the modes to the engine rules: all = all-correct, per-position = proportional', async () => {
    const all = await compile(' scoring="all"', items(steps));
    const per = await compile(' scoring="per-position"', items(steps));
    expect(all.key.groups[0]?.rule).toBe('all-correct');
    expect(per.key.groups[0]?.rule).toBe('proportional');
  });

  it('never shows the source order, and every compile is a stable permutation (any size, any salt)', async () => {
    await fc.assert(
      fc.asyncProperty(fc.integer({ min: 3, max: 20 }), fc.string({ maxLength: 8 }), async (n, salt) => {
        const texts = Array.from({ length: n }, (_, i) => `item ${i + 1}`);
        const result = await compile('', items(texts), salt);
        const shown = result.shown.map((s) => s.text);
        expect([...shown].sort()).toEqual([...texts].sort());
        expect(shown).not.toEqual(texts);
        // Slots follow the view order; each item wants its own place in the source.
        expect(Object.keys(result.key.slots)).toEqual(result.shown.map((s) => s.id));
        expect(Object.values(result.key.slots).map((s) => s.key.values)).toEqual(
          shown.map((t) => [texts.indexOf(t) + 1]),
        );
        const again = await compile('', items(texts), salt);
        expect(again.view).toBe(result.view);
      }),
      { seed: SEED, numRuns: 60 },
    );
  });

  it('shows 3 items, the smallest list, in one of the 5 other orders, and picks different orders for different salts', async () => {
    const three = ['First', 'Second', 'Third'];
    const seen = new Set<string>();
    for (const salt of ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h']) {
      const shown = (await compile('', items(three), salt)).shown.map((s) => s.text);
      expect(shown).not.toEqual(three);
      seen.add(shown.join());
    }
    expect(seen.size).toBeGreaterThan(1);
    const orders = new Set<string>();
    for (const salt of ['a', 'b', 'c', 'd', 'e', 'f']) {
      orders.add((await compile('', items(steps), salt)).shown.map((s) => s.text).join());
    }
    expect(orders.size).toBeGreaterThan(2);
  });

  it('keeps what a slot means across salts: the place of one item, whatever the permutation', async () => {
    const meaning = async (salt: string) => {
      const result = await compile('', items(steps), salt);
      const texts = new Map(result.shown.map((s) => [s.id, s.text]));
      return Object.fromEntries(
        Object.entries(result.key.slots).map(([slot, s]) => [texts.get(slot), s.key.values]),
      );
    };
    const first = await meaning('a');
    for (const salt of ['b', 'c', 'page/7']) expect(await meaning(salt)).toEqual(first);
    expect(first).toEqual(Object.fromEntries(steps.map((text, k) => [text, [k + 1]])));
  });

  it('scores the items in their place: all or nothing, or a share per position', async () => {
    const all = await compile('', items(steps));
    const per = await compile(' scoring="per-position"', items(steps));
    await fc.assert(
      fc.asyncProperty(fc.shuffledSubarray([...steps], { minLength: 5, maxLength: 5 }), async (placed) => {
        const inPlace = placed.filter((text, k) => text === steps[k]).length;
        for (const [result, expected] of [
          [all, inPlace === 5 ? 1 : 0],
          [per, inPlace / 5],
        ] as const) {
          const ids = idsByText(result.shown);
          const answers: Answers = Object.fromEntries(
            placed.map((text, k) => [ids.get(text) ?? '', String(k + 1)]),
          );
          const graded = engine.grade(result.key, answers);
          expect(graded.score).toBeCloseTo(expected, 9);
          // Per-position verdicts are exactly what is scored; all-or-nothing marks the items only once all are in place.
          const shownVerdicts = Object.values(graded.slots).filter((v) => v === 'correct').length;
          expect(shownVerdicts).toBe(result === per || inPlace === 5 ? inPlace : 0);
        }
      }),
      { seed: SEED, numRuns: 80 },
    );
  });

  it('grades every layout the same', async () => {
    const body = `<astl-prompt>Words</astl-prompt>${items(['My', 'little', 'brother', 'likes', 'pears.'])}`;
    const [plain, ...others] = await Promise.all(
      LAYOUTS.map((variant) => compile(` scoring="per-position"${variant}`, body)),
    );
    if (plain === undefined) throw new Error('compile');
    for (const [i, other] of others.entries()) {
      expect(other.view).toContain((LAYOUTS[i + 1] ?? '').trim());
      expect(other.key.slots).toEqual(plain.key.slots);
      expect(other.key.groups).toEqual(plain.key.groups);
      expect(other.shown).toEqual(plain.shown);
    }
    await fc.assert(
      fc.property(
        fc.array(fc.constantFrom('1', '2', '3', '4', '5', '', '0', '9', '2.0', 'x'), {
          minLength: 5,
          maxLength: 5,
        }),
        (values) => {
          const answers: Answers = Object.fromEntries(
            Object.keys(plain.key.slots).map((slot, k) => [slot, values[k] ?? '']),
          );
          const graded = engine.grade(plain.key, answers);
          for (const other of others) expect(engine.grade(other.key, answers)).toEqual(graded);
        },
      ),
      { seed: SEED, numRuns: 50 },
    );
  });

  it('Gherkin: Given four paragraphs numbered 2, 1, 4 and 3, Then the verdicts are those of the same paragraphs dragged into that order', async () => {
    const paragraphs = [
      'Ola found a note.',
      'She ran to the oak.',
      'The map had a cross.',
      'Three kittens slept.',
    ];
    const [numbered, dragged] = await Promise.all(
      [' variant="numbers"', ''].map((variant) =>
        compile(`${variant} scoring="per-position"`, items(paragraphs)),
      ),
    );
    if (numbered === undefined || dragged === undefined) throw new Error('compile');
    // Typed beside each paragraph, from the first one shown to the last.
    const typed: Answers = Object.fromEntries(
      numbered.shown.map(({ id }, k) => [id, ['2', '1', '4', '3'][k] ?? '']),
    );
    // The list as a student leaves it: the second one shown on top, then the first, the fourth and the third.
    const list = [1, 0, 3, 2].map((k) => dragged.shown[k]?.id ?? '');
    const moved: Answers = Object.fromEntries(list.map((id, k) => [id, String(k + 1)]));
    const graded = engine.grade(numbered.key, typed);
    expect(graded).toEqual(engine.grade(dragged.key, moved));
    expect(Object.keys(graded.slots)).toHaveLength(4);
    for (const [k, { id, text }] of numbered.shown.entries())
      expect(graded.slots[id], text).toBe(
        [2, 1, 4, 3][k] === paragraphs.indexOf(text) + 1 ? 'correct' : 'incorrect',
      );
  });

  it('counts an item with no number as wrong: the rest keep their verdicts, and a share per position', async () => {
    const result = await compile(' variant="numbers" scoring="per-position"', items(steps));
    const ids = idsByText(result.shown);
    const id = (text: string) => ids.get(text) ?? '';
    // Two items typed as 1 are sent as unanswered; three stand where they belong.
    const graded = engine.grade(result.key, {
      [id('Mix')]: '',
      [id('Knead')]: '',
      [id('Rise')]: '3',
      [id('Shape')]: '4',
      [id('Bake')]: '5',
    });
    expect(graded.score).toBeCloseTo(3 / 5, 9);
    expect(graded.slots).toEqual({
      [id('Rise')]: 'correct',
      [id('Shape')]: 'correct',
      [id('Bake')]: 'correct',
    });
  });
});

describe('order messages and editor', () => {
  const [en, pl] = orderMessages;

  it('are complete in English and Polish, with every Polish plural category', () => {
    if (en === undefined || pl === undefined) throw new Error('missing catalog');
    expect(compareCatalogs(en, pl)).toEqual([]);
    for (const code of orderManifest.issues) {
      expect(en.messages[code], code).toBeDefined();
      expect(pl.messages[code], code).toBeDefined();
    }
    const i18n = createI18n({ catalogs: orderMessages });
    const hint = (count: number) => i18n.t('pl', 'astl.order', 'ui.hint', { count });
    expect([1, 2, 5, 12, 22, 25].map(hint)).toEqual([
      'Ułóż 1 element we właściwej kolejności.',
      'Ułóż 2 elementy we właściwej kolejności.',
      'Ułóż 5 elementów we właściwej kolejności.',
      'Ułóż 12 elementów we właściwej kolejności.',
      'Ułóż 22 elementy we właściwej kolejności.',
      'Ułóż 25 elementów we właściwej kolejności.',
    ]);
    expect(i18n.t('en', 'astl.order', 'ui.moved', { item: 'Bread', position: 2, count: 5 })).toBe(
      'Moved “Bread” to position 2 of 5.',
    );
    const repeated = (locale: string, numbers: string, count: number) =>
      i18n.t(locale, 'astl.order', 'ui.numbers.repeated', { numbers, count });
    expect([repeated('pl', '1', 1), repeated('pl', '1 i 3', 2), repeated('pl', '1, 2, 3, 4 i 5', 5)]).toEqual(
      [
        'Numer 1 jest wpisany więcej niż raz.',
        'Numery 1 i 3 są wpisane więcej niż raz.',
        'Numery 1, 2, 3, 4 i 5 są wpisane więcej niż raz.',
      ],
    );
  });

  it('render issues in the UI locale', () => {
    const [issue] = engine.validate(order('', items(['Wake up', ' ', 'Get dressed']))).issues;
    if (issue === undefined) throw new Error('no issue');
    expect(engine.describe(issue, 'pl')).toBe('Zadanie na kolejność o1: element i1 jest pusty.');
    expect(engine.describe(issue, 'en')).toBe('Ordering task o1: item i1 is empty.');
  });

  it('inserts a template whose three items compile in their written order', async () => {
    const i18n = createI18n({ catalogs: orderMessages });
    for (const locale of ['en', 'pl']) {
      const html = orderEditor.template
        .replace('{{id}}', 'order-1')
        .replace(/\{\{t:([^}]+)\}\}/g, (_, key: string) => i18n.t(locale, 'astl.order', key));
      const result = await engine.compile(`<astl-doc lang="${locale}">${html}</astl-doc>`, { salt: 't' });
      if (!result.ok) throw new Error(JSON.stringify(result.issues));
      expect(result.issues).toEqual([]);
      expect(Object.keys(result.key.slots)).toHaveLength(3);
    }
    expect(orderEditor.idPrefix).toBe('order');
    expect(orderEditor.fields?.map((f) => (f.kind === 'attribute' ? f.name : f.tag))).toEqual([
      'scoring',
      'variant',
      'points',
    ]);
  });
});
