/**
 * Contract: the player's real httpChecker talking to the grading handler (its fetch calls the handler directly), over
 * every valid fixture: practice checks for each grading case, the test refusal, submit, double submit, and no
 * answer-key data in any response body.
 */
import {
  type AnswerKey,
  type Answers,
  type AttemptPolicy,
  CheckerError,
  PRACTICE_POLICY,
  TEST_POLICY,
} from '@astrolabe/core';
import { httpChecker } from '@astrolabe/player';
import { describe, expect, it } from 'vitest';
import {
  compileFixture,
  conformanceEngine,
  type Fixture,
  fixtures,
  resolveCase,
} from '../../components/src/testing/fixtures.js';
import { createGradingHandler } from './handler.js';
import { createMemoryAttemptStore } from './store.js';
import { findLeaks, keySecrets } from './testing/leaks.js';

const engine = conformanceEngine();

interface Exchange {
  readonly path: string;
  readonly answers: Answers;
  readonly status: number;
  readonly body: string;
}

async function keyOf(fixture: Fixture): Promise<AnswerKey> {
  const compiled = await compileFixture(fixture);
  if (!compiled.ok) throw new Error(`${fixture.id} does not compile`);
  return compiled.key;
}

/** An attempt behind the handler and an httpChecker whose fetch records every exchange. */
async function connect(key: AnswerKey, policy: AttemptPolicy) {
  const attempts = createMemoryAttemptStore();
  const attempt = await attempts.create({ key, policy });
  const handler = createGradingHandler({ engine, attempts });
  const exchanges: Exchange[] = [];
  const checker = httpChecker({
    endpoint: `https://school.test/api/attempts/${attempt.id}/`,
    async fetch(input, init) {
      // The host resolves the endpoint to its attempt (after authorising the student) and passes it on.
      const response = await handler(new Request(input, init), { attemptId: attempt.id });
      const sent = JSON.parse(String(init.body)) as { answers: Answers };
      const body = await response.clone().text();
      exchanges.push({ path: new URL(input).pathname, answers: sent.answers, status: response.status, body });
      return response;
    },
  });
  return { checker, exchanges };
}

async function refusal(promise: Promise<unknown>): Promise<{ code: string; status: number }> {
  try {
    await promise;
  } catch (error) {
    if (error instanceof CheckerError) return { code: error.problem.code, status: error.problem.status };
    throw error;
  }
  throw new Error('expected a refusal');
}

function expectNoKeyData(exchanges: readonly Exchange[], key: AnswerKey, policy: AttemptPolicy): void {
  const secrets = keySecrets(key);
  for (const exchange of exchanges) {
    const solution =
      exchange.status === 200 && exchange.path.endsWith('/submit') && policy.reveal === 'answers';
    const at = `${policy.mode} ${exchange.path} ${exchange.status}`;
    expect(findLeaks(exchange.body, secrets, { answers: exchange.answers, solution }), at).toEqual([]);
    if (!solution) {
      expect(exchange.body, at).not.toContain('"accept"');
      expect(exchange.body, at).not.toContain('{"correct":true}');
    }
  }
}

it('the leak scan finds key data: key slots, solutions, accepted answers and unselected correct options', async () => {
  const key = await keyOf(fixtures.find((f) => f.id === 'gap/gap-pages-two') as Fixture);
  const secrets = keySecrets(key);
  const [gap, choice] = Object.keys(key.slots);
  const solution = JSON.stringify({
    result: null,
    solution: engine.solution(key),
    passed: null,
    submittedAt: '',
  });
  expect(findLeaks(JSON.stringify({ slots: key.slots }), secrets).length).toBeGreaterThan(0);
  expect(findLeaks(solution, secrets).length).toBeGreaterThan(0);
  expect(findLeaks(solution, secrets, { solution: true })).toEqual([]);
  expect(findLeaks(JSON.stringify({ echo: 'Puppy' }), secrets)).toEqual(['echo: accepted answer "Puppy"']);
  const picked = (key.slots[choice as string]!.key as { correct: string }).correct;
  expect(findLeaks(JSON.stringify({ hint: picked }), secrets)).toHaveLength(1);
  expect(
    findLeaks(JSON.stringify({ hint: picked }), secrets, { answers: { [choice as string]: picked } }),
  ).toEqual([]);
  expect(
    findLeaks(JSON.stringify({ result: engine.grade(key, { [gap as string]: 'puppy' }) }), secrets),
  ).toEqual([]);
});

