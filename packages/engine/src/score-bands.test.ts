import {
  type AnswerKey,
  type AttemptPolicy,
  type CompileResult,
  type ComponentDefinition,
  type ComponentManifest,
  type GradeResult,
  hasErrors,
  type KeySlot,
  PRACTICE_POLICY,
  TEST_POLICY,
} from '@astl/core';
import { describe, expect, it } from 'vitest';
import { localChecker } from './checker.js';
import { leakProbe } from './conformance.js';
import { createEngine } from './engine.js';
import { helpShown, resultHelp } from './help.js';
import * as kit from './kit/index.js';

const wordManifest: ComponentManifest = {
  tag: 'x-word',
  version: 1,
  display: 'inline',
  graded: true,
  attributes: [{ name: 'answer', type: 'string', visibility: 'private', required: true }],
  children: [],
  scoring: { default: 'all', modes: { all: 'all-correct' } },
  variants: null,
  slotKinds: ['text'],
  issues: [],
  messages: 'x.word',
  a11y: { pattern: 'textbox', keys: [] },
  cssParts: [],
};

const word: ComponentDefinition = {
  manifest: wordManifest,
  validate() {},
  slots: (el, ctx) => [
    {
      id: ctx.opaque(),
      kind: 'text',
      key: { accept: [kit.stringAttr(el, 'answer') ?? ''], profile: { ...ctx.profile }, lang: ctx.lang },
    },
  ],
  toView: (el, ctx) => kit.publicView(el, wordManifest, ctx),
};

const engine = createEngine({ components: [word], secret: 'a-test-secret-of-32-characters!!' });

/** Two pages, three words and two; the first page has advice by its own score, the second by the document's. */
const SOURCE = `<astl-doc lang="en"><astl-page id="p1" label="Pets" check>
  <p>Purrs: <x-word id="w1" answer="cat"></x-word>, barks: <x-word id="w2" answer="dog"></x-word>, sings: <x-word id="w3" answer="bird"></x-word>.</p>
  <astl-score-bands score="page">
    <astl-score-band max="49"><p>Look at the <em>pictures</em> again.</p></astl-score-band>
    <astl-score-band min="50"><p>Pets are done.</p></astl-score-band>
  </astl-score-bands>
</astl-page><astl-page id="p2" label="Farm">
  <p>Moos: <x-word id="w4" answer="cow"></x-word>, neighs: <x-word id="w5" answer="horse"></x-word>.</p>
  <astl-score-bands>
    <astl-score-band min="50"><p>You can go on.</p></astl-score-band>
    <astl-score-band max="49"><p>Go over lessons 1 to 3.</p></astl-score-band>
  </astl-score-bands>
</astl-page></astl-doc>`;

const [LOW_PAGE, HIGH_PAGE] = ['<p>Look at the <em>pictures</em> again.</p>', '<p>Pets are done.</p>'];
const [LOW, HIGH] = ['<p>Go over lessons 1 to 3.</p>', '<p>You can go on.</p>'];

async function compiled(source = SOURCE): Promise<CompileResult & { ok: true }> {
  const result = await engine.compile(source);
  if (!result.ok) throw new Error(JSON.stringify(result.issues));
  return result;
}

async function setup(policy: AttemptPolicy = PRACTICE_POLICY, source = SOURCE) {
  const { key } = await compiled(source);
  const words = Object.keys(key.slots);
  const answered = (...right: number[]) =>
    Object.fromEntries(
      words.map((id, i) => {
        const { accept } = (key.slots[id] as KeySlot).key as { accept: string[] };
        return [id, right.includes(i + 1) ? (accept[0] as string) : 'fish'];
      }),
    );
  return { key, words, pages: key.pages, answered, checker: localChecker(engine, key, policy) };
}

const codes = (source: string) => engine.validate(source).issues.map((i) => i.code);
const onPage = (content: string, attrs = ' check') =>
  `<astl-doc lang="en"><astl-page id="p1" label="A"${attrs}><p><x-word id="w1" answer="a"></x-word></p>${content}</astl-page></astl-doc>`;
