import {
  type AttemptPolicy,
  CheckerError,
  type CompileResult,
  type ComponentDefinition,
  type ComponentManifest,
  PRACTICE_POLICY,
  TEST_POLICY,
} from '@astl/core';
import { describe, expect, it } from 'vitest';
import { localChecker } from './checker.js';
import { leakProbe } from './conformance.js';
import { createEngine } from './engine.js';
import { helpAttributes, helpShown, hintCount, nextHint, resultHelp } from './help.js';
import { parseHtml } from './html.js';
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

const engine = createEngine({ components: [word], secret: SECRET });

/** Two words on a page with help of its own: hints that cost, an explanation, feedback texts. */
const SOURCE = `<astl-doc lang="en"><astl-page id="p1">
  <p>A <x-word id="w1" answer="cat"><astl-hint>It purrs.</astl-hint><astl-hint cost="0.5">Three letters, <em>c</em> first.</astl-hint><astl-feedback when="correct">Purrfect.</astl-feedback><astl-feedback when="incorrect">Not that pet.</astl-feedback><astl-explanation>Cats purr when calm.</astl-explanation></x-word>
  and a <x-word id="w2" answer="dog"></x-word>.</p>
  <astl-hint cost="0.2"><p>Both are pets.</p></astl-hint>
  <astl-feedback when="partial"><p>One of two.</p></astl-feedback>
  <astl-feedback when="incorrect"><p>Neither.</p></astl-feedback>
  <astl-explanation><p>Pets live with people.</p></astl-explanation>
</astl-page><astl-page id="p2"><p>Moo: <x-word id="w3" answer="cow"><astl-feedback when="omitted">Say it.</astl-feedback></x-word></p></astl-page></astl-doc>`;

const HELP_TEXTS = [
  'It purrs.',
  'Purrfect.',
  'Not that pet.',
  'Cats purr when calm.',
  'Both are pets.',
  'One of two.',
  'Neither.',
  'Pets live with people.',
  'Say it.',
];

async function compiled(source = SOURCE): Promise<CompileResult & { ok: true }> {
  const result = await engine.compile(source);
  if (!result.ok) throw new Error(JSON.stringify(result.issues));
  return result;
}

