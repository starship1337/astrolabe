import {
  type AttemptPolicy,
  type Checker,
  CheckerError,
  type CheckRequest,
  type GradeResult,
  MAX_REQUEST_BYTES,
  PRACTICE_POLICY,
  type Scratchpads,
  type Snapshot,
  type SubmitRequest,
  type SubmitResponse,
  TEST_POLICY,
} from '@astl/core';
import { describe, expect, it } from 'vitest';
import { type AttemptChange, AttemptController, type AttemptPage } from './controller.js';

const PAGES: readonly AttemptPage[] = [
  { id: 'kpage00000000000a', slotIds: ['kgap0000000000001', 'kchoice000000001'] },
  { id: 'kpage00000000000b', slotIds: ['kgap0000000000002'] },
];

const RESULT: GradeResult = {
  score: 1,
  max: 3,
  correct: false,
  slots: { kgap0000000000001: 'correct' },
  groups: [{ id: 'kgap0000000000001', verdict: 'correct', score: 1, max: 1 }],
  pages: {},
  counts: { correct: 1, partial: 0, incorrect: 0, empty: 2, total: 3 },
};

interface FakeChecker extends Checker {
  readonly checks: CheckRequest[];
  readonly submits: SubmitRequest[];
}

function fakeChecker(
  options: {
    checksLeft?: number | null;
    failCheck?: unknown;
    failSubmit?: unknown;
    solution?: SubmitResponse['solution'];
    gate?: Promise<void>;
  } = {},
): FakeChecker {
  const checks: CheckRequest[] = [];
  const submits: SubmitRequest[] = [];
  return {
    checks,
    submits,
    async check(request) {
      checks.push(request);
      await options.gate;
      if (options.failCheck !== undefined) throw options.failCheck;
      return { result: RESULT, checksLeft: options.checksLeft ?? null };
    },
    async submit(request) {
      submits.push(request);
      await options.gate;
      if (options.failSubmit !== undefined) throw options.failSubmit;
      return {
        result: RESULT,
        solution: options.solution ?? null,
        passed: false,
        submittedAt: '2026-10-29T08:00:00.000Z',
      };
    },
  };
}

function controller(
  options: {
    policy?: AttemptPolicy;
    checker?: Checker;
    snapshot?: Snapshot | null;
    response?: SubmitResponse | null;
    viewHash?: string | null;
    now?: () => number;
    scratchpads?: () => Scratchpads;
  } = {},
): { attempt: AttemptController; changes: AttemptChange[] } {
  const attempt = new AttemptController({
    policy: options.policy ?? PRACTICE_POLICY,
    checker: options.checker ?? fakeChecker(),
    pages: PAGES,
    snapshot: options.snapshot ?? null,
    viewHash: options.viewHash ?? 'hash-1',
    now: options.now ?? (() => Date.parse('2026-10-29T08:00:00.000Z')),
    ...(options.response === undefined ? {} : { response: options.response }),
    ...(options.scratchpads === undefined ? {} : { scratchpads: options.scratchpads }),
  });
  const changes: AttemptChange[] = [];
  attempt.subscribe((change) => changes.push(change));
  return { attempt, changes };
}

const states = (changes: readonly AttemptChange[]) =>
  changes.flatMap((c) => (c.type === 'state' ? [`${c.previous}>${c.state}`] : []));

