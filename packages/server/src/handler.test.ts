/**
 * Grading protocol 1, row by row (apps/docs/src/content/docs/reference/protocol.md), plus equivalence with the
 * engine's localChecker over every valid fixture and grading case.
 */
import {
  type AnswerKey,
  type AttemptPolicy,
  type Checker,
  CheckerError,
  type GradeResult,
  type KeySlot,
  MAX_DRAWING_LENGTH,
  MAX_REQUEST_BYTES,
  PRACTICE_POLICY,
  type ProblemCodeValue,
  TEST_POLICY,
} from '@astl/core';
import { writeDrawing } from '@astl/core/drawing';
import { localChecker } from '@astl/engine';
import { describe, expect, it } from 'vitest';
import {
  compileFixture,
  conformanceEngine,
  type Fixture,
  fixtures,
  getFixture,
  resolveCase,
  resolveRef,
} from '../../components/src/testing/fixtures.js';
import { BROKEN, DRAWINGS } from '../../core/src/testing/drawings.js';
import { WRITINGS } from '../../core/src/testing/writings.js';
import { createGradingHandler, DEADLINE_GRACE_MS, type GradingContext } from './handler.js';
import { type AttemptRecord, type AttemptStore, createMemoryAttemptStore } from './store.js';

const engine = conformanceEngine();
const BASE = 'https://grading.test/api/attempts';
const NOW = Date.parse('2026-10-29T08:00:00.000Z');

async function keyOf(fixture: Fixture): Promise<AnswerKey> {
  const compiled = await compileFixture(fixture);
  if (!compiled.ok) throw new Error(`${fixture.id} does not compile`);
  return compiled.key;
}

/** gap-pages-two: two pages, gaps and a single choice. */
const pagesFixture = getFixture('gap/gap-pages-two');

const JSON_POST = { method: 'POST', headers: { 'content-type': 'application/json' } } as const;

interface Setup {
  /** Default gap-pages-two. */
  readonly fixture?: Fixture;
  /** Replaces the memory store (it still holds the attempt). */
  readonly store?: (memory: AttemptStore) => AttemptStore;
  readonly onError?: (error: unknown, request: Request) => void;
  readonly now?: () => number;
}

async function setup(policy: AttemptPolicy = PRACTICE_POLICY, options: Setup = {}) {
  const key = await keyOf(options.fixture ?? pagesFixture);
  const memory = createMemoryAttemptStore();
  const attempt = await memory.create({ key, policy });
  let clock = NOW;
  const handler = createGradingHandler({
    engine,
    attempts: options.store?.(memory) ?? memory,
    now: options.now ?? (() => clock),
    ...(options.onError ? { onError: options.onError } : {}),
  });
  /** A request to `{BASE}/{path}` for the attempt the host resolved (by default the one set up). */
  const send = (path: string, init: RequestInit = {}, attemptId: string = attempt.id) =>
    handler(new Request(`${BASE}/${path}`, init), { attemptId });
  const post = (action: string, body: unknown, id: string = attempt.id) =>
    send(
      `${id}/${action}`,
      { ...JSON_POST, body: typeof body === 'string' ? body : JSON.stringify(body) },
      id,
    );
  return {
    key,
    attempt,
    memory,
    handler,
    send,
    post,
    tick(ms: number) {
      clock += ms;
    },
  };
}

async function expectJson(response: Response): Promise<Record<string, unknown>> {
  expect(response.status).toBe(200);
  expect(response.headers.get('content-type')).toBe('application/json');
  expect(response.headers.get('cache-control')).toBe('no-store');
  return (await response.json()) as Record<string, unknown>;
}

async function expectProblem(response: Response, code: ProblemCodeValue, status: number): Promise<void> {
  expect(response.status, code).toBe(status);
  expect(response.headers.get('content-type')).toBe('application/problem+json');
  expect(response.headers.get('cache-control')).toBe('no-store');
  const body = (await response.json()) as Record<string, unknown>;
  expect(body).toEqual({ type: `urn:astrolabe:problem:${code}`, title: expect.any(String), status, code });
}

const answers = async () => ({
  [await resolveRef('puppy')]: 'puppy',
  [await resolveRef('colour')]: await resolveRef('colour/b'),
  [await resolveRef('sum')]: '4',
});

