/**
 * Contract: the player's real httpChecker talking to the grading handler (its fetch calls the handler directly), over
 * every valid fixture: practice checks for each grading case (hints asked for first when a case uses some), each
 * answered as the engine's localChecker answers it, the test refusals, submit, double submit, a teacher's points, and
 * no answer-key data in any response body.
 */
import {
  type AnswerKey,
  type Answers,
  type AttemptPolicy,
  type Checker,
  CheckerError,
  type CheckRequest,
  type GradeResult,
  type KeyRubric,
  PRACTICE_POLICY,
  TEST_POLICY,
} from '@astl/core';
import { gradeSubmission, helpShown, type LocalChecker, localChecker } from '@astl/engine';
import { httpChecker } from '@astl/player';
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

/** An attempt behind the handler and an httpChecker whose fetch records every exchange (into `exchanges`). */
async function connect(key: AnswerKey, policy: AttemptPolicy, exchanges: Exchange[] = []) {
  const attempts = createMemoryAttemptStore();
  const attempt = await attempts.create({ key, policy });
  const handler = createGradingHandler({ engine, attempts });
  const checker = httpChecker({
    endpoint: `https://school.test/api/attempts/${attempt.id}/`,
    async fetch(input, init) {
      // The host resolves the endpoint to its attempt (after authorising the student) and passes it on.
      const response = await handler(new Request(input, init), { attemptId: attempt.id });
      const sent = JSON.parse(String(init.body)) as { answers?: Answers };
      const body = await response.clone().text();
      const answers = sent.answers ?? {};
      exchanges.push({ path: new URL(input).pathname, answers, status: response.status, body });
      return response;
    },
  });
  return { checker, exchanges };
}

/** A checker's answer, or its refusal's code, so two checkers can be compared request by request. */
const settle = (promise: Promise<unknown>) =>
  promise.then(
    (value) => ({ value }),
    (error: unknown) => ({ refused: error instanceof CheckerError ? error.problem.code : String(error) }),
  );

const hint = (checker: Checker, element: string) =>
  checker.hint?.({ element }) ?? Promise.reject(new Error('a checker without hint'));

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
    const ok = exchange.status === 200;
    const submit = exchange.path.endsWith('/submit');
    const solution = ok && submit && policy.reveal === 'answers';
    const help = {
      ...(ok ? helpShown(policy, submit ? 'submit' : 'check') : {}),
      hint: ok && exchange.path.endsWith('/hint'),
    };
    const at = `${policy.mode} ${exchange.path} ${exchange.status}`;
    expect(findLeaks(exchange.body, secrets, { answers: exchange.answers, solution, help }), at).toEqual([]);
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

it('the leak scan finds a rubric outside what the policy shows, and what only a grader sees anywhere', async () => {
  const key = await keyOf(fixtures.find((f) => f.id === 'long-answer/long-answer-rubric') as Fixture);
  const secrets = keySecrets(key);
  const [id, rubric] = Object.entries(key.rubrics ?? {})[0] as [string, KeyRubric];
  const { points: _, graderNote: note, ...shown } = rubric;
  const criteria = shown.criteria.map(({ id, html }) => ({ id, html }));
  const response = JSON.stringify({ rubrics: { [id]: { modelAnswer: shown.modelAnswer, criteria } } });
  expect(findLeaks(response, secrets, { help: { rubrics: true } })).toEqual([]);
  expect(findLeaks(response, secrets)).toEqual([
    'rubrics: outside what the policy shows',
    `rubrics.${id}.modelAnswer: text of a rubric`,
    `rubrics.${id}.criteria[0].html: text of a rubric`,
    `rubrics.${id}.criteria[1].html: text of a rubric`,
  ]);
  const whole = findLeaks(JSON.stringify({ rubrics: { [id]: rubric } }), secrets, {
    help: { rubrics: true },
  });
  expect(whole).toEqual([
    `rubrics.${id}.points: key field`,
    `rubrics.${id}.criteria[0].points: key field`,
    `rubrics.${id}.criteria[1].points: key field`,
    `rubrics.${id}.graderNote: key field`,
    `rubrics.${id}.graderNote: a grader's note`,
  ]);
  expect(findLeaks(JSON.stringify({ hint: note }), secrets)).toEqual(["hint: a grader's note"]);
});

