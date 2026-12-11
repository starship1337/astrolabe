import { compareCatalogs, MAX_ANSWER_LENGTH } from '@astl/core';
import { createEngine } from '@astl/engine';
import { describe, expect, it } from 'vitest';
import { CONFORMANCE_SECRET, conformanceEngine } from '../testing/fixtures.js';
import { gapDefinition } from './definition.js';
import { gapManifest } from './manifest.js';
import { gapMessages } from './messages.js';

const engine = conformanceEngine();
/** U+2212 minus sign, by code point: raw it looks like a hyphen. */
const MINUS = String.fromCodePoint(0x2212);
const doc = (body: string, lang = 'en') => `<astl-doc lang="${lang}"><p>${body}</p></astl-doc>`;
const found = (body: string, lang?: string) =>
  engine
    .validate(doc(body, lang))
    .issues.map((i) => ({ code: i.code, severity: i.severity, tag: i.at.tag, params: i.params }));

async function compile(body: string, lang = 'en') {
  const result = await engine.compile(doc(body, lang));
  if (!result.ok) throw new Error(JSON.stringify(result.issues));
  const [slot] = Object.values(result.key.slots);
  return { result, slot, view: result.view };
}

describe('gap validation', () => {
  it.each([
    [
      'an empty answer',
      '<astl-gap id="g1" answer=""></astl-gap>',
      'GAP_ANSWER_MISSING',
      'error',
      'astl-gap',
      {},
    ],
    [
      'a blank answer',
      '<astl-gap id="g1" answer="  "></astl-gap>',
      'GAP_ANSWER_MISSING',
      'error',
      'astl-gap',
      {},
    ],
    [
      'a number gap with a word',
      '<astl-gap id="g1" type="number" answer="half"></astl-gap>',
      'GAP_NUMBER_INVALID',
      'error',
      'astl-gap',
      { value: 'half' },
    ],
    [
      'a number gap with a word as an alternative',
      '<astl-gap id="g1" type="number" answer="1"><astl-alt>one</astl-alt></astl-gap>',
      'GAP_NUMBER_INVALID',
      'error',
      'astl-alt',
      { value: 'one' },
    ],
    [
      'an empty alternative',
      '<astl-gap id="g1" answer="cat"><astl-alt> </astl-alt></astl-gap>',
      'GAP_ALT_EMPTY',
      'error',
      'astl-alt',
      {},
    ],
    [
      'an alternative that adds nothing',
      '<astl-gap id="g1" answer="cat"><astl-alt>Cat.</astl-alt></astl-gap>',
      'GAP_ALT_DUPLICATE',
      'warning',
      'astl-alt',
      { value: 'Cat.' },
    ],
    [
      'a tolerance on a text gap',
      '<astl-gap id="g1" answer="cat" tolerance="1"></astl-gap>',
      'GAP_TOLERANCE_TEXT',
      'warning',
      'astl-gap',
      {},
    ],
  ])('reports %s', (_name, body, code, severity, tag, params) => {
    expect(found(body)).toEqual([{ code, severity, tag, params: { id: 'g1', ...params } }]);
    expect(engine.validate(doc(body)).issues[0]?.namespace).toBe('astl.gap');
  });

  it('rejects accepted answers longer than students may type', () => {
    const long = 'a'.repeat(MAX_ANSWER_LENGTH + 1);
    const max = { id: 'g1', max: MAX_ANSWER_LENGTH };
    expect(found(`<astl-gap id="g1" answer="${long}"></astl-gap>`)).toEqual([
      { code: 'GAP_ANSWER_TOO_LONG', severity: 'error', tag: 'astl-gap', params: max },
    ]);
    expect(found(`<astl-gap id="g1" answer="cat"><astl-alt>${long}</astl-alt></astl-gap>`)).toEqual([
      { code: 'GAP_ANSWER_TOO_LONG', severity: 'error', tag: 'astl-alt', params: max },
    ]);
    expect(found(`<astl-gap id="g1" answer="${'a'.repeat(MAX_ANSWER_LENGTH)}"></astl-gap>`)).toEqual([]);
  });

  // A quadratic scan of this answer takes minutes; the 1 s margin absorbs machine load from parallel test runs.
  it('validates a huge answer quickly', () => {
    const started = performance.now();
    const issues = found(`<astl-gap id="g1" answer="a${'!'.repeat(200_000)}a"></astl-gap>`);
    expect(performance.now() - started).toBeLessThan(1000);
    expect(issues.map((i) => i.code)).toEqual(['GAP_ANSWER_TOO_LONG']);
  });

  it('reads numbers in the content language at the gap', () => {
    expect(found('<astl-gap id="g1" type="number" answer="0,5"></astl-gap>', 'pl')).toEqual([]);
    expect(found('<astl-gap id="g1" type="number" answer="0,5"></astl-gap>', 'en')[0]?.code).toBe(
      'GAP_NUMBER_INVALID',
    );
    expect(
      found('<span lang="pl"><astl-gap id="g1" type="number" answer="0,5"></astl-gap></span>', 'en'),
    ).toEqual([]);
  });

  it('compares alternatives with the gap profile: values, case and diacritics', () => {
    const number = '<astl-gap id="g1" type="number" answer="0,5"><astl-alt>0.50</astl-alt></astl-gap>';
    expect(found(number, 'pl').map((i) => i.code)).toEqual(['GAP_ALT_DUPLICATE']);
    expect(
      found('<astl-gap id="g1" answer="cat" case="sensitive"><astl-alt>Cat</astl-alt></astl-gap>'),
    ).toEqual([]);
    expect(found('<astl-gap id="g1" answer="żółw"><astl-alt>zolw</astl-alt></astl-gap>', 'pl')).toEqual([]);
    const folded = '<astl-gap id="g1" answer="żółw" marks="fold"><astl-alt>zolw</astl-alt></astl-gap>';
    expect(found(folded, 'pl').map((i) => i.code)).toEqual(['GAP_ALT_DUPLICATE']);
  });

  it('reports an answer that does not fit in the boxes, for the answer and each alternative', () => {
    const misfit = (value: string, boxes: string, tag = 'astl-gap') => ({
      code: 'GAP_BOXES_MISFIT',
      severity: 'error',
      tag,
      params: { id: 'g1', value, boxes },
    });
    // `width` fewer than the characters, a space counted as a box.
    expect(found('<astl-gap id="g1" answer="Merkury" variant="boxes" width="6"></astl-gap>')).toEqual([
      misfit('Merkury', '6'),
    ]);
    expect(found('<astl-gap id="g1" answer="Big Dipper" variant="boxes" width="10"></astl-gap>')).toEqual([]);
    expect(found('<astl-gap id="g1" answer="Big Dipper" variant="boxes" width="9"></astl-gap>')).toEqual([
      misfit('Big Dipper', '9'),
    ]);
    // Runs from the longest answer: a shorter alternative fits, one with its words the other way round does not.
    expect(
      found(
        '<astl-gap id="g1" answer="Wielki Wóz" variant="boxes"><astl-alt>Duży Wóz</astl-alt><astl-alt>Wóz</astl-alt></astl-gap>',
        'pl',
      ),
    ).toEqual([]);
    expect(
      found(
        '<astl-gap id="g1" answer="Wielki Wóz" variant="boxes"><astl-alt>Wóz Wielki</astl-alt></astl-gap>',
        'pl',
      ),
    ).toEqual([misfit('Wóz Wielki', '6 + 3', 'astl-alt')]);
    // Typed from the first box, a six-letter word fills the three boxes of the first run and goes on in the next.
    expect(
      found('<astl-gap id="g1" answer="Big Dipper" variant="boxes"><astl-alt>Plough</astl-alt></astl-gap>'),
    ).toEqual([misfit('Plough', '3 + 6', 'astl-alt')]);
    // More characters than the boxes can be.
    expect(found(`<astl-gap id="g1" answer="${'a'.repeat(41)}" variant="boxes"></astl-gap>`)).toEqual([
      misfit('a'.repeat(41), '40'),
    ]);
    expect(found(`<astl-gap id="g1" answer="${'a'.repeat(40)}" variant="boxes"></astl-gap>`)).toEqual([]);
    // Other variants have no boxes to fit in.
    expect(found('<astl-gap id="g1" answer="Merkury" width="6"></astl-gap>')).toEqual([]);
  });

  it('leaves manifest rules to the engine', () => {
    // An answer is needed but in an example: the gap says so itself.
    expect(found('<astl-gap id="g1"></astl-gap>').map((i) => i.code)).toEqual(['GAP_ANSWER_MISSING']);
    expect(found('<astl-gap id="g1" answer="a" type="date"></astl-gap>').map((i) => i.code)).toEqual([
      'ATTRIBUTE_INVALID',
    ]);
    expect(found('<astl-gap id="g1" answer="a" width="41"></astl-gap>').map((i) => i.code)).toEqual([
      'ATTRIBUTE_INVALID',
    ]);
  });
});