it('treats fixed public answer values (true/false statements) as public, and still finds their solutions', async () => {
  const key = await keyOf(fixtures.find((f) => f.id === 'true-false/true-false-basic') as Fixture);
  const secrets = keySecrets(key);
  expect(secrets.correctOptions).toEqual([]);
  const solution = JSON.stringify({
    result: null,
    solution: engine.solution(key),
    passed: null,
    submittedAt: '',
  });
  expect(findLeaks(solution, secrets)).toContain('solution: outside a revealing submit');
  expect(findLeaks(solution, secrets, { solution: true })).toEqual([]);
  const graded = engine.grade(key, Object.fromEntries(Object.keys(key.slots).map((id) => [id, 'true'])));
  expect(findLeaks(JSON.stringify({ result: graded, solution: null }), secrets)).toEqual([]);
});

describe.each(fixtures.filter((f) => f.valid).map((f) => [f.id, f] as const))('%s', (_, fixture) => {
  it('practice: every grading case checks to its expected score and verdicts, then submit reveals', async () => {
    const key = await keyOf(fixture);
    const { checker, exchanges } = await connect(key, PRACTICE_POLICY);
    const cases = (await Promise.all(fixture.grading.map(resolveCase))).filter((c) => c.wellFormed);
    // Only components of `graded: false` types: no points, so no grading cases are needed.
    if (key.groups.length > 0) expect(cases.length).toBeGreaterThan(0);
    for (const c of cases) {
      const page = c.options.page;
      if (page !== undefined && !key.pages.includes(page)) {
        // The engine grades nothing for an unknown page; the protocol refuses the request instead.
        const refused = await refusal(checker.check({ answers: c.answers, page }));
        expect(refused, c.name).toEqual({ code: 'not_found', status: 404 });
        continue;
      }
      const response = await checker.check({ answers: c.answers, ...c.options });
      expect(response.checksLeft, c.name).toBeNull();
      const { score, max, correct } = response.result;
      expect({ score, max, correct }, c.name).toEqual({
        score: c.expect.score,
        max: c.expect.max,
        correct: c.expect.correct,
      });
      for (const [group, verdict] of Object.entries(c.verdicts)) {
        expect(response.result.groups.find((g) => g.id === group)?.verdict, `${c.name}: ${group}`).toBe(
          verdict,
        );
      }
    }
    const submitted = await checker.submit({ answers: cases[0]?.answers ?? {} });
    expect(submitted.solution).toEqual(engine.solution(key));
    expectNoKeyData(exchanges, key, PRACTICE_POLICY);
  });

  it('test: check is refused, submit grades once, a second submit is refused', async () => {
    const key = await keyOf(fixture);
    const { checker, exchanges } = await connect(key, { ...TEST_POLICY, passMark: 0.5 });
    const all = (await Promise.all(fixture.grading.map(resolveCase))).find(
      (c) => c.wellFormed && c.expect.correct,
    );
    const answers = all?.answers ?? {};
    expect(await refusal(checker.check({ answers }))).toEqual({ code: 'check_not_allowed', status: 403 });
    const response = await checker.submit({ answers });
    expect(response.result).toEqual(engine.grade(key, answers));
    expect(response.solution).toBeNull();
    expect(response.passed).toBe(true);
    expect(Date.parse(response.submittedAt)).not.toBeNaN();
    expect(await refusal(checker.submit({ answers }))).toEqual({ code: 'attempt_closed', status: 409 });
    expectNoKeyData(exchanges, key, TEST_POLICY);
  });
});
