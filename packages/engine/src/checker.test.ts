import {
  type AnswerKey,
  type AttemptPolicy,
  CheckerError,
  DEFAULT_PROFILE,
  PRACTICE_POLICY,
  TEST_POLICY,
} from '@astrolabe/core';
import { describe, expect, it } from 'vitest';
import { localChecker } from './checker.js';
import { createEngine } from './engine.js';

const engine = createEngine({ interactions: [], secret: 'a-test-secret-of-32-characters!!' });
const P1 = 'kpageaaaaaaaaaaaa';
const P2 = 'kpagebbbbbbbbbbbb';
const gap = (group: string, page: string, accept: string) => ({
  kind: 'text',
  group,
  page,
  key: { accept: [accept], profile: { ...DEFAULT_PROFILE }, lang: 'en' },
});
const key: AnswerKey = {
  format: 1,
  lang: 'en',
  viewHash: 'h',
  pages: [P1, P2],
  slots: { a: gap('A', P1, 'cat'), b: gap('B', P2, 'dog') },
  groups: [
    { id: 'A', rule: 'all-correct', points: 1, slots: ['a'], page: P1 },
    { id: 'B', rule: 'all-correct', points: 1, slots: ['b'], page: P2 },
  ],
};
const policy = (overrides: Partial<AttemptPolicy>): AttemptPolicy => ({ ...PRACTICE_POLICY, ...overrides });

async function problemOf(promise: Promise<unknown>): Promise<string> {
  try {
    await promise;
  } catch (e) {
    if (!(e instanceof CheckerError)) throw e;
    expect(e.problem.type).toBe(`urn:astrolabe:problem:${e.problem.code}`);
    expect(e.problem.title).not.toBe('');
    return `${e.problem.status} ${e.problem.code}`;
  }
  throw new Error('expected a rejection');
}

describe('localChecker', () => {
  it('checks freely in practice and reveals the solution on submit', async () => {
    const checker = localChecker(engine, key);
    expect(checker.checksLeft).toBeNull();
    const checked = await checker.check({ answers: { a: 'cat' } });
    expect(checked).toMatchObject({ result: { score: 1, max: 2 }, checksLeft: null });
    expect((await checker.check({ answers: { b: 'dog' }, page: P2 })).result.max).toBe(1);
    const submitted = await checker.submit({ answers: { a: 'cat', b: 'cow' } });
    expect(submitted.result?.score).toBe(1);
    expect(submitted.solution).toEqual({ a: 'cat', b: 'dog' });
    expect(submitted.passed).toBeNull();
    expect(new Date(submitted.submittedAt).toISOString()).toBe(submitted.submittedAt);
  });

  it('refuses checks outside practice', async () => {
    const checker = localChecker(engine, key, TEST_POLICY);
    expect(checker.checksLeft).toBe(0);
    expect(await problemOf(checker.check({ answers: {} }))).toBe('403 check_not_allowed');
  });

  it('counts down maxChecks and then refuses', async () => {
    const checker = localChecker(engine, key, policy({ maxChecks: 2 }));
    expect((await checker.check({ answers: {} })).checksLeft).toBe(1);
    expect((await checker.check({ answers: {} })).checksLeft).toBe(0);
    expect(await problemOf(checker.check({ answers: {} }))).toBe('403 checks_exhausted');
    expect(checker.checksLeft).toBe(0);
  });

  it('rejects an unknown page', async () => {
    const checker = localChecker(engine, key);
    expect(await problemOf(checker.check({ answers: {}, page: 'kmissingaaaaaaaaa' }))).toBe('404 not_found');
  });

  it('accepts one submit only, and no checks after it', async () => {
    const checker = localChecker(engine, key);
    await checker.submit({ answers: {} });
    expect(await problemOf(checker.submit({ answers: {} }))).toBe('409 attempt_closed');
    expect(await problemOf(checker.check({ answers: {} }))).toBe('409 attempt_closed');
    expect(
      await problemOf(localChecker(engine, key, policy({ mode: 'review' })).submit({ answers: {} })),
    ).toBe('409 attempt_closed');
  });

  it('applies the reveal level', async () => {
    const answers = { a: 'cat' };
    const nothing = await localChecker(engine, key, policy({ reveal: 'nothing', passMark: 0.5 })).submit({
      answers,
    });
    expect(nothing).toMatchObject({ result: null, solution: null, passed: null });
    const score = await localChecker(engine, key, policy({ reveal: 'score' })).submit({ answers });
    expect(score.result?.score).toBe(1);
    expect(score.solution).toBeNull();
  });

  it('applies the pass mark to score / max', async () => {
    const submit = (passMark: number) =>
      localChecker(engine, key, policy({ passMark, reveal: 'score' })).submit({ answers: { a: 'cat' } });
    expect((await submit(0.5)).passed).toBe(true);
    expect((await submit(0.51)).passed).toBe(false);
  });

  it('rejects an invalid key or policy up front', () => {
    expect(() => localChecker(engine, { ...key, format: 2 } as unknown as AnswerKey)).toThrow(TypeError);
    expect(() => localChecker(engine, key, policy({ passMark: 2 }))).toThrow(TypeError);
  });
});