describe('gap slots', () => {
  it('stores accepted texts as written with the gap profile and language', async () => {
    const { slot } = await compile(
      '<astl-gap id="g1" answer="Żółw" case="sensitive" marks="fold"><astl-alt> zolw </astl-alt></astl-gap>',
      'pl',
    );
    expect(slot).toMatchObject({ kind: 'text' });
    expect(slot?.key).toEqual({
      accept: ['Żółw', ' zolw '],
      profile: {
        form: 'NFC',
        space: 'collapse',
        case: 'sensitive',
        marks: 'fold',
        punctuation: 'ignore-edge',
        quotes: 'fold',
      },
      lang: 'pl',
    });
  });

  it('stores parsed numbers and the tolerance', async () => {
    const { slot } = await compile(
      `<astl-gap id="g1" type="number" answer="1 000,5" tolerance="0.5"><astl-alt>${MINUS}2</astl-alt></astl-gap>`,
      'pl',
    );
    expect(slot).toMatchObject({ kind: 'number', key: { values: [1000.5, -2], tolerance: 0.5, lang: 'pl' } });
  });

  it('starts from the engine profile', async () => {
    const strict = createEngine({
      components: [gapDefinition],
      secret: CONFORMANCE_SECRET,
      profile: { quotes: 'strict' },
    });
    const result = await strict.compile(doc('<astl-gap id="g1" answer="don\'t"></astl-gap>'));
    expect(result.ok && Object.values(result.key.slots)[0]?.key.profile).toMatchObject({ quotes: 'strict' });
  });
});

