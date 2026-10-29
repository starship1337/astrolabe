/**
 * What the player chrome shows, read from the DOM, and what it should show, derived from engine results: the result
 * summary and the live-region announcement; plus the feedback the player pushes to each element. What one element
 * shows is its driver's business (`read` and `expected`, testing/driver.ts). Comparing plain objects gives readable
 * diffs. Test-only (excluded from the build).
 */
import {
  type CheckResponse,
  type ElementFeedback,
  type GradeResult,
  type GroupVerdict,
  roundScore,
  type SubmitResponse,
  type Translate,
} from '@astrolabe/core';
import { type ComponentModel, isVisible, text } from '../../testing/driver.js';

const VERDICTS: readonly GroupVerdict[] = ['correct', 'partial', 'incorrect', 'empty'];

/** The feedback the player pushes to one element for a result. */
export function feedbackOf(component: ComponentModel, result: GradeResult): ElementFeedback {
  const slots: Record<string, 'correct' | 'incorrect'> = {};
  for (const id of component.slots) {
    const verdict = result.slots[id];
    if (verdict !== undefined) slots[id] = verdict;
  }
  return { slots, group: result.groups.find((g) => g.id === component.id)?.verdict ?? null };
}

export interface SummaryShown {
  readonly title: string;
  readonly score: string | null;
  readonly counts: readonly { readonly verdict: string; readonly text: string; readonly icon: boolean }[];
  readonly passed: string | null;
  /** The "handed in, results later" text when nothing is revealed. */
  readonly later: string | null;
}

export function readSummary(root: ShadowRoot): SummaryShown | null {
  const section = root.querySelector('.result');
  if (section === null) return null;
  const score = section.querySelector('.score');
  return {
    title: text(section.querySelector('.result-title')),
    score: score === null ? null : text(score),
    counts: [...section.querySelectorAll<HTMLElement>('.counts li')].map((li) => ({
      verdict: li.dataset.verdict ?? '',
      text: text(li),
      icon: isVisible(li.querySelector('svg')),
    })),
    passed: section.querySelector('.passed') ? text(section.querySelector('.passed')) : null,
    later: score === null ? text(section.querySelector('p')) : null,
  };
}

const scoreText = (t: Translate, result: GradeResult) =>
  t('result.score', { score: roundScore(result.score), max: roundScore(result.max) });

/** The summary and the live-region announcement the player chrome shows for a response, in its UI locale. */
export function expectedSummary(
  response: CheckResponse | SubmitResponse,
  t: Translate,
): { readonly summary: SummaryShown; readonly announcement: string } {
  const result = response.result;
  const passed = 'passed' in response ? response.passed : null;
  const passedText = passed === null ? null : t(passed ? 'result.passed' : 'result.notPassed');
  if (result === null) {
    const later = `${t('result.submitted')} ${t('result.later')}`;
    return {
      summary: { title: t('result.title'), score: null, counts: [], passed: null, later },
      announcement: later,
    };
  }
  const shown = VERDICTS.filter((v) => result.counts[v] > 0);
  const announcement = [
    t('result.announce', { score: scoreText(t, result) }),
    ...shown.map((v) => t('result.countAnnounce', { verdict: t(`verdict.${v}`), count: result.counts[v] })),
    ...(passedText === null ? [] : [passedText]),
  ].join(' ');
  return {
    summary: {
      title: t('result.title'),
      score: scoreText(t, result),
      counts: shown.map((v) => ({
        verdict: v,
        text: t('result.count', { verdict: t(`verdict.${v}`), count: result.counts[v] }),
        icon: true,
      })),
      passed: passedText,
      later: null,
    },
    announcement,
  };
}
