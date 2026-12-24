/**
 * Grading: pure and synchronous. Answers are untrusted (malformed = unanswered); a malformed key is a host error and
 * throws a TypeError.
 */
import {
  type AnswerKey,
  type Answers,
  FLAG_SELECTED,
  fitsAnswer,
  type GradeOptions,
  type GradeResult,
  type GroupResult,
  type GroupVerdict,
  groupMax,
  isAnswerKey,
  itemCount,
  type KeySlot,
  SCORING_RULES,
  type Score,
  type ScoringGroup,
  type ScoringItem,
  type SlotKind,
  type SlotVerdict,
  type Solution,
} from '@astl/core';
import { taskHelpOwners } from './help.js';
import { round6 } from './round.js';

export type SlotKinds = ReadonlyMap<string, SlotKind>;

function assertKey(key: AnswerKey): void {
  const valid =
    isAnswerKey(key) &&
    key.pages.every((p) => typeof p === 'string') &&
    key.groups.every(
      (g: Partial<ScoringGroup>) =>
        typeof g === 'object' &&
        g !== null &&
        typeof g.id === 'string' &&
        typeof g.page === 'string' &&
        SCORING_RULES.includes(g.rule as ScoringGroup['rule']) &&
        typeof g.points === 'number' &&
        Number.isFinite(g.points) &&
        g.points >= 0 &&
        Array.isArray(g.slots) &&
        g.slots.every((s) => typeof s === 'string') &&
        areItems(g.items, g.slots),
    );
  if (!valid) throw new TypeError('Invalid answer key');
}

/** Whether a group's `items` are absent, or have ids of their own and share its slots among them, each slot in one. */
function areItems(items: unknown, slots: readonly string[]): boolean {
  if (items === undefined) return true;
  if (!Array.isArray(items)) return false;
  const ids = new Set<unknown>();
  const left = new Set(slots);
  for (const item of items as readonly (Partial<ScoringItem> | null)[]) {
    if (typeof item?.id !== 'string' || !Array.isArray(item.slots) || item.slots.length === 0) return false;
    if (ids.has(item.id) || !item.slots.every((slot) => left.delete(slot))) return false;
    ids.add(item.id);
  }
  return left.size === 0;
}

function slotOf(key: AnswerKey, id: string, kinds: SlotKinds): { slot: KeySlot; kind: SlotKind } {
  const slot = Object.hasOwn(key.slots, id) ? key.slots[id] : undefined;
  if (slot === undefined) throw new TypeError(`Invalid answer key: unknown slot ${id}`);
  const kind = kinds.get(slot.kind);
  if (kind === undefined)
    throw new TypeError(`Invalid answer key: slot kind "${slot.kind}" is not registered`);
  // Only group slots get here: an open slot (an ungraded kind) is stored for the teacher and belongs to no group.
  if (kind.graded === false)
    throw new TypeError(`Invalid answer key: slot ${id} is of the ungraded kind "${slot.kind}"`);
  if (typeof slot.key !== 'object' || slot.key === null || !kind.isKey(slot.key)) {
    throw new TypeError(`Invalid answer key: slot ${id} has an invalid ${slot.kind} key`);
  }
  return { slot, kind };
}

/**
 * The answer for a slot, or null when it is unanswered (missing, not a string, empty or longer than its kind allows,
 * in code points).
 */
function answerOf(answers: object, id: string, kind: string): string | null {
  const value: unknown = Object.hasOwn(answers, id) ? (answers as Record<string, unknown>)[id] : undefined;
  return typeof value === 'string' && value !== '' && fitsAnswer(value, kind) ? value : null;
}

/** The view element a group belongs to: the component of its slots (`KeySlot.group`). */
function elementOf(key: AnswerKey, group: ScoringGroup): string | undefined {
  const first = group.slots[0];
  return first !== undefined && Object.hasOwn(key.slots, first) ? key.slots[first]?.group : undefined;
}

