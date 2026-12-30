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

/** The points a person gave one open answer (`GradeOptions.external`). */
export interface ExternalScore {
  /** 0 to the points of the question's rubric (`KeyRubric.points`), fractions of a point too. */
  readonly points: number;
  /** Who gave them. A model's proposal is nobody's until a teacher takes it: only then does it go in here. */
  readonly by: 'teacher';
}

/** By open slot: `Metadata.openPoints` lists those that take points. */
export type ExternalScores = Readonly<Record<SlotId, ExternalScore>>;

/** The points of one open answer in a result. */
export interface OpenScore {
  /** null while they wait for whoever gives them. */
  readonly score: number | null;
  readonly max: number;
  /** Who gave them; absent while they wait. */
  readonly by?: ExternalScore['by'];
}

/** The points of the open answers in a result, which a person gives by their rubrics. */
export interface OpenPoints {
  /** The points that wait, in all: no part of `score` or `max` until they are given. */
  readonly waiting: number;
  /** By slot: every open answer graded whose rubric has points. */
  readonly slots: Readonly<Record<SlotId, OpenScore>>;
}

export interface GradeResult extends Score {
  /**
   * True when every included group is correct and, with `openPoints`, every open answer has all its points; false when
   * nothing is included (empty key or unknown page).
   */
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
  /**
   * The points a person gives, those that wait included: only in a grade that asks for them (`GradeOptions.external`),
   * of an exercise that has some. Those given are in `score`, `max` and `pages`. An open answer is in no group: it is
   * never `incorrect`, nor counted in `counts`.
   */
  readonly openPoints?: OpenPoints;
}

/** Correct answers by slot, shown when the policy reveals them. `''` entries are omitted. */
export type Solution = Readonly<Record<SlotId, string>>;

/** Rounds a score for display: at most 2 decimals, no trailing zeros. */
export function roundScore(value: number): number {
  return Math.round(value * 100) / 100;
}