describe('AttemptController: answers and pages', () => {
  it('starts ready and becomes active on the first answer', () => {
    const { attempt, changes } = controller();
    expect(attempt.state).toBe('ready');
    expect(attempt.setAnswers({ kgap0000000000001: 'ssak' })).toEqual({ kgap0000000000001: 'ssak' });
    expect(attempt.state).toBe('active');
    expect(states(changes)).toEqual(['ready>active']);
    expect(changes.at(-1)).toEqual({ type: 'answers', answers: { kgap0000000000001: 'ssak' } });
  });

  it("merges partial updates, deletes with '' and reports only real changes", () => {
    const { attempt } = controller();
    attempt.setAnswers({ kgap0000000000001: 'ssak', kgap0000000000002: '0,5' });
    expect(attempt.setAnswers({ kgap0000000000001: 'ssak' })).toEqual({});
    expect(attempt.setAnswers({ kgap0000000000002: '' })).toEqual({ kgap0000000000002: '' });
    expect(attempt.setAnswers({ kunknown00000000: 'x' })).toEqual({});
    expect(attempt.answers).toEqual({ kgap0000000000001: 'ssak' });
    expect(attempt.emptySlots()).toEqual(['kchoice000000001', 'kgap0000000000002']);
    expect(attempt.emptySlots(0)).toEqual(['kchoice000000001']);
  });

  it('navigates within bounds and emits page changes', () => {
    const { attempt, changes } = controller();
    expect(attempt.previous()).toBe(false);
    expect(attempt.next()).toBe(true);
    expect(attempt.page).toBe(1);
    expect(attempt.next()).toBe(false);
    expect(attempt.goTo(0)).toBe(true);
    expect(attempt.goTo(7)).toBe(false);
    expect(changes.filter((c) => c.type === 'page')).toEqual([
      { type: 'page', index: 1, previous: 0 },
      { type: 'page', index: 0, previous: 1 },
    ]);
  });

  it('forbids going back under linear navigation until the attempt is closed', async () => {
    const { attempt } = controller({ policy: { ...TEST_POLICY, navigation: 'linear' } });
    expect(attempt.next()).toBe(true);
    expect(attempt.canGoTo(0)).toBe(false);
    expect(attempt.previous()).toBe(false);
    expect(attempt.goTo(0)).toBe(false);
    await attempt.submit();
    expect(attempt.previous()).toBe(true);
  });
});