describe('requests', () => {
  it.each(['GET', 'PUT', 'DELETE', 'PATCH'])(
    '%s: 405 method_not_allowed with Allow: POST',
    async (method) => {
      const { send, attempt } = await setup();
      const response = await send(`${attempt.id}/check`, { method });
      expect(response.headers.get('allow')).toBe('POST');
      await expectProblem(response, 'method_not_allowed', 405);
    },
  );

  it.each([
    ['another final segment', (id: string) => `${BASE}/${id}/grade`],
    ['a trailing slash after the action', (id: string) => `${BASE}/${id}/check/`],
    ['the action only in the query', (id: string) => `${BASE}/${id}?action=check`],
  ])('%s: 404 not_found', async (_, url) => {
    const { attempt, handler } = await setup();
    const response = await handler(new Request(url(attempt.id), { ...JSON_POST, body: '{"answers":{}}' }), {
      attemptId: attempt.id,
    });
    await expectProblem(response, 'not_found', 404);
  });

  it.each([
    ['empty', ''],
    ['a slash', 'a/b'],
    ['a dot segment', '..'],
    ['a space', 'a b'],
    ['a non-ASCII letter', 'ä1'],
    ['129 characters', 'a'.repeat(129)],
  ])('an attempt id with %s: 404 not_found, before the store is asked', async (_, attemptId) => {
    // A store that would answer for any id: only the id rule can refuse.
    const asked: string[] = [];
    const { send, attempt } = await setup(PRACTICE_POLICY, {
      store: (memory) => ({
        get: async (id) => {
          asked.push(id);
          const record = await memory.get(attempt.id);
          return record === null ? null : { ...record, id };
        },
        recordCheck: async (id) => {
          const record = await memory.recordCheck(attempt.id);
          return record === null ? null : { ...record, id };
        },
        recordSubmit: (_, submission) => memory.recordSubmit(attempt.id, submission),
      }),
    });
    const response = await send('any/check', { ...JSON_POST, body: '{"answers":{}}' }, attemptId);
    await expectProblem(response, 'not_found', 404);
    expect(asked).toEqual([]);
  });

  it('no context (a JavaScript caller that left it out): 404 not_found', async () => {
    const { handler, attempt } = await setup();
    const request = new Request(`${BASE}/${attempt.id}/check`, { ...JSON_POST, body: '{"answers":{}}' });
    const untyped = handler as unknown as (request: Request, context?: GradingContext) => Promise<Response>;
    await expectProblem(await untyped(request), 'not_found', 404);
  });

  it('ignores the query string and media type parameters', async () => {
    const { send, attempt } = await setup();
    const response = await send(`${attempt.id}/check?x=1`, {
      method: 'POST',
      headers: { 'content-type': 'Application/JSON; charset=utf-8' },
      body: '{"answers":{}}',
    });
    await expectJson(response);
  });

  it('unknown attempt: 404 not_found', async () => {
    const { post } = await setup();
    await expectProblem(await post('check', { answers: {} }, 'nobody'), 'not_found', 404);
    await expectProblem(await post('submit', { answers: {} }, 'nobody'), 'not_found', 404);
  });

  it.each([
    ['not JSON', 'answers=1'],
    ['empty', ''],
    ['JSON null', 'null'],
    ['an array', '[]'],
    ['no answers', '{}'],
    ['answers as an array', '{"answers":[]}'],
    ['a number answer', '{"answers":{"k1":1}}'],
    ['a null answer', '{"answers":{"k1":null}}'],
    ['an empty slot id', '{"answers":{"":"x"}}'],
    ['a page that is not a string', '{"answers":{},"page":7}'],
    ['a null page', '{"answers":{},"page":null}'],
    [
      'too many answers',
      JSON.stringify({ answers: Object.fromEntries(Array.from({ length: 2001 }, (_, i) => [`k${i}`, 'x'])) }),
    ],
  ])('%s: 400 invalid_request', async (_, body) => {
    const { post } = await setup();
    await expectProblem(await post('check', body), 'invalid_request', 400);
  });

  it('a content type other than application/json: 400 invalid_request', async () => {
    const { send, attempt } = await setup();
    for (const type of ['text/plain', 'application/x-www-form-urlencoded', 'multipart/form-data']) {
      const response = await send(`${attempt.id}/check`, {
        method: 'POST',
        headers: { 'content-type': type },
        body: '{"answers":{}}',
      });
      await expectProblem(response, 'invalid_request', 400);
    }
  });

  it('invalid UTF-8: 400 invalid_request', async () => {
    const { send, attempt } = await setup();
    const body = new Uint8Array([
      ...new TextEncoder().encode('{"answers":{"k":"'),
      0xff,
      0xfe,
      0x22,
      0x7d,
      0x7d,
    ]);
    const response = await send(`${attempt.id}/check`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body,
    });
    await expectProblem(response, 'invalid_request', 400);
  });

  it('a body over 1 MiB: 413 payload_too_large, with or without a truthful Content-Length', async () => {
    const { send, attempt } = await setup();
    const big = JSON.stringify({ answers: { k1: 'x'.repeat(MAX_REQUEST_BYTES) } });
    const declared = await send(`${attempt.id}/check`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'content-length': String(big.length) },
      body: big,
    });
    await expectProblem(declared, 'payload_too_large', 413);
    // A stream without Content-Length: the handler counts bytes as they arrive and stops reading.
    let pulled = 0;
    const stream = new ReadableStream<Uint8Array>({
      pull(controller) {
        pulled++;
        controller.enqueue(new Uint8Array(MAX_REQUEST_BYTES / 4).fill(0x20));
        if (pulled > 100) controller.close();
      },
    });
    const streamed = await send(`${attempt.id}/submit`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: stream,
      duplex: 'half',
    } as RequestInit);
    await expectProblem(streamed, 'payload_too_large', 413);
    expect(pulled).toBeLessThan(10);
  });

  it('a body of exactly 1 MiB is read', async () => {
    const { post } = await setup();
    const shell = JSON.stringify({ answers: { k1: '' } });
    const body = JSON.stringify({ answers: { k1: 'x'.repeat(MAX_REQUEST_BYTES - shell.length) } });
    expect(new TextEncoder().encode(body).byteLength).toBe(MAX_REQUEST_BYTES);
    await expectJson(await post('check', body));
  });

  it('a store failure: 500 internal_error without details; onError gets the error and the request', async () => {
    const seen: [unknown, string][] = [];
    const broken: AttemptStore = {
      get: () => Promise.reject(new Error('database password is hunter2')),
      recordCheck: () => Promise.reject(new Error('nope')),
      recordSubmit: () => Promise.reject(new Error('nope')),
    };
    const { post, attempt } = await setup(PRACTICE_POLICY, {
      store: () => broken,
      onError: (error, request) => seen.push([error, request.url]),
    });
    const response = await post('check', { answers: {} });
    expect(await response.clone().text()).not.toContain('hunter2');
    await expectProblem(response, 'internal_error', 500);
    expect(seen).toHaveLength(1);
    const [error, url] = seen[0] ?? [];
    expect(error).toBeInstanceOf(Error);
    expect((error as Error).message).toBe('database password is hunter2');
    expect(url).toBe(`${BASE}/${attempt.id}/check`);
  });

  it('a throwing onError does not change the answer', async () => {
    const { post } = await setup(PRACTICE_POLICY, {
      store: () => ({
        get: () => Promise.reject(new Error('down')),
        recordCheck: () => Promise.reject(new Error('down')),
        recordSubmit: () => Promise.reject(new Error('down')),
      }),
      onError: () => {
        throw new Error('the logger is down too');
      },
    });
    await expectProblem(await post('submit', { answers: {} }), 'internal_error', 500);
  });
});

