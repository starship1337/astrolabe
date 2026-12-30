/**
 * Scoring groups. Every graded component forms one group by default (id = the component's opaque id), or one per
 * part when its definition grades it in parts (`ComponentDefinition.groups`, a crossword's words), where a slot may
 * sit in several groups.
 *
 * Rules (n = items in the group, c = correct items, P = points). An item is a slot, or several slots that count
 * together (`ScoringGroup.items`, a row of a grid with several ticks): right when all of them are.
 * - `all-correct`: max P; score P when c = n, else 0. Feedback never shows which slot is wrong: a wrong group shows only
 *   its verdict, a right one marks every answered slot right too, unless it grades one part of its component.
 * - `per-slot`: max P x n; score P x c.
 * - `proportional`: max P; score P x c / n (exact, not rounded).
 * An item of several slots gets the verdict, never its slots: which of them is wrong stays hidden.
 *
 * Selection slots (flags, e.g. options of a multiple-answer choice, marks, a word coloured as one of several kinds, and
 * counts, how many parts of a shape are painted in a colour): an unselected one gets no verdict, is right when it should
 * stay so, and a group whose slots are all unselected scores 0 with verdict `empty`.
 */
export type ScoringRule = 'all-correct' | 'per-slot' | 'proportional';

export const SCORING_RULES: readonly ScoringRule[] = ['all-correct', 'per-slot', 'proportional'];

/** Slots of a group that count together as one item (a row of a grid with several ticks). */
export interface ScoringItem {
  /** Opaque id, as the view names it. */
  readonly id: string;
  /** Slot ids in reading order. */
  readonly slots: readonly string[];
}

export interface ScoringGroup {
  readonly id: string;
  readonly rule: ScoringRule;
  readonly points: number;
  /** Slot ids in reading order. */
  readonly slots: readonly string[];
  /** View page id the group belongs to. */
  readonly page: string;
  /**
   * What the rule counts where an item is more than one slot (`ComponentDefinition.items`): every slot of the group in
   * exactly one item. Absent, as in keys written before it: each slot is an item.
   */
  readonly items?: readonly ScoringItem[];
}

/** How many items a group counts: its slots, unless it says otherwise. */
export const itemCount = (group: Pick<ScoringGroup, 'slots' | 'items'>): number =>
  (group.items ?? group.slots).length;

/** Group maximum for a rule and the number of items it counts. */
export function groupMax(rule: ScoringRule, points: number, items: number): number {
  return rule === 'per-slot' ? points * items : points;
}