describe('gap view', () => {
  it.each([
    ['abcd', '', 4],
    ['abcde', '', 8],
    ['abcdefghijkl', '', 12],
    ['abcdefghijklm', '', 20],
    ['abcdefghijklmnopqrstu', '', 40],
    ['a'.repeat(60), '', 40],
    ['ab', '<astl-alt>abcdefghi</astl-alt>', 12],
    ['  abcd  ', '', 4],
    ['żółwiątko', '', 12],
  ])('sizes the input for %s', async (answer, alts, size) => {
    const { view } = await compile(`<astl-gap id="g1" answer="${answer}">${alts}</astl-gap>`);
    expect(view).toMatch(new RegExp(`<astl-gap id="k[a-z2-7]{16}" v="1" size="${size}"></astl-gap>`));
  });

  it.each([
    ['one box per character', 'Merkury', '', '', '7'],
    ['a run per word, the space between them no box', 'Wielki Wóz', '', '', '6 3'],
    ['letters counted as characters, not bytes', 'źdźbło', '', '', '6'],
    ['the longest accepted answer', 'Mars', '<astl-alt>Merkury</astl-alt>', '', '7'],
    ['the runs of a longer alternative', 'Wóz', '<astl-alt>Wielki Wóz</astl-alt>', '', '6 3'],
    ['spaces collapsed and trimmed', '  Wielki   Wóz ', '', '', '6 3'],
    ['width boxes in one run', 'kot', '', ' width="10"', '10'],
    ['a number with a minus sign and a decimal comma', '-3,5', '', ' type="number"', '4'],
  ])('writes the boxes of variant="boxes": %s', async (_name, answer, alts, attrs, boxes) => {
    const { view } = await compile(
      `<astl-gap id="g1" answer="${answer}" variant="boxes"${attrs}>${alts}</astl-gap>`,
      'pl',
    );
    expect(view).toMatch(new RegExp(` variant="boxes"[^>]* boxes="${boxes}"></astl-gap>`));
    const { view: plain } = await compile(
      `<astl-gap id="g1" answer="${answer}"${attrs}>${alts}</astl-gap>`,
      'pl',
    );
    expect(plain).not.toContain('boxes=');
  });

  it.each([
    ['a digit', '1', ''],
    ['a digit, as a number', '1', ' type="number"'],
    ['a letter', 'a', ''],
  ])('compiles one box answered %s, whatever its count of boxes says', async (_name, answer, attrs) => {
    // A one-character answer equal to the box count by chance (boxes="1") is no leak: a digit of a written sum.
    const { view } = await compile(
      `<astl-gap id="g1" answer="${answer}" variant="boxes"${attrs}></astl-gap>`,
      'pl',
    );
    expect(view).toMatch(/ variant="boxes"[^>]* boxes="1"><\/astl-gap>/);
    expect(view).not.toContain(`answer=`);
  });

  it('uses the width override and keeps only public attributes', async () => {
    const { view } = await compile(
      '<astl-gap id="g1" type="number" answer="12345678" width="3" tolerance="1" points="2" lang="pl"></astl-gap>',
    );
    expect(view).toMatch(/<astl-gap id="k[a-z2-7]{16}" v="1" type="number" lang="pl" size="3"><\/astl-gap>/);
  });
});