/** The view ids of the words and pages, in document order. */
function idsOf(view: string): { words: string[]; pages: string[] } {
  const words = [...view.matchAll(/<x-word id="([^"]+)"/g)].map((m) => m[1] as string);
  const pages = [...view.matchAll(/<astl-page id="([^"]+)"/g)].map((m) => m[1] as string);
  return { words, pages };
}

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
  it('moves every help text into the key and leaves the view only what to offer', async () => {
    const { view, key } = await compiled();
    for (const text of HELP_TEXTS) expect(view).not.toContain(text);
    expect(view).not.toMatch(/astl-(hint|explanation|feedback)/);
    expect(leakProbe(SOURCE, view, engine.manifests)).toEqual([]);
    const { words, pages } = idsOf(view);
    const [w1, w2, w3] = words as [string, string, string];
    const [p1, p2] = pages as [string, string];
    const offered = (id: string) => {
      const el = parseHtml(view).flatMap(function find(n): import('@astl/core').ElementNode[] {
        return n.type !== 'element' ? [] : n.attrs.id === id ? [n] : n.children.flatMap(find);
      })[0];
      const attrs = el?.attrs ?? {};
      return Object.fromEntries(
        ['hints', 'hint-points', 'explanation', 'feedback'].flatMap((a) =>
          a in attrs ? [[a, attrs[a]]] : [],
        ),
      );
    };
    expect(offered(w1)).toEqual({
      hints: '0 0.5',
      'hint-points': '0 0.5',
      explanation: '',
      feedback: 'correct incorrect',
    });
    expect(offered(w2)).toEqual({});
    expect(offered(w3)).toEqual({ feedback: 'omitted' });
    // The page's hint takes 0.2 of each of its two words' points.
    expect(offered(p1)).toEqual({
      hints: '0.2',
      'hint-points': '0.4',
      explanation: '',
      feedback: 'incorrect partial',
    });
    expect(offered(p2)).toEqual({});
    expect(key.help?.[w1]).toEqual({
      hints: [
        { html: 'It purrs.', cost: 0 },
        { html: 'Three letters, <em>c</em> first.', cost: 0.5 },
      ],
      explanation: 'Cats purr when calm.',
      feedback: { correct: 'Purrfect.', incorrect: 'Not that pet.' },
    });
    expect(Object.keys(key.help ?? {}).sort()).toEqual([w1, w3, p1].sort());
  });

  it('writes what each hint that costs takes off in points, and a page check as the source has it', async () => {
    const result = await compiled(`<astl-doc lang="en"><astl-page id="p1" check="yes">
  <p><x-word id="w1" answer="cat" points="2"><astl-hint cost="0.25">It purrs.</astl-hint><astl-hint>Free.</astl-hint></x-word> and <x-word id="w2" answer="dog"><astl-hint>Barks.</astl-hint></x-word></p>
  <astl-hint cost="0.1"><p>Pets.</p></astl-hint>
</astl-page><astl-page id="p2"><p><x-word id="w3" answer="cow"></x-word></p></astl-page></astl-doc>`);
    expect(result.issues).toEqual([]);
    const { words, pages } = idsOf(result.view);
    const nodes = parseHtml(result.view).flatMap(function all(n): import('@astl/core').ElementNode[] {
      return n.type !== 'element' ? [] : [n, ...n.children.flatMap(all)];
    });
    const attrs = (id: string | undefined) => nodes.find((n) => n.attrs.id === id)?.attrs ?? {};
    expect(attrs(words[0])['hint-points']).toBe('0.5 0');
    // Free hints only: no points to say, so the view stays as an older engine wrote it.
    expect(attrs(words[1])).not.toHaveProperty('hint-points');
    expect(attrs(pages[0])).toMatchObject({ check: '', hints: '0.1', 'hint-points': '0.3' });
    expect(attrs(pages[1])).not.toHaveProperty('check');
  });

  it('writes how much each hint matters where one matters more, of a question, a page and a task, and nothing else', async () => {
    const result = await compiled(`<astl-doc lang="en"><astl-page id="p1" check>
  <astl-task id="t1" check>
    <p><x-word id="w1" answer="cat"><astl-hint>It purrs.</astl-hint><astl-hint cost="0.5" importance="key">Three letters.</astl-hint></x-word></p>
    <astl-hint importance="key"><p>A pet.</p></astl-hint>
  </astl-task>
  <p><x-word id="w2" answer="dog"><astl-hint importance="normal">Barks.</astl-hint></x-word></p>
  <astl-hint importance="key"><p>Pets.</p></astl-hint><astl-hint><p>Two of them.</p></astl-hint>
</astl-page></astl-doc>`);
    expect(result.issues).toEqual([]);
    const levels = [...result.view.matchAll(/<(x-word|astl-check|astl-page)[^>]*>/g)].map(([tag, name]) => [
      name,
      /hint-importance="([^"]*)"/.exec(tag)?.[1],
    ]);
    // Every hint normal, in words or without: nothing to say.
    expect(levels).toEqual([
      ['astl-page', 'key normal'],
      ['x-word', 'normal key'],
      ['astl-check', 'key'],
      ['x-word', undefined],
    ]);
    // The key serves the texts and their costs, as before.
    expect(Object.values(result.key.help ?? {}).flatMap((help) => help.hints)).toEqual(
      expect.arrayContaining([{ html: 'Three letters.', cost: 0.5 }]),
    );
    expect(JSON.stringify(result.key)).not.toContain('importance');
  });

  it('warns of a level it does not know, which reads as normal, and of one on help that has none', async () => {
    const result = await compiled(`<astl-doc lang="en"><astl-page id="p1" check>
  <p><x-word id="w1" answer="cat"><astl-hint importance="high">It purrs.</astl-hint><astl-hint importance="key">Three letters.</astl-hint><astl-explanation importance="key">Cats purr.</astl-explanation></x-word></p>
</astl-page></astl-doc>`);
    expect(result.issues.map((i) => [i.code, i.severity, i.params])).toEqual([
      [
        'ATTRIBUTE_INVALID',
        'warning',
        { tag: 'astl-hint', attribute: 'importance', value: 'high', type: 'enum', values: 'normal, key' },
      ],
      ['ATTRIBUTE_REMOVED', 'warning', { tag: 'astl-explanation', attribute: 'importance' }],
    ]);
    expect(result.view).toContain('hints="0 0" hint-importance="normal key" explanation');
  });

  it('warns of help on a page without a page check, which the player adds by itself', async () => {
    const { issues } = await compiled();
    expect(issues.map((i) => [i.code, i.severity, i.params])).toEqual([
      ['PAGE_HELP_UNCHECKED', 'warning', { page: 1, title: '', titled: 'no' }],
    ]);
    const checked = await compiled(SOURCE.replace('<astl-page id="p1">', '<astl-page id="p1" check>'));
    expect(checked.issues).toEqual([]);
  });

  it('keeps keys and views of sources without help as they were', async () => {
    const { key, view } = await compiled(
      '<astl-doc lang="en"><p><x-word id="w1" answer="cat"></x-word></p></astl-doc>',
    );
    expect(Object.hasOwn(key, 'help')).toBe(false);
    expect(view).not.toMatch(/hints|explanation|feedback/);
  });

  it('keeps help free of styles: no rule of the document reaches it, one written in it goes with a warning', async () => {
    const source = `<astl-doc lang="en"><astl-style for="p" style="color: #1a1a1a; padding: 2px"></astl-style><astl-style name="loud" label="Loud" style="font-weight: 700"></astl-style>
  <p>A <x-word id="w1" answer="cat"><astl-hint>It <strong style="color: #555555">purrs</strong>.</astl-hint></x-word>.</p>
  <astl-hint><p style="padding: 4px">Both are <em class="loud">pets</em>.</p></astl-hint></astl-doc>`;
    const result = await compiled(source);
    const { words, pages } = idsOf(result.view);
    expect(result.key.help?.[words[0] as string]?.hints[0]?.html).toBe('It <strong>purrs</strong>.');
    expect(result.key.help?.[pages[0] as string]?.hints[0]?.html).toBe('<p>Both are <em>pets</em>.</p>');
    // The page's own paragraph keeps the document's rule.
    expect(result.view).toMatch(/<p style="[^"]*color: #1a1a1a/);
    expect(
      result.issues
        .filter((i) => i.code === 'ATTRIBUTE_REMOVED')
        .map((i) => ({ ...i.params, severity: i.severity })),
    ).toEqual([
      { tag: 'strong', attribute: 'style', severity: 'warning' },
      { tag: 'p', attribute: 'style', severity: 'warning' },
      { tag: 'em', attribute: 'class', severity: 'warning' },
    ]);
  });

  it('a leak probe finds help text or a help element put into a view', async () => {
    const { view } = await compiled();
    const leaked = view.replace('</astl-page>', '<p>It purrs.</p></astl-page>');
    expect(leakProbe(SOURCE, leaked, engine.manifests)).toEqual([
      { tag: 'astl-hint', element: null, kind: 'value', detail: 'astl-hint "It purrs."' },
    ]);
    const element = view.replace('</astl-page>', '<astl-explanation>x</astl-explanation></astl-page>');
    expect(leakProbe(SOURCE, element, engine.manifests).map((l) => l.kind)).toContain('child');
    // A text the author also wrote outside help is no leak.
    const shared = SOURCE.replace('<p>A ', '<p>It purrs. A ');
    const { view: sharedView } = await compiled(shared);
    expect(leakProbe(shared, sharedView, engine.manifests)).toEqual([]);
  });

  it('refuses manifests that take the names help uses', () => {
    const attribute = {
      ...word,
      manifest: {
        ...wordManifest,
        tag: 'x-a',
        attributes: [{ name: 'hints', type: 'string' as const, visibility: 'public' as const }],
      },
    };
    expect(() => createEngine({ components: [attribute] })).toThrow(/reserved/);
    attribute.manifest.attributes = [{ name: 'hint-importance', type: 'string', visibility: 'public' }];
    expect(() => createEngine({ components: [attribute] })).toThrow(/reserved/);
    const child = {
      ...word,
      manifest: {
        ...wordManifest,
        tag: 'x-b',
        children: [
          {
            tag: 'astl-hint',
            visibility: 'public' as const,
            content: 'inline' as const,
            min: 0,
            max: 1,
            attributes: [],
          },
        ],
      },
    };
    expect(() => createEngine({ components: [child] })).toThrow(/reserved/);
  });
});