describe('the attempt comes from the host, never from the URL', () => {
  it('Given a student authorised for attempt A, When they POST A/x/B/submit, Then A is submitted and B is untouched', async () => {
    const { attempt: mine, memory, handler } = await setup(TEST_POLICY);
    const victim = await memory.create({ key: mine.key, policy: TEST_POLICY });
    const url = `${BASE}/${mine.id}/x/${victim.id}/submit`;
    const response = await handler(new Request(url, { ...JSON_POST, body: '{"answers":{}}' }), {
      attemptId: mine.id,
    });
    await expectJson(response);
    expect((await memory.get(mine.id))?.submitted).toBe(true);
    expect((await memory.get(victim.id))?.submitted).toBe(false);
  });

  it('a URL naming another attempt still grades the one in the context', async () => {
    const { attempt: mine, memory, send } = await setup({ ...PRACTICE_POLICY, maxChecks: 1 });
    const other = await memory.create({ key: mine.key, policy: { ...PRACTICE_POLICY, maxChecks: 1 } });
    await expectJson(await send(`${other.id}/check`, { ...JSON_POST, body: '{"answers":{}}' }, mine.id));
    expect((await memory.get(mine.id))?.checksUsed).toBe(1);
    expect((await memory.get(other.id))?.checksUsed).toBe(0);
  });
});

describe('store records are checked and failures fail closed', () => {
  const corrupt = (override: Record<string, unknown>) => (memory: AttemptStore) => ({
    ...memory,
    get: async (id: string) => {
      const record = await memory.get(id);
      return record === null ? null : ({ ...record, ...override } as AttemptRecord);
    },
  });

  it.each([
    ['a policy that is not a policy', { policy: { mode: 'practice', maxChecks: 'lots' } }],
    ['a deadline that does not parse', { policy: { ...PRACTICE_POLICY, deadline: 'next Friday' } }],
    ['no answer key', { key: {} }],
    ['checksUsed that is not a count', { checksUsed: Number.NaN }],
    ['a negative checksUsed', { checksUsed: -1 }],
    ['submitted that is not a boolean', { submitted: 'no' }],
    ['hintsUsed that are not counts', { hintsUsed: { k: -1 } }],
    ['the record of another attempt', { id: 'someone-else' }],
  ])('get returns %s: 500 internal_error, reported, nothing graded', async (_, override) => {
    const errors: unknown[] = [];
    const { post, memory, attempt } = await setup(
      { ...PRACTICE_POLICY, maxChecks: 1 },
      { store: corrupt(override), onError: (error) => errors.push(error) },
    );
    await expectProblem(await post('check', { answers: {} }), 'internal_error', 500);
    await expectProblem(await post('submit', { answers: {} }), 'internal_error', 500);
    expect(errors).toHaveLength(2);
    expect(await memory.get(attempt.id)).toMatchObject({ checksUsed: 0, submitted: false });
  });

  it('recordCheck returns an inconsistent count: 500, no verdicts', async () => {
    const { post } = await setup(
      { ...PRACTICE_POLICY, maxChecks: 1 },
      {
        store: (memory) => ({
          ...memory,
          recordCheck: async (id: string) => {
            const record = await memory.recordCheck(id);
            return record === null ? null : { ...record, checksUsed: Number.NaN };
          },
        }),
      },
    );
    await expectProblem(await post('check', { answers: {} }), 'internal_error', 500);
  });

  it('recordSubmit answers anything but true: the submit is refused (409)', async () => {
    const { post } = await setup(TEST_POLICY, {
      store: (memory) => ({ ...memory, recordSubmit: async () => 'yes' as unknown as boolean }),
    });
    await expectProblem(await post('submit', { answers: {} }), 'attempt_closed', 409);
  });

  it('a clock that is not a number closes an attempt with a deadline', async () => {
    const policy = { ...PRACTICE_POLICY, deadline: new Date(NOW + 3_600_000).toISOString() };
    const { post } = await setup(policy, { now: () => Number.NaN });
    await expectProblem(await post('check', { answers: {} }), 'attempt_closed', 409);
    await expectProblem(await post('submit', { answers: {} }), 'attempt_closed', 409);
  });
});

describe('check', () => {
  it('practice: 200 with the GradeResult and checksLeft null', async () => {
    const { post, key } = await setup();
    const body = await expectJson(await post('check', { answers: await answers() }));
    expect(body).toEqual({ result: engine.grade(key, await answers()), checksLeft: null });
  });

  it('grades one page when `page` is given', async () => {
    const { post, key } = await setup();
    const page = await resolveRef('page:numbers');
    const body = await expectJson(await post('check', { answers: await answers(), page }));
    expect(body.result).toEqual(engine.grade(key, await answers(), { page }));
  });

  it('unknown page: 404 not_found, and the check is not counted', async () => {
    const { post, attempt, memory } = await setup({ ...PRACTICE_POLICY, maxChecks: 1 });
    await expectProblem(await post('check', { answers: {}, page: 'knotapage0000000' }), 'not_found', 404);
    expect((await memory.get(attempt.id))?.checksUsed).toBe(0);
  });

  it.each([
    ['test', TEST_POLICY],
    ['review', { ...TEST_POLICY, mode: 'review' } as AttemptPolicy],
  ])('%s policy: 403 check_not_allowed', async (_, policy) => {
    const { post } = await setup(policy);
    await expectProblem(await post('check', { answers: await answers() }), 'check_not_allowed', 403);
  });

  it('maxChecks: counts down in checksLeft, then 403 checks_exhausted', async () => {
    const { post } = await setup({ ...PRACTICE_POLICY, maxChecks: 2 });
    expect((await expectJson(await post('check', { answers: {} }))).checksLeft).toBe(1);
    expect((await expectJson(await post('check', { answers: {} }))).checksLeft).toBe(0);
    await expectProblem(await post('check', { answers: {} }), 'checks_exhausted', 403);
  });

  it('maxChecks 0 in practice: 403 checks_exhausted at once', async () => {
    const { post } = await setup({ ...PRACTICE_POLICY, maxChecks: 0 });
    await expectProblem(await post('check', { answers: {} }), 'checks_exhausted', 403);
  });

  it('parallel checks never exceed maxChecks', async () => {
    const { post } = await setup({ ...PRACTICE_POLICY, maxChecks: 3 });
    const statuses = await Promise.all(Array.from({ length: 10 }, () => post('check', { answers: {} })));
    expect(statuses.filter((r) => r.status === 200)).toHaveLength(3);
    expect(statuses.filter((r) => r.status === 403)).toHaveLength(7);
  });

  it('after submit: 409 attempt_closed', async () => {
    const { post } = await setup();
    await expectJson(await post('submit', { answers: {} }));
    await expectProblem(await post('check', { answers: {} }), 'attempt_closed', 409);
  });

  it('past the deadline: 409 attempt_closed', async () => {
    const { post, tick } = await setup({
      ...PRACTICE_POLICY,
      deadline: new Date(NOW + 60_000).toISOString(),
    });
    await expectJson(await post('check', { answers: {} }));
    tick(60_001);
    await expectProblem(await post('check', { answers: {} }), 'attempt_closed', 409);
  });

  it('values over 500 characters count as unanswered', async () => {
    const { post, key } = await setup();
    const long = { [await resolveRef('puppy')]: 'p'.repeat(501) };
    const body = await expectJson(await post('check', { answers: long }));
    expect(body.result).toEqual(engine.grade(key, {}));
  });
});

