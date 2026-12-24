/**
 * Grading results as students and hosts see them. Results never contain key data: no accepted answers, no correct
 * option ids. Solutions travel separately and only when the attempt policy reveals them.
 */
import type { SlotId } from './answers.js';

export type SlotVerdict = 'correct' | 'incorrect';

export type GroupVerdict = 'correct' | 'partial' | 'incorrect' | 'empty';

export interface GroupResult {
  readonly id: string;
  readonly verdict: GroupVerdict;
  readonly score: number;
  readonly max: number;
  /**
   * Verdicts of the group's items by id, where it counts items of several slots (`ScoringGroup.items`, the rows of a
   * grid with several ticks): `empty` for a wrong one with nothing answered in it. Absent for other groups, and while
   * the group itself is `empty`.
   */
  readonly items?: Readonly<Record<string, GroupVerdict>>;
}

export interface Score {
  readonly score: number;
  readonly max: number;
}

export interface VerdictCounts {
  readonly correct: number;
  readonly partial: number;
  readonly incorrect: number;
  readonly empty: number;
  /** Number of groups counted. */
  readonly total: number;
}

export interface GradeResult extends Score {
  /** True when every included group is correct; false when no group is included (empty key or unknown page). */
  readonly correct: boolean;
  /**
   * Per-slot verdicts the student may see: answered slots only, selected flags only, and nothing for slots of a
   * multi-slot `all-correct` group that is wrong or grades one part of its component (those show only the group
   * verdict), nor for slots that count together as one item (`GroupResult.items`).
   */
  readonly slots: Readonly<Record<SlotId, SlotVerdict>>;
  readonly groups: readonly GroupResult[];
  /** Score per view page id. */
  readonly pages: Readonly<Record<string, Score>>;
  /** Counts over groups. */
  readonly counts: VerdictCounts;
}

/** Correct answers by slot, shown when the policy reveals them. `''` entries are omitted. */
export type Solution = Readonly<Record<SlotId, string>>;

/** Rounds a score for display: at most 2 decimals, no trailing zeros. */
export function roundScore(value: number): number {
  return Math.round(value * 100) / 100;
}
