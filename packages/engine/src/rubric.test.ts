import {
  type AttemptPolicy,
  CheckerError,
  type CompileResult,
  type ComponentDefinition,
  type ComponentManifest,
  type ElementNode,
  isOpaqueId,
  PRACTICE_POLICY,
  TEST_POLICY,
} from '@astl/core';
import { describe, expect, it } from 'vitest';
import { localChecker } from './checker.js';
import { leakProbe } from './conformance.js';
import { createEngine } from './engine.js';
import { helpShown, mayCheck } from './help.js';
import * as kit from './kit/index.js';

const SECRET = 'a-test-secret-of-32-characters!!';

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

/** An open answer whose `kept` says the kind of its slot; `shown` makes it a worked example. */
const essayManifest: ComponentManifest = {
  ...wordManifest,
  tag: 'x-essay',
  display: 'block',
  graded: false,
  attributes: [
    { name: 'kept', type: 'enum', values: ['open', 'writing', 'drawing', 'file'], visibility: 'public' },
    { name: 'shown', type: 'boolean', visibility: 'public' },
  ],
  children: [
    {
      tag: 'x-part',
      visibility: 'public',
      content: 'inline',
      min: 0,
      max: 3,
      attributes: [{ name: 'id', type: 'id', visibility: 'public', required: true }],
    },
  ],
  scoring: null,
  slotKinds: ['open', 'writing', 'drawing', 'file'],
  messages: 'x.essay',
};

const essay: ComponentDefinition = {
  manifest: essayManifest,
  validate() {},
  slots: (el, ctx) => [{ id: ctx.opaque(), kind: kit.stringAttr(el, 'kept') ?? 'open', key: {} }],
  example: (el) => kit.boolAttr(el, 'shown'),
  toView: (el, ctx) => kit.publicView(el, essayManifest, ctx),
};

/** A rich open answer: what stands in it is its question. */
const letterManifest: ComponentManifest = {
  ...essayManifest,
  tag: 'x-letter',
  attributes: [],
  children: [],
  content: 'flow',
  slotKinds: ['open'],
  messages: 'x.letter',
};

const letter: ComponentDefinition = {
  manifest: letterManifest,
  validate() {},
  slots: (_el, ctx) => [{ id: ctx.opaque(), kind: 'open', key: {} }],
  toView: (el, ctx) => kit.publicView(el, letterManifest, ctx),
};

/** An open answer in several boxes, one for each part. */
const formManifest: ComponentManifest = {
  ...essayManifest,
  tag: 'x-form',
  attributes: [],
  messages: 'x.form',
};

const form: ComponentDefinition = {
  manifest: formManifest,
  validate() {},
  slots: (el, ctx) =>
    kit.children(el, 'x-part').map((part) => ({
      id: ctx.opaque(kit.stringAttr(part, 'id') ?? ''),
      kind: 'open',
      key: {},
    })),
  toView: (el, ctx) => kit.publicView(el, formManifest, ctx),
};

const engine = createEngine({ components: [word, essay, letter, form], secret: SECRET });

const RUBRIC = `<astl-rubric points="3">
      <astl-criterion id="formula" points="2">The area is <strong>base</strong> times height</astl-criterion>
      <astl-criterion id="unit">The unit in the result</astl-criterion>
      <astl-model-answer>
        A parallelogram keeps its area when it is cut:
        5 times 4 is 20.
      </astl-model-answer>
      <astl-grader-note>Square metres pass too.</astl-grader-note>
    </astl-rubric>`;
const SOURCE = `<astl-doc lang="en"><astl-page id="p1">
  <p>Name it: <x-word id="w1" answer="rhomboid"></x-word></p>
  <x-essay id="area">
    <x-part id="part">Its base is 5 cm.</x-part>
    ${RUBRIC}
  </x-essay>
</astl-page><astl-page id="p2">
  <x-essay id="why"><astl-rubric><astl-grader-note>Any reason will do.</astl-grader-note></astl-rubric></x-essay>
  <x-essay id="free"></x-essay>
</astl-page></astl-doc>`;
/** Every text of the rubrics, and what of them no response ever holds. */
const TEXTS = [
  'The area is',
  'The unit in the result',
  'keeps its area',
  'Square metres pass',
  'Any reason will do',
];