const band = (range: string, text = 'Advice.') =>
  `<astl-score-band ${range}><p>${text}</p></astl-score-band>`;

describe('compile', () => {
  it('moves the bands into the key, by page and for the document, and leaves the view only that there are some', async () => {
    const { view, key, metadata } = await compiled();
    const [p1, p2] = key.pages as [string, string];
    expect(key.scoreBands).toEqual({
      document: [
        { min: 50, max: 100, html: HIGH },
        { min: 0, max: 49, html: LOW },
      ],
      pages: {
        [p1]: [
          { min: 0, max: 49, html: LOW_PAGE },
          { min: 50, max: 100, html: HIGH_PAGE },
        ],
      },
    });
    for (const text of ['pictures', 'Pets are done', 'go on', 'lessons', 'astl-score-band', '49'])
      expect(view).not.toContain(text);
    expect(view).toContain('<astl-doc format="1" lang="en" dir="ltr" score-bands>');
    expect(view).toContain(`<astl-page id="${p1}" label="Pets" check score-bands>`);
    expect(view).toContain(`<astl-page id="${p2}" label="Farm">`);
    expect(leakProbe(SOURCE, view, engine.manifests)).toEqual([]);
    // Advice is no text of the exercise: its words are none of the reading time's.
    expect(metadata.words).toBe(
      (await compiled(SOURCE.replace(/<astl-score-bands[\s\S]*?<\/astl-score-bands>/g, ''))).metadata.words,
    );
  });

  it('takes the page and the document for one where a document has no pages', async () => {
    for (const score of ['page', 'document']) {
      const { view, key } = await compiled(
        `<astl-doc lang="en"><p><x-word id="w1" answer="a"></x-word></p><astl-score-bands score="${score}">${band('')}</astl-score-bands></astl-doc>`,
      );
      expect(key.scoreBands, score).toEqual({ document: [{ min: 0, max: 100, html: '<p>Advice.</p>' }] });
      expect(view.match(/score-bands/g), score).toHaveLength(1);
    }
  });

  it('keeps keys and views of sources without advice as they were', async () => {
    const { view, key } = await compiled(onPage(''));
    expect(key).not.toHaveProperty('scoreBands');
    expect(view).not.toContain('score-bands');
  });

  it('a leak probe finds a text of the advice, or a band, put into a view', async () => {
    const { view } = await compiled();
    expect(leakProbe(SOURCE, `${view}<p>Go over lessons 1 to 3.</p>`, engine.manifests)).toEqual([
      {
        tag: 'astl-score-band',
        element: null,
        kind: 'value',
        detail: 'astl-score-band "Go over lessons 1 to 3."',
      },
    ]);
    expect(leakProbe(SOURCE, `${view}<astl-score-band></astl-score-band>`, engine.manifests)).toEqual([
      { tag: 'astl-score-band', element: null, kind: 'child', detail: 'astl-score-band' },
    ]);
  });

  it('refuses manifests that take the names of its elements', () => {
    const taken = (manifest: ComponentManifest) => () =>
      createEngine({ components: [{ ...word, manifest }], secret: 'a-test-secret-of-32-characters!!' });
    expect(taken({ ...wordManifest, tag: 'astl-score-bands' })).toThrow('tag must be');
    const child = {
      tag: 'astl-score-band',
      visibility: 'public',
      content: 'text',
      min: 0,
      max: null,
      attributes: [],
    };
    expect(taken({ ...wordManifest, children: [child] } as ComponentManifest)).toThrow('reserved');
  });
});

