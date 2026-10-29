/**
 * Checker: how a player gets verdicts without ever holding the answer key (unless the host opts into local grading).
 * The HTTP binding of these bodies is the grading protocol (see protocol.ts and
 * apps/docs/src/content/docs/reference/protocol.md).
 */
import type { Answers } from './answers.js';
import type { ProblemDetails } from './protocol.js';
import type { GradeResult, Solution } from './result.js';

export interface CheckRequest {
  readonly answers: Answers;
  /** View page id: grade only that page. Omit to grade everything. */
  readonly page?: string;
}

export interface CheckResponse {
  readonly result: GradeResult;
  /** Checks left in this attempt; null = unlimited. */
  readonly checksLeft: number | null;
}

export interface SubmitRequest {
  readonly answers: Answers;
}

export interface SubmitResponse {
  /** null when the policy reveals nothing yet. */
  readonly result: GradeResult | null;
  /** Only when the policy reveals answers. */
  readonly solution: Solution | null;
  /** null when there is no pass mark or nothing is revealed. */
  readonly passed: boolean | null;
  /** ISO 8601, set by whoever grades. */
  readonly submittedAt: string;
}

export interface Checker {
  /** Practice only. Rejects with CheckerError (`check_not_allowed`) under other policies. */
  check(request: CheckRequest): Promise<CheckResponse>;
  submit(request: SubmitRequest): Promise<SubmitResponse>;
}

/** Thrown by checkers for protocol-level refusals, carrying the RFC 9457 problem document. */
export class CheckerError extends Error {
  readonly problem: ProblemDetails;

  constructor(problem: ProblemDetails) {
    super(problem.detail ?? problem.title);
    this.name = 'CheckerError';
    this.problem = problem;
  }
}
