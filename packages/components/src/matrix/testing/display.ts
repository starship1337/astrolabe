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
  icuFormatter,
  roundScore,
  type SubmitResponse,
  type Translate,
} from '@astl/core';
import rubricEn from '../../../../player/src/messages/rubric/en.json' with { type: 'json' };
import rubricPl from '../../../../player/src/messages/rubric/pl.json' with { type: 'json' };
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
  /** The line about what came to compare open answers with, if anything did. */
  readonly compared: string | null;
  /** The practice-only line: nothing graded and nothing for the teacher. */
  readonly practice: string | null;
  readonly passed: string | null;
  /** The author's advice for the score of the whole document, if the response brought any. */
  readonly advice: string | null;
  /** The "handed in, results later" text when nothing is revealed. */
  readonly later: string | null;
}

const BLOCKS = 'p, li, h2, h3, h4, td, th';

/** What an author's content says, block by block: the text of each block that holds no other. */
function wordsOf(content: ParentNode & Node): string {
  const blocks = [...content.querySelectorAll(BLOCKS)].filter((block) => !block.querySelector(BLOCKS));
  const said = (blocks.length === 0 ? [content] : blocks).map((block) => block.textContent);
  return said.join(' ').replace(/\s+/g, ' ').trim();
}

/** What the advice for the whole document says, as the response has it. */
function adviceOf(response: CheckResponse | SubmitResponse): string | null {
  const html = response.advice?.document;
  if (html === undefined) return null;
  const template = document.createElement('template');
  template.innerHTML = html;
  return wordsOf(template.content);
}

export function readSummary(root: ShadowRoot): SummaryShown | null {
  const section = root.querySelector('.result');
  if (section === null) return null;
  const score = section.querySelector('.score');
  const [teacher, compared, practice, passed] = ['.teacher', '.compared', '.practice', '.passed'].map(
    (line) => section.querySelector(line),
  );
  const said = (line: Element | null | undefined) => (line ? text(line) : null);
  const advice = section.querySelector('[part="advice"] > .canvas');
  return {
    title: text(section.querySelector('.result-title')),
    score: score === null ? null : text(score),
    counts: [...section.querySelectorAll<HTMLElement>('.counts li')].map((li) => ({
      verdict: li.dataset.verdict ?? '',
      text: text(li),
      icon: isVisible(li.querySelector('svg')),
    })),
    teacher: said(teacher),
    compared: said(compared),
    practice: said(practice),
    passed: said(passed),
    advice: advice && wordsOf(advice),
    later: score || teacher || compared || practice ? null : text(section.querySelector('p')),
  };
}

const scoreText = (t: Translate, result: GradeResult) =>
  t('result.score', { score: roundScore(result.score), max: roundScore(result.max) });

/**
 * What a result says of the rubrics that came with it: to look at the model answers and tick what one's own answer has,
 * and to answer first when a check finds nothing to compare. A check with nothing graded has its title too.
 */
function comparedOf(
  response: CheckResponse | SubmitResponse,
  answers: Answers,
  locale: string,
): { readonly title: string | null; readonly text: string } | null {
  const rubrics = Object.entries(response.rubrics ?? {});
  if (rubrics.length === 0) return null;
  const words = locale === 'pl' ? rubricPl : rubricEn;
  const say = (key: keyof typeof rubricEn, has = '') => icuFormatter.format(words[key], { has }, locale);
  const over = 'submittedAt' in response;
  const answered = rubrics.filter(([id]) => (answers[id] ?? '') !== '');
  const criteria = answered.some(([, rubric]) => rubric.criteria.length > 0);
  const model = (over ? rubrics : answered).some(([, rubric]) => rubric.modelAnswer !== null);
  return {
    title: over ? null : say('rubric.result.title'),
    text:
      over || answered.length > 0
        ? say('rubric.result', criteria && model ? 'both' : model ? 'model' : 'criteria')
        : say('rubric.result.first'),
  };
}

/**
 * The summary and the live-region announcement the player chrome shows for a response to `answers`, in its UI locale.
 * With open slots, a line about the teacher's answers (in a check only for those that nothing came to compare with);
 * with nothing graded beside them, no score; with nothing graded and no open slots, the practice-only line instead of a
 * score. The author's advice for the score, where the response has any, comes last.
 */
export function expectedSummary(
  response: CheckResponse | SubmitResponse,
  t: Translate,
  locale: string,
  answers: Answers,
  openSlots: readonly string[],
): { readonly summary: SummaryShown; readonly announcement: string } {
  const open = {
    slots: openSlots.length,
    answered: openSlots.filter((id) => (answers[id] ?? '') !== '').length,
  };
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
        compared: null,
        practice: null,
        passed: null,
        advice: null,
        later,
      },
      announcement: later,
    };
  }
  const scored = result.max > 0;
  const passedText = passed === null || !scored ? null : t(passed ? 'result.passed' : 'result.notPassed');
  const compared = comparedOf(response, answers, locale);
  const unchecked = openSlots.some((id) => response.rubrics?.[id] === undefined);
  const teacher =
    open.slots === 0 || (!('submittedAt' in response) && !unchecked)
      ? null
      : !('submittedAt' in response)
        ? t('result.teacher.unchecked')
        : result.max === 0
          ? t('result.teacher.sent')
          : t('result.teacher.count', { count: open.answered });
  const practice = scored || open.slots > 0 ? null : t('result.practice');
  const advice = adviceOf(response);
  const shown = scored ? VERDICTS.filter((v) => result.counts[v] > 0) : [];
  const announcement = [
    ...(scored ? [t('result.announce', { score: scoreText(t, result) })] : []),
    ...shown.map((v) => t('result.countAnnounce', { verdict: t(`verdict.${v}`), count: result.counts[v] })),
    ...(teacher === null ? [] : [teacher]),
    ...(compared === null ? [] : [compared.text]),
    ...(practice === null ? [] : [practice]),
    ...(passedText === null ? [] : [passedText]),
    ...(advice === null ? [] : [advice]),
  ].join(' ');
  return {
    summary: {
      title: (!scored && compared?.title) || t('result.title'),
      score: scored ? scoreText(t, result) : null,
      counts: shown.map((v) => ({
        verdict: v,
        text: t('result.count', { verdict: t(`verdict.${v}`), count: result.counts[v] }),
        icon: true,
      })),
      teacher,
      // As `text` reads the page: a no-break space is a space.
      compared: compared?.text.replace(/\s+/g, ' ') ?? null,
      practice,
      passed: passedText,
      advice,
      later: null,
    },
    announcement,
  };
}
