/**
 * Help over an answer key: the feedback texts, the explanations, the rubrics and the advice by score a result brings,
 * and the next hint of an interaction, a page or a task. Pure functions, shared by `localChecker` and the grading
 * endpoint, so both answer the same.
 */
import {
  type AnswerKey,
  type AttemptPolicy,
  type ElementHelp,
  type Feedback,
  type FeedbackVariant,
  type GradeResult,
  type GroupVerdict,
  type HelpMoment,
  type HintResponse,
  helpPolicy,
  type KeyHelp,
  type KeyRubric,
  type ResultHelp,
  RUBRIC_PARTS,
  type Rubric,
  type RubricPart,
  type Score,
  type ScoreAdvice,
  type ScoreBand,
  scoreBandOf,
} from '@astl/core';
import { round6 } from './round.js';

/** What a result may bring with it. */
export interface HelpShown {
  readonly feedback: boolean;
  readonly explanations: boolean;
  readonly rubrics: boolean;
}

/**
 * Whether a check or the hand-in brings feedback texts, explanations and rubrics under a policy: after a check when the
 * policy says `check`; at the hand-in when it says `check` or `submit`. Feedback texts and explanations come at the
 * hand-in with the answers only (`reveal: 'answers'`), as a feedback text names the right answer as surely as a
 * solution does; rubrics come unless nothing is revealed (their default already asks for the answers, `helpPolicy`).
 */
export function helpShown(policy: AttemptPolicy, moment: 'check' | 'submit'): HelpShown {
  const help = helpPolicy(policy);
  const shown = (when: HelpMoment, revealed: boolean): boolean =>
    moment === 'check' ? when === 'check' : when !== 'never' && revealed;
  const answers = policy.reveal === 'answers';
  return {
    feedback: shown(help.feedback, answers),
    explanations: shown(help.explanations, answers),
    rubrics: shown(help.rubrics, policy.reveal !== 'nothing'),
  };
}

/** What a rubric has for a student to compare an answer with (`RUBRIC_ATTRIBUTE` in the view); empty for nothing. */
export const rubricParts = (rubric: KeyRubric): readonly RubricPart[] =>
  RUBRIC_PARTS.filter((part) =>
    part === 'criteria' ? rubric.criteria.length > 0 : rubric.modelAnswer !== null,
  );

/** The view attributes (`HELP_ATTRIBUTES`) for what an element or page offers: only those with something to say. */
export function helpAttributes(help: ElementHelp): Record<string, string> {
  const out: Record<string, string> = {};
  if (help.hints.length > 0) out.hints = help.hints.map(String).join(' ');
  if (help.hintImportance?.some((level) => level !== 'normal'))
    out['hint-importance'] = help.hintImportance.join(' ');
  if (help.explanation) out.explanation = '';
  if (help.feedback.length > 0) out.feedback = help.feedback.join(' ');
  return out;
}

const feedbackVariant = (verdict: GroupVerdict): FeedbackVariant =>
  verdict === 'empty' ? 'omitted' : verdict;

const own = (key: AnswerKey, id: string): KeyHelp | undefined =>
  key.help !== undefined && Object.hasOwn(key.help, id) ? key.help[id] : undefined;

/**
 * The tasks' help: the key's help entries that name the questions they are for (`KeyHelp.elements`, a task's Check
 * element id), with those questions. A key whose `elements` is not a list of strings is invalid.
 */
export function taskHelpOwners(key: AnswerKey): Map<string, readonly string[]> {
  const out = new Map<string, readonly string[]>();
  for (const [id, help] of Object.entries(key.help ?? {})) {
    const elements = (help as { elements?: unknown }).elements;
    if (elements === undefined) continue;
    if (!Array.isArray(elements) || elements.length === 0 || !elements.every((e) => typeof e === 'string')) {
      throw new TypeError(`Invalid answer key: the help of ${id} names its questions wrongly`);
    }
    out.set(id, elements);
  }
  return out;
}

/** The view element of every group (the component of its slots), by group id. */
function elementsOf(key: AnswerKey): Map<string, string> {
  const out = new Map<string, string>();
  for (const group of key.groups) {
    const first = group.slots[0];
    const element =
      first !== undefined && Object.hasOwn(key.slots, first) ? key.slots[first]?.group : undefined;
    if (element !== undefined) out.set(group.id, element);
  }
  return out;
}

