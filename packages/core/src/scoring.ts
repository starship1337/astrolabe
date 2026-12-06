/**
 * Scoring groups. Every graded component forms one group by default (id = the component's opaque id), or one per
 * part when its definition grades it in parts (`ComponentDefinition.groups`, a crossword's words), where a slot may
 * sit in several groups.
 *
 * Rules (n = slots in the group, c = correct slots, P = points):
 * - `all-correct`: max P; score P when c = n, else 0. Feedback never shows which slot is wrong: a wrong group shows only
 *   its verdict, a right one marks every answered slot right too, unless it grades one part of its component.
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
