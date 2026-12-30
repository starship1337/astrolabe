import {
  type AnswerKey,
  type AttemptPolicy,
  DEFAULT_PROFILE,
  type ExternalScores,
  isAttemptPolicy,
  type KeyRubric,
  type KeyScoreBand,
  type KeySlot,
  TEST_POLICY,
} from '@astl/core';
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { localChecker } from './checker.js';
import { createEngine } from './engine.js';
import { gradeSubmission } from './submission.js';

const engine = createEngine({ components: [] });
const P1 = 'kpageaaaaaaaaaaaa';
const P2 = 'kpagebbbbbbbbbbbb';

const word = (group: string, page: string): KeySlot => ({
  kind: 'text',
  group,
  page,
  key: { accept: ['yes'], profile: { ...DEFAULT_PROFILE }, lang: 'en' },
});
const open = (group: string, page: string): KeySlot => ({ kind: 'open', group, page, key: {} });
const rubric = (points: number): KeyRubric => ({
  points,
  criteria: [],
  modelAnswer: 'One way to say it.',
  graderNote: null,
});

/**
 * Eight closed questions of one point, six on the first page and two on the second. Beside them, open answers: `why`
 * on the first page, worth 2 points, and on the second `form`, worth 3, whose answer has two boxes.
 */
const WORDS = ['w1', 'w2', 'w3', 'w4', 'w5', 'w6', 'w7', 'w8'];
const pageOf = (id: string): string => (Number(id.slice(1)) > 6 ? P2 : P1);
const KEY: AnswerKey = {
  format: 1,
  lang: 'en',
  viewHash: 'h',
  pages: [P1, P2],
  slots: {
    ...Object.fromEntries(WORDS.map((id) => [id, word(id.toUpperCase(), pageOf(id))])),
    why: open('WHY', P1),
  },
  groups: WORDS.map((id) => ({
    id: id.toUpperCase(),
    rule: 'all-correct',
    points: 1,
    slots: [id],
    page: pageOf(id),
  })),
  rubrics: { WHY: rubric(2) },
};
const FORM: AnswerKey = {
  ...KEY,
  slots: { ...KEY.slots, box1: open('FORM', P2), box2: open('FORM', P2) },
  rubrics: { ...KEY.rubrics, FORM: rubric(3) },
};
const RIGHT = Object.fromEntries(WORDS.map((id) => [id, 'yes']));
const teacher = (points: number) => ({ points, by: 'teacher' }) as const;
const TEST: AttemptPolicy = { ...TEST_POLICY, teacherPoints: true };