describe('AttemptController: practice checks', () => {
  it('goes active -> checking -> active and keeps the last result', async () => {
    const checker = fakeChecker();
    const { attempt, changes } = controller({ checker });
    attempt.setAnswers({ kgap0000000000001: 'ssak' });
    const pending = attempt.check();
    expect(attempt.state).toBe('checking');
    const response = await pending;
    expect(response.result).toBe(RESULT);
    expect(attempt.state).toBe('active');
    expect(attempt.result).toBe(RESULT);
    expect(attempt.checks).toBe(1);
    expect(checker.checks).toEqual([{ answers: { kgap0000000000001: 'ssak' } }]);
    expect(states(changes)).toEqual(['ready>active', 'active>checking', 'checking>active']);
    expect(changes.at(-1)).toEqual({ type: 'result', response });
    attempt.setAnswers({ kgap0000000000002: '1' });
    expect(attempt.result).toBe(RESULT);
  });

  it('sends a check without the answers nobody grades, and the hand-in with them', async () => {
    const checker = fakeChecker();
    const attempt = new AttemptController({
      policy: PRACTICE_POLICY,
      checker,
      pages: [
        {
          id: 'kpage00000000000a',
          slotIds: ['kgap0000000000001', 'kboard00000000001'],
          ungraded: ['kboard00000000001'],
        },
      ],
    });
    const answers = { kgap0000000000001: 'ssak', kboard00000000001: 'a drawing' };
    attempt.setAnswers(answers);
    await attempt.check();
    await attempt.checkElement('kgap0000000000001');
    expect(checker.checks.map((request) => request.answers)).toEqual([
      { kgap0000000000001: 'ssak' },
      { kgap0000000000001: 'ssak' },
    ]);
    expect(attempt.answers).toEqual(answers);
    await attempt.submit();
    expect(checker.submits).toEqual([{ answers }]);
  });

  it('joins a second check call to the running one', async () => {
    const checker = fakeChecker();
    const { attempt } = controller({ checker });
    const [a, b] = [attempt.check(), attempt.check()];
    expect(a).toBe(b);
    await a;
    expect(checker.checks).toHaveLength(1);
  });

  it('checks one page when asked, as a page-check that leaves the whole result, and refuses unknown pages', async () => {
    const checker = fakeChecker();
    const { attempt, changes } = controller({ checker });
    const response = await attempt.check('kpage00000000000b');
    expect(checker.checks[0]).toEqual({ answers: {}, page: 'kpage00000000000b' });
    expect(changes.at(-1)).toEqual({ type: 'page-check', id: 'kpage00000000000b', response });
    expect(changes.some((c) => c.type === 'result')).toBe(false);
    // One page's score never stands for the attempt's: that is a whole check's.
    expect(attempt.result).toBeNull();
    expect(attempt.response).toBeNull();
    await expect(attempt.check('nope')).rejects.toMatchObject({ problem: { code: 'not_found' } });
    await attempt.check();
    expect(attempt.result).not.toBeNull();
  });

  it('respects maxChecks through checksLeft, from the server or counted locally', async () => {
    const server = controller({
      policy: { ...PRACTICE_POLICY, maxChecks: 3 },
      checker: fakeChecker({ checksLeft: 0 }),
    });
    expect(server.attempt.checksLeft).toBe(3);
    await server.attempt.check();
    expect(server.attempt.checksLeft).toBe(0);
    expect(server.attempt.canCheck()).toBe(false);
    await expect(server.attempt.check()).rejects.toMatchObject({ problem: { code: 'checks_exhausted' } });

    const local = controller({ policy: { ...PRACTICE_POLICY, maxChecks: 2 } });
    await local.attempt.check();
    expect(local.attempt.checksLeft).toBe(1);
    await local.attempt.check();
    expect(local.attempt.checksLeft).toBe(0);
  });

  it('returns to active and rethrows a CheckerError when the checker fails', async () => {
    const problem = new CheckerError({
      type: 'urn:astrolabe:problem:unauthorized',
      title: 'Unauthorized',
      status: 401,
      code: 'unauthorized',
    });
    const { attempt } = controller({ checker: fakeChecker({ failCheck: problem }) });
    await expect(attempt.check()).rejects.toBe(problem);
    expect(attempt.state).toBe('active');
    expect(attempt.checks).toBe(0);
  });

  it('wraps unexpected failures as internal_error', async () => {
    const { attempt } = controller({ checker: fakeChecker({ failCheck: new TypeError('Failed to fetch') }) });
    const error = await attempt.check().catch((e: unknown) => e);
    expect(error).toBeInstanceOf(CheckerError);
    expect((error as CheckerError).problem).toMatchObject({
      code: 'internal_error',
      detail: 'Failed to fetch',
    });
  });

  it('marks exhausted checks reported by the server', async () => {
    const exhausted = new CheckerError({ type: 'x', title: 'x', status: 403, code: 'checks_exhausted' });
    const { attempt } = controller({ checker: fakeChecker({ failCheck: exhausted }) });
    await expect(attempt.check()).rejects.toBe(exhausted);
    expect(attempt.checksLeft).toBe(0);
  });

  it('refuses checks outside practice', async () => {
    const { attempt } = controller({ policy: TEST_POLICY });
    expect(attempt.canCheck()).toBe(false);
    await expect(attempt.check()).rejects.toMatchObject({
      problem: { code: 'check_not_allowed', status: 403 },
    });
  });
});

