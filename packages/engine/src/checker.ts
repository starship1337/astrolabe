/**
 * localChecker: grading in the browser for hosts that opt in (HTML with answers, editor previews). It follows the
 * grading protocol's rules so a player behaves the same as against a server.
 */
import {
  type AnswerKey,
  type AttemptPolicy,
  type Checker,
  CheckerError,
  type CheckRequest,
  type CheckResponse,
  type Engine,
  type GradeResult,
  isAnswerKey,
  isAttemptPolicy,
  PRACTICE_POLICY,
  ProblemCode,
  type ProblemCodeValue,
  type SubmitRequest,
  type SubmitResponse,
} from '@astrolabe/core';
import { round6 } from './round.js';

export interface LocalChecker extends Checker {
  /** Checks left in this attempt; null = unlimited. */
  readonly checksLeft: number | null;
}

type LocalProblem = 'check_not_allowed' | 'checks_exhausted' | 'not_found' | 'attempt_closed';

/** Titles are for developers (RFC 9457); players show their own translated messages. */
const PROBLEMS: Readonly<Record<LocalProblem, { readonly status: number; readonly title: string }>> = {
  check_not_allowed: { status: 403, title: 'Checking is not allowed in this attempt' },
  checks_exhausted: { status: 403, title: 'No checks are left in this attempt' },
  not_found: { status: 404, title: 'Unknown page' },
  attempt_closed: { status: 409, title: 'The attempt is already submitted' },
};

function problem(code: LocalProblem & ProblemCodeValue): CheckerError {
  const { status, title } = PROBLEMS[code];
  return new CheckerError({ type: `urn:astrolabe:problem:${code}`, title, status, code });
}

function passes(result: GradeResult, passMark: number): boolean {
  return result.max === 0 || round6(result.score / result.max) >= passMark;
}

/**
 * A stateful Checker for one attempt: `check` only under a practice policy and within `maxChecks`, one `submit`,
 * and `reveal` / `passMark` applied to the submit response.
 */
export function localChecker(
  engine: Engine,
  key: AnswerKey,
  policy: AttemptPolicy = PRACTICE_POLICY,
): LocalChecker {
  if (!isAnswerKey(key)) throw new TypeError('localChecker: invalid answer key');
  if (!isAttemptPolicy(policy)) throw new TypeError('localChecker: invalid attempt policy');
  let checks = 0;
  let submitted = false;
  const checksLeft = (): number | null => {
    if (policy.mode !== 'practice') return 0;
    return policy.maxChecks === null ? null : Math.max(0, policy.maxChecks - checks);
  };
  return {
    get checksLeft(): number | null {
      return checksLeft();
    },
    async check(request: CheckRequest): Promise<CheckResponse> {
      if (policy.mode !== 'practice') throw problem(ProblemCode.checkNotAllowed);
      if (submitted) throw problem(ProblemCode.attemptClosed);
      if (request.page !== undefined && !key.pages.includes(request.page))
        throw problem(ProblemCode.notFound);
      if (checksLeft() === 0) throw problem(ProblemCode.checksExhausted);
      checks++;
      const options = request.page === undefined ? {} : { page: request.page };
      return { result: engine.grade(key, request.answers, options), checksLeft: checksLeft() };
    },
    async submit(request: SubmitRequest): Promise<SubmitResponse> {
      if (submitted || policy.mode === 'review') throw problem(ProblemCode.attemptClosed);
      submitted = true;
      const result = engine.grade(key, request.answers);
      const revealed = policy.reveal !== 'nothing';
      return {
        result: revealed ? result : null,
        solution: policy.reveal === 'answers' ? engine.solution(key) : null,
        passed: revealed && policy.passMark !== null ? passes(result, policy.passMark) : null,
        submittedAt: new Date().toISOString(),
      };
    },
  };
}
