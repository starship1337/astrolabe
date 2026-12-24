/**
 * What the player chrome shows, read from the DOM, and what it should show, derived from engine results: the result
 * summary and the live-region announcement; plus the feedback the player pushes to each element. What one element
 * shows is its driver's business (`read` and `expected`, testing/driver.ts). Comparing plain objects gives readable
 * diffs. Test-only (excluded from the build).
 */
import {
  type AnswerKey,
  type Answers,
  type CheckResponse,
  type ElementFeedback,
  type GradeResult,
  type GroupVerdict,
  roundScore,
  type SubmitResponse,
  type Translate,
} from '@astl/core';
import { type ComponentModel, isVisible, text } from '../../testing/driver.js';

const VERDICTS: readonly GroupVerdict[] = ['correct', 'partial', 'incorrect', 'empty'];

/** The feedback the player pushes to one element for a result. */
export function feedbackOf(component: ComponentModel, result: GradeResult): ElementFeedback {
  const slots: Record<string, 'correct' | 'incorrect'> = {};
  for (const id of component.slots) {
    const verdict = result.slots[id];
    if (verdict !== undefined) slots[id] = verdict;
  }
  const own = result.groups.find((g) => g.id === component.id);
  const group = own?.verdict ?? null;
  // Where slots count together (the rows of a grid with several ticks), the verdicts of those items too.
  if (component.groups.length === 0)
    return { slots, group, ...(own?.items === undefined ? {} : { items: own.items }) };
  // Graded in parts: the verdicts of its groups, as the player gives them.
  const parts = result.groups.filter((g) => component.groups.includes(g.id));
  return { slots, group, groups: Object.fromEntries(parts.map((g) => [g.id, g.verdict])) };
}

/** What is left of an element's feedback once the student changed `slots`: all but their verdicts and the group's. */
export function feedbackAfterEdit(
  key: AnswerKey,
  { slots, items = {} }: ElementFeedback,
  edited: readonly string[],
): ElementFeedback {
  const counted = key.groups
    .flatMap((g) => g.items ?? [])
    .filter((i) => i.slots.some((s) => edited.includes(s)));
  return {
    slots: Object.fromEntries(Object.entries(slots).filter(([id]) => !edited.includes(id))),
    group: null,
    items: Object.fromEntries(Object.entries(items).filter(([id]) => !counted.some((i) => i.id === id))),
  };
}

export interface SummaryShown {
  readonly title: string;
  readonly score: string | null;
  readonly counts: readonly { readonly verdict: string; readonly text: string; readonly icon: boolean }[];
  /** The line about answers for the teacher (open slots), if any. */
  readonly teacher: string | null;
  /** The practice-only line: nothing graded and nothing for the teacher. */
  readonly practice: string | null;
  readonly passed: string | null;
  /** The "handed in, results later" text when nothing is revealed. */
  readonly later: string | null;
}

export function readSummary(root: ShadowRoot): SummaryShown | null {
  const section = root.querySelector('.result');
  if (section === null) return null;
  const score = section.querySelector('.score');
  const teacher = section.querySelector('.teacher');
  const practice = section.querySelector('.practice');
  return {
    title: text(section.querySelector('.result-title')),
    score: score === null ? null : text(score),
    counts: [...section.querySelectorAll<HTMLElement>('.counts li')].map((li) => ({
      verdict: li.dataset.verdict ?? '',
      text: text(li),
      icon: isVisible(li.querySelector('svg')),
    })),
    teacher: teacher === null ? null : text(teacher),
    practice: practice === null ? null : text(practice),
    passed: section.querySelector('.passed') ? text(section.querySelector('.passed')) : null,
    later: score === null && teacher === null && practice === null ? text(section.querySelector('p')) : null,
  };
}

const scoreText = (t: Translate, result: GradeResult) =>
  t('result.score', { score: roundScore(result.score), max: roundScore(result.max) });

/** Open slots of a fixture (`Metadata.open`: stored for the teacher) and how many of them `answers` fills. */
export interface OpenAnswers {
  readonly slots: number;
  readonly answered: number;
}

export function openAnswersOf(open: readonly string[], answers: Answers): OpenAnswers {
  return { slots: open.length, answered: open.filter((id) => (answers[id] ?? '') !== '').length };
}

/**
 * The summary and the live-region announcement the player chrome shows for a response, in its UI locale. With open
 * slots, a line about the teacher's answers; with nothing graded beside them, no score; with nothing graded and no
 * open slots, the practice-only line instead of a score.
 */
export function expectedSummary(
  response: CheckResponse | SubmitResponse,
  t: Translate,
  open: OpenAnswers = { slots: 0, answered: 0 },
): { readonly summary: SummaryShown; readonly announcement: string } {
  const result = response.result;
  const passed = 'passed' in response ? response.passed : null;
  if (result === null) {
    const later = `${t('result.submitted')} ${t('result.later')}`;
    return {
      summary: {
        title: t('result.title'),
        score: null,
        counts: [],
        teacher: null,
        practice: null,
        passed: null,
        later,
      },
      announcement: later,
    };
  }
  const scored = result.max > 0;
  const passedText = passed === null || !scored ? null : t(passed ? 'result.passed' : 'result.notPassed');
  const teacher =
    open.slots === 0
      ? null
      : !('submittedAt' in response)
        ? t('result.teacher.unchecked')
        : result.max === 0
          ? t('result.teacher.sent')
          : t('result.teacher.count', { count: open.answered });
  const practice = scored || open.slots > 0 ? null : t('result.practice');
  const shown = scored ? VERDICTS.filter((v) => result.counts[v] > 0) : [];
  const announcement = [
    ...(scored ? [t('result.announce', { score: scoreText(t, result) })] : []),
    ...shown.map((v) => t('result.countAnnounce', { verdict: t(`verdict.${v}`), count: result.counts[v] })),
    ...(teacher === null ? [] : [teacher]),
    ...(practice === null ? [] : [practice]),
    ...(passedText === null ? [] : [passedText]),
  ].join(' ');
  return {
    summary: {
      title: t('result.title'),
      score: scored ? scoreText(t, result) : null,
      counts: shown.map((v) => ({
        verdict: v,
        text: t('result.count', { verdict: t(`verdict.${v}`), count: result.counts[v] }),
        icon: true,
      })),
      teacher,
      practice,
      passed: passedText,
      later: null,
    },
    announcement,
  };
}