describe('issues', () => {
  it('says from where to where two bands overlap, as nobody knows which text would show', () => {
    const { ok, issues } = engine.validate(
      onPage(`<astl-score-bands>${band('min="0" max="60"')}${band('min="50" max="100"')}</astl-score-bands>`),
    );
    expect(ok).toBe(false);
    expect(issues.map(({ code, severity, params }) => ({ code, severity, params }))).toEqual([
      { code: 'SCORE_BANDS_OVERLAP', severity: 'error', params: { min: 50, max: 60, one: 'no' } },
    ]);
  });

  it('warns of the scores that no band has, one by one', () => {
    const { ok, issues } = engine.validate(
      onPage(`<astl-score-bands>${band('min="10" max="49"')}${band('min="51"')}</astl-score-bands>`),
    );
    expect(ok).toBe(true);
    expect(issues.map(({ code, severity, params }) => ({ code, severity, params }))).toEqual([
      { code: 'SCORE_BANDS_GAP', severity: 'warning', params: { min: 0, max: 9, one: 'no' } },
      { code: 'SCORE_BANDS_GAP', severity: 'warning', params: { min: 50, max: 50, one: 'yes' } },
    ]);
  });

  it('wants whole percentages from 0 to 100, the right way round, and tells nothing of gaps until they are', () => {
    for (const range of ['min="0.5"', 'min="-1"', 'max="101"', 'min="a"', 'max=""', 'min="60" max="50"'])
      expect(codes(onPage(`<astl-score-bands>${band(range)}</astl-score-bands>`)), range).toEqual([
        'SCORE_BAND_RANGE_INVALID',
      ]);
  });

  it('takes one set of bands for each score, not two of one', () => {
    const page = `<astl-score-bands score="page">${band('')}</astl-score-bands>`;
    const all = `<astl-score-bands>${band('')}</astl-score-bands>`;
    expect(codes(onPage(page + all))).toEqual([]);
    expect(codes(onPage(page + all + page))).toEqual(['SCORE_BANDS_DUPLICATE']);
    expect(codes(onPage(all + all))).toEqual(['SCORE_BANDS_DUPLICATE']);
    const loose = `<astl-doc lang="en"><p><x-word id="w1" answer="a"></x-word></p>${page}${all}</astl-doc>`;
    expect(engine.validate(loose).issues.map((i) => i.params)).toEqual([{ score: 'document' }]);
  });

  it('wants something to grade where the points come from, and else leaves the advice out', async () => {
    const pages = (content: string) =>
      `<astl-doc lang="en"><astl-page id="p1" check><p><x-word id="w1" answer="a"></x-word></p></astl-page><astl-page id="p2" check><p>Read.</p>${content}</astl-page></astl-doc>`;
    const page = pages(`<astl-score-bands score="page">${band('')}</astl-score-bands>`);
    expect(engine.validate(page).issues.map((i) => [i.code, i.severity, i.params])).toEqual([
      ['SCORE_BANDS_UNGRADED', 'warning', { score: 'page' }],
    ]);
    expect((await compiled(page)).key).not.toHaveProperty('scoreBands');
    // The document's may stand on a page with nothing to answer: its points come from the others.
    expect(codes(pages(`<astl-score-bands>${band('')}</astl-score-bands>`))).toEqual([]);
    const nothing = `<astl-doc lang="en"><p>Read.</p><astl-score-bands>${band('')}</astl-score-bands></astl-doc>`;
    expect(codes(nothing)).toEqual(['NO_COMPONENTS', 'SCORE_BANDS_UNGRADED']);
  });

  it('warns of advice by the score of a page without a Check of its own, as of its help', () => {
    const page = `<astl-score-bands score="page">${band('')}</astl-score-bands>`;
    expect(codes(onPage(page, ''))).toEqual(['PAGE_HELP_UNCHECKED']);
    expect(codes(onPage(`<astl-score-bands>${band('')}</astl-score-bands>`, ''))).toEqual([]);
  });

  it('counts an empty band as its author means it, and leaves out what says nothing', async () => {
    const source = onPage(
      `<astl-score-bands>${band('max="49"')}<astl-score-band min="50"><p> </p></astl-score-band></astl-score-bands>`,
    );
    expect(engine.validate(source).issues.map((i) => [i.code, i.severity, i.params])).toEqual([
      ['HELP_EMPTY', 'warning', { tag: 'astl-score-band' }],
    ]);
    expect((await compiled(source)).key.scoreBands?.document).toEqual([
      { min: 0, max: 49, html: '<p>Advice.</p>' },
    ]);
    expect(codes(onPage('<astl-score-bands></astl-score-bands>'))).toEqual(['HELP_EMPTY']);
  });

  it('stands on a page only, holds bands only, and takes no style, component or other attribute', () => {
    const all = `<astl-score-bands>${band('')}</astl-score-bands>`;
    expect(
      codes(
        onPage(
          `<astl-columns><astl-column>${all}</astl-column><astl-column><p>B</p></astl-column></astl-columns>`,
        ),
      ),
    ).toEqual(['PLACEMENT_INVALID']);
    expect(codes(onPage(band('')))).toEqual(['CHILD_OUTSIDE']);
    expect(codes(onPage(`<astl-score-bands>Text${band('')}</astl-score-bands>`))).toEqual([
      'CHILD_UNEXPECTED',
    ]);
    expect(codes(onPage(`<astl-score-bands><p>Text</p>${band('')}</astl-score-bands>`))).toEqual([
      'CHILD_UNEXPECTED',
    ]);
    expect(codes(onPage(`<astl-score-bands score="lesson">${band('')}</astl-score-bands>`))).toEqual([
      'ATTRIBUTE_INVALID',
    ]);
    expect(codes(onPage(`<astl-score-bands id="b">${band('lang="en"')}</astl-score-bands>`))).toEqual([
      'ATTRIBUTE_REMOVED',
      'ATTRIBUTE_REMOVED',
    ]);
    expect(
      codes(
        onPage(
          `<astl-score-bands><astl-score-band><p style="color: red">Try <x-word id="w9" answer="b"></x-word></p></astl-score-band></astl-score-bands>`,
        ),
      ),
    ).toEqual(['ATTRIBUTE_REMOVED', 'COMPONENT_NESTED']);
    const sheet = `<astl-doc lang="en"><p><x-word id="w1" answer="a"></x-word></p><astl-reference id="r1" label="Sheet"><p>Look.</p>${all}</astl-reference></astl-doc>`;
    expect(codes(sheet)).toEqual(['REFERENCE_QUESTION']);
  });

  it('every message reads well in both languages, for one score and for several', () => {
    const { issues } = engine.validate(
      onPage(`<astl-score-bands>${band('max="50"')}${band('min="50" max="98"')}</astl-score-bands>`),
    );
    expect(hasErrors(issues)).toBe(true);
    expect(issues.map((i) => engine.describe(i, 'en'))).toEqual([
      'A score of 50% is in more than one band. Change where the bands begin or end, so that each score has one text.',
      'A score from 99% to 100% is in no band, so students who get it see no advice. Stretch a band over it, or add one.',
    ]);
    expect(issues.map((i) => engine.describe(i, 'pl'))).toEqual([
      'Wynik 50% należy do więcej niż jednego przedziału. Zmień początek albo koniec przedziałów, żeby każdy wynik miał jeden tekst.',
      'Wynik od 99% do 100% nie należy do żadnego przedziału, więc uczeń z takim wynikiem nie zobaczy rady. Rozszerz przedział albo dodaj nowy.',
    ]);
  });
});