/**
 * Whether a check may name these view elements (`CheckRequest.element`, `elements`): each a graded one of the key or,
 * where checks bring rubrics, an open answer with something to compare it with; at least one, and no more than there are.
 */
export function mayCheck(key: AnswerKey, policy: AttemptPolicy, ids: unknown): ids is readonly string[] {
  if (!Array.isArray(ids) || ids.length === 0) return false;
  const known = new Set(elementsOf(key).values());
  if (helpShown(policy, 'check').rubrics) {
    for (const [id, rubric] of Object.entries(key.rubrics ?? {}))
      if (rubricParts(rubric).length > 0) known.add(id);
  }
  return ids.length <= known.size && ids.every((id) => typeof id === 'string' && known.has(id));
}

/**
 * One verdict for several groups (an element graded in parts, a page): nothing answered is `empty`, everything right
 * `correct`, something right `partial`, else `incorrect`.
 */
function overall(verdicts: readonly GroupVerdict[]): GroupVerdict {
  if (verdicts.every((v) => v === 'empty')) return 'empty';
  if (verdicts.every((v) => v === 'correct')) return 'correct';
  return verdicts.some((v) => v === 'correct' || v === 'partial') ? 'partial' : 'incorrect';
}

/** The text for a verdict; a partial one without its own text gets the `incorrect` one. */
function feedbackFor(help: KeyHelp, verdict: GroupVerdict): Feedback | null {
  const variant = feedbackVariant(verdict);
  const html = help.feedback[variant] ?? (variant === 'partial' ? help.feedback.incorrect : undefined);
  return typeof html === 'string' ? { variant, html } : null;
}

/**
 * What a result brings, for what was checked: `shown` says what the policy gives now (`helpShown`), `element` which
 * elements were named, if any, `whole` the result of all the answers when the check says it completes the others
 * (`CheckRequest.complete`). Empty parts are left out.
 * - Feedback and explanations: each graded element's feedback for its verdict and its explanation; each task's whose
 *   questions were all graded, by their overall verdict, unless one element was checked or a Check element's questions
 *   other than the task's own; and, unless either was checked, each graded page's own, its feedback picked by the
 *   page's overall verdict.
 * - Rubrics: those of the open answers named, or of every one on the pages checked.
 * - Advice by score, whatever the policy shows besides: unless elements were named, each page's own that was graded, by
 *   its points; and the document's, by those of everything, once every page was graded or in `whole`. None while points
 *   that wait for a teacher (`GradeResult.openPoints`) could still bring another.
 */
export function resultHelp(
  key: AnswerKey,
  result: GradeResult,
  shown: HelpShown,
  element?: string | readonly string[],
  whole?: GradeResult,
): ResultHelp {
  return {
    ...resultTexts(key, result, shown, element),
    ...resultRubrics(key, result, shown, element),
    ...resultAdvice(key, element === undefined ? result : null, whole),
  };
}

function resultAdvice(
  key: AnswerKey,
  checked: GradeResult | null,
  whole: GradeResult | undefined,
): Pick<ResultHelp, 'advice'> {
  if (key.scoreBands === undefined) return {};
  const { document = [], pages = {} } = key.scoreBands;
  const scores = checked?.pages ?? {};
  const all = whole ?? (key.pages.every((page) => Object.hasOwn(scores, page)) ? checked : null);
  const text = all === null ? undefined : settledBand(document, all, all.openPoints?.waiting)?.html;
  const waiting = waitingByPage(key, checked);
  const texts: Record<string, string> = {};
  for (const [page, score] of Object.entries(scores)) {
    const band = Object.hasOwn(pages, page) ? settledBand(pages[page] ?? [], score, waiting.get(page)) : null;
    if (band !== null) texts[page] = band.html;
  }
  const advice: ScoreAdvice = {
    ...(text === undefined ? {} : { document: text }),
    ...(Object.keys(texts).length === 0 ? {} : { pages: texts }),
  };
  return Object.keys(advice).length === 0 ? {} : { advice };
}

/** The band a score is in whatever the points that wait will be; null while they could move it to another. */
function settledBand<T extends ScoreBand>(bands: readonly T[], { score, max }: Score, waiting = 0): T | null {
  const total = round6(max + waiting);
  const least = scoreBandOf(bands, { score, max: total });
  return least === scoreBandOf(bands, { score: round6(score + waiting), max: total }) ? least : null;
}