describe('submit', () => {
  it('once: 200, then 409 attempt_closed; the submission is stored', async () => {
    const { post, attempt, memory } = await setup(TEST_POLICY);
    const sent = await answers();
    const first = await expectJson(await post('submit', { answers: sent }));
    expect(first.submittedAt).toBe(new Date(NOW).toISOString());
    await expectProblem(await post('submit', { answers: sent }), 'attempt_closed', 409);
    expect(await memory.submission(attempt.id)).toEqual({ answers: sent, response: first });
    expect((await memory.get(attempt.id))?.submitted).toBe(true);
  });

  it('parallel submits: exactly one succeeds', async () => {
    const { post } = await setup(TEST_POLICY);
    const responses = await Promise.all(Array.from({ length: 5 }, () => post('submit', { answers: {} })));
    expect(responses.map((r) => r.status).sort()).toEqual([200, 409, 409, 409, 409]);
  });

  it('review policy: 409 attempt_closed', async () => {
    const { post } = await setup({ ...TEST_POLICY, mode: 'review' });
    await expectProblem(await post('submit', { answers: {} }), 'attempt_closed', 409);
  });

  it('a submit arriving within the grace period after the deadline counts; later ones are refused', async () => {
    const policy = { ...TEST_POLICY, deadline: new Date(NOW).toISOString() };
    const late = await setup(policy);
    late.tick(DEADLINE_GRACE_MS);
    await expectJson(await late.post('submit', { answers: {} }));
    const tooLate = await setup(policy);
    tooLate.tick(DEADLINE_GRACE_MS + 1);
    await expectProblem(await tooLate.post('submit', { answers: {} }), 'attempt_closed', 409);
  });

  it.each([
    ['nothing', { result: false, solution: false, passed: false }],
    ['score', { result: true, solution: false, passed: true }],
    ['answers', { result: true, solution: true, passed: true }],
  ] as const)('reveal %s', async (reveal, shown) => {
    const { post, key } = await setup({ ...TEST_POLICY, reveal, passMark: 0.5 });
    const sent = await answers();
    const body = await expectJson(await post('submit', { answers: sent }));
    const result = engine.grade(key, sent);
    expect(body.result).toEqual(shown.result ? result : null);
    expect(body.solution).toEqual(shown.solution ? engine.solution(key) : null);
    expect(body.passed).toBe(shown.passed ? result.score / result.max >= 0.5 : null);
  });

  it.each([
    [0.25, true],
    [0.26, false],
  ])('passMark %d with 1 of 4 points: passed %s', async (passMark, passed) => {
    const { post } = await setup({ ...TEST_POLICY, passMark });
    const sent = { [await resolveRef('puppy')]: 'puppy' };
    const body = await expectJson(await post('submit', { answers: sent }));
    expect(body.result).toMatchObject({ score: 1, max: 4 });
    expect(body.passed).toBe(passed);
  });
});

/** The handler's response to a checker call, as data: the response body or the problem code. */
async function viaHandler(post: (a: string, b: unknown) => Promise<Response>, action: string, body: unknown) {
  const response = await post(action, body);
  const data = (await response.json()) as Record<string, unknown>;
  return response.ok ? { ok: data } : { problem: data.code };
}

async function viaChecker(call: () => Promise<unknown>) {
  try {
    return { ok: JSON.parse(JSON.stringify(await call())) as Record<string, unknown> };
  } catch (error) {
    if (error instanceof CheckerError) return { problem: error.problem.code };
    throw error;
  }
}

const POLICIES: Readonly<Record<string, AttemptPolicy>> = {
  practice: PRACTICE_POLICY,
  'practice, 2 checks': { ...PRACTICE_POLICY, maxChecks: 2 },
  test: TEST_POLICY,
  'test, reveal nothing': { ...TEST_POLICY, reveal: 'nothing' },
  'test, pass mark': { ...TEST_POLICY, reveal: 'answers', passMark: 0.75 },
  'test, a teacher gives points': {
    ...TEST_POLICY,
    reveal: 'answers',
    passMark: 0.75,
    teacherPoints: true,
  },
  review: { ...TEST_POLICY, mode: 'review' },
};