describe('points a teacher gives', () => {
  it('Given a test with 8 points of closed questions and an open answer worth 2, When every closed answer is right, Then the result is 8 of 8 and 2 points wait', () => {
    const result = engine.grade(KEY, { ...RIGHT, why: 'Because.' }, { external: {} });
    expect(result).toMatchObject({ score: 8, max: 8, correct: false });
    expect(result.openPoints).toEqual({ waiting: 2, slots: { why: { score: null, max: 2 } } });
    // It waits: it is no group, and nobody calls it wrong.
    expect(result.counts).toEqual({ correct: 8, partial: 0, incorrect: 0, empty: 0, total: 8 });
    expect(result.groups.map((g) => g.id)).not.toContain('WHY');
    expect(result.slots).not.toHaveProperty('why');
    expect(result.pages).toEqual({ [P1]: { score: 6, max: 6 }, [P2]: { score: 2, max: 2 } });
  });

  it('When the host grades again with 1 point for the open answer, Then the result is 9 of 10', () => {
    const result = engine.grade(KEY, { ...RIGHT, why: 'Because.' }, { external: { why: teacher(1) } });
    expect(result).toMatchObject({ score: 9, max: 10, correct: false });
    expect(result.openPoints).toEqual({
      waiting: 0,
      slots: { why: { score: 1, max: 2, by: 'teacher' } },
    });
    expect(result.pages).toEqual({ [P1]: { score: 7, max: 8 }, [P2]: { score: 2, max: 2 } });
    expect(result.counts.total).toBe(8);
  });

  it('counts what is given and lets the rest wait', () => {
    const result = engine.grade(FORM, RIGHT, { external: { why: teacher(1.5) } });
    expect(result).toMatchObject({ score: 9.5, max: 10 });
    expect(result.openPoints).toEqual({
      waiting: 3,
      slots: { why: { score: 1.5, max: 2, by: 'teacher' }, box1: { score: null, max: 3 } },
    });
  });

  it('gives a question of several boxes its points once, at whichever of them the score names', () => {
    for (const box of ['box1', 'box2']) {
      const result = engine.grade(FORM, RIGHT, { external: { [box]: teacher(3) } });
      expect(result).toMatchObject({ score: 11, max: 11 });
      expect(result.openPoints?.slots).toEqual({
        [box]: { score: 3, max: 3, by: 'teacher' },
        why: { score: null, max: 2 },
      });
    }
    expect(() => engine.grade(FORM, RIGHT, { external: { box1: teacher(1), box2: teacher(1) } })).toThrow(
      'External scores: slot box2 is of a question that has its points already',
    );
  });

  it('is all right once every closed answer is and the open ones have all their points', () => {
    const correct = (external: ExternalScores, answers = RIGHT) =>
      engine.grade(KEY, answers, { external }).correct;
    expect(correct({ why: teacher(2) })).toBe(true);
    expect(correct({ why: teacher(1.99) })).toBe(false);
    expect(correct({})).toBe(false);
    expect(correct({ why: teacher(2) }, { ...RIGHT, w1: 'no' })).toBe(false);
    // An exercise of open answers alone.
    const alone: AnswerKey = { ...KEY, slots: { why: open('WHY', P1) }, groups: [] };
    expect(engine.grade(alone, {}, { external: { why: teacher(2) } })).toMatchObject({
      score: 2,
      max: 2,
      correct: true,
    });
    expect(engine.grade(alone, {}, { external: {} })).toMatchObject({ score: 0, max: 0, correct: false });
  });

  it('takes no notice of what the student wrote: an answer left empty waits for a person too', () => {
    const empty = engine.grade(KEY, RIGHT, { external: {} });
    expect(engine.grade(KEY, { ...RIGHT, why: 'Because.' }, { external: {} })).toEqual(empty);
  });

  it('takes the hints off the closed questions alone', () => {
    const key: AnswerKey = {
      ...KEY,
      help: { [P1]: { hints: [{ html: 'Look up.', cost: 0.5 }], explanation: null, feedback: {} } },
    };
    const result = engine.grade(key, RIGHT, { hintsUsed: { [P1]: 1 }, external: { why: teacher(2) } });
    expect(result).toMatchObject({ score: 7, max: 10 });
    expect(result.pages[P1]).toEqual({ score: 5, max: 8 });
  });

  it('are those of the page, of the element or of the elements graded', () => {
    const external = { why: teacher(1) };
    const grade = (scope: object) => engine.grade(FORM, RIGHT, { ...scope, external });
    expect(grade({ page: P1 })).toMatchObject({ score: 7, max: 8, pages: { [P1]: { score: 7, max: 8 } } });
    expect(grade({ page: P1 }).openPoints?.slots).toEqual({ why: { score: 1, max: 2, by: 'teacher' } });
    expect(grade({ page: P2 }).openPoints).toEqual({ waiting: 3, slots: { box1: { score: null, max: 3 } } });
    expect(grade({ element: 'WHY' })).toMatchObject({
      score: 1,
      max: 2,
      pages: { [P1]: { score: 1, max: 2 } },
    });
    expect(grade({ element: 'W1' })).not.toHaveProperty('openPoints');
    expect(grade({ elements: ['W7', 'FORM'] })).toMatchObject({
      score: 1,
      max: 1,
      pages: { [P2]: { score: 1, max: 1 } },
      openPoints: { waiting: 3 },
    });
  });

  it('Given no external scores, Then results are what they were, to the field', () => {
    const { rubrics: _, ...before } = FORM;
    for (const options of [{}, { page: P1 }, { element: 'WHY' }]) {
      const result = engine.grade(FORM, RIGHT, options);
      expect(result).toStrictEqual(engine.grade(before, RIGHT, options));
      expect(result).not.toHaveProperty('openPoints');
    }
    // Asked for where nothing takes points, they are not there either.
    expect(engine.grade(before, RIGHT, { external: {} })).not.toHaveProperty('openPoints');
  });

  it.each([
    ['more than the rubric has', 'why', teacher(3), 'slot why takes 0 to 2 points, not 3'],
    ['less than nothing', 'why', teacher(-1), 'slot why takes 0 to 2 points, not -1'],
    ['no number', 'why', teacher(Number.NaN), 'slot why takes 0 to 2 points, not NaN'],
    ['a text', 'why', { points: '2', by: 'teacher' }, 'slot why takes 0 to 2 points, not 2'],
    ['no points at all', 'why', { by: 'teacher' }, 'slot why takes 0 to 2 points, not undefined'],
    ['points of a model', 'why', { points: 2, by: 'model' }, 'slot why does not say that a teacher gave it'],
    ['points of nobody', 'why', { points: 2 }, 'slot why does not say that a teacher gave it'],
    ['nothing', 'why', null, 'slot why does not say that a teacher gave it'],
    ['a closed question', 'w1', teacher(1), 'slot w1 takes no points'],
    ['an open answer without points', 'free', teacher(0), 'slot free takes no points'],
    ['an open answer only to compare', 'look', teacher(0), 'slot look takes no points'],
    ['an unknown slot', 'toString', teacher(1), 'slot toString takes no points'],
  ])('Given %s, Then the engine refuses the score', (_, slot, score, message) => {
    const key: AnswerKey = {
      ...KEY,
      slots: { ...KEY.slots, free: open('FREE', P1), look: open('LOOK', P1) },
      rubrics: { ...KEY.rubrics, LOOK: rubric(0) },
    };
    // Whatever is graded: a wrong score is refused, not left out.
    for (const scope of [{}, { page: P2 }]) {
      expect(() =>
        engine.grade(key, RIGHT, { ...scope, external: { [slot]: score } as unknown as ExternalScores }),
      ).toThrow(`External scores: ${message}`);
    }
  });

  it('takes the points of criteria added up as computers add', () => {
    const key: AnswerKey = { ...KEY, rubrics: { WHY: rubric(0.3) } };
    expect(0.1 + 0.2).toBeGreaterThan(0.3);
    const result = engine.grade(key, RIGHT, { external: { why: teacher(0.1 + 0.2) } });
    expect(result).toMatchObject({ score: 8.3, max: 8.3, correct: true });
  });

  it('refuses a key whose rubric has points nobody could give, only where they are asked for', () => {
    const broken = (points: unknown): AnswerKey => ({
      ...KEY,
      rubrics: { WHY: { ...rubric(2), points } as KeyRubric },
    });
    for (const points of ['2', -1, Number.POSITIVE_INFINITY, undefined]) {
      expect(() => engine.grade(broken(points), RIGHT, { external: {} })).toThrow(
        'Invalid answer key: the rubric of WHY has invalid points',
      );
      expect(engine.grade(broken(points), RIGHT)).toMatchObject({ score: 8, max: 8 });
    }
  });

  it('add up: what is given and what waits is all there is, whoever has been read', () => {
    const count = fc.integer({ min: 0, max: 6 });
    fc.assert(
      fc.property(
        fc.array(
          fc.tuple(fc.integer({ min: 1, max: 40 }), fc.option(fc.double({ min: 0, max: 1, noNaN: true }))),
          {
            maxLength: 8,
          },
        ),
        count,
        count,
        (questions, all, some) => {
          const right = Math.min(all, some);
          const closed = WORDS.slice(0, all);
          const most = questions.map(([quarters]) => quarters / 4);
          const key: AnswerKey = {
            ...KEY,
            slots: Object.fromEntries([
              ...closed.map((id) => [id, word(id.toUpperCase(), P1)]),
              ...questions.map((_, i) => [`o${i}`, open(`O${i}`, i % 2 === 0 ? P1 : P2)]),
            ]),
            groups: KEY.groups.slice(0, all).map((g) => ({ ...g, page: P1 })),
            rubrics: Object.fromEntries(most.map((points, i) => [`O${i}`, rubric(points)])),
          };
          const given = questions.flatMap(([, share], i) =>
            share === null ? [] : [[`o${i}`, teacher(share * (most[i] ?? 0))] as const],
          );
          const answers = Object.fromEntries(closed.map((id, i) => [id, i < right ? 'yes' : 'no']));
          const result = engine.grade(key, answers, { external: Object.fromEntries(given) });
          const total = most.reduce((sum, points) => sum + points, 0);
          const points = given.reduce((sum, [, { points }]) => sum + points, 0);
          const waiting = result.openPoints?.waiting ?? 0;
          expect(result.score).toBeCloseTo(right + points, 4);
          expect(result.max + waiting).toBeCloseTo(all + total, 5);
          expect(result.score).toBeLessThanOrEqual(result.max);
          const pages = Object.values(result.pages);
          expect(pages.reduce((sum, page) => sum + page.score, 0)).toBeCloseTo(result.score, 4);
          expect(pages.reduce((sum, page) => sum + page.max, 0)).toBeCloseTo(result.max, 5);
          expect(Object.keys(result.openPoints?.slots ?? {})).toHaveLength(questions.length);
          expect(result.counts.total).toBe(all);
        },
      ),
      { seed: Number(process.env.FC_SEED ?? 20261230), numRuns: 300 },
    );
  });
});