describe('gap examples', () => {
  it('needs no answer, warns beside one, and fits its boxes', () => {
    expect(found('<astl-gap id="g1" example="koty"></astl-gap>', 'pl')).toEqual([]);
    expect(found('<astl-gap id="g1" example="koty" answer="koty"></astl-gap>', 'pl')).toEqual([
      { code: 'GAP_EXAMPLE_WITH_ANSWER', severity: 'warning', tag: 'astl-gap', params: { id: 'g1' } },
    ]);
    expect(found('<astl-gap id="g1" example="Saturn" variant="boxes" width="4"></astl-gap>')).toEqual([
      {
        code: 'GAP_BOXES_MISFIT',
        severity: 'error',
        tag: 'astl-gap',
        params: { id: 'g1', value: 'Saturn', boxes: '4' },
      },
    ]);
    // An empty example is none: the gap needs its answer.
    expect(found('<astl-gap id="g1" example=" "></astl-gap>').map((i) => i.code)).toEqual([
      'GAP_ANSWER_MISSING',
    ]);
  });

  it('has no slot and no score, and its view shows the example sized by it', async () => {
    const result = await engine.compile(
      doc('<astl-gap id="g0" example="koty"></astl-gap> <astl-gap id="g1" answer="psy"></astl-gap>', 'pl'),
    );
    if (!result.ok) throw new Error(JSON.stringify(result.issues));
    expect(Object.keys(result.key.slots)).toHaveLength(1);
    expect(result.metadata.maxScore).toBe(1);
    expect(result.view).toMatch(/<astl-gap id="k[a-z2-7]{16}" v="1" example="koty" size="4"><\/astl-gap>/);
    const { view } = await compile('<astl-gap id="g1" example="Saturn" variant="boxes"></astl-gap>');
    expect(view).toContain('example="Saturn" variant="boxes" size="8" boxes="6"');
  });
});