describe('checks and the hand-in', () => {
  it('a hand-in brings the one text for the score, of the document and of each page', async () => {
    const { checker, answered, pages } = await setup();
    const { result, advice } = await checker.submit({ answers: answered(1, 2, 4) });
    expect([result?.score, result?.max]).toEqual([3, 5]);
    expect(advice).toEqual({ document: HIGH, pages: { [pages[0] as string]: HIGH_PAGE } });
    const low = await setup();
    expect((await low.checker.submit({ answers: low.answered(1) })).advice).toEqual({
      document: LOW,
      pages: { [low.pages[0] as string]: LOW_PAGE },
    });
  });

  it('comes with the score of a test, whatever else the policy keeps back, and never without the score', async () => {
    const test = await setup(TEST_POLICY);
    const submitted = await test.checker.submit({ answers: test.answered(1, 2, 3, 4, 5) });
    expect(submitted.advice?.document).toBe(HIGH);
    expect(submitted).not.toHaveProperty('feedback');
    const silent = await setup({ ...TEST_POLICY, reveal: 'nothing' });
    expect(await silent.checker.submit({ answers: silent.answered(1) })).not.toHaveProperty('advice');
  });

  it('a check of a page brings its own, a check of everything the document’s too', async () => {
    const { checker, answered, pages } = await setup();
    const [p1, p2] = pages as [string, string];
    expect((await checker.check({ answers: answered(1), page: p1 })).advice).toEqual({
      pages: { [p1]: LOW_PAGE },
    });
    expect(await checker.check({ answers: answered(1), page: p2 })).not.toHaveProperty('advice');
    expect((await checker.check({ answers: answered(1, 2, 4) })).advice).toEqual({
      document: HIGH,
      pages: { [p1]: HIGH_PAGE },
    });
  });

  it('a check of the only page is one of everything', async () => {
    const { checker, answered, pages } = await setup(
      PRACTICE_POLICY,
      onPage(`<astl-score-bands>${band('')}</astl-score-bands>`),
    );
    expect((await checker.check({ answers: answered(1), page: pages[0] as string })).advice).toEqual({
      document: '<p>Advice.</p>',
    });
  });

  it('a check of some questions brings the document’s only when it completes the others, by all the answers', async () => {
    const { checker, answered, words, pages } = await setup({ ...PRACTICE_POLICY, maxChecks: 4 });
    const [w1, w2] = words as [string, string];
    const answers = answered(1, 2, 4);
    expect(await checker.check({ answers, element: w1 })).not.toHaveProperty('advice');
    const last = await checker.check({ answers, element: w1, complete: true });
    expect(last.result.groups.map((g) => g.id)).toEqual([w1]);
    expect(last.advice).toEqual({ document: HIGH });
    expect((await checker.check({ answers, elements: [w1, w2], complete: true })).advice).toEqual({
      document: HIGH,
    });
    // The page's own as well, where a page is what was checked.
    const page = await checker.check({ answers, page: pages[0] as string, complete: true });
    expect(page.advice).toEqual({ document: HIGH, pages: { [pages[0] as string]: HIGH_PAGE } });
    expect(page.checksLeft).toBe(0);
  });

  it('counts the hints used: what they take off may move the score into another band', async () => {
    const source = onPage(
      `<astl-hint cost="0.6"><p>It is the first letter.</p></astl-hint><astl-score-bands>${band('max="49"', 'Low.')}${band('min="50"', 'High.')}</astl-score-bands>`,
    );
    const { checker, answered, words, pages } = await setup(PRACTICE_POLICY, source);
    const request = { answers: answered(1), element: words[0] as string, complete: true };
    expect((await checker.check(request)).advice).toEqual({ document: '<p>High.</p>' });
    await checker.hint({ element: pages[0] as string });
    expect((await checker.check(request)).advice).toEqual({ document: '<p>Low.</p>' });
  });

  it('is none for a score in a gap, and none for a key from before there was advice', async () => {
    const source = onPage(`<astl-score-bands>${band('max="49"')}</astl-score-bands>`);
    const { checker, answered } = await setup(PRACTICE_POLICY, source);
    expect(await checker.check({ answers: answered(1) })).not.toHaveProperty('advice');
    const { key } = await compiled();
    const { scoreBands: _, ...before } = key;
    const result = engine.grade(before as AnswerKey, {}) as GradeResult;
    expect(resultHelp(before as AnswerKey, result, helpShown(PRACTICE_POLICY, 'check'))).toEqual({});
  });
});