function groupsFor(key: AnswerKey, options: GradeOptions): readonly ScoringGroup[] {
  const { page, element } = options;
  const elements = options.elements === undefined ? null : new Set(options.elements);
  return key.groups.filter((g) => {
    if (page !== undefined && g.page !== page) return false;
    if (element === undefined && elements === null) return true;
    const owner = elementOf(key, g);
    return owner !== undefined && (owner === element || (elements?.has(owner) ?? false));
  });
}

/**
 * The fraction of its maximum each group loses for the hints used (`GradeOptions.hintsUsed`): the costs of the first
 * n hints of its element, of its page and of each task whose help is for its element. Counts that are not positive
 * integers use nothing.
 */
function hintCosts(key: AnswerKey, used: Readonly<Record<string, number>>): (group: ScoringGroup) => number {
  const spent = (id: string | undefined): number => {
    if (id === undefined || !Object.hasOwn(used, id)) return 0;
    const n = used[id];
    if (typeof n !== 'number' || !Number.isInteger(n) || n <= 0) return 0;
    const hints = key.help !== undefined && Object.hasOwn(key.help, id) ? key.help[id]?.hints : undefined;
    if (hints === undefined) return 0;
    if (!Array.isArray(hints) || !hints.every((h) => isCost((h as { cost?: unknown })?.cost))) {
      throw new TypeError(`Invalid answer key: the hints of ${id} have invalid costs`);
    }
    return hints.slice(0, n).reduce((sum, h) => sum + h.cost, 0);
  };
  const tasks = new Map<string, string[]>();
  for (const [task, elements] of taskHelpOwners(key)) {
    for (const element of elements) tasks.set(element, [...(tasks.get(element) ?? []), task]);
  }
  return (group) => {
    const element = elementOf(key, group);
    const ofTasks = (element === undefined ? [] : (tasks.get(element) ?? [])).reduce(
      (sum, t) => sum + spent(t),
      0,
    );
    return spent(element) + spent(group.page) + ofTasks;
  };
}

const isCost = (x: unknown): x is number => typeof x === 'number' && x >= 0 && x <= 1;

interface GroupOutcome {
  readonly result: GroupResult;
  readonly visible: Readonly<Record<string, SlotVerdict>>;
}

interface SlotOutcome {
  readonly id: string;
  readonly answered: boolean;
  readonly correct: boolean;
}

/** The verdict of each item of a group, by id: right when all its slots are; a wrong one may have no answer at all. */
function itemVerdicts(
  items: readonly ScoringItem[],
  outcomes: readonly SlotOutcome[],
): Record<string, GroupVerdict> {
  const bySlot = new Map(outcomes.map((o) => [o.id, o]));
  return Object.fromEntries(
    items.map((item) => {
      const own = item.slots.map((slot) => bySlot.get(slot));
      const verdict = own.every((o) => o?.correct)
        ? 'correct'
        : own.some((o) => o?.answered)
          ? 'incorrect'
          : 'empty';
      return [item.id, verdict];
    }),
  );
}