const one = (rubric: string, attrs = '') =>
  `<astl-doc lang="en"><x-essay id="q"${attrs}>${rubric}</x-essay></astl-doc>`;
const issuesOf = (source: string) =>
  engine.validate(source).issues.map((i) => [i.code, i.severity, i.params] as const);
const codesOf = (source: string) => issuesOf(source).map(([code]) => code);

async function compiled(source = SOURCE): Promise<CompileResult & { ok: true }> {
  const result = await engine.compile(source);
  if (!result.ok) throw new Error(JSON.stringify(result.issues));
  return result;
}

const idsOf = (view: string, tag: string) =>
  [...view.matchAll(new RegExp(`<${tag} id="([^"]+)"`, 'g'))].map((m) => m[1] as string);

async function problemOf(promise: Promise<unknown>): Promise<string> {
  try {
    await promise;
  } catch (e) {
    if (!(e instanceof CheckerError)) throw e;
    return `${e.problem.status} ${e.problem.code}`;
  }
  throw new Error('expected a rejection');
}

describe('compile', () => {
  it('moves a rubric into the key and leaves the view only what there is to compare with', async () => {
    const { view, key, issues } = await compiled();
    for (const text of TEXTS) expect(view).not.toContain(text);
    expect(view).not.toMatch(/astl-(rubric|criterion|model-answer|grader-note)/);
    expect(leakProbe(SOURCE, view, engine.manifests)).toEqual([]);
    const [area, why, free] = idsOf(view, 'x-essay') as [string, string, string];
    const [part] = idsOf(view, 'x-part');
    expect(view).toContain(`<x-essay id="${area}" v="1" rubric="criteria model-answer">`);
    expect(view).toContain(`<x-essay id="${why}" v="1">`);
    expect(view).toContain(`<x-essay id="${free}" v="1">`);

    const rubric = key.rubrics?.[area];
    expect(rubric).toEqual({
      points: 3,
      criteria: [
        { id: expect.any(String), html: 'The area is <strong>base</strong> times height', points: 2 },
        { id: expect.any(String), html: 'The unit in the result', points: 1 },
      ],
      modelAnswer: 'A parallelogram keeps its area when it is cut:\n5 times 4 is 20.',
      graderNote: 'Square metres pass too.',
    });
    const ids = rubric?.criteria.map((c) => c.id) ?? [];
    expect(ids.every(isOpaqueId)).toBe(true);
    expect(new Set([...ids, part, area]).size).toBe(4);
    expect(key.rubrics?.[why]).toEqual({
      points: 0,
      criteria: [],
      modelAnswer: null,
      graderNote: 'Any reason will do.',
    });
    expect(Object.keys(key.rubrics ?? {})).toEqual([area, why]);
    expect(issues.map((i) => i.code)).toEqual(['RUBRIC_NO_CRITERIA']);
  });

  it('counts the points a person may give apart from the score, and stores the slot as before', async () => {
    const { view, key, metadata } = await compiled();
    const [area, why, free] = idsOf(view, 'x-essay') as [string, string, string];
    expect(key.slots[area]).toMatchObject({ kind: 'open', group: area, key: {} });
    expect(metadata.open).toEqual([area, why, free]);
    expect(metadata.openPoints).toEqual({ total: 3, slots: { [area]: 3 } });
    expect([metadata.maxScore, key.groups.length]).toEqual([1, 1]);
  });

  it('takes a rubric out of a rich question', async () => {
    const { view, key } = await compiled(
      `<astl-doc lang="en"><x-letter id="l"><p>Write to a friend.</p><astl-rubric points="4"><astl-model-answer>Hi Ola!</astl-model-answer></astl-rubric></x-letter></astl-doc>`,
    );
    expect(view).toContain(' rubric="model-answer"><p>Write to a friend.</p></x-letter>');
    expect(Object.values(key.rubrics ?? {})).toEqual([
      { points: 4, criteria: [], modelAnswer: 'Hi Ola!', graderNote: null },
    ]);
  });

  it('counts the points of a question in several boxes once, at its first', async () => {
    const { metadata } = await compiled(
      `<astl-doc lang="en"><x-form id="f"><x-part id="a">Where?</x-part><x-part id="b">When?</x-part><astl-rubric><astl-criterion id="c" points="4">Both</astl-criterion></astl-rubric></x-form></astl-doc>`,
    );
    expect(metadata.open).toHaveLength(2);
    expect(metadata.openPoints).toEqual({ total: 4, slots: { [metadata.open[0] as string]: 4 } });
  });

  it('keeps keys, views and metadata of sources without rubrics as they were', async () => {
    const { key, view, metadata } = await compiled(one(''));
    expect(Object.hasOwn(key, 'rubrics')).toBe(false);
    expect(Object.hasOwn(metadata, 'openPoints')).toBe(false);
    expect(view).not.toContain('rubric');
  });

  it('keeps criteria free of styles and of what is no inline text', async () => {
    const source = `<astl-doc lang="en"><astl-style for="strong" style="color: #1a1a1a"></astl-style><x-essay id="q"><astl-rubric><astl-criterion id="a"><strong style="color: #555555">Two</strong> reasons</astl-criterion></astl-rubric></x-essay></astl-doc>`;
    const { key, issues } = await compiled(source);
    expect(Object.values(key.rubrics ?? {})[0]?.criteria[0]?.html).toBe('<strong>Two</strong> reasons');
    expect(issues.map((i) => [i.code, i.params])).toEqual([
      ['ATTRIBUTE_REMOVED', { tag: 'strong', attribute: 'style' }],
    ]);
    const nested = one(
      '<astl-rubric><astl-criterion id="a">A <x-word id="w" answer="x"></x-word></astl-criterion></astl-rubric>',
    );
    expect(engine.validate(nested).ok).toBe(false);
  });

  it('a leak probe finds a rubric, or a text of one, put into a view', async () => {
    const { view } = await compiled();
    for (const text of TEXTS) {
      const leaked = view.replace('</astl-page>', `<p>${text}</p></astl-page>`);
      const whole = text === 'The unit in the result';
      expect(leakProbe(SOURCE, leaked, engine.manifests).length, text).toBe(whole ? 1 : 0);
    }
    const element = view.replace('</astl-page>', '<astl-model-answer>x</astl-model-answer></astl-page>');
    expect(leakProbe(SOURCE, element, engine.manifests).map((l) => l.kind)).toEqual(['child']);
  });

  it('refuses manifests that take the names a rubric uses', () => {
    const attribute = { name: 'rubric', type: 'string' as const, visibility: 'public' as const };
    const child = {
      tag: 'astl-criterion',
      visibility: 'public' as const,
      content: 'inline' as const,
      min: 0,
      max: 1,
      attributes: [],
    };
    for (const manifest of [
      { ...wordManifest, tag: 'x-a', attributes: [attribute] },
      { ...wordManifest, tag: 'x-b', children: [child] },
    ])
      expect(() => createEngine({ components: [{ ...word, manifest }] })).toThrow(/reserved/);
    const taken = { ...word, manifest: { ...wordManifest, tag: 'astl-rubric' } };
    expect(() => createEngine({ components: [taken] })).toThrow(/tag/);
  });
});