it('the leak scan finds advice by score anywhere but where a response has the one for its score', async () => {
  const key = await keyOf(fixtures.find((f) => f.id === 'gap/gap-score-bands-polish') as Fixture);
  const secrets = keySecrets(key);
  expect(secrets.advice).toHaveLength(5);
  const [text] = secrets.advice as [string];
  expect(findLeaks(JSON.stringify({ advice: { document: text } }), secrets)).toEqual([]);
  expect(findLeaks(JSON.stringify({ result: { note: text } }), secrets)).toEqual([
    'result.note: advice by score',
  ]);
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
  it('practice: every grading case checks to its expected score and verdicts as localChecker does, then submit reveals', async () => {
    const key = await keyOf(fixture);
    const exchanges: Exchange[] = [];
    const { checker } = await connect(key, PRACTICE_POLICY, exchanges);
    const local = localChecker(engine, key, PRACTICE_POLICY);
    // A teacher gives points after a hand-in, never in a check (below).
    const cases = (await Promise.all(fixture.grading.map(resolveCase))).filter(
      (c) => c.wellFormed && c.options.external === undefined,
    );
    // Only components of `graded: false` types: no points, so no grading cases are needed.
    if (key.groups.length > 0) expect(cases.length).toBeGreaterThan(0);
    for (const c of cases) {
      const { page, element, elements, hintsUsed } = c.options;
      if (page !== undefined && !key.pages.includes(page)) {
        // The engine grades nothing for an unknown page; the protocol refuses the request instead.
        const refused = await refusal(checker.check({ answers: c.answers, page }));
        expect(refused, c.name).toEqual({ code: 'not_found', status: 404 });
        continue;
      }
      // Hints come from hint requests, in an attempt of their own: as many as the case used (the extra ones refused).
      let [remote, mirror]: [Checker, LocalChecker] = [checker, local];
      if (hintsUsed !== undefined) {
        [remote, mirror] = [
          (await connect(key, PRACTICE_POLICY, exchanges)).checker,
          localChecker(engine, key, PRACTICE_POLICY),
        ];
        for (const [id, times] of Object.entries(hintsUsed)) {
          for (let i = 0; i < times; i++) {
            expect(await settle(hint(remote, id)), `${c.name}: hint ${i}`).toEqual(
              await settle(mirror.hint({ element: id })),
            );
          }
        }
      }
      const request: CheckRequest = {
        answers: c.answers,
        ...(page === undefined ? {} : { page }),
        ...(element === undefined ? {} : { element }),
        ...(elements === undefined ? {} : { elements }),
        // As a player says of the last question to be checked: with it come the texts for the whole score, if any.
        ...(element === undefined && elements === undefined ? {} : { complete: true }),
      };
      const response = await remote.check(request);
      expect(response, c.name).toEqual(await mirror.check(request));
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
    const { submittedAt: _, ...handedIn } = submitted;
    const { submittedAt: __, ...expected } = await local.submit({ answers: cases[0]?.answers ?? {} });
    expect(handedIn).toEqual(expected);
    expectNoKeyData(exchanges, key, PRACTICE_POLICY);
  });

  it('test: check is refused, submit grades once, a second submit is refused', async () => {
    const key = await keyOf(fixture);
    const { checker, exchanges } = await connect(key, { ...TEST_POLICY, passMark: 0.5 });
    const all = (await Promise.all(fixture.grading.map(resolveCase))).find(
      (c) => c.wellFormed && c.options.external === undefined && c.expect.correct,
    );
    const answers = all?.answers ?? {};
    expect(await refusal(checker.check({ answers }))).toEqual({ code: 'check_not_allowed', status: 403 });
    for (const id of Object.keys(key.help ?? {})) {
      expect(await refusal(hint(checker, id))).toEqual({ code: 'hints_not_allowed', status: 403 });
    }
    const response = await checker.submit({ answers });
    expect(response.result).toEqual(engine.grade(key, answers));
    expect(response.solution).toBeNull();
    expect(response.passed).toBe(true);
    expect(Date.parse(response.submittedAt)).not.toBeNaN();
    expect(await refusal(checker.submit({ answers }))).toEqual({ code: 'attempt_closed', status: 409 });
    expectNoKeyData(exchanges, key, TEST_POLICY);
  });

  it('test whose open answers a teacher marks: their points wait in the hand-in, and count once the host has them', async () => {
    const compiled = await compileFixture(fixture);
    if (!compiled.ok) throw new Error(`${fixture.id} does not compile`);
    const { key, metadata } = compiled;
    const { total, slots } = metadata.openPoints ?? { total: 0, slots: {} };
    const policy: AttemptPolicy = { ...TEST_POLICY, teacherPoints: true, passMark: 1 };
    const { checker, exchanges } = await connect(key, policy);
    const right = (await Promise.all(fixture.grading.map(resolveCase))).find(
      (c) => c.wellFormed && c.options.external === undefined && c.expect.correct,
    );
    const answers = right?.answers ?? {};
    const before = await checker.submit({ answers });
    const { openPoints, ...graded } = before.result as GradeResult;
    const plain = engine.grade(key, answers);
    // The rest of the result is as without a teacher, but that not everything is right while points wait.
    expect(graded).toEqual({ ...plain, correct: plain.correct && total === 0 });
    expectNoKeyData(exchanges, key, policy);
    if (total === 0) {
      expect(openPoints).toBeUndefined();
      return;
    }
    expect(openPoints?.waiting).toBe(total);
    expect(before.passed).toBeNull();
    // Every teacher's yes: all the points there are.
    const external = Object.fromEntries(
      Object.entries(slots).map(([slot, points]) => [slot, { points, by: 'teacher' }] as const),
    );
    const { submittedAt } = before;
    const after = gradeSubmission(engine, key, answers, policy, { external, submittedAt });
    expect(after).toMatchObject({
      result: {
        score: plain.score + total,
        max: plain.max + total,
        correct: true,
        openPoints: { waiting: 0 },
      },
      passed: true,
      submittedAt,
    });
  });
});