function gradeGroup(group: ScoringGroup, key: AnswerKey, answers: object, kinds: SlotKinds): GroupOutcome {
  const outcomes: SlotOutcome[] = [];
  for (const id of group.slots) {
    const { slot, kind } = slotOf(key, id, kinds);
    const lang = typeof slot.key.lang === 'string' ? slot.key.lang : key.lang;
    const answer = answerOf(answers, id, slot.kind);
    let isAnswered: boolean;
    let isCorrect: boolean;
    if (kind.selection) {
      // Selection slots: an unselected flag is right when it should stay unselected.
      isAnswered = answer === FLAG_SELECTED;
      isCorrect = isAnswered === kind.isCorrect(slot.key, FLAG_SELECTED, { lang });
    } else {
      isAnswered = answer !== null;
      isCorrect = answer !== null && kind.isCorrect(slot.key, answer, { lang });
    }
    outcomes.push({ id, answered: isAnswered, correct: isCorrect });
  }

  // What the rule counts: the group's items, or its slots.
  const items = group.items === undefined ? null : itemVerdicts(group.items, outcomes);
  const n = itemCount(group);
  const correct =
    items === null
      ? outcomes.filter((o) => o.correct).length
      : Object.values(items).filter((v) => v === 'correct').length;
  const points = group.points;
  const max = groupMax(group.rule, points, n);
  let score = 0;
  let verdict: GroupVerdict;
  if (outcomes.every((o) => !o.answered)) {
    verdict = 'empty';
  } else {
    const all = correct === n;
    if (group.rule === 'all-correct') {
      score = all ? points : 0;
      verdict = all ? 'correct' : 'incorrect';
    } else {
      score = group.rule === 'per-slot' ? points * correct : (points * correct) / n;
      verdict = all ? 'correct' : correct === 0 ? 'incorrect' : 'partial';
    }
  }

  const visible: Record<string, SlotVerdict> = {};
  // Multi-slot all-correct groups never show which slot is wrong: a wrong one shows only the group verdict. A right
  // one marks every answered slot right, as the other rules do, since nothing is left to find out; a part of a
  // component graded in parts (a crossword's word) keeps its verdict to the part. Items keep theirs to themselves.
  const whole = group.id === elementOf(key, group);
  const hidden =
    items !== null || (group.rule === 'all-correct' && n > 1 && (verdict !== 'correct' || !whole));
  if (verdict !== 'empty' && !hidden) {
    for (const o of outcomes) if (o.answered) visible[o.id] = o.correct ? 'correct' : 'incorrect';
  }
  const result: GroupResult = { id: group.id, verdict, score, max };
  return { result: items === null || verdict === 'empty' ? result : { ...result, items }, visible };
}

export function gradeKey(
  key: AnswerKey,
  answers: Answers,
  options: GradeOptions,
  kinds: SlotKinds,
): GradeResult {
  assertKey(key);
  const input: object = typeof answers === 'object' && answers !== null ? answers : {};
  const groups = groupsFor(key, options);
  // A check of one element (or of a Check element's questions) reports its page's score of those only.
  const graded = new Set(groups.map((g) => g.page));
  const pageIds =
    options.element !== undefined || options.elements !== undefined
      ? key.pages.filter((p) => graded.has(p))
      : options.page === undefined
        ? key.pages
        : key.pages.filter((p) => p === options.page);
  const costOf = options.hintsUsed === undefined ? null : hintCosts(key, options.hintsUsed);
  const pageTotals = new Map<string, { score: number; max: number }>(
    pageIds.map((p) => [p, { score: 0, max: 0 }]),
  );
  const slots: Record<string, SlotVerdict> = {};
  const results: GroupResult[] = [];
  const counts = { correct: 0, partial: 0, incorrect: 0, empty: 0 };
  let score = 0;
  let max = 0;
  for (const group of groups) {
    const outcome = gradeGroup(group, key, input, kinds);
    const cost = costOf?.(group) ?? 0;
    // Hints lower the score, never the verdict: the answer is still right.
    const lowered = round6(Math.max(0, outcome.result.score - cost * outcome.result.max));
    const result = cost > 0 ? { ...outcome.result, score: lowered } : outcome.result;
    const visible = outcome.visible;
    results.push(result);
    Object.assign(slots, visible);
    counts[result.verdict]++;
    score += result.score;
    max += result.max;
    const total = pageTotals.get(group.page);
    if (total !== undefined) {
      total.score += result.score;
      total.max += result.max;
    }
  }
  const pages: Record<string, Score> = {};
  for (const [id, total] of pageTotals) pages[id] = { score: round6(total.score), max: round6(total.max) };
  return {
    score: round6(score),
    max: round6(max),
    correct: groups.length > 0 && counts.correct === groups.length,
    slots,
    groups: results,
    pages,
    counts: { ...counts, total: groups.length },
  };
}

export function solutionOf(key: AnswerKey, options: GradeOptions, kinds: SlotKinds): Solution {
  assertKey(key);
  const out: Record<string, string> = {};
  for (const group of groupsFor(key, options)) {
    for (const id of group.slots) {
      const { slot, kind } = slotOf(key, id, kinds);
      const value = kind.solution(slot.key);
      if (value !== '') out[id] = value;
    }
  }
  return out;
}