describe('grading with hints used', () => {
  it('takes the costs of an element and of its page off each group, never below 0, and keeps the verdict', async () => {
    const { key, view } = await compiled();
    const { words, pages } = idsOf(view);
    const [w1, w2, w3] = words as [string, string, string];
    const [p1] = pages as [string];
    const right = { [w1]: 'cat', [w2]: 'dog', [w3]: 'cow' };
    const scores = (hintsUsed: Record<string, number>) =>
      engine.grade(key, right, { hintsUsed }).groups.map((g) => [g.score, g.verdict]);
    expect(scores({})).toEqual([
      [1, 'correct'],
      [1, 'correct'],
      [1, 'correct'],
    ]);
    expect(scores({ [w1]: 1 })[0]).toEqual([1, 'correct']);
    expect(scores({ [w1]: 2 })[0]).toEqual([0.5, 'correct']);
    expect(scores({ [w1]: 2, [p1]: 1 })).toEqual([
      [0.3, 'correct'],
      [0.8, 'correct'],
      [1, 'correct'],
    ]);
    expect(engine.grade(key, { [w1]: 'dog' }, { hintsUsed: { [w1]: 2 } }).groups[0]?.score).toBe(0);
    // Counts that are not positive integers, and ids without hints, use nothing.
    expect(scores({ [w1]: -1, [w2]: 3, unknown: 2 })).toEqual(scores({}));
    expect(scores({ [w1]: 1.5 })).toEqual(scores({}));
  });

  it('grades one element alone', async () => {
    const { key, view } = await compiled();
    const [w1] = idsOf(view).words as [string];
    const result = engine.grade(key, { [w1]: 'cat' }, { element: w1 });
    expect(result.groups.map((g) => g.id)).toEqual([w1]);
    expect([result.score, result.max, result.correct]).toEqual([1, 1, true]);
    expect(Object.values(result.pages)).toEqual([{ score: 1, max: 1 }]);
    expect(engine.grade(key, {}, { element: 'knone' }).counts.total).toBe(0);
  });
});