describe('what a hand-in brings', () => {
  const grade = (policy: Partial<AttemptPolicy>, external?: ExternalScores, answers = RIGHT) =>
    gradeSubmission(engine, KEY, answers, { ...TEST, ...policy }, external === undefined ? {} : { external });

  it('Given a policy under which a teacher gives points, Then they wait, and count once they are given', () => {
    expect(grade({}).result).toMatchObject({ score: 8, max: 8, openPoints: { waiting: 2 } });
    expect(grade({}, { why: teacher(1) }).result).toMatchObject({
      score: 9,
      max: 10,
      openPoints: { waiting: 0 },
    });
    // Under any other policy nobody waits for anything, but points that were given count.
    expect(grade({ teacherPoints: false }).result).not.toHaveProperty('openPoints');
    expect(grade({ teacherPoints: false }, { why: teacher(1) }).result).toMatchObject({ score: 9, max: 10 });
  });

  it('is what the local checker answers a hand-in with', async () => {
    const response = await localChecker(engine, KEY, TEST).submit({ answers: RIGHT });
    const { submittedAt } = response;
    expect(gradeSubmission(engine, KEY, RIGHT, TEST, { submittedAt })).toStrictEqual(response);
    expect(response.result?.openPoints?.waiting).toBe(2);
    expect(Math.abs(Date.parse(submittedAt) - Date.now())).toBeLessThan(5000);
  });

  it('keeps the time of the hand-in and the hints it used', () => {
    const key: AnswerKey = {
      ...KEY,
      help: { W1: { hints: [{ html: 'Look up.', cost: 0.5 }], explanation: null, feedback: {} } },
    };
    const submittedAt = '2026-10-29T08:00:00.000Z';
    const response = gradeSubmission(engine, key, RIGHT, TEST, { submittedAt, hintsUsed: { W1: 1 } });
    expect(response).toMatchObject({ submittedAt, result: { score: 7.5 } });
  });

  it('says nothing of points where nothing is revealed', () => {
    expect(grade({ reveal: 'nothing', passMark: 0.5 }, { why: teacher(1) })).toMatchObject({
      result: null,
      solution: null,
      passed: null,
    });
  });

  it.each([
    // Of 10 points in all: 8 closed ones, and 2 that wait or were given.
    [8, undefined, 0.8, true],
    [8, undefined, 0.9, null],
    [8, undefined, 1, null],
    [6, undefined, 0.9, false],
    [7, undefined, 0.9, null],
    [8, 2, 1, true],
    [8, 1, 0.9, true],
    [8, 1, 1, false],
    [8, 0, 0.9, false],
    [0, undefined, 0, true],
  ])(
    'Given %i of 8 right, %s of 2 points and a pass mark of %d, Then passed is %s',
    (right, points, passMark, passed) => {
      const answers = Object.fromEntries(WORDS.slice(0, right).map((id) => [id, 'yes']));
      const external = points === undefined ? undefined : { why: teacher(points) };
      expect(grade({ passMark }, external, answers).passed).toBe(passed);
    },
  );

  it('has advice by score once the points that wait can bring no other', () => {
    const band = (min: number, max: number, html: string): KeyScoreBand => ({ min, max, html });
    const key: AnswerKey = {
      ...KEY,
      scoreBands: {
        document: [band(0, 79, 'Again.'), band(80, 100, 'Go on.')],
        pages: {
          [P1]: [band(0, 74, 'Page 1 again.'), band(75, 100, 'Page 1 is done.')],
          [P2]: [band(100, 100, 'All.')],
        },
      },
    };
    const advice = (right: number, external?: ExternalScores) => {
      const answers = Object.fromEntries(WORDS.slice(0, right).map((id) => [id, 'yes']));
      return gradeSubmission(engine, key, answers, TEST, external === undefined ? {} : { external }).advice;
    };
    // 8 of 10 at least: the document's is settled; so is page 1's, 6 of 8 at least.
    expect(advice(8)).toEqual({ document: 'Go on.', pages: { [P1]: 'Page 1 is done.', [P2]: 'All.' } });
    // 7 of 10 so far may still be 9.
    expect(advice(7)).toEqual({ pages: { [P1]: 'Page 1 is done.' } });
    expect(advice(7, { why: teacher(0) })).toEqual({
      document: 'Again.',
      pages: { [P1]: 'Page 1 is done.' },
    });
    expect(advice(7, { why: teacher(2) })).toEqual({
      document: 'Go on.',
      pages: { [P1]: 'Page 1 is done.' },
    });
    // 5 of 8 on page 1 may still be 7; page 2 waits for nobody, and has nothing to say.
    expect(advice(5)).toEqual({ document: 'Again.' });
    expect(advice(5, { why: teacher(2) })).toEqual({
      document: 'Again.',
      pages: { [P1]: 'Page 1 is done.' },
    });
  });
});

describe('the policy', () => {
  it('takes a yes or a no for a teacher who gives points, and does without', () => {
    const { teacherPoints: _, ...without } = TEST;
    expect(isAttemptPolicy(without)).toBe(true);
    expect(isAttemptPolicy({ ...TEST, teacherPoints: false })).toBe(true);
    expect(isAttemptPolicy(TEST)).toBe(true);
    expect(isAttemptPolicy({ ...TEST, teacherPoints: 'yes' })).toBe(false);
  });
});
