/**
 * Grading: pure and synchronous. Answers are untrusted (malformed = unanswered); a malformed key is a host error and
 * throws a TypeError, and so are points a person cannot have given (`GradeOptions.external`).
 */
import {
  type AnswerKey,
  type Answers,
  type ExternalScore,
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
  type OpenScore,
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

/** Whether a component on a page is among what is graded: everything, a page, an element or several. */
function scopeOf(options: GradeOptions): (page: string, owner: string | undefined) => boolean {
  const { page, element } = options;
  const elements = options.elements === undefined ? null : new Set(options.elements);
  return (on, owner) => {
    if (page !== undefined && on !== page) return false;
    if (element === undefined && elements === null) return true;
    return owner !== undefined && (owner === element || (elements?.has(owner) ?? false));
  };
}

function groupsFor(key: AnswerKey, options: GradeOptions): readonly ScoringGroup[] {
  const asked = scopeOf(options);
  return key.groups.filter((g) => asked(g.page, elementOf(key, g)));
}

/** An open answer whose rubric has points, at the slot that stands for its question. */
interface OpenAnswer extends OpenScore {
  readonly slot: string;
  readonly page: string;
}

/** The points a person gave, when a person can have given them. */
function givenTo(slot: string, given: ExternalScore, max: number): Pick<OpenAnswer, 'score' | 'by'> {
  const { points, by } = given ?? {};
  if (by !== 'teacher')
    throw new TypeError(`External scores: slot ${slot} does not say that a teacher gave it`);
  if (typeof points !== 'number' || !(points >= 0) || round6(points) > max) {
    throw new RangeError(`External scores: slot ${slot} takes 0 to ${max} points, not ${points}`);
  }
  return { score: round6(points), by };
}

/**
 * The open answers with points among what is graded, for a grade that asks for them (`GradeOptions.external`): each with
 * what it was given, or waiting. A question of several slots has its points once, at the one its score names or its
 * first.
 */
function openAnswers(key: AnswerKey, options: GradeOptions): readonly OpenAnswer[] {
  if (options.external === undefined) return [];
  const points = new Map<string, number>();
  for (const [question, rubric] of Object.entries(key.rubrics ?? {})) {
    const max: unknown = rubric?.points;
    if (typeof max !== 'number' || !Number.isFinite(max) || max < 0) {
      throw new TypeError(`Invalid answer key: the rubric of ${question} has invalid points`);
    }
    if (max > 0) points.set(question, round6(max));
  }
  const answers = new Map<string, OpenAnswer>();
  for (const [slot, given] of Object.entries(options.external)) {
    const own = Object.hasOwn(key.slots, slot) ? key.slots[slot] : undefined;
    const max = own && points.get(own.group);
    if (own === undefined || max === undefined) {
      throw new RangeError(`External scores: slot ${slot} takes no points`);
    }
    if (answers.has(own.group)) {
      throw new RangeError(`External scores: slot ${slot} is of a question that has its points already`);
    }
    answers.set(own.group, { slot, page: own.page, max, ...givenTo(slot, given, max) });
  }
  for (const [slot, { group, page }] of Object.entries(key.slots)) {
    const max = points.get(group);
    if (max !== undefined && !answers.has(group)) answers.set(group, { slot, page, max, score: null });
  }
  const asked = scopeOf(options);
  return [...answers].filter(([question, { page }]) => asked(page, question)).map(([, answer]) => answer);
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
  /** Without an answer it still wants: never a selection slot, which answers by being left too. */
  readonly missing: boolean;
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
    const isAnswered =
      answer !== null && (!kind.selection || (kind.selects?.(answer) ?? answer === FLAG_SELECTED));
    const isCorrect = isAnswered
      ? kind.isCorrect(slot.key, answer, { lang })
      : // A selection slot left unselected is right when it should stay so.
        kind.selection && kind.solution(slot.key) === '';
    outcomes.push({
      id,
      answered: isAnswered,
      correct: isCorrect,
      missing: !isAnswered && !kind.selection,
    });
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
  const whole = group.id === elementOf(key, group);
  let score = 0;
  let verdict: GroupVerdict;
  if (outcomes.every((o) => !o.answered)) {
    verdict = 'empty';
  } else {
    const all = correct === n;
    if (group.rule === 'all-correct') {
      score = all ? points : 0;
      // A part of a component (a crossword's word) shares slots with other parts, so the letters in it may all be
      // theirs: it has no answer until every slot of it has one.
      const unfinished = !whole && outcomes.some((o) => o.missing);
      verdict = all ? 'correct' : unfinished ? 'empty' : 'incorrect';
    } else {
      score = group.rule === 'per-slot' ? points * correct : (points * correct) / n;
      verdict = all ? 'correct' : correct === 0 ? 'incorrect' : 'partial';
    }
  }

  const visible: Record<string, SlotVerdict> = {};
  // Multi-slot all-correct groups never show which slot is wrong: a wrong one shows only the group verdict. A right
  // one marks every answered slot right, as the other rules do, since nothing is left to find out; a part of a
  // component graded in parts (a crossword's word) keeps its verdict to the part. Items keep theirs to themselves.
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
  const open = openAnswers(key, options);
  // A check of one element (or of a Check element's questions) reports its page's score of those only.
  const graded = new Set([...groups, ...open].map((g) => g.page));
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
  const add = (page: string, part: Score): void => {
    score += part.score;
    max += part.max;
    const total = pageTotals.get(page);
    if (total !== undefined) {
      total.score += part.score;
      total.max += part.max;
    }
  };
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
    add(group.page, result);
  }
  let waiting = 0;
  for (const { page, score: given, max: most } of open) {
    if (given === null) waiting += most;
    else add(page, { score: given, max: most });
  }
  const pages: Record<string, Score> = {};
  for (const [id, total] of pageTotals) pages[id] = { score: round6(total.score), max: round6(total.max) };
  return {
    score: round6(score),
    max: round6(max),
    correct:
      groups.length + open.length > 0 &&
      counts.correct === groups.length &&
      open.every((answer) => answer.score === answer.max),
    slots,
    groups: results,
    pages,
    counts: { ...counts, total: groups.length },
    ...(open.length === 0
      ? {}
      : {
          openPoints: {
            waiting: round6(waiting),
            slots: Object.fromEntries(open.map(({ slot, page: _, ...points }) => [slot, points])),
          },
        }),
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
