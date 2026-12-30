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
  type HintRequest,
  type HintResponse,
  helpPolicy,
  isAnswerKey,
  isAttemptPolicy,
  PRACTICE_POLICY,
  ProblemCode,
  type ProblemCodeValue,
  type SubmitRequest,
  type SubmitResponse,
} from '@astl/core';
import { helpShown, hintCount, mayCheck, nextHint, resultHelp } from './help.js';
import { round6 } from './round.js';

export interface LocalChecker extends Checker {
  /** Checks left in this attempt; null = unlimited. */
  readonly checksLeft: number | null;
  /** Hints used so far, by view element or page id: what grading takes off for. */
  readonly hintsUsed: Readonly<Record<string, number>>;
  hint(request: HintRequest): Promise<HintResponse>;
}

type LocalProblem =
  | 'invalid_request'
  | 'check_not_allowed'
  | 'checks_exhausted'
  | 'hints_not_allowed'
  | 'hints_exhausted'
  | 'not_found'
  | 'attempt_closed';

/** Titles are for developers (RFC 9457); players show their own translated messages. */
const PROBLEMS: Readonly<Record<LocalProblem, { readonly status: number; readonly title: string }>> = {
  invalid_request: { status: 400, title: 'A check names a page or an element, not both' },
  check_not_allowed: { status: 403, title: 'Checking is not allowed in this attempt' },
  checks_exhausted: { status: 403, title: 'No checks are left in this attempt' },
  hints_not_allowed: { status: 403, title: 'Hints are not offered in this attempt' },
  hints_exhausted: { status: 403, title: 'Every hint of it is used' },
  not_found: { status: 404, title: 'Unknown page or element' },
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
 * A stateful Checker for one attempt: `check` only under a practice policy and within `maxChecks` (one interaction
 * only with `checkScope: 'interaction'`), `hint` one at a time when the policy offers hints, one `submit`, the hints
 * used taken off every grade, and `reveal`, `passMark`, `feedback`, `explanations` and `rubrics` applied to the
 * responses.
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
  const used: Record<string, number> = {};
  const checksLeft = (): number | null => {
    if (policy.mode !== 'practice') return 0;
    return policy.maxChecks === null ? null : Math.max(0, policy.maxChecks - checks);
  };
  return {
    get checksLeft(): number | null {
      return checksLeft();
    },
    get hintsUsed(): Readonly<Record<string, number>> {
      return { ...used };
    },
    async check(request: CheckRequest): Promise<CheckResponse> {
      const { page, element, elements } = request;
      if (policy.mode !== 'practice') throw problem(ProblemCode.checkNotAllowed);
      if (submitted) throw problem(ProblemCode.attemptClosed);
      if ([page, element, elements].filter((scope) => scope !== undefined).length > 1) {
        throw problem(ProblemCode.invalidRequest);
      }
      if (
        (element !== undefined || elements !== undefined) &&
        helpPolicy(policy).checkScope !== 'interaction'
      ) {
        throw problem(ProblemCode.checkNotAllowed);
      }
      if (page !== undefined && !key.pages.includes(page)) throw problem(ProblemCode.notFound);
      const named = element === undefined ? elements : [element];
      if (named !== undefined && !mayCheck(key, policy, named)) throw problem(ProblemCode.notFound);
      if (checksLeft() === 0) throw problem(ProblemCode.checksExhausted);
      checks++;
      const scope =
        page !== undefined
          ? { page }
          : element !== undefined
            ? { element }
            : elements !== undefined
              ? { elements }
              : {};
      const result = engine.grade(key, request.answers, { ...scope, hintsUsed: { ...used } });
      const whole = request.complete
        ? engine.grade(key, request.answers, { hintsUsed: { ...used } })
        : undefined;
      const help = resultHelp(key, result, helpShown(policy, 'check'), element ?? elements, whole);
      return { result, checksLeft: checksLeft(), ...help };
    },
    async hint(request: HintRequest): Promise<HintResponse> {
      if (!helpPolicy(policy).hints) throw problem(ProblemCode.hintsNotAllowed);
      if (submitted) throw problem(ProblemCode.attemptClosed);
      const id = request.element;
      if (hintCount(key, id) === 0) throw problem(ProblemCode.notFound);
      const hint = nextHint(key, id, used[id] ?? 0);
      if (hint === null) throw problem(ProblemCode.hintsExhausted);
      used[id] = hint.index + 1;
      return hint;
    },
    async submit(request: SubmitRequest): Promise<SubmitResponse> {
      if (submitted || policy.mode === 'review') throw problem(ProblemCode.attemptClosed);
      submitted = true;
      const result = engine.grade(key, request.answers, { hintsUsed: { ...used } });
      const revealed = policy.reveal !== 'nothing';
      return {
        result: revealed ? result : null,
        solution: policy.reveal === 'answers' ? engine.solution(key) : null,
        passed: revealed && policy.passMark !== null ? passes(result, policy.passMark) : null,
        submittedAt: new Date().toISOString(),
        ...(revealed ? resultHelp(key, result, helpShown(policy, 'submit')) : {}),
      };
    },
  };
}