describe('AttemptController: submit', () => {
  it('goes active -> submitting -> submitted and becomes read-only', async () => {
    const solution = { kgap0000000000001: 'ssak' };
    const checker = fakeChecker({ solution });
    const { attempt, changes } = controller({ policy: TEST_POLICY, checker });
    attempt.setAnswers({ kgap0000000000001: 'ssak' });
    const pending = attempt.submit();
    expect(attempt.state).toBe('submitting');
    expect(attempt.readOnly).toBe(true);
    expect(attempt.setAnswers({ kgap0000000000002: 'x' })).toEqual({});
    await pending;
    expect(attempt.state).toBe('submitted');
    expect(attempt.solution).toEqual(solution);
    expect(attempt.result).toBe(RESULT);
    expect(states(changes)).toEqual(['ready>active', 'active>submitting', 'submitting>submitted']);
    expect(checker.submits).toEqual([{ answers: { kgap0000000000001: 'ssak' } }]);
    await expect(attempt.submit()).rejects.toMatchObject({ problem: { code: 'attempt_closed' } });
    expect(attempt.reset()).toBe(false);
  });

  it('waits for a running check before submitting', async () => {
    let open = () => {};
    const gate = new Promise<void>((resolve) => {
      open = resolve;
    });
    const checker = fakeChecker({ gate });
    const { attempt, changes } = controller({ checker });
    const checking = attempt.check();
    const submitting = attempt.submit();
    expect(attempt.state).toBe('checking');
    open();
    await Promise.all([checking, submitting]);
    expect(states(changes)).toEqual([
      'ready>active',
      'active>checking',
      'checking>active',
      'active>submitting',
      'submitting>submitted',
    ]);
  });

  it('goes back to active on failure, but to submitted when the server says it is closed', async () => {
    const failing = controller({
      policy: TEST_POLICY,
      checker: fakeChecker({ failSubmit: new TypeError('offline') }),
    });
    await expect(failing.attempt.submit()).rejects.toMatchObject({ problem: { code: 'internal_error' } });
    expect(failing.attempt.state).toBe('active');

    const closed = new CheckerError({ type: 'x', title: 'x', status: 409, code: 'attempt_closed' });
    const late = controller({ policy: TEST_POLICY, checker: fakeChecker({ failSubmit: closed }) });
    await expect(late.attempt.submit()).rejects.toBe(closed);
    expect(late.attempt.state).toBe('submitted');
  });

  it('hands in what is on the scratchpads with the answers, as it is then, and sends none with a check', async () => {
    const pads: Record<string, string> = { 2: 'an old sheet' };
    const checker = fakeChecker();
    const { attempt } = controller({ checker, scratchpads: () => pads });
    attempt.setAnswers({ kgap0000000000001: 'ssak' });
    await attempt.check();
    pads[2] = 'the sheet of the third task';
    pads[10] = 'another';
    await attempt.submit();
    const answers = { kgap0000000000001: 'ssak' };
    expect(checker.checks).toEqual([{ answers }]);
    expect(checker.submits).toEqual([
      { answers, scratchpads: { 2: 'the sheet of the third task', 10: 'another' } },
    ]);
  });

  it('names no scratchpads when nothing is on them', async () => {
    const checker = fakeChecker();
    await controller({ policy: TEST_POLICY, checker, scratchpads: () => ({}) }).attempt.submit();
    expect(checker.submits).toEqual([{ answers: {} }]);
  });

  it('leaves out the scratchpads that would make the request too large, never an answer', async () => {
    const bytes = (value: unknown) => new TextEncoder().encode(JSON.stringify(value)).length;
    const handedIn = async (scratchpads: Scratchpads) => {
      const checker = fakeChecker();
      const { attempt } = controller({ policy: TEST_POLICY, checker, scratchpads: () => scratchpads });
      attempt.setAnswers({ kgap0000000000001: 'żółw '.repeat(4000) });
      await attempt.submit();
      const [request] = checker.submits;
      expect(request?.answers).toEqual({ kgap0000000000001: 'żółw '.repeat(4000) });
      expect(bytes(request)).toBeLessThanOrEqual(MAX_REQUEST_BYTES);
      return Object.keys(request?.scratchpads ?? {});
    };
    // Letters of two bytes and quotes that JSON escapes: what counts is what is sent, not how long the strings are.
    const sheet = (letters: number) => `"${'ą'.repeat(letters)}"`;
    expect(await handedIn({ 0: sheet(200_000), 1: sheet(200_000), 2: sheet(200_000), 3: 'small' })).toEqual([
      '0',
      '1',
      '3',
    ]);
    // To the byte: one that just fits, and the same with one letter more.
    const rest =
      MAX_REQUEST_BYTES -
      bytes({ answers: { kgap0000000000001: 'żółw '.repeat(4000) }, scratchpads: { 0: '' } });
    expect(await handedIn({ 0: 'a'.repeat(rest) })).toEqual(['0']);
    expect(await handedIn({ 0: 'a'.repeat(rest + 1) })).toEqual([]);
  });

  describe('what a hand-in brought, from the host', () => {
    const HANDED_IN: SubmitResponse = {
      result: RESULT,
      solution: { kgap0000000000002: 'ptak' },
      passed: false,
      submittedAt: '2026-10-29T08:00:00.000Z',
    };
    const MARKED: SubmitResponse = { ...HANDED_IN, result: { ...RESULT, score: 2, max: 4 }, solution: null };

    it('an attempt that begins with one is over, whatever its snapshot says', async () => {
      for (const snapshot of [null, { ...controller().attempt.snapshot(), submitted: false }]) {
        const { attempt } = controller({ policy: TEST_POLICY, snapshot, response: HANDED_IN });
        expect(attempt.state).toBe('submitted');
        expect(attempt.response).toBe(HANDED_IN);
        expect(attempt.result).toBe(RESULT);
        expect(attempt.solution).toEqual({ kgap0000000000002: 'ptak' });
        expect(attempt.setAnswers({ kgap0000000000001: 'ssak' })).toEqual({});
        await expect(attempt.submit()).rejects.toMatchObject({ problem: { code: 'attempt_closed' } });
      }
      expect(controller({ response: null }).attempt.state).toBe('ready');
    });

    it('closes an open attempt, and takes the place of the one before it', () => {
      const { attempt, changes } = controller();
      attempt.setAnswers({ kgap0000000000001: 'ssak' });
      attempt.receive(HANDED_IN);
      expect(states(changes)).toEqual(['ready>active', 'active>submitted']);
      expect(changes.at(-1)).toEqual({ type: 'result', response: HANDED_IN, given: true });
      changes.length = 0;
      attempt.receive(MARKED);
      expect(changes).toEqual([{ type: 'result', response: MARKED, given: true }]);
      expect(attempt.response).toBe(MARKED);
      expect(attempt.result).toBe(MARKED.result);
      expect(attempt.solution).toBeNull();
      expect(attempt.answers).toEqual({ kgap0000000000001: 'ssak' });
    });

    it('leaves a review a review, and is told apart from what the checker sent', async () => {
      const policy: AttemptPolicy = { ...TEST_POLICY, mode: 'review' };
      const { attempt, changes } = controller({ policy, response: HANDED_IN });
      expect(attempt.state).toBe('review');
      attempt.receive(MARKED);
      expect(attempt.state).toBe('review');
      expect(changes).toEqual([{ type: 'result', response: MARKED, given: true }]);
      const own = controller({ policy: TEST_POLICY });
      const response = await own.attempt.submit();
      expect(own.changes.at(-1)).toEqual({ type: 'result', response });
    });
  });

  it('keeps review read-only', async () => {
    const { attempt } = controller({ policy: { ...TEST_POLICY, mode: 'review' } });
    expect(attempt.state).toBe('review');
    expect(attempt.setAnswers({ kgap0000000000001: 'x' })).toEqual({});
    expect(attempt.canSubmit()).toBe(false);
    await expect(attempt.submit()).rejects.toMatchObject({ problem: { code: 'attempt_closed' } });
  });
});