/** The points of a result that wait for a teacher, by view page. */
function waitingByPage(key: AnswerKey, result: GradeResult | null): ReadonlyMap<string, number> {
  const out = new Map<string, number>();
  for (const [id, { score, max }] of Object.entries(result?.openPoints?.slots ?? {})) {
    const page = Object.hasOwn(key.slots, id) ? key.slots[id]?.page : undefined;
    if (page !== undefined && score === null) out.set(page, round6((out.get(page) ?? 0) + max));
  }
  return out;
}

function resultRubrics(
  key: AnswerKey,
  result: GradeResult,
  shown: HelpShown,
  element: string | readonly string[] | undefined,
): Pick<ResultHelp, 'rubrics'> {
  if (key.rubrics === undefined || !shown.rubrics) return {};
  const named = element === undefined ? null : new Set([element].flat());
  const pageOf = new Map(Object.values(key.slots).map((slot) => [slot.group, slot.page]));
  const checked = (id: string): boolean =>
    named === null ? Object.hasOwn(result.pages, pageOf.get(id) ?? '') : named.has(id);
  const rubrics: Record<string, Rubric> = {};
  for (const [id, rubric] of Object.entries(key.rubrics)) {
    if (!checked(id) || rubricParts(rubric).length === 0) continue;
    // Part by part, so that nothing else of the key ever goes along: the points and the note are the grader's.
    const criteria = rubric.criteria.map((criterion) => ({ id: criterion.id, html: criterion.html }));
    rubrics[id] = { modelAnswer: rubric.modelAnswer, criteria };
  }
  return Object.keys(rubrics).length === 0 ? {} : { rubrics };
}

function resultTexts(
  key: AnswerKey,
  result: GradeResult,
  shown: HelpShown,
  element: string | readonly string[] | undefined,
): Pick<ResultHelp, 'feedback' | 'explanations'> {
  if (key.help === undefined || (!shown.feedback && !shown.explanations)) return {};
  const elements = elementsOf(key);
  const pageOf = new Map(key.groups.map((g) => [g.id, g.page]));
  const byElement = new Map<string, GroupVerdict[]>();
  const byPage = new Map<string, GroupVerdict[]>();
  for (const group of result.groups) {
    const add = (map: Map<string, GroupVerdict[]>, id: string | undefined) => {
      if (id !== undefined) map.set(id, [...(map.get(id) ?? []), group.verdict]);
    };
    add(byElement, elements.get(group.id));
    add(byPage, pageOf.get(group.id));
  }
  const feedback: Record<string, Feedback> = {};
  const explanations: Record<string, string> = {};
  const give = (id: string, verdicts: readonly GroupVerdict[]) => {
    const help = own(key, id);
    if (help === undefined) return;
    const text = shown.feedback ? feedbackFor(help, overall(verdicts)) : null;
    if (text !== null) feedback[id] = text;
    if (shown.explanations && typeof help.explanation === 'string') explanations[id] = help.explanation;
  };
  for (const [id, verdicts] of byElement) give(id, verdicts);
  if (typeof element !== 'string') {
    const checked = element === undefined ? null : new Set(element);
    for (const [id, owned] of taskHelpOwners(key)) {
      if (checked !== null && (checked.size !== owned.length || !owned.every((e) => checked.has(e))))
        continue;
      const verdicts = owned.map((e) => byElement.get(e));
      if (verdicts.every((v) => v !== undefined)) give(id, verdicts.flat());
    }
  }
  if (element === undefined) {
    for (const page of Object.keys(result.pages)) {
      const verdicts = byPage.get(page);
      if (verdicts !== undefined) give(page, verdicts);
    }
  }
  return {
    ...(Object.keys(feedback).length === 0 ? {} : { feedback }),
    ...(Object.keys(explanations).length === 0 ? {} : { explanations }),
  };
}

/** How many hints an element, a page or a task (by its Check element's id) has. */
export function hintCount(key: AnswerKey, id: string): number {
  const hints = own(key, id)?.hints;
  return Array.isArray(hints) ? hints.length : 0;
}

/** The hint after the first `used` ones of an element, a page or a task; null when there is none. */
export function nextHint(key: AnswerKey, id: string, used: number): HintResponse | null {
  const hints = own(key, id)?.hints ?? [];
  const hint = Number.isInteger(used) && used >= 0 ? hints[used] : undefined;
  if (hint === undefined) return null;
  return { html: hint.html, index: used, left: hints.length - used - 1, cost: hint.cost };
}