describe('the same answers as localChecker, for every fixture, policy and grading case', () => {
  const valid = fixtures.filter((f) => f.valid);

  it.each(valid.map((f) => [f.id, f] as const))('%s', async (_, fixture) => {
    const key = await keyOf(fixture);
    for (const [name, policy] of Object.entries(POLICIES)) {
      const attempts = createMemoryAttemptStore();
      const attempt = await attempts.create({ key, policy });
      const handler = createGradingHandler({ engine, attempts, now: () => NOW });
      const post = (action: string, body: unknown) =>
        handler(
          new Request(`${BASE}/${attempt.id}/${action}`, { ...JSON_POST, body: JSON.stringify(body) }),
          {
            attemptId: attempt.id,
          },
        );
      const local: Checker = localChecker(engine, key, policy);
      const cases = await Promise.all(fixture.grading.map(resolveCase));
      for (const c of cases.filter((x) => x.wellFormed)) {
        // Requests never carry hints used, which the grading side records (see 'help' below), nor a teacher's points.
        const { hintsUsed: _, external: __, ...scope } = c.options;
        const request = { answers: c.answers, ...scope };
        expect(await viaHandler(post, 'check', request), `${name}: check ${c.name}`).toEqual(
          await viaChecker(() => local.check(request)),
        );
      }
      const last = cases.find((x) => x.wellFormed)?.answers ?? {};
      const fromHandler = await viaHandler(post, 'submit', { answers: last });
      const fromLocal = await viaChecker(() => local.submit({ answers: last }));
      const stamp = (r: { ok?: Record<string, unknown> }) => (r.ok ? { ...r.ok, submittedAt: 'stamp' } : r);
      expect(stamp(fromHandler), `${name}: submit`).toEqual(stamp(fromLocal));
      expect(await viaHandler(post, 'submit', { answers: last }), `${name}: second submit`).toEqual(
        await viaChecker(() => local.submit({ answers: last })),
      );
    }
  });
});

describe('points a teacher gives', () => {
  const policy: AttemptPolicy = { ...TEST_POLICY, teacherPoints: true };

  it('Given a student who sends points of their own, Then they count for nothing', async () => {
    const key = await keyOf(getFixture('long-answer/long-answer-rubric'));
    const essay = await resolveRef('spoons');
    const external = { [essay]: { points: 3, by: 'teacher' } };
    for (const reveal of [policy, TEST_POLICY]) {
      const memory = createMemoryAttemptStore();
      const handler = createGradingHandler({ engine, attempts: memory, now: () => NOW });
      const attempt = await memory.create({ key, policy: reveal });
      const response = await expectJson(
        await handler(
          new Request(`${BASE}/${attempt.id}/submit`, {
            ...JSON_POST,
            body: JSON.stringify({ answers: { [essay]: 'The wooden one.' }, external }),
          }),
          { attemptId: attempt.id },
        ),
      );
      const { score, max, openPoints } = response.result as GradeResult;
      expect([score, max, openPoints?.waiting]).toEqual([0, 1, reveal.teacherPoints ? 3 : undefined]);
      expect(await memory.submission(attempt.id)).not.toHaveProperty('external');
    }
  });
});

describe('answers for a teacher (the built-in long answer, a drawing)', () => {
  const fixture = getFixture('long-answer/long-answer-mixed-polish');

  /** Hands answers in to an attempt with this key: the result and what is stored. */
  async function submit(key: AnswerKey, answers: Record<string, string>) {
    const memory = createMemoryAttemptStore();
    const handler = createGradingHandler({ engine, attempts: memory, now: () => NOW });
    const attempt = await memory.create({ key, policy: TEST_POLICY });
    const request = new Request(`${BASE}/${attempt.id}/submit`, {
      ...JSON_POST,
      body: JSON.stringify({ answers }),
    });
    const response = await expectJson(await handler(request, { attemptId: attempt.id }));
    return {
      result: response.result as GradeResult,
      stored: (await memory.submission(attempt.id))?.answers,
    };
  }

  it('stores open answers up to 2000 code points with the submission, grades only the rest, drops longer ones', async () => {
    const key = await keyOf(fixture);
    const capital = await resolveRef('rzeka');
    const city = await resolveRef('dlaczego');
    // 2000 code points in 4000 UTF-16 units: the limit counts code points.
    const essay = '🌳'.repeat(2000);
    const kept = await submit(key, { [capital]: 'Wisła', [city]: essay });
    expect([kept.result.score, kept.result.max, kept.result.slots]).toEqual([1, 1, { [capital]: 'correct' }]);
    expect(kept.stored).toEqual({ [capital]: 'Wisła', [city]: essay });
    const dropped = await submit(key, { [capital]: 'W'.repeat(501), [city]: `${essay}!` });
    expect([dropped.result.score, dropped.result.counts.empty]).toEqual([0, 1]);
    expect(dropped.stored).toEqual({});
  });

  it('stores a formatted answer up to 20,000 code points, whatever stands in it', async () => {
    const written = await keyOf(fixture);
    const essay = await resolveRef('dlaczego');
    const slot = written.slots[essay] as KeySlot;
    const key = { ...written, slots: { ...written.slots, [essay]: { ...slot, kind: 'writing' } } };
    const stored = async (value: string) => (await submit(key, { [essay]: value })).stored?.[essay];
    for (const value of [WRITINGS.proof, '**a <u>b', '🌳'.repeat(20_000)])
      expect(await stored(value)).toBe(value);
    expect(await stored('ą'.repeat(20_001))).toBeUndefined();
    // Its drawings have a limit of their own, and what no player of today can read is a student's text all the same.
    const drawing = (length: number): string => {
      const text = (n: number) => `{"format":"drawing/9","items":["${'x'.repeat(n)}"]}`;
      return text(length - text(0).length);
    };
    const text = 'ą'.repeat(19_996);
    const full = `a\n${drawing(60_000)}\n${text}\n${drawing(40_000)}`;
    expect(await stored(full)).toBe(full);
    expect(await stored(`a\n${drawing(60_000)}\n${text}\n${drawing(40_001)}`)).toBeUndefined();
    expect(await stored(`ab\n${drawing(60_000)}\n${text}\n${drawing(40_000)}`)).toBeUndefined();
  });

  it('stores a drawing up to 100,000 code points, and nothing a client sends in its place', async () => {
    const written = await keyOf(fixture);
    const board = await resolveRef('dlaczego');
    const slot = written.slots[board] as KeySlot;
    const key = { ...written, slots: { ...written.slots, [board]: { ...slot, kind: 'drawing' } } };
    const stored = async (value: string) => (await submit(key, { [board]: value })).stored?.[board];
    /** A drawing of texts, `length` code points long. */
    const drawing = (length: number) => {
      const item = (text: string) => ({ type: 'text' as const, at: [0, 0] as const, text });
      const bare = writeDrawing([item('ą'), ...Array.from({ length: 51 }, () => item('ą'.repeat(1900)))]);
      return bare.replace('"ą"', `"${'ą'.repeat(length - bare.length + 1)}"`);
    };
    for (const one of [DRAWINGS.garden, DRAWINGS.lines]) expect(await stored(one)).toBe(one);
    const full = drawing(MAX_DRAWING_LENGTH);
    expect((await stored(full))?.length).toBe(MAX_DRAWING_LENGTH);
    expect(await stored(drawing(MAX_DRAWING_LENGTH + 1))).toBeUndefined();
    for (const [name, value] of BROKEN) expect(await stored(value), name).toBe(value === '' ? '' : undefined);
    // An exercise with four boards drawn full is one request.
    const boards = Object.fromEntries(['b1', 'b2', 'b3', 'b4'].map((id) => [id, full]));
    const four = Object.fromEntries(Object.keys(boards).map((id) => [id, { ...slot, kind: 'drawing' }]));
    expect((await submit({ ...key, slots: { ...key.slots, ...four } }, boards)).stored).toEqual(boards);
  });
});