describe('result help', () => {
  it('gives each graded element and page the text for its verdict; partial falls back to incorrect', async () => {
    const { key, view } = await compiled();
    const { words, pages } = idsOf(view);
    const [w1, , w3] = words as [string, string, string];
    const [p1] = pages as [string];
    const all = { feedback: true, explanations: true, rubrics: true };
    const half = resultHelp(key, engine.grade(key, { [w1]: 'cat' }), all);
    expect(half.feedback).toEqual({
      [w1]: { variant: 'correct', html: 'Purrfect.' },
      [w3]: { variant: 'omitted', html: 'Say it.' },
      [p1]: { variant: 'partial', html: '<p>One of two.</p>' },
    });
    expect(half.explanations).toEqual({
      [w1]: 'Cats purr when calm.',
      [p1]: '<p>Pets live with people.</p>',
    });
    const wrong = resultHelp(key, engine.grade(key, { [w1]: 'dog', [w3]: 'pig' }), all);
    expect(wrong.feedback?.[w1]).toEqual({ variant: 'incorrect', html: 'Not that pet.' });
    expect(wrong.feedback?.[p1]).toEqual({ variant: 'incorrect', html: '<p>Neither.</p>' });
    // w3 has no text for incorrect.
    expect(wrong.feedback?.[w3]).toBeUndefined();
  });

  it('brings only what the policy shows, and no page help for a check of one element', async () => {
    const { key, view } = await compiled();
    const [w1] = idsOf(view).words as [string];
    const result = engine.grade(key, { [w1]: 'cat' }, { element: w1 });
    expect(resultHelp(key, result, { feedback: true, explanations: false, rubrics: true }, w1)).toEqual({
      feedback: { [w1]: { variant: 'correct', html: 'Purrfect.' } },
    });
    expect(resultHelp(key, result, { feedback: false, explanations: true, rubrics: true }, w1)).toEqual({
      explanations: { [w1]: 'Cats purr when calm.' },
    });
    expect(resultHelp(key, result, { feedback: false, explanations: false, rubrics: false })).toEqual({});
  });

  it('serves hints in order, then none', async () => {
    const { key, view } = await compiled();
    const [w1, w2] = idsOf(view).words as [string, string];
    expect([hintCount(key, w1), hintCount(key, w2)]).toEqual([2, 0]);
    expect(nextHint(key, w1, 0)).toEqual({ html: 'It purrs.', index: 0, left: 1, cost: 0 });
    expect(nextHint(key, w1, 1)).toEqual({
      html: 'Three letters, <em>c</em> first.',
      index: 1,
      left: 0,
      cost: 0.5,
    });
    expect(nextHint(key, w1, 2)).toBeNull();
    expect(nextHint(key, w2, 0)).toBeNull();
  });
});

