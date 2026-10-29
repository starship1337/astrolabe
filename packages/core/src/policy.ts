/**
 * Attempt policies. Practice, quiz and test are policies over the same content, not different content kinds.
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

export interface AttemptPolicy {
  /** `practice`: check any time. `test`: no check, one submit. `review`: read-only, shows a submitted attempt. */
  readonly mode: AttemptMode;
  /** `linear`: no going back to earlier pages (tests). */
  readonly navigation: 'free' | 'linear';
  /** Practice only. null = unlimited. */
  readonly maxChecks: number | null;
  /** ISO 8601. The server auto-submits at the deadline; the player only shows the countdown. */
  readonly deadline: string | null;
  /** Fraction of the maximum score needed to pass, 0..1. null = no pass mark. */
  readonly passMark: number | null;
  readonly reveal: Reveal;
  /** Seed for per-attempt UI shuffles. null = keep the view order. */
  readonly seed: string | null;
}

export const PRACTICE_POLICY: AttemptPolicy = {
  mode: 'practice',
  navigation: 'free',
  maxChecks: null,
  deadline: null,
  passMark: null,
  reveal: 'answers',
  seed: null,
};

export const TEST_POLICY: AttemptPolicy = {
  mode: 'test',
  navigation: 'free',
  maxChecks: 0,
  deadline: null,
  passMark: null,
  reveal: 'score',
  seed: null,
};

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
    (v.seed === null || typeof v.seed === 'string')
  );
}