describe('the scratchpads of the tasks', () => {
  const submission = async (body: unknown) => {
    const { post, attempt, memory } = await setup(TEST_POLICY);
    const response = await post('submit', body);
    return { response, stored: await memory.submission(attempt.id) };
  };

  it('are stored with the submission, by the place of their task, and change nothing in the result', async () => {
    const sent = await answers();
    const scratchpads = { 0: DRAWINGS.garden, 12: DRAWINGS.lines };
    const plain = await submission({ answers: sent });
    const { response, stored } = await submission({ answers: sent, scratchpads });
    expect(await expectJson(response)).toEqual(await expectJson(plain.response));
    expect(stored).toEqual({ answers: sent, scratchpads, response: plain.stored?.response });
    // An attempt without any is stored as before.
    expect(Object.keys(plain.stored ?? {})).toEqual(['answers', 'response']);
  });

  it('are drawings only, each by the place of a task', async () => {
    const broken = Object.fromEntries(BROKEN.map(([, value], index) => [index + 1, value]));
    const places = Object.fromEntries(
      ['', '-1', '01', '1.5', '10000', 'q', '__proto__'].map((place) => [place, DRAWINGS.garden]),
    );
    const { stored } = await submission({
      answers: {},
      scratchpads: { ...broken, 0: DRAWINGS.forces },
    });
    expect(stored?.scratchpads).toEqual({ 0: DRAWINGS.forces });
    const { '': _, ...named } = places;
    const other = await submission({ answers: {}, scratchpads: { ...named, 9999: DRAWINGS.forces } });
    expect(other.stored?.scratchpads).toEqual({ 9999: DRAWINGS.forces });
    const none = await submission({ answers: {}, scratchpads: { 0: '', 1: 'no drawing' } });
    expect(Object.keys(none.stored ?? {})).toEqual(['answers', 'response']);
  });

  it.each([
    ['null', null],
    ['a list', [DRAWINGS.garden]],
    ['a string', DRAWINGS.garden],
    ['a sheet that is no string', { 0: JSON.parse(DRAWINGS.garden) }],
    ['a sheet of no task', { '': DRAWINGS.garden }],
  ])('of another shape are refused: %s', async (_, scratchpads) => {
    const { post, attempt, memory } = await setup(TEST_POLICY);
    await expectProblem(await post('submit', { answers: {}, scratchpads }), 'invalid_request', 400);
    expect((await memory.get(attempt.id))?.submitted).toBe(false);
  });
});