describe('localChecker', () => {
  const setup = async (policy: AttemptPolicy = PRACTICE_POLICY) => {
    const { key, view } = await compiled();
    const { words, pages } = idsOf(view);
    return { key, words, pages, checker: localChecker(engine, key, policy) };
  };

  it('checks one interaction, counted like any check, with its feedback and explanation', async () => {
    const { checker, words, pages } = await setup({ ...PRACTICE_POLICY, maxChecks: 2 });
    const [w1, w2] = words as [string, string];
    const response = await checker.check({ answers: { [w1]: 'dog', [w2]: 'dog' }, element: w1 });
    expect(response.result.groups.map((g) => [g.id, g.verdict])).toEqual([[w1, 'incorrect']]);
    expect(response.checksLeft).toBe(1);
    expect(response.feedback).toEqual({ [w1]: { variant: 'incorrect', html: 'Not that pet.' } });
    expect(response.explanations).toEqual({ [w1]: 'Cats purr when calm.' });
    expect(await problemOf(checker.check({ answers: {}, element: w1, page: pages[0] as string }))).toBe(
      '400 invalid_request',
    );
    expect(await problemOf(checker.check({ answers: {}, element: 'kunknownelement1' }))).toBe(
      '404 not_found',
    );
    await checker.check({ answers: {} });
    expect(await problemOf(checker.check({ answers: {}, element: w1 }))).toBe('403 checks_exhausted');
  });

  it('refuses checks of one interaction when the policy checks the exercise only', async () => {
    const { checker, words } = await setup({ ...PRACTICE_POLICY, checkScope: 'exercise' });
    expect(await problemOf(checker.check({ answers: {}, element: words[0] as string }))).toBe(
      '403 check_not_allowed',
    );
  });

  it('gives hints one at a time and takes their costs off every later grade', async () => {
    const { checker, words, pages } = await setup();
    const [w1, w2] = words as [string, string];
    const [p1] = pages as [string];
    expect(await checker.hint({ element: w1 })).toEqual({ html: 'It purrs.', index: 0, left: 1, cost: 0 });
    expect((await checker.hint({ element: w1 })).cost).toBe(0.5);
    expect(await problemOf(checker.hint({ element: w1 }))).toBe('403 hints_exhausted');
    expect(await problemOf(checker.hint({ element: w2 }))).toBe('404 not_found');
    expect((await checker.hint({ element: p1 })).html).toBe('<p>Both are pets.</p>');
    expect(checker.hintsUsed).toEqual({ [w1]: 2, [p1]: 1 });
    const response = await checker.check({ answers: { [w1]: 'cat', [w2]: 'dog' } });
    expect(response.result.groups.slice(0, 2).map((g) => g.score)).toEqual([0.3, 0.8]);
    const submitted = await checker.submit({ answers: { [w1]: 'cat', [w2]: 'dog' } });
    expect(submitted.result?.score).toBe(1.1);
    expect(await problemOf(checker.hint({ element: p1 }))).toBe('409 attempt_closed');
  });

  it('offers no hints when the policy says so, nor in tests', async () => {
    for (const policy of [{ ...PRACTICE_POLICY, hints: false }, TEST_POLICY]) {
      const { checker, words } = await setup(policy);
      expect(await problemOf(checker.hint({ element: words[0] as string }))).toBe('403 hints_not_allowed');
    }
  });

  it('brings feedback and explanations as the policy says: after checks, at the hand-in only with the answers', async () => {
    const quiet = await setup({ ...PRACTICE_POLICY, feedback: 'never', explanations: 'submit' });
    const [w1] = quiet.words as [string];
    const checked = await quiet.checker.check({ answers: { [w1]: 'cat' } });
    expect([checked.feedback, checked.explanations]).toEqual([undefined, undefined]);
    const handedIn = await quiet.checker.submit({ answers: { [w1]: 'cat' } });
    expect(handedIn.feedback).toBeUndefined();
    expect(handedIn.explanations?.[w1]).toBe('Cats purr when calm.');

    const test = await setup(TEST_POLICY);
    expect(await test.checker.submit({ answers: { [w1]: 'cat' } })).not.toHaveProperty('feedback');
    const revealing = await setup({ ...TEST_POLICY, reveal: 'answers' });
    const revealed = await revealing.checker.submit({ answers: { [w1]: 'cat' } });
    expect(revealed.feedback?.[w1]).toEqual({ variant: 'correct', html: 'Purrfect.' });
    const silent = await setup({ ...TEST_POLICY, reveal: 'nothing', feedback: 'check' });
    expect(await silent.checker.submit({ answers: {} })).not.toHaveProperty('feedback');
  });
});

