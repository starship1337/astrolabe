/**
 * Checker: how a player gets verdicts without ever holding the answer key (unless the host opts into local grading).
 * The HTTP binding of these bodies is the grading protocol (see protocol.ts and
 * apps/docs/src/content/docs/reference/protocol.md).
 */
import type { Answers, Scratchpads } from './answers.js';
import type { Feedback } from './help.js';
import type { ProblemDetails } from './protocol.js';
import type { GradeResult, Solution } from './result.js';
import type { Rubric } from './rubric.js';

export interface CheckRequest {
  /** What is graded: the player leaves out the answers of ungraded types (open answers, drawings). */
  readonly answers: Answers;
  /** View page id: grade only that page. Omit to grade everything. */
  readonly page?: string;
  /**
   * View element id: grade that interaction only, under a policy with `checkScope: 'interaction'`. It counts against
   * `maxChecks` like any check. Never together with `page`. An open answer with a rubric may be named too when checks
   * bring those (`AttemptPolicy.rubrics`): nothing is graded, the response has the rubric.
   */
  readonly element?: string;
  /**
   * View element ids: grade those interactions at once (a Check element's questions, `CHECK_TAG`), under a policy
   * with `checkScope: 'interaction'`. One check against `maxChecks`. Never together with `page` or `element`.
   */
  readonly elements?: readonly string[];
  /**
   * `true` on a check of some of the questions that gives the last of them its result: whoever grades then brings the
   * advice for the score of the whole document (`ResultHelp.advice`), by all the answers of the request, as a check of
   * everything does. A player says so only for a view with such advice (`SCORE_BANDS_ATTRIBUTE` on its document).
   */
  readonly complete?: boolean;
}

/** The author's text for a score (HTML of format 1), of the bands in `AnswerKey.scoreBands`. */
export interface ScoreAdvice {
  /** By the points of the whole document, once every question has its result. */
  readonly document?: string;
  /** By the points of a page, by view page id: of the pages checked whole. */
  readonly pages?: Readonly<Record<string, string>>;
}

/**
 * What comes with a result when the policy shows it (the engine's `helpShown`), for what was checked: absent when there
 * is none, so responses without help stay as they were.
 */
export interface ResultHelp {
  /** By view element id, and by view page id for a page's own feedback (picked by the page's score). */
  readonly feedback?: Readonly<Record<string, Feedback>>;
  /** HTML by view element id or view page id. */
  readonly explanations?: Readonly<Record<string, string>>;
  /** What to compare the open answers with, by view element id: their rubrics, without points and grader's notes. */
  readonly rubrics?: Readonly<Record<string, Rubric>>;
  /** What to do next, by the score: it needs no policy of its own, and comes wherever the student sees the points. */
  readonly advice?: ScoreAdvice;
}

export interface CheckResponse extends ResultHelp {
  readonly result: GradeResult;
  /** Checks left in this attempt; null = unlimited. */
  readonly checksLeft: number | null;
}

export interface SubmitRequest {
  /** Every answer, those for a teacher included. */
  readonly answers: Answers;
  /**
   * What the student worked out on the scratchpads of the tasks: those with something on them, and only as many as fit
   * into a request beside the answers (`MAX_REQUEST_BYTES`). Absent when there are none.
   */
  readonly scratchpads?: Scratchpads;
}

export interface SubmitResponse extends ResultHelp {
  /** null when the policy reveals nothing yet. */
  readonly result: GradeResult | null;
  /** Only when the policy reveals answers. */
  readonly solution: Solution | null;
  /** null when there is no pass mark, nothing is revealed, or points that wait for a teacher could still decide it. */
  readonly passed: boolean | null;
  /** ISO 8601, set by whoever grades. */
  readonly submittedAt: string;
}

export interface HintRequest {
  /** View element id, or a view page id for the page's own hints. */
  readonly element: string;
}

/** The next hint of an interaction or page. Whoever grades records it: a hint's cost counts when it is used. */
export interface HintResponse {
  /** HTML of content format 1. */
  readonly html: string;
  /** 0-based position of this hint. */
  readonly index: number;
  /** Hints still to come after this one. */
  readonly left: number;
  /** The fraction 0..1 of the points this hint takes off (0: free). */
  readonly cost: number;
}

export interface Checker {
  /** Practice only. Rejects with CheckerError (`check_not_allowed`) under other policies. */
  check(request: CheckRequest): Promise<CheckResponse>;
  submit(request: SubmitRequest): Promise<SubmitResponse>;
  /**
   * The next hint, practice only; checkers without hints leave it out. Rejects with CheckerError `hints_not_allowed`
   * when the policy offers none, `hints_exhausted` when all are used, `not_found` for an unknown element.
   */
  hint?(request: HintRequest): Promise<HintResponse>;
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