describe('help: checks of one interaction, hints, feedback and explanations', () => {
  const helpFixture = getFixture('gap/gap-help-polish');
  const refs = async () => ({
    capital: await resolveRef('capital'),
    prague: await resolveRef('prague'),
    river: await resolveRef('river'),
    p1: await resolveRef('page:p1'),
  });
  const helped = (policy: AttemptPolicy = PRACTICE_POLICY, options: Setup = {}) =>
    setup(policy, { fixture: helpFixture, ...options });

  it('a check of one interaction grades it alone and brings its feedback and explanation, not the page help', async () => {
    const { post } = await helped();
    const { capital, prague } = await refs();
    const body = await expectJson(
      await post('check', { answers: { [capital]: 'Kraków', [prague]: 'Praga' }, element: prague }),
    );
    expect((body.result as GradeResult).groups.map((g) => [g.id, g.verdict])).toEqual([[prague, 'correct']]);
    expect(body.feedback).toBeUndefined();
    expect(body.explanations).toEqual({
      [prague]: 'Miasto nad Wełtawą, po czesku pisane przez <strong>h</strong>.',
    });
    const wrong = await expectJson(
      await post('check', { answers: { [capital]: 'Kraków' }, element: capital }),
    );
    expect(wrong.feedback).toEqual({ [capital]: { variant: 'incorrect', html: 'To nie ta stolica.' } });
  });

  it('a whole check brings the page feedback for the page result, partial included', async () => {
    const { post } = await helped();
    const { capital, prague, p1 } = await refs();
    const body = await expectJson(
      await post('check', { answers: { [capital]: 'Warszawa', [prague]: 'Brno' } }),
    );
    expect(body.feedback).toEqual({
      [capital]: { variant: 'correct', html: 'Brawo!' },
      [p1]: { variant: 'partial', html: '<p>Jedna odpowiedź jest dobra.</p>' },
    });
  });

  it('element and page together: 400; an unknown or ungraded element: 404; checkScope exercise: 403', async () => {
    const { post, memory, attempt } = await helped();
    const { capital, p1 } = await refs();
    await expectProblem(
      await post('check', { answers: {}, element: capital, page: p1 }),
      'invalid_request',
      400,
    );
    await expectProblem(await post('check', { answers: {}, element: 7 }), 'invalid_request', 400);
    await expectProblem(await post('check', { answers: {}, element: 'kunknownelement1' }), 'not_found', 404);
    await expectProblem(await post('check', { answers: {}, element: p1 }), 'not_found', 404);
    expect((await memory.get(attempt.id))?.checksUsed).toBe(0);
    const scoped = await helped({ ...PRACTICE_POLICY, checkScope: 'exercise' });
    await expectProblem(
      await scoped.post('check', { answers: {}, element: capital }),
      'check_not_allowed',
      403,
    );
  });

  it("a check of a Check element's questions (elements) grades them as one check, without the page help", async () => {
    const { post, memory, attempt } = await helped();
    const { capital, prague, river } = await refs();
    const body = await expectJson(
      await post('check', {
        answers: { [capital]: 'Kraków', [prague]: 'Praga' },
        elements: [capital, prague],
      }),
    );
    expect((body.result as GradeResult).groups.map((g) => [g.id, g.verdict])).toEqual([
      [capital, 'incorrect'],
      [prague, 'correct'],
    ]);
    expect(body.feedback).toEqual({ [capital]: { variant: 'incorrect', html: 'To nie ta stolica.' } });
    expect((await memory.get(attempt.id))?.checksUsed).toBe(1);
    expect(river).toBeDefined();
  });

  it('elements with a page or an element: 400; not a list of graded elements: 400 or 404; checkScope exercise: 403', async () => {
    const { post, memory, attempt } = await helped();
    const { capital, prague, p1 } = await refs();
    for (const extra of [{ element: prague }, { page: p1 }]) {
      await expectProblem(
        await post('check', { answers: {}, elements: [capital], ...extra }),
        'invalid_request',
        400,
      );
    }
    for (const elements of [[], 'capital', [7], Array.from({ length: 1001 }, () => capital)]) {
      await expectProblem(await post('check', { answers: {}, elements }), 'invalid_request', 400);
    }
    await expectProblem(await post('check', { answers: {}, elements: [capital, p1] }), 'not_found', 404);
    expect((await memory.get(attempt.id))?.checksUsed).toBe(0);
    const scoped = await helped({ ...PRACTICE_POLICY, checkScope: 'exercise' });
    await expectProblem(
      await scoped.post('check', { answers: {}, elements: [capital] }),
      'check_not_allowed',
      403,
    );
  });

  it('hints come one at a time, in order, then 403 hints_exhausted; their costs come off later grades', async () => {
    const { post, memory, attempt } = await helped();
    const { capital, prague, river, p1 } = await refs();
    expect(await expectJson(await post('hint', { element: capital }))).toEqual({
      html: 'Leży nad Wisłą.',
      index: 0,
      left: 1,
      cost: 0,
    });
    expect(await expectJson(await post('hint', { element: capital }))).toMatchObject({
      index: 1,
      left: 0,
      cost: 0.5,
    });
    await expectProblem(await post('hint', { element: capital }), 'hints_exhausted', 403);
    await expectProblem(await post('hint', { element: prague }), 'not_found', 404);
    expect(await expectJson(await post('hint', { element: p1 }))).toMatchObject({ index: 0, cost: 0.1 });
    expect((await memory.get(attempt.id))?.hintsUsed).toEqual({ [capital]: 2, [p1]: 1 });
    const right = { [capital]: 'Warszawa', [prague]: 'Praga', [river]: 'Wisła' };
    const checked = await expectJson(await post('check', { answers: right }));
    expect((checked.result as GradeResult).score).toBe(2.3);
    const submitted = await expectJson(await post('submit', { answers: right }));
    expect((submitted.result as GradeResult).score).toBe(2.3);
    await expectProblem(await post('hint', { element: p1 }), 'attempt_closed', 409);
  });

  it('parallel hint requests get a hint each, never the same one', async () => {
    const { post } = await helped();
    const { capital } = await refs();
    const responses = await Promise.all([1, 2, 3].map(() => post('hint', { element: capital })));
    const served = responses.filter((r) => r.status === 200);
    const indexes = await Promise.all(served.map(async (r) => ((await r.json()) as { index: number }).index));
    expect(indexes.sort()).toEqual([0, 1]);
    expect(responses.filter((r) => r.status === 403)).toHaveLength(1);
  });

  it('no hints: in tests, under hints: false, or from a store without recordHint (403 hints_not_allowed)', async () => {
    const { capital } = await refs();
    const withoutRecordHint = (memory: AttemptStore): AttemptStore => ({
      get: (id) => memory.get(id),
      recordCheck: (id) => memory.recordCheck(id),
      recordSubmit: (id, submission) => memory.recordSubmit(id, submission),
    });
    for (const [policy, options] of [
      [TEST_POLICY, {}],
      [{ ...PRACTICE_POLICY, hints: false }, {}],
      [PRACTICE_POLICY, { store: withoutRecordHint }],
    ] as const) {
      const { post } = await helped(policy, options);
      await expectProblem(await post('hint', { element: capital }), 'hints_not_allowed', 403);
    }
    const { post } = await helped();
    await expectProblem(await post('hint', {}), 'invalid_request', 400);
    await expectProblem(await post('hint', { element: ['x'] }), 'invalid_request', 400);
  });

  it('feedback and explanations as the policy says: none after checks with "never", at the hand-in only with the answers', async () => {
    const { capital } = await refs();
    const answers = { [capital]: 'Warszawa' };
    const quiet = await helped({ ...PRACTICE_POLICY, feedback: 'never', explanations: 'submit' });
    const checked = await expectJson(await quiet.post('check', { answers }));
    expect([checked.feedback, checked.explanations]).toEqual([undefined, undefined]);
    const handedIn = await expectJson(await quiet.post('submit', { answers }));
    expect(handedIn.feedback).toBeUndefined();
    expect(Object.keys(handedIn.explanations as object)).toHaveLength(2);
    const test = await helped({ ...TEST_POLICY, reveal: 'score' });
    const scored = await expectJson(await test.post('submit', { answers }));
    expect([scored.feedback, scored.explanations]).toEqual([undefined, undefined]);
    const revealing = await helped({ ...TEST_POLICY, reveal: 'answers' });
    const revealed = await expectJson(await revealing.post('submit', { answers }));
    expect((revealed.feedback as Record<string, unknown>)[capital]).toEqual({
      variant: 'correct',
      html: 'Brawo!',
    });
  });
});