describe('issues', () => {
  it('says what the criteria add up to when it is not what the rubric says', () => {
    const rubric = (points: string, second: string) =>
      one(
        `<astl-rubric points="${points}"><astl-criterion id="a" points="1">A</astl-criterion><astl-criterion id="b"${second}>B</astl-criterion></astl-rubric>`,
      );
    expect(issuesOf(rubric('3', ' points="1"'))).toEqual([
      ['RUBRIC_POINTS', 'error', { id: 'q', points: 3, sum: 2 }],
    ]);
    expect(issuesOf(rubric('2', ''))).toEqual([]);
    expect(issuesOf(rubric('1.3', ' points="0.3"'))).toEqual([]);
    // Points that are none are said once, not again as a sum.
    expect(codesOf(rubric('2', ' points="0"'))).toEqual(['POINTS_INVALID']);
    expect(codesOf(rubric('two', ''))).toEqual(['POINTS_INVALID']);
  });

  it('wants ids of criteria unique in the question, its own children included', () => {
    expect(issuesOf(SOURCE.replace('id="unit"', 'id="formula"'))[0]).toEqual([
      'ID_DUPLICATE',
      'error',
      { id: 'formula' },
    ]);
    expect(codesOf(SOURCE.replace('id="unit"', 'id="part"'))).toContain('ID_DUPLICATE');
    expect(codesOf(SOURCE.replace(' id="unit"', ''))).toContain('ID_MISSING');
    expect(codesOf(SOURCE.replace('id="unit"', 'id="1"'))).toContain('ID_INVALID');
    // Another question may use the same ids.
    const twice = SOURCE.replace('<x-essay id="free"></x-essay>', `<x-essay id="free">${RUBRIC}</x-essay>`);
    expect(codesOf(twice)).toEqual(['RUBRIC_NO_CRITERIA']);
  });

  it('takes one rubric, with one model answer and one note, and nothing else in it', () => {
    const answer = '<astl-model-answer>A</astl-model-answer>';
    const criterion = '<astl-criterion id="a">A</astl-criterion>';
    expect(
      issuesOf(one(`<astl-rubric>${criterion}</astl-rubric><astl-rubric>${answer}</astl-rubric>`)),
    ).toEqual([
      ['CHILD_COUNT', 'error', { tag: 'x-essay', child: 'astl-rubric', min: 0, max: 1, count: 2 }],
      ['RUBRIC_NO_CRITERIA', 'warning', { id: 'q' }],
    ]);
    expect(codesOf(one(`<astl-rubric>${criterion}${answer}${answer}</astl-rubric>`))).toEqual([
      'CHILD_COUNT',
    ]);
    expect(codesOf(one(`<astl-rubric>${criterion} loose <p>text</p></astl-rubric>`))).toEqual([
      'CHILD_UNEXPECTED',
      'CHILD_UNEXPECTED',
    ]);
    expect(codesOf(one(`<astl-rubric label="x">${criterion}</astl-rubric>`))).toEqual(['ATTRIBUTE_REMOVED']);
  });

  it('leaves out an empty rubric, model answer or note, with a warning', async () => {
    const empty = one('<astl-rubric points="2"> </astl-rubric>');
    expect(issuesOf(empty)).toEqual([['HELP_EMPTY', 'warning', { tag: 'astl-rubric' }]]);
    expect((await compiled(empty)).key).not.toHaveProperty('rubrics');
    const parts = one(
      '<astl-rubric><astl-criterion id="a">A</astl-criterion><astl-model-answer> </astl-model-answer><astl-grader-note></astl-grader-note></astl-rubric>',
    );
    expect(issuesOf(parts).map(([code, , params]) => [code, params])).toEqual([
      ['HELP_EMPTY', { tag: 'astl-model-answer' }],
      ['HELP_EMPTY', { tag: 'astl-grader-note' }],
    ]);
  });

  it('leaves out the rubric of a graded question and of a worked example, unread', async () => {
    const bad = '<astl-rubric points="9"><astl-criterion>A</astl-criterion></astl-rubric>';
    const graded = `<astl-doc lang="en"><p><x-word id="w" answer="a">${bad}</x-word></p></astl-doc>`;
    for (const [source, tag] of [
      [graded, 'x-word'],
      [one(bad, ' shown'), 'x-essay'],
    ] as const) {
      expect(issuesOf(source)).toEqual([['RUBRIC_NOT_OPEN', 'warning', { tag }]]);
      const { key, view } = await compiled(source);
      expect(key).not.toHaveProperty('rubrics');
      expect(view).not.toContain('rubric');
    }
  });

  it('finds a rubric, or a part of one, out of its place', () => {
    const at = (body: string) => issuesOf(`<astl-doc lang="en">${body}<x-essay id="q"></x-essay></astl-doc>`);
    expect(at(RUBRIC)).toEqual([
      ['CHILD_OUTSIDE', 'error', { child: 'astl-rubric', parents: 'x-essay, x-letter, x-form' }],
    ]);
    expect(at('<p><astl-model-answer>A</astl-model-answer></p>')).toEqual([
      ['CHILD_OUTSIDE', 'error', { child: 'astl-model-answer', parents: 'astl-rubric' }],
    ]);
    const inPart = one(`<x-part id="p">A ${RUBRIC}</x-part>`);
    expect(codesOf(inPart)).toEqual(['CHILD_OUTSIDE']);
  });

  it('reports everything wrong with a rubric at once', () => {
    const source = one(
      '<astl-rubric points="3"><astl-criterion id="a">A</astl-criterion><astl-model-answer><p>A</p></astl-model-answer></astl-rubric>',
    );
    expect(codesOf(source)).toEqual(['RUBRIC_POINTS', 'MODEL_ANSWER_INVALID']);
  });

  it('takes a model answer the slot of its question could keep, and says how one is written', () => {
    const answer = (kept: string, text: string) =>
      one(
        `<astl-rubric><astl-criterion id="a">A</astl-criterion><astl-model-answer>${text}</astl-model-answer></astl-rubric>`,
        ` kept="${kept}"`,
      );
    const drawing = '{"format":"drawing/1","items":[{"type":"line","from":[0,0],"to":[40,20]}]}';
    const axis = '{"from":-5,"to":5,"square":1}';
    const axes = `{"format":"drawing/2","items":[{"type":"axes","at":[120,120],"x":${axis},"y":${axis}}]}`;
    for (const source of [
      answer('open', 'Plain text, 2 &lt; 3'),
      // What a photo should show, in words: an author has no address to give.
      answer('file', 'All eight planets, Jupiter the largest'),
      answer('drawing', drawing),
      answer('drawing', axes),
      answer('writing', '**Bold**, &lt;u>underlined&lt;/u>, $x^2$'),
      answer('writing', `Like this:\n${drawing}\nand so`),
    ])
      expect(issuesOf(source)).toEqual([]);
    const said = (kept: string, text: string) => {
      const [issue] = engine.validate(answer(kept, text)).issues;
      expect(issue?.code).toBe('MODEL_ANSWER_INVALID');
      return issue === undefined ? '' : engine.describe(issue, 'en');
    };
    expect(said('open', 'a'.repeat(2001))).toBe(
      'The model answer of q is plain text, as students write it there: no HTML, at most 2,000 characters.',
    );
    expect(said('file', 'a'.repeat(2001))).toBe(
      'The model answer of q says in words what a good answer has in it: plain text without HTML, at most 2,000 characters.',
    );
    expect(said('writing', '<strong>Bold</strong>')).toContain('**bold**');
    expect(said('writing', 'a'.repeat(20_001))).toContain('at most 20,000 characters without the drawings');
    expect(said('writing', `a\n${drawing.replace('line', 'cube')}`)).toContain(
      'the JSON of a drawing alone on a line',
    );
    expect(said('drawing', 'A house')).toContain('(drawing/1, drawing/2 with axes, drawing/3 with figures)');
    expect(said('drawing', `<p>${drawing}</p>`)).toContain('at most 100,000 characters');
  });
});

