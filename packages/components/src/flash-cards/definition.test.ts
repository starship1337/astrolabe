import { compareCatalogs } from '@astrolabe/core';
import { leakProbe } from '@astrolabe/engine';
import { describe, expect, it } from 'vitest';
import { conformanceEngine } from '../testing/fixtures.js';
import { flashCardsManifest } from './manifest.js';
import { flashCardsMessages } from './messages.js';

const engine = conformanceEngine();
const PICTURE = 'https://assets.example.org/moon.svg';
const doc = (body: string, lang = 'en') => `<astl-doc lang="${lang}">${body}</astl-doc>`;
const deck = (children: string) => `<astl-flash-cards id="fc">${children}</astl-flash-cards>`;
const card = (front: string, back: string) =>
  `<astl-front>${front}</astl-front><astl-back>${back}</astl-back>`;
/** Issues other than the document's NO_COMPONENTS warning (a document of flash cards alone has nothing graded). */
const found = (body: string) =>
  engine
    .validate(doc(body))
    .issues.filter((i) => i.code !== 'NO_COMPONENTS')
    .map((i) => ({ code: i.code, severity: i.severity, path: i.at.path, params: i.params }));

describe('flash cards validation', () => {
  it('pairs the n-th front with the n-th back, interleaved or not, and reports a count that differs', () => {
    expect(found(deck(card('cat', 'kitten') + card('dog', 'puppy')))).toEqual([]);
    expect(
      found(
        deck(
          '<astl-front>cat</astl-front><astl-front>dog</astl-front><astl-back>a</astl-back><astl-back>b</astl-back>',
        ),
      ),
    ).toEqual([]);
    for (const [children, fronts, backs] of [
      [`${card('cat', 'kitten')}<astl-front>dog</astl-front>`, 2, 1],
      [`${card('cat', 'kitten')}<astl-back>puppy</astl-back>`, 1, 2],
    ] as const) {
      expect(found(deck(children))).toEqual([
        {
          code: 'FLASH_CARDS_UNPAIRED',
          severity: 'error',
          path: 'astl-doc > astl-flash-cards#fc',
          params: { id: 'fc', fronts, backs },
        },
      ]);
    }
  });

  it.each([
    ['blank', ' '],
    ['only a decorative picture', `<img src="${PICTURE}" alt="">`],
    ['only empty formatting', '<em> </em>'],
  ])('reports a front that is %s, by card number', (_name, front) => {
    expect(found(deck(card('one', 'a') + card(front, 'b')))).toEqual([
      {
        code: 'FLASH_CARDS_FRONT_EMPTY',
        severity: 'error',
        path: 'astl-doc > astl-flash-cards#fc > astl-front[2]',
        params: { id: 'fc', card: 2 },
      },
    ]);
  });

  it('takes a front that is a described picture, alone or with text', () => {
    expect(found(deck(card(`<img src="${PICTURE}" alt="A crescent moon">`, 'the Moon')))).toEqual([]);
    expect(found(deck(card(`<img src="${PICTURE}" alt=""> the Moon`, 'Księżyc')))).toEqual([]);
  });

  it('reports a link in a front, nested or not: a card is a button', () => {
    for (const front of [
      '<a href="https://example.org/">a link</a>',
      'a <em><a href="https://example.org/">link</a></em>',
    ]) {
      expect(found(deck(card('one', 'a') + card(front, 'b')))).toEqual([
        {
          code: 'FLASH_CARDS_FRONT_LINK',
          severity: 'error',
          path: 'astl-doc > astl-flash-cards#fc > astl-front[2]',
          params: { id: 'fc', card: 2 },
        },
      ]);
    }
  });

  it('reports an empty back, by card number', () => {
    expect(found(deck(card('one', '  ') + card('two', 'b')))).toEqual([
      {
        code: 'FLASH_CARDS_BACK_EMPTY',
        severity: 'error',
        path: 'astl-doc > astl-flash-cards#fc > astl-back[1]',
        params: { id: 'fc', card: 1 },
      },
    ]);
  });

  it('leaves manifest rules to the engine: 1 to 50 cards, a back holds text only', () => {
    const codes = (body: string) => found(body).map((i) => `${i.code} ${i.severity}`);
    expect(codes(deck(''))).toEqual(['CHILD_COUNT error', 'CHILD_COUNT error']);
    expect(codes(deck(card('one', 'a')))).toEqual([]);
    expect(codes(deck(Array.from({ length: 50 }, (_, i) => card(`f${i}`, `b${i}`)).join('')))).toEqual([]);
    expect(codes(deck(Array.from({ length: 51 }, (_, i) => card(`f${i}`, `b${i}`)).join('')))).toEqual([
      'CHILD_COUNT error',
      'CHILD_COUNT error',
    ]);
    // A back is text: formatting is unwrapped and a picture removed, each with a warning.
    expect(codes(deck(card('one', `<strong>a</strong><img src="${PICTURE}" alt="A moon">`)))).toEqual([
      'ELEMENT_REMOVED warning',
      'ELEMENT_REMOVED warning',
    ]);
    expect(
      codes(
        deck(card('one', 'a')).replace('<astl-flash-cards id="fc">', '<astl-flash-cards id="fc" points="1">'),
      ),
    ).toEqual(['ATTRIBUTE_REMOVED warning']);
  });

  it('warns that a document of flash cards alone has nothing graded (it is practice only)', () => {
    expect(engine.validate(doc(deck(card('one', 'a')))).issues.map((i) => `${i.code} ${i.severity}`)).toEqual(
      ['NO_COMPONENTS warning'],
    );
  });
});