describe('rubrics of open answers', () => {
  const answered = async (policy: AttemptPolicy = PRACTICE_POLICY) => {
    const ids = {
      name: await resolveRef('name'),
      spoons: await resolveRef('spoons'),
      home: await resolveRef('home'),
    };
    return { ...ids, ...(await setup(policy, { fixture: getFixture('long-answer/long-answer-rubric') })) };
  };
  const rubric = {
    modelAnswer: expect.stringMatching(/^I would take the wooden one\.\nHeat travels/),
    criteria: [
      { id: expect.any(String), html: 'Picks the one made of wood' },
      { id: expect.any(String), html: 'Says that metal carries heat <strong>faster</strong>' },
    ],
  };

  it('a check of the page brings them beside the grades, without points and the note for the grader', async () => {
    const { post, name, spoons } = await answered();
    const body = await expectJson(await post('check', { answers: { [name]: 'conductor' } }));
    expect((body.result as GradeResult).score).toBe(1);
    expect(body.rubrics).toEqual({ [spoons]: rubric });
  });

  it('a check of an open question alone grades nothing, brings its rubric and counts', async () => {
    const { post, memory, attempt, spoons, home } = await answered({ ...PRACTICE_POLICY, maxChecks: 1 });
    await expectProblem(await post('check', { answers: {}, element: home }), 'not_found', 404);
    const body = await expectJson(await post('check', { answers: {}, element: spoons }));
    expect((body.result as GradeResult).max).toBe(0);
    expect([body.rubrics, body.checksLeft]).toEqual([{ [spoons]: rubric }, 0]);
    expect((await memory.get(attempt.id))?.checksUsed).toBe(1);
    await expectProblem(await post('check', { answers: {}, element: spoons }), 'checks_exhausted', 403);
  });

  it('come at the hand-in of a test with the answers, or by themselves when its policy says so', async () => {
    for (const [policy, shown] of [
      [TEST_POLICY, false],
      [{ ...TEST_POLICY, reveal: 'answers' }, true],
      [{ ...TEST_POLICY, rubrics: 'submit' }, true],
      [{ ...TEST_POLICY, reveal: 'nothing', rubrics: 'submit' }, false],
      [{ ...PRACTICE_POLICY, rubrics: 'never' }, false],
    ] as const) {
      const { post, spoons } = await answered(policy);
      const body = await expectJson(await post('submit', { answers: {} }));
      expect(body.rubrics, JSON.stringify(policy)).toEqual(shown ? { [spoons]: rubric } : undefined);
    }
    const quiet = await answered({ ...PRACTICE_POLICY, rubrics: 'submit' });
    await expectProblem(await quiet.post('check', { answers: {}, element: quiet.spoons }), 'not_found', 404);
  });
});

describe('advice by score', () => {
  const advised = (policy: AttemptPolicy = PRACTICE_POLICY) =>
    setup(policy, { fixture: getFixture('gap/gap-score-bands-polish') });
  const refs = async () => ({
    warsaw: await resolveRef('warsaw'),
    prague: await resolveRef('prague'),
    vistula: await resolveRef('vistula'),
    p1: await resolveRef('page:p1'),
  });
  /** Three of five: 60%, in the band from 50 to 84, and two of three on the first page. */
  const three = async () => {
    const { warsaw, prague, vistula } = await refs();
    return { [warsaw]: 'Warszawa', [prague]: 'Praga', [vistula]: 'Wisła' };
  };
  const MIDDLE = expect.stringMatching(/^<p>Nieźle, większość już umiesz/);
  const PAGE = '<p>Stolice sąsiadów już znasz. Czas na rzeki.</p>';

  it('a hand-in brings the one text for the score of the document and of the page, in a test too', async () => {
    const { p1 } = await refs();
    for (const policy of [PRACTICE_POLICY, TEST_POLICY]) {
      const { post, memory, attempt } = await advised(policy);
      const body = await expectJson(await post('submit', { answers: await three() }));
      expect(body.advice, policy.mode).toEqual({ document: MIDDLE, pages: { [p1]: PAGE } });
      expect((await memory.submission(attempt.id))?.response, policy.mode).toEqual(body);
    }
    const silent = await advised({ ...TEST_POLICY, reveal: 'nothing' });
    expect(await expectJson(await silent.post('submit', { answers: await three() }))).not.toHaveProperty(
      'advice',
    );
  });

  it('a check that completes the others brings the document’s, by all the answers sent, counted once', async () => {
    const { post, memory, attempt } = await advised();
    const { vistula } = await refs();
    const some = { answers: await three(), element: vistula };
    expect(await expectJson(await post('check', some))).not.toHaveProperty('advice');
    expect(await expectJson(await post('check', { ...some, complete: false }))).not.toHaveProperty('advice');
    const body = await expectJson(await post('check', { ...some, complete: true }));
    expect((body.result as GradeResult).groups.map((g) => g.id)).toEqual([vistula]);
    expect(body.advice).toEqual({ document: MIDDLE });
    expect((await memory.get(attempt.id))?.checksUsed).toBe(3);
  });

  it('complete is true or false: 400 for anything else', async () => {
    const { post } = await advised();
    for (const complete of ['true', 1, null, {}])
      await expectProblem(await post('check', { answers: {}, complete }), 'invalid_request', 400);
  });

  it('counts the hints this attempt used', async () => {
    const { post } = await advised();
    const { warsaw, prague, vistula } = await refs();
    const request = {
      answers: { [warsaw]: 'Warszawa', [prague]: 'Praga', [vistula]: 'Wisła' },
      element: vistula,
      complete: true,
    };
    await post('hint', { element: vistula });
    expect((await expectJson(await post('check', request))).advice).toEqual({ document: MIDDLE });
    // 1.5 of 5 points is 30%, where two of five would be 40%.
    const { [prague]: _, ...fewer } = request.answers;
    expect((await expectJson(await post('check', { ...request, answers: fewer }))).advice).toEqual({
      document: '<p>Powtórz lekcje 1-3 i spróbuj jeszcze raz.</p>',
    });
  });
});