describe('policy and view attributes', () => {
  it('shows feedback and explanations after a check as the policy says, at the hand-in only with the answers', () => {
    const shown = (policy: AttemptPolicy, moment: 'check' | 'submit') => {
      const { feedback, explanations } = helpShown(policy, moment);
      return [feedback, explanations];
    };
    expect(shown(PRACTICE_POLICY, 'check')).toEqual([true, true]);
    expect(shown(PRACTICE_POLICY, 'submit')).toEqual([true, true]);
    expect(shown(TEST_POLICY, 'check')).toEqual([false, false]);
    expect(shown(TEST_POLICY, 'submit')).toEqual([false, false]);
    const revealing: AttemptPolicy = { ...TEST_POLICY, reveal: 'answers' };
    expect(shown(revealing, 'submit')).toEqual([true, true]);
    expect(shown({ ...revealing, explanations: 'never' }, 'submit')).toEqual([true, false]);
    expect(shown({ ...PRACTICE_POLICY, reveal: 'score' }, 'submit')).toEqual([false, false]);
  });

  it('writes only the view attributes with something to say', () => {
    expect(helpAttributes({ hints: [0, 0.25], explanation: true, feedback: ['correct', 'omitted'] })).toEqual(
      {
        hints: '0 0.25',
        explanation: '',
        feedback: 'correct omitted',
      },
    );
    expect(helpAttributes({ hints: [], explanation: false, feedback: [] })).toEqual({});
    const hints = { hints: [0, 0], explanation: false, feedback: [] };
    expect(helpAttributes({ ...hints, hintImportance: ['key', 'normal'] })).toEqual({
      hints: '0 0',
      'hint-importance': 'key normal',
    });
    expect(helpAttributes({ ...hints, hintImportance: ['normal', 'normal'] })).toEqual({ hints: '0 0' });
  });
});

