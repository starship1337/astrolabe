/**
 * What a hand-in brings, in one place for everybody who grades a whole attempt: `localChecker`, the grading endpoint, and
 * a host that grades the answers it kept once more, with a teacher's points or with more of the result to show.
 */
import type {
  AnswerKey,
  Answers,
  AttemptPolicy,
  Engine,
  GradeOptions,
  GradeResult,
  SubmitResponse,
} from '@astl/core';
import { helpShown, resultHelp } from './help.js';
import { round6 } from './round.js';

export interface SubmissionOptions extends Pick<GradeOptions, 'hintsUsed' | 'external'> {
  /** When the answers were handed in, ISO 8601. Default: now. */
  readonly submittedAt?: string;
}

/** Whether a result has the pass mark; null while the points that wait for a teacher could still decide it. */
function passes({ score, max, openPoints }: GradeResult, passMark: number): boolean | null {
  const waiting = openPoints?.waiting ?? 0;
  const total = max + waiting;
  const reached = (points: number): boolean => total === 0 || round6(points / total) >= passMark;
  const now = reached(score);
  return now === reached(score + waiting) ? now : null;
}

/**
 * Grades the answers of a whole attempt and applies its policy: `reveal`, `passMark`, `feedback`, `explanations`,
 * `rubrics` and `teacherPoints`, under which the open answers wait for their points until `external` has them. Grading a
 * kept submission again takes the hints it used and its `submittedAt`, and gives the response the student sees now
 * (the player's `response`).
 */
export function gradeSubmission(
  engine: Engine,
  key: AnswerKey,
  answers: Answers,
  policy: AttemptPolicy,
  options: SubmissionOptions = {},
): SubmitResponse {
  const { hintsUsed, submittedAt = new Date().toISOString() } = options;
  const external = options.external ?? (policy.teacherPoints === true ? {} : undefined);
  const result = engine.grade(key, answers, {
    ...(hintsUsed === undefined ? {} : { hintsUsed }),
    ...(external === undefined ? {} : { external }),
  });
  const revealed = policy.reveal !== 'nothing';
  return {
    result: revealed ? result : null,
    solution: policy.reveal === 'answers' ? engine.solution(key) : null,
    passed: revealed && policy.passMark !== null ? passes(result, policy.passMark) : null,
    submittedAt,
    ...(revealed ? resultHelp(key, result, helpShown(policy, 'submit')) : {}),
  };
}