describe('gap scratch fields', () => {
  it('needs no answer and warns beside one or an alternative, which is never asked for', () => {
    expect(found('<astl-gap id="g1" scratch></astl-gap>', 'pl')).toEqual([]);
    expect(found('<astl-gap id="g1" variant="boxes" width="1" scratch answer=""></astl-gap>')).toEqual([]);
    const warning = {
      code: 'GAP_SCRATCH_WITH_ANSWER',
      severity: 'warning',
      tag: 'astl-gap',
      params: { id: 'g1' },
    };
    expect(found('<astl-gap id="g1" scratch answer="7"></astl-gap>')).toEqual([warning]);
    expect(found('<astl-gap id="g1" scratch><astl-alt>7</astl-alt></astl-gap>')).toEqual([warning]);
  });

  it('keeps an open slot in no group, adds nothing to the score, and is sized by its width alone', async () => {
    const result = await engine.compile(
      doc(
        '<astl-gap id="carry" variant="boxes" width="1" scratch answer="12345"></astl-gap> ' +
          '<astl-gap id="g1" answer="psy"></astl-gap> <astl-gap id="note" scratch></astl-gap>',
        'pl',
      ),
    );
    if (!result.ok) throw new Error(JSON.stringify(result.issues));
    const kinds = Object.values(result.key.slots).map((slot) => slot.kind);
    expect(kinds.sort()).toEqual(['open', 'open', 'text']);
    expect(result.key.groups).toHaveLength(1);
    expect(result.metadata.maxScore).toBe(1);
    expect(result.metadata.open).toHaveLength(2);
    // The answer kept beside it never reaches the view, nor shapes it: one box, and a field of the smallest size.
    expect(result.view).not.toContain('12345');
    expect(result.view).toMatch(
      /<astl-gap id="k[a-z2-7]{16}" v="1" variant="boxes" scratch size="1" boxes="1">/,
    );
    expect(result.view).toMatch(/<astl-gap id="k[a-z2-7]{16}" v="1" scratch size="4"><\/astl-gap>/);
  });

  it("is left out of a task's Check and of the automatic one of its run of text", async () => {
    const result = await engine.compile(
      '<astl-doc lang="en"><astl-task id="t1" check><p><astl-gap id="carry" scratch></astl-gap> ' +
        '<astl-gap id="a" answer="1"></astl-gap> <astl-gap id="b" answer="2"></astl-gap></p></astl-task></astl-doc>',
    );
    if (!result.ok) throw new Error(JSON.stringify(result.issues));
    const check = /<astl-check id="[^"]+" for="([^"]+)"/.exec(result.view)?.[1]?.split(' ') ?? [];
    expect(check).toHaveLength(2);
    const open = result.metadata.open[0] as string;
    expect(check).not.toContain(open);
  });
});

describe('gap messages', () => {
  const [en, pl] = gapMessages;

  it('are complete in English and Polish', () => {
    if (en === undefined || pl === undefined) throw new Error('missing catalog');
    expect(compareCatalogs(en, pl)).toEqual([]);
    for (const code of gapManifest.issues) {
      expect(en.messages[code], code).toBeDefined();
      expect(pl.messages[code], code).toBeDefined();
    }
  });

  it('render issues in the UI locale', () => {
    const [issue] = engine.validate(doc('<astl-gap id="g1" answer=""></astl-gap>')).issues;
    if (issue === undefined) throw new Error('no issue');
    expect(engine.describe(issue, 'pl')).toBe('Luka g1 nie ma odpowiedzi.');
    expect(engine.describe(issue, 'en')).toBe('Gap g1 has no answer.');
  });
});