describe("a task's own help", () => {
  /** A task with its own Check and help placed directly in it; a word outside it on the same page. */
  const TASK = `<astl-doc lang="en"><astl-page id="p1">
  <astl-task id="t1" check>
    <astl-instruction>Name the pets.</astl-instruction>
    <p>A <x-word id="w1" answer="cat"></x-word> and a <x-word id="w2" answer="dog"></x-word>.</p>
    <astl-hint><p>Both are pets.</p></astl-hint>
    <astl-hint cost="0.5"><p>Cat and dog.</p></astl-hint>
    <astl-feedback when="correct"><p>Both right.</p></astl-feedback>
    <astl-feedback when="incorrect"><p>Not yet.</p></astl-feedback>
    <astl-explanation><p>Cats and dogs live with people.</p></astl-explanation>
  </astl-task>
  <p>Moo: <x-word id="w3" answer="cow"></x-word></p>
</astl-page></astl-doc>`;
  const texts = [
    'Both are pets.',
    'Cat and dog.',
    'Both right.',
    'Not yet.',
    'Cats and dogs live with people.',
  ];

  const setup = async () => {
    const { key, view, issues } = await compiled(TASK);
    const [w1, w2, w3] = idsOf(view).words as [string, string, string];
    const check = /<astl-check id="([^"]+)"/.exec(view)?.[1] as string;
    return { key, view, issues, w1, w2, w3, check };
  };

  it("puts the task's help on its Check in the view, by the Check's id in the key with its questions", async () => {
    const { key, view, issues, w1, w2, check } = await setup();
    expect(issues).toEqual([]);
    for (const text of texts) expect(view).not.toContain(text);
    const tag = /<astl-check [^>]*>/.exec(view)?.[0] ?? '';
    expect(tag).toContain(`for="${w1} ${w2}"`);
    expect(tag).toContain('hints="0 0.5"');
    expect(tag).toContain('hint-points="0 1"');
    expect(tag).toMatch(/ explanation[ >]/);
    expect(tag).toContain('feedback="correct incorrect"');
    expect(key.help?.[check]).toEqual({
      hints: [
        { html: '<p>Both are pets.</p>', cost: 0 },
        { html: '<p>Cat and dog.</p>', cost: 0.5 },
      ],
      explanation: '<p>Cats and dogs live with people.</p>',
      feedback: { correct: '<p>Both right.</p>', incorrect: '<p>Not yet.</p>' },
      elements: [w1, w2],
    });
  });

  it('warns of help in a task without a Check of its own, and drops it; help in a sub-task is misplaced', async () => {
    const unchecked = await engine.compile(TASK.replace('<astl-task id="t1" check>', '<astl-task id="t1">'));
    expect(unchecked.issues.map((i) => [i.code, i.severity, i.params])).toEqual([
      ['TASK_HELP_UNCHECKED', 'warning', { id: 't1' }],
    ]);
    expect(unchecked.ok && unchecked.key.help).toBeUndefined();
    const inPart = await engine.compile(
      TASK.replace(
        '<astl-hint><p>Both are pets.</p></astl-hint>',
        '<astl-subtask><astl-hint><p>Both are pets.</p></astl-hint></astl-subtask>',
      ),
    );
    expect(inPart.issues.map((i) => i.code)).toContain('PLACEMENT_INVALID');
  });

  it("takes a task's hints off its questions only", async () => {
    const { key, w1, w2, w3, check } = await setup();
    const right = { [w1]: 'cat', [w2]: 'dog', [w3]: 'cow' };
    const scores = (hintsUsed: Record<string, number>) =>
      engine.grade(key, right, { hintsUsed }).groups.map((g) => g.score);
    expect(scores({ [check]: 1 })).toEqual([1, 1, 1]);
    expect(scores({ [check]: 2 })).toEqual([0.5, 0.5, 1]);
  });

  it("brings the task's feedback and explanation with a check of its questions, never of one of them", async () => {
    const { key, w1, w2, w3, check } = await setup();
    const all = { feedback: true, explanations: true, rubrics: true };
    const checked = (answers: Record<string, string>, element?: string | readonly string[]) =>
      resultHelp(
        key,
        engine.grade(
          key,
          answers,
          typeof element === 'string' ? { element } : element === undefined ? {} : { elements: element },
        ),
        all,
        element,
      );
    expect(checked({ [w1]: 'cat', [w2]: 'dog' }, [w1, w2])).toEqual({
      feedback: { [check]: { variant: 'correct', html: '<p>Both right.</p>' } },
      explanations: { [check]: '<p>Cats and dogs live with people.</p>' },
    });
    // Partial falls back to the incorrect text; the whole check gives it too.
    expect(checked({ [w1]: 'cat' }).feedback?.[check]).toEqual({
      variant: 'partial',
      html: '<p>Not yet.</p>',
    });
    expect(checked({ [w1]: 'cat' }, w1)).toEqual({});
    expect(checked({ [w1]: 'cat' }, [w1])).toEqual({});
    expect(checked({ [w3]: 'cow' }, [w3, w1, w2]).feedback?.[check]).toBeUndefined();
  });

  it('serves the hints of the task by its Check, and counts them', async () => {
    const { key, w1, w2, check } = await setup();
    const checker = localChecker(engine, key, PRACTICE_POLICY);
    expect(await checker.hint({ element: check })).toEqual({
      html: '<p>Both are pets.</p>',
      index: 0,
      left: 1,
      cost: 0,
    });
    expect((await checker.hint({ element: check })).cost).toBe(0.5);
    expect(checker.hintsUsed).toEqual({ [check]: 2 });
    const response = await checker.check({ answers: { [w1]: 'cat', [w2]: 'dog' }, elements: [w1, w2] });
    expect(response.result.groups.map((g) => g.score)).toEqual([0.5, 0.5]);
    expect(response.feedback?.[check]?.variant).toBe('correct');
  });

  it('refuses a key whose task help names its questions wrongly', async () => {
    const { key, w1, check } = await setup();
    const help = key.help as Record<string, object>;
    const broken = { ...key, help: { ...help, [check]: { ...help[check], elements: 'all' } } };
    expect(() => engine.grade(broken as typeof key, { [w1]: 'cat' }, { hintsUsed: { [check]: 1 } })).toThrow(
      TypeError,
    );
  });
});
