/**
 * Scoring groups. Every graded interaction forms one group by default (id = the interaction's opaque id).
 *
 * Rules (n = slots in the group, c = correct slots, P = points):
 * - `all-correct`: max P; score P when c = n, else 0. Feedback shows only the group verdict, never which slot is wrong.
 * - `per-slot`: max P x n; score P x c.
 * - `proportional`: max P; score P x c / n (exact, not rounded).
 *
 * Selection slots (flags, e.g. options of a multiple-answer choice): an unselected flag gets no verdict, and a group
 * whose flags are all unselected scores 0 with verdict `empty`.
 */
export type ScoringRule = 'all-correct' | 'per-slot' | 'proportional';

export const SCORING_RULES: readonly ScoringRule[] = ['all-correct', 'per-slot', 'proportional'];

export interface ScoringGroup {
  readonly id: string;
  readonly rule: ScoringRule;
  readonly points: number;
  /** Slot ids in reading order. */
  readonly slots: readonly string[];
  /** View page id the group belongs to. */
  readonly page: string;
}

/** Group maximum for a rule. */
export function groupMax(rule: ScoringRule, points: number, slotCount: number): number {
  return rule === 'per-slot' ? points * slotCount : points;
}