describe('checks and the hand-in', () => {
  const STUDENTS = {
    modelAnswer: 'A parallelogram keeps its area when it is cut:\n5 times 4 is 20.',
    criteria: [
      { id: expect.any(String), html: 'The area is <strong>base</strong> times height' },
      { id: expect.any(String), html: 'The unit in the result' },
    ],
  };
  const setup = async (policy: AttemptPolicy = PRACTICE_POLICY) => {
    const { key, view } = await compiled();
    const [area, why, free] = idsOf(view, 'x-essay') as [string, string, string];
    const [w1] = idsOf(view, 'x-word') as [string];
    const pages = idsOf(view, 'astl-page') as [string, string];
    return { key, area, why, free, w1, pages, checker: localChecker(engine, key, policy) };
  };

  it('bring the rubric of an open answer without its points and note, when the policy says so', async () => {
    const { checker, area, w1, pages } = await setup();
    const whole = await checker.check({ answers: { [w1]: 'rhomboid' } });
    expect(whole.rubrics).toEqual({ [area]: STUDENTS });
    expect(whole.result.score).toBe(1);
    expect((await checker.check({ answers: {}, page: pages[0] })).rubrics).toEqual({ [area]: STUDENTS });
    expect(await checker.check({ answers: {}, page: pages[1] })).not.toHaveProperty('rubrics');
    expect(await checker.check({ answers: {}, element: w1 })).not.toHaveProperty('rubrics');
    expect((await checker.submit({ answers: {} })).rubrics).toEqual({ [area]: STUDENTS });
  });

  it('of an open answer alone grade nothing, bring its rubric and count like any check', async () => {
    const { checker, area, w1 } = await setup({ ...PRACTICE_POLICY, maxChecks: 2 });
    const alone = await checker.check({ answers: { [w1]: 'square' }, element: area });
    expect(alone.rubrics).toEqual({ [area]: STUDENTS });
    expect([alone.result.max, alone.result.groups, alone.result.pages]).toEqual([0, [], {}]);
    expect(alone.checksLeft).toBe(1);
    const both = await checker.check({ answers: { [w1]: 'square' }, elements: [w1, area] });
    expect([both.result.groups.length, Object.keys(both.rubrics ?? {})]).toEqual([1, [area]]);
    expect(await problemOf(checker.check({ answers: {}, element: area }))).toBe('403 checks_exhausted');
  });

  it('name an open answer only when it has something to compare with and checks bring it', async () => {
    const { checker, why, free } = await setup();
    for (const element of [why, free])
      expect(await problemOf(checker.check({ answers: {}, element }))).toBe('404 not_found');
    for (const rubrics of ['submit', 'never'] as const) {
      const quiet = await setup({ ...PRACTICE_POLICY, rubrics });
      expect(await problemOf(quiet.checker.check({ answers: {}, element: quiet.area }))).toBe(
        '404 not_found',
      );
      expect(await quiet.checker.check({ answers: {} })).not.toHaveProperty('rubrics');
      const handedIn = await quiet.checker.submit({ answers: {} });
      expect(Object.keys(handedIn.rubrics ?? {})).toEqual(rubrics === 'submit' ? [quiet.area] : []);
    }
    const exercise = await setup({ ...PRACTICE_POLICY, checkScope: 'exercise' });
    expect(await problemOf(exercise.checker.check({ answers: {}, element: exercise.area }))).toBe(
      '403 check_not_allowed',
    );
  });

  it('of a test bring rubrics with the answers, with the score alone when asked to, never with nothing', async () => {
    const handedIn = async (policy: AttemptPolicy) => {
      const { checker, area } = await setup(policy);
      return Object.keys((await checker.submit({ answers: {} })).rubrics ?? {}).includes(area);
    };
    expect(await handedIn(TEST_POLICY)).toBe(false);
    expect(await handedIn({ ...TEST_POLICY, reveal: 'answers' })).toBe(true);
    expect(await handedIn({ ...TEST_POLICY, rubrics: 'submit' })).toBe(true);
    expect(await handedIn({ ...TEST_POLICY, reveal: 'nothing', rubrics: 'submit' })).toBe(false);
    expect(helpShown({ ...TEST_POLICY, rubrics: 'check' }, 'check').rubrics).toBe(true);
  });

  it('may name what the key has, each once', async () => {
    const { key, area, w1, free } = await setup();
    const may = (ids: unknown) => mayCheck(key, PRACTICE_POLICY, ids);
    expect([may([w1]), may([area]), may([w1, area])]).toEqual([true, true, true]);
    expect([may([]), may([free]), may([w1, area, w1]), may('area'), may([1])]).toEqual(Array(5).fill(false));
    expect(mayCheck(key, TEST_POLICY, [area])).toBe(false);
    expect(mayCheck({ ...key, rubrics: undefined } as never, PRACTICE_POLICY, [w1])).toBe(true);
  });
});

describe('definitions', () => {
  it('are asked for the kind of a slot only once they find nothing wrong', () => {
    let asked = 0;
    const strict: ComponentDefinition = {
      ...essay,
      manifest: { ...essayManifest, issues: ['ESSAY_BAD'] },
      messages: [{ namespace: 'x.essay', locale: 'en', messages: { ESSAY_BAD: 'Bad.' } }],
      validate: (el: ElementNode, ctx) => {
        if (kit.stringAttr(el, 'kept') === 'drawing') ctx.report('ESSAY_BAD', {});
      },
      slots: (el, ctx) => {
        asked++;
        return essay.slots(el, ctx);
      },
    };
    const picky = createEngine({ components: [strict], secret: SECRET });
    const source = one(
      '<astl-rubric><astl-model-answer>A</astl-model-answer></astl-rubric>',
      ' kept="drawing"',
    );
    expect(picky.validate(source).issues.map((i) => i.code)).toEqual(['ESSAY_BAD', 'RUBRIC_NO_CRITERIA']);
    expect(asked).toBe(0);
  });
});