describe('flash cards compile', () => {
  it('to no slots and no groups, worth nothing, with every card in the view in source order', async () => {
    const source = doc(
      deck(
        `${card(`<img src="${PICTURE}" alt="A crescent moon" width="96" height="96">`, 'the Moon')}<astl-front lang="pl">Słońce</astl-front><astl-back lang="en">the Sun</astl-back>`,
      ),
    );
    const result = await engine.compile(source);
    if (!result.ok) throw new Error(JSON.stringify(result.issues));
    expect([result.key.slots, result.key.groups]).toEqual([{}, []]);
    expect(result.metadata).toMatchObject({
      slots: 0,
      open: [],
      groups: 0,
      maxScore: 0,
      elements: { 'astl-flash-cards': 1 },
    });
    expect(result.view).toMatch(
      new RegExp(
        `<astl-flash-cards id="k[a-z2-7]{16}" v="1"><astl-front><img src="${PICTURE}" alt="A crescent moon" width="96" height="96"></astl-front><astl-back>the Moon</astl-back><astl-front lang="pl">Słońce</astl-front><astl-back lang="en">the Sun</astl-back></astl-flash-cards>`,
      ),
    );
    expect(leakProbe(source, result.view, engine.manifests)).toEqual([]);
    expect(engine.grade(result.key, { anything: 'x' })).toMatchObject({ score: 0, max: 0, correct: false });
  });
});

describe('flash cards messages', () => {
  const [en, pl] = flashCardsMessages;

  it('are complete in English and Polish', () => {
    if (en === undefined || pl === undefined) throw new Error('missing catalog');
    expect(compareCatalogs(en, pl)).toEqual([]);
    for (const code of flashCardsManifest.issues) {
      expect(en.messages[code], code).toBeDefined();
      expect(pl.messages[code], code).toBeDefined();
    }
  });

  it('render issues in the UI locale, with Polish plurals', () => {
    const [issue] = engine
      .validate(
        doc(
          deck(
            `${card('a', 'b')}${card('c', 'd')}<astl-front>e</astl-front><astl-front>f</astl-front><astl-front>g</astl-front>`,
          ),
        ),
      )
      .issues.filter((i) => i.code === 'FLASH_CARDS_UNPAIRED');
    if (issue === undefined) throw new Error('no issue');
    expect(engine.describe(issue, 'en')).toBe(
      'Flash cards fc have 5 fronts and 2 backs: every card needs a front and a back.',
    );
    expect(engine.describe(issue, 'pl')).toBe(
      'Fiszki fc mają 5 przodów i 2 tyły, a każda karta potrzebuje przodu i tyłu.',
    );
  });
});