describe('AttemptController: reset, snapshots, deadline', () => {
  it('reset clears answers and the result and goes to the first page', async () => {
    const { attempt, changes } = controller();
    attempt.setAnswers({ kgap0000000000001: 'ssak' });
    await attempt.check();
    attempt.next();
    expect(attempt.reset()).toBe(true);
    expect(attempt.answers).toEqual({});
    expect(attempt.result).toBeNull();
    expect(attempt.page).toBe(0);
    expect(changes.slice(-2)).toEqual([{ type: 'reset' }, { type: 'page', index: 0, previous: 1 }]);
  });

  it('writes and restores snapshots of the same view', async () => {
    const first = controller();
    first.attempt.setAnswers({ kgap0000000000001: 'ssak', kchoice000000001: 'kopt000000000000a' });
    first.attempt.next();
    await first.attempt.check();
    const snapshot = first.attempt.snapshot({ kchoice000000001: { open: true } });
    expect(snapshot).toEqual({
      format: 1,
      viewHash: 'hash-1',
      answers: { kgap0000000000001: 'ssak', kchoice000000001: 'kopt000000000000a' },
      page: 1,
      checks: 1,
      submitted: false,
      ui: { kchoice000000001: { open: true } },
      savedAt: '2026-10-29T08:00:00.000Z',
    });

    const second = controller({ snapshot, policy: { ...PRACTICE_POLICY, maxChecks: 3 } });
    expect(second.attempt.restored).toBe(true);
    expect(second.attempt.state).toBe('active');
    expect(second.attempt.answers).toEqual(snapshot.answers);
    expect(second.attempt.page).toBe(1);
    expect(second.attempt.checksLeft).toBe(2);
  });

  it('ignores snapshots of other views, invalid ones and unknown slots', () => {
    const base: Snapshot = {
      format: 1,
      viewHash: 'other',
      answers: { kgap0000000000001: 'ssak' },
      page: 9,
      checks: 0,
      submitted: false,
      ui: {},
      savedAt: '2026-10-29T08:00:00.000Z',
    };
    expect(controller({ snapshot: base }).attempt.restored).toBe(false);
    expect(controller({ snapshot: { ...base, page: -1 } as Snapshot }).attempt.restored).toBe(false);
    const any = controller({
      snapshot: { ...base, viewHash: null, answers: { kgap0000000000001: 'ssak', zzz: 'x' } },
    });
    expect(any.attempt.restored).toBe(true);
    expect(any.attempt.answers).toEqual({ kgap0000000000001: 'ssak' });
    expect(any.attempt.page).toBe(1);
  });

  it('restores a submitted attempt read-only', () => {
    const snapshot = controller().attempt.snapshot();
    const { attempt } = controller({ policy: TEST_POLICY, snapshot: { ...snapshot, submitted: true } });
    expect(attempt.state).toBe('submitted');
    expect(attempt.readOnly).toBe(true);
  });

  it('measures the time left to the deadline', () => {
    let now = Date.parse('2026-10-29T08:00:00.000Z');
    const { attempt } = controller({
      policy: { ...TEST_POLICY, deadline: '2026-10-29T08:05:00.000Z' },
      now: () => now,
    });
    expect(attempt.timeLeft()).toBe(300_000);
    now += 301_000;
    expect(attempt.timeLeft()).toBe(0);
    expect(controller().attempt.timeLeft()).toBeNull();
  });

  it('stops notifying after unsubscribe', () => {
    const attempt = new AttemptController({ policy: PRACTICE_POLICY, checker: fakeChecker(), pages: PAGES });
    const seen: AttemptChange[] = [];
    const off = attempt.subscribe((c) => seen.push(c));
    attempt.setAnswers({ kgap0000000000001: 'a' });
    off();
    attempt.setAnswers({ kgap0000000000001: 'b' });
    expect(seen.filter((c) => c.type === 'answers')).toHaveLength(1);
    expect(attempt.viewHash).toBeNull();
  });
});
