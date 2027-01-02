/**
 * Attempt policies. Practice, quiz and test are policies over the same content, not different content: a document's
 * `kind` (`DOC_KINDS`, exercise or book) is how it shows, never how it grades.
 * The server is authoritative: the player only reflects the policy it is given.
 */
export type AttemptMode = 'practice' | 'test' | 'review';

/**
 * What a submit returns to the student:
 * - `nothing`: just the confirmation (results released later by the host);
 * - `score`: score and verdicts;
 * - `answers`: score, verdicts and the solution.
 */
export type Reveal = 'nothing' | 'score' | 'answers';

/** `interaction`: a check may cover one interaction too (`CheckRequest.element`), not only the exercise or a page. */
export type CheckScope = 'exercise' | 'interaction';

/**
 * When feedback texts or explanations come: `never`; `check`: after every check and the hand-in; `submit`: after the
 * hand-in only. At the hand-in they come only with the answers (`reveal: 'answers'`): they may give them away.
 */
export type HelpMoment = 'never' | 'check' | 'submit';

export interface AttemptPolicy {
  /** `practice`: check any time. `test`: no check, one submit. `review`: read-only, shows a submitted attempt. */
  readonly mode: AttemptMode;
  /** `linear`: no going back to earlier pages (tests). */
  readonly navigation: 'free' | 'linear';
  /** Practice only. null = unlimited. */
  readonly maxChecks: number | null;
  /** ISO 8601. The player shows the time left and hands in when it runs out; the server closes the attempt after it. */
  readonly deadline: string | null;
  /** Fraction of the maximum score needed to pass, 0..1. null = no pass mark. */
  readonly passMark: number | null;
  readonly reveal: Reveal;
  /** Seed for per-attempt UI shuffles. null = keep the view order. */
  readonly seed: string | null;
  // The help fields may be left out (policies written before them): each absent one is its mode's default, the value
  // in PRACTICE_POLICY for practice and in TEST_POLICY otherwise (`helpPolicy`). A host merges an author's switches
  // into them, turning help off.
  /** Hints on request, one at a time from the checker (`Checker.hint`). Practice only. */
  readonly hints?: boolean;
  /** Practice only. */
  readonly checkScope?: CheckScope;
  readonly feedback?: HelpMoment;
  readonly explanations?: HelpMoment;
  /**
   * When the rubrics of open answers come, a model answer and criteria to compare with. Absent: `check` in practice, and
   * elsewhere `submit` if the policy reveals the answers. Set, they come at the hand-in with the score alone too: a test
   * may keep its correct answers to itself and still show how an open question could be answered.
   */
  readonly rubrics?: HelpMoment;
  /**
   * A teacher gives points for the open answers after the hand-in, by their rubrics: its result says how many wait
   * (`GradeResult.openPoints`), and leaves the pass mark open while they could decide it. Absent: nobody does, and a
   * result is of what the engine grades.
   */
  readonly teacherPoints?: boolean;
}

export const PRACTICE_POLICY: AttemptPolicy = {
  mode: 'practice',
  navigation: 'free',
  maxChecks: null,
  deadline: null,
  passMark: null,
  reveal: 'answers',
  seed: null,
  hints: true,
  checkScope: 'interaction',
  feedback: 'check',
  explanations: 'check',
  rubrics: 'check',
};

export const TEST_POLICY: AttemptPolicy = {
  mode: 'test',
  navigation: 'free',
  maxChecks: 0,
  deadline: null,
  passMark: null,
  reveal: 'score',
  seed: null,
  hints: false,
  checkScope: 'exercise',
  feedback: 'submit',
  explanations: 'submit',
};

/** The help fields of a policy, with every absent one taken from its mode's default policy. */
export interface HelpPolicy {
  readonly hints: boolean;
  readonly checkScope: CheckScope;
  readonly feedback: HelpMoment;
  readonly explanations: HelpMoment;
  readonly rubrics: HelpMoment;
}

export function helpPolicy(policy: AttemptPolicy): HelpPolicy {
  const base = policy.mode === 'practice' ? PRACTICE_POLICY : TEST_POLICY;
  const practice = policy.mode === 'practice';
  return {
    hints: practice && (policy.hints ?? base.hints) === true,
    checkScope: practice ? (policy.checkScope ?? base.checkScope ?? 'exercise') : 'exercise',
    feedback: policy.feedback ?? base.feedback ?? 'never',
    explanations: policy.explanations ?? base.explanations ?? 'never',
    rubrics: policy.rubrics ?? base.rubrics ?? (policy.reveal === 'answers' ? 'submit' : 'never'),
  };
}

const isMoment = (x: unknown): boolean => x === 'never' || x === 'check' || x === 'submit';

export function isAttemptPolicy(value: unknown): value is AttemptPolicy {
  if (typeof value !== 'object' || value === null) return false;
  const v = value as Partial<AttemptPolicy>;
  const nullableNumber = (x: unknown) =>
    x === null || (typeof x === 'number' && Number.isFinite(x) && x >= 0);
  return (
    (v.mode === 'practice' || v.mode === 'test' || v.mode === 'review') &&
    (v.navigation === 'free' || v.navigation === 'linear') &&
    nullableNumber(v.maxChecks) &&
    (v.deadline === null || (typeof v.deadline === 'string' && !Number.isNaN(Date.parse(v.deadline)))) &&
    (v.passMark === null || (typeof v.passMark === 'number' && v.passMark >= 0 && v.passMark <= 1)) &&
    (v.reveal === 'nothing' || v.reveal === 'score' || v.reveal === 'answers') &&
    (v.seed === null || typeof v.seed === 'string') &&
    (v.hints === undefined || typeof v.hints === 'boolean') &&
    (v.checkScope === undefined || v.checkScope === 'exercise' || v.checkScope === 'interaction') &&
    (v.feedback === undefined || isMoment(v.feedback)) &&
    (v.explanations === undefined || isMoment(v.explanations)) &&
    (v.rubrics === undefined || isMoment(v.rubrics)) &&
    (v.teacherPoints === undefined || typeof v.teacherPoints === 'boolean')
  );
}
