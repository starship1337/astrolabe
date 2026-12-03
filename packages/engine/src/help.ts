/**
 * Help over an answer key: the feedback texts and explanations a result brings, and the next hint of an interaction
 * or a page. Pure functions, shared by `localChecker` and the grading endpoint, so both answer the same.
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
  type ResultHelp,
} from '@astl/core';

/**
 * Whether a check or the hand-in brings feedback texts and explanations under a policy: after a check when the policy
 * says `check`; at the hand-in when it says `check` or `submit`, and only with the answers (`reveal: 'answers'`), as a
 * feedback text names the right answer as surely as a solution does.
 */
export function helpShown(
  policy: AttemptPolicy,
  moment: 'check' | 'submit',
): { readonly feedback: boolean; readonly explanations: boolean } {
  const help = helpPolicy(policy);
  const shown = (when: HelpMoment): boolean =>
    moment === 'check' ? when === 'check' : when !== 'never' && policy.reveal === 'answers';
  return { feedback: shown(help.feedback), explanations: shown(help.explanations) };
}

/** The view attributes (`HELP_ATTRIBUTES`) for what an element or page offers: only those with something to say. */
export function helpAttributes(help: ElementHelp): Record<string, string> {
  const out: Record<string, string> = {};
  if (help.hints.length > 0) out.hints = help.hints.map(String).join(' ');
  if (help.explanation) out.explanation = '';
  if (help.feedback.length > 0) out.feedback = help.feedback.join(' ');
  return out;
}

const feedbackVariant = (verdict: GroupVerdict): FeedbackVariant =>
  verdict === 'empty' ? 'omitted' : verdict;

const own = (key: AnswerKey, id: string): KeyHelp | undefined =>
  key.help !== undefined && Object.hasOwn(key.help, id) ? key.help[id] : undefined;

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

/** Whether `id` is a graded view element of the key: what a check of one interaction may name. */
export function isGradedElement(key: AnswerKey, id: string): boolean {
  return [...elementsOf(key).values()].includes(id);
}

/**
 * Whether `ids` name graded view elements of the key, each of them: what a check of a Check element's questions may
 * name (at least one, and no more than the key has).
 */
export function areGradedElements(key: AnswerKey, ids: unknown): ids is readonly string[] {
  if (!Array.isArray(ids) || ids.length === 0) return false;
  const graded = new Set(elementsOf(key).values());
  return ids.length <= graded.size && ids.every((id) => typeof id === 'string' && graded.has(id));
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
 * The help a result brings, for what it graded: each graded element's feedback for its verdict and its explanation,
 * and, unless one element or a Check element's questions were checked (`element`), each graded page's own, its
 * feedback picked by the page's overall verdict. `shown` says which of the two the policy gives now (`helpShown`).
 * Empty parts are left out.
 */
export function resultHelp(
  key: AnswerKey,
  result: GradeResult,
  shown: { readonly feedback: boolean; readonly explanations: boolean },
  element?: string | readonly string[],
): ResultHelp {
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

/** How many hints an element or a page has. */
export function hintCount(key: AnswerKey, id: string): number {
  const hints = own(key, id)?.hints;
  return Array.isArray(hints) ? hints.length : 0;
}

/** The hint after the first `used` ones of an element or a page; null when there is none. */
export function nextHint(key: AnswerKey, id: string, used: number): HintResponse | null {
  const hints = own(key, id)?.hints ?? [];
  const hint = Number.isInteger(used) && used >= 0 ? hints[used] : undefined;
  if (hint === undefined) return null;
  return { html: hint.html, index: used, left: hints.length - used - 1, cost: hint.cost };
}
