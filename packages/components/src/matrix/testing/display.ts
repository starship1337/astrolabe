/**
 * What a student sees, read from the DOM, and what they should see, derived from engine results: verdict word, icon
 * and border style per element, per option, per card and per order position, `aria-invalid`, solutions, the zone of
 * each card, the arrangement of each order, locks, and the player's result summary.
 * Comparing the two as plain objects gives one readable diff per element. Test-only (excluded from the build).
 */
import {
  type Answers,
  type CheckResponse,
  type ElementFeedback,
  FLAG_SELECTED,
  type GradeResult,
  type GroupVerdict,
  roundScore,
  type Solution,
  type SubmitResponse,
  type Translate,
} from '@astrolabe/core';
import { arrangementOf, type ComponentModel } from '../../testing/models.js';
import type { PlayerElement } from './player.js';

/** The border style of each verdict: verdicts are never told by colour alone. */
export const VERDICT_BORDER: Readonly<Record<GroupVerdict, string>> = {
  correct: 'solid',
  partial: 'double',
  incorrect: 'dashed',
  empty: 'dotted',
};

const VERDICTS: readonly GroupVerdict[] = ['correct', 'partial', 'incorrect', 'empty'];

export interface VerdictShown {
  readonly verdict: string;
  /** The verdict word (visually hidden next to inputs and options, visible for groups). */
  readonly word: string;
  readonly icon: boolean;
  /** `data-verdict` and border style of the box that carries the verdict (input, option row, group line). */
  readonly box: string | null;
  readonly border: string;
}

export interface GapShown {
  readonly kind: 'gap';
  readonly value: string;
  readonly locked: boolean;
  readonly verdict: VerdictShown | null;
  readonly ariaInvalid: string | null;
  /** The revealed answer and its screen reader sentence. */
  readonly solution: { readonly text: string; readonly label: string } | null;
}

export interface OptionShown {
  readonly id: string;
  readonly checked: boolean;
  readonly locked: boolean;
  readonly verdict: VerdictShown | null;
  /** The "correct answer" mark. */
  readonly solution: string | null;
}

export interface ChoiceShown {
  readonly kind: 'choice';
  readonly group: VerdictShown | null;
  readonly options: readonly OptionShown[];
}

export interface StatementShown {
  /** The statement's slot id (its radios' `name`). */
  readonly id: string;
  /** The checked value, `true` or `false`, or null. */
  readonly picked: string | null;
  readonly locked: boolean;
  readonly verdict: VerdictShown | null;
  /** The "Correct answer: ..." line. */
  readonly solution: string | null;
}

export interface TrueFalseShown {
  readonly kind: 'true-false';
  readonly group: VerdictShown | null;
  readonly statements: readonly StatementShown[];
}

export interface SelectShown {
  readonly kind: 'select';
  /** The picked option's text ('' when nothing is picked; a dropdown's placeholder does not count). */
  readonly text: string;
  readonly locked: boolean;
  readonly verdict: VerdictShown | null;
  readonly ariaInvalid: string | null;
  /** The correct option's text and its screen reader sentence. */
  readonly solution: { readonly text: string; readonly label: string } | null;
}

export interface CardShown {
  readonly id: string;
  /** Category id of the zone the card is in; '' = the unsorted area. */
  readonly zone: string;
  readonly locked: boolean;
  readonly verdict: VerdictShown | null;
  /** The solution mark: the category it names and its label. */
  readonly solution: { readonly category: string; readonly label: string } | null;
}

export interface CategoriseShown {
  readonly kind: 'categorise';
  readonly group: VerdictShown | null;
  /** By card id (the order inside a zone is the placement order, not graded). */
  readonly cards: readonly CardShown[];
}

export interface OrderShown {
  readonly kind: 'order';
  /** Item ids by position. */
  readonly items: readonly string[];
  readonly locked: boolean;
  /** The verdict of each position. */
  readonly positions: readonly (VerdictShown | null)[];
  readonly group: VerdictShown | null;
  /** Item ids of the correct order, when it shows. */
  readonly solution: readonly string[] | null;
}

export type Shown = GapShown | ChoiceShown | SelectShown | TrueFalseShown | OrderShown | CategoriseShown;

/** What one element should show. */
export interface ElementState {
  readonly answers: Answers;
  readonly feedback: ElementFeedback | null;
  readonly solution: Solution | null;
  readonly disabled: boolean;
}

const isVisible = (el: Element | null | undefined): boolean => !!el && el.getClientRects().length > 0;
const text = (el: Element | null | undefined): string => (el?.textContent ?? '').replace(/\s+/g, ' ').trim();

/** Style names on all four sides, collapsed to one when they agree. */
function borderOf(el: Element): string {
  const s = getComputedStyle(el);
  const sides = new Set([
    s.borderBlockStartStyle,
    s.borderInlineEndStyle,
    s.borderBlockEndStyle,
    s.borderInlineStartStyle,
  ]);
  return [...sides].join(' ');
}

function verdictShown(
  wrapper: HTMLElement | null,
  box: HTMLElement,
  border: (el: Element) => string,
): VerdictShown | null {
  if (wrapper === null || !isVisible(wrapper)) return null;
  const word = wrapper.querySelector('.astl-vh, .astl-verdict-word');
  return {
    verdict: wrapper.dataset.verdict ?? '',
    word: text(word),
    icon: isVisible(wrapper.querySelector('svg.astl-verdict-icon')),
    box: box.dataset.verdict ?? null,
    border: border(box),
  };
}

const byId = <T extends { readonly id: string }>(a: T, b: T) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);

function groupShown(root: ShadowRoot): VerdictShown | null {
  const group = root.querySelector<HTMLElement>('.group-verdict');
  return group === null
    ? null
    : verdictShown(
        group.querySelector<HTMLElement>('.astl-verdict'),
        group,
        (el) => getComputedStyle(el).borderInlineStartStyle,
      );
}

export function readShown(element: PlayerElement, component: ComponentModel): Shown {
  const root = element.shadowRoot as ShadowRoot;
  if (component.kind === 'categorise') {
    return {
      kind: 'categorise',
      group: groupShown(root),
      cards: [...root.querySelectorAll<HTMLElement>('[part~="card"]')]
        .map((card) => {
          const mark = card.querySelector<HTMLElement>('[part~="solution"]');
          return {
            id: card.dataset.card ?? '',
            zone: card.closest<HTMLElement>('[data-zone]')?.dataset.zone ?? '',
            locked: (card.querySelector('button') as HTMLButtonElement).disabled,
            verdict: verdictShown(card.querySelector<HTMLElement>('.astl-verdict'), card, borderOf),
            solution: isVisible(mark)
              ? { category: mark?.dataset.category ?? '', label: text(mark?.querySelector(':scope > span')) }
              : null,
          };
        })
        .sort(byId),
    };
  }
  if (component.kind === 'order') {
    const rows = [...root.querySelectorAll<HTMLElement>('.items > [part~="item"]')];
    const solution = root.querySelector('[part~="solution"]');
    return {
      kind: 'order',
      items: rows.map((row) => row.querySelector<HTMLButtonElement>('button')?.dataset.item ?? ''),
      locked: rows.every((row) => row.querySelector<HTMLButtonElement>('button')?.disabled === true),
      positions: rows.map((row) =>
        verdictShown(row.querySelector<HTMLElement>('.astl-verdict'), row, borderOf),
      ),
      group: groupShown(root),
      solution: isVisible(solution)
        ? [...(solution?.querySelectorAll<HTMLElement>('[data-item]') ?? [])].map(
            (li) => li.dataset.item ?? '',
          )
        : null,
    };
  }
  if (component.kind === 'gap') {
    // Editable an <input>, locked a <textarea readonly> (it wraps, so a long answer shows in full): part "input".
    const input = root.querySelector('[part~="input"]') as HTMLInputElement | HTMLTextAreaElement;
    const solution = root.querySelector('[part~="solution"]');
    return {
      kind: 'gap',
      value: input.value,
      locked: input.readOnly,
      verdict: verdictShown(root.querySelector<HTMLElement>('.astl-verdict'), input, borderOf),
      ariaInvalid: input.getAttribute('aria-invalid'),
      solution: isVisible(solution)
        ? {
            text: text(solution?.querySelector('[aria-hidden="true"]')),
            label: text(solution?.querySelector('.astl-vh')),
          }
        : null,
    };
  }
  if (component.kind === 'select') {
    // Editable a native select (dropdown) or a combobox input (search), locked a <textarea readonly>: part "control".
    const control = root.querySelector('[part~="control"]') as
      | HTMLSelectElement
      | HTMLInputElement
      | HTMLTextAreaElement;
    const solution = root.querySelector('[part~="solution"]');
    const picked =
      control instanceof HTMLSelectElement
        ? control.value === ''
          ? ''
          : text(control.selectedOptions[0])
        : control.value;
    return {
      kind: 'select',
      text: picked,
      locked: control instanceof HTMLTextAreaElement && control.readOnly,
      verdict: verdictShown(root.querySelector<HTMLElement>('.astl-verdict'), control, borderOf),
      ariaInvalid: control.getAttribute('aria-invalid'),
      solution: isVisible(solution)
        ? {
            text: text(solution?.querySelector('[aria-hidden="true"]')),
            label: text(solution?.querySelector('.astl-vh')),
          }
        : null,
    };
  }
  const group = groupShown(root);
  if (component.kind === 'true-false') {
    return {
      kind: 'true-false',
      group,
      statements: [...root.querySelectorAll<HTMLElement>('[part~="statement"]')].map((row) => {
        const radios = [...row.querySelectorAll<HTMLInputElement>('input[type="radio"]')];
        const mark = row.querySelector('[part~="solution"]');
        return {
          id: radios[0]?.name ?? '',
          picked: radios.find((r) => r.checked)?.value ?? null,
          locked: radios.length > 0 && radios.every((r) => r.disabled),
          verdict: verdictShown(row.querySelector<HTMLElement>('.astl-verdict'), row, borderOf),
          solution: isVisible(mark) ? text(mark) : null,
        };
      }),
    };
  }
  return {
    kind: 'choice',
    group,
    options: [...root.querySelectorAll<HTMLElement>('[part~="option"]')].map((row) => {
      const input = row.querySelector('input') as HTMLInputElement;
      const mark = row.querySelector('.mark');
      return {
        id: input.value,
        checked: input.checked,
        locked: input.disabled,
        verdict: verdictShown(row.querySelector<HTMLElement>('.astl-verdict'), row, borderOf),
        solution: isVisible(mark) ? text(mark) : null,
      };
    }),
  };
}

function verdictExpected(verdict: GroupVerdict | null | undefined, t: Translate): VerdictShown | null {
  if (verdict === null || verdict === undefined) return null;
  return {
    verdict,
    word: t(`verdict.${verdict}`),
    icon: true,
    box: verdict,
    border: VERDICT_BORDER[verdict],
  };
}

/** What an element shows for a state, as the player pushes it (answers, feedback, solution, disabled). */
export function expectedShown(
  component: ComponentModel,
  state: ElementState,
  t: Translate,
  /** Rendered option order (choices); defaults to the view order. */
  order: readonly string[] = component.options,
): Shown {
  const { answers, feedback, solution } = state;
  if (component.kind === 'order') {
    // Slots are the items, answers their positions. An incomplete arrangement is never shown: the view order stays
    // until the student puts an item down.
    const positions = (values: Readonly<Record<string, string>>) =>
      arrangementOf(new Map(component.slots.map((slot) => [slot, values[slot] ?? ''])), component.options);
    const items = positions(answers) ?? component.options;
    const group = feedback?.group ?? null;
    return {
      kind: 'order',
      items,
      locked: state.disabled,
      positions: items.map((item) => verdictExpected(feedback?.slots[item], t)),
      group: verdictExpected(group, t),
      // The correct order, unless the student's already is.
      solution: solution === null || group === 'correct' ? null : positions(solution),
    };
  }
  if (component.kind === 'gap') {
    const verdict = feedback?.slots[component.id] ?? feedback?.group ?? null;
    // A solution corrects wrong and empty answers only: none next to a correct one.
    const answer = verdict === 'correct' ? undefined : solution?.[component.id];
    return {
      kind: 'gap',
      value: answers[component.id] ?? '',
      locked: state.disabled,
      verdict: verdictExpected(verdict, t),
      ariaInvalid: verdict === 'incorrect' ? 'true' : null,
      solution: answer === undefined ? null : { text: answer, label: t('ui.solution', { answer }) },
    };
  }
  if (component.kind === 'select') {
    const verdict = feedback?.slots[component.id] ?? feedback?.group ?? null;
    const label = (id: string | undefined) => component.labels[component.options.indexOf(id ?? '')] ?? '';
    // As for a gap: the correct option shows next to wrong and empty answers only.
    const answer = verdict === 'correct' ? undefined : solution?.[component.id];
    return {
      kind: 'select',
      text: label(answers[component.id]),
      locked: state.disabled,
      verdict: verdictExpected(verdict, t),
      ariaInvalid: verdict === 'incorrect' ? 'true' : null,
      solution:
        answer === undefined
          ? null
          : { text: label(answer), label: t('ui.solution', { answer: label(answer) }) },
    };
  }
  if (component.kind === 'true-false') {
    const statements = component.slots.map((id) => {
      const value = answers[id];
      const picked = value !== undefined && component.options.includes(value) ? value : null;
      const right = solution?.[id];
      // Verdicts only on answered statements; a solution line wherever the answer does not show "correct".
      const verdict = picked === null ? null : (feedback?.slots[id] ?? null);
      const answer = right !== undefined && component.options.includes(right) && verdict !== 'correct';
      return {
        id,
        picked,
        locked: state.disabled,
        verdict: verdictExpected(verdict, t),
        solution: answer ? t('ui.solution', { answer: t(`ui.${right}`) }) : null,
      };
    });
    // A single statement showing its verdict has no block line repeating it.
    const repeated = statements.length === 1 && statements[0]?.verdict !== null;
    return {
      kind: 'true-false',
      group: repeated ? null : verdictExpected(feedback?.group, t),
      statements,
    };
  }
  if (component.kind === 'categorise') {
    return {
      kind: 'categorise',
      group: verdictExpected(feedback?.group, t),
      cards: component.slots
        .map((id) => {
          const answer = answers[id] ?? '';
          const zone = component.categories.includes(answer) ? answer : '';
          const correct = solution?.[id];
          return {
            id,
            zone,
            locked: state.disabled,
            verdict: verdictExpected(zone === '' ? null : feedback?.slots[id], t),
            // A card in its own category needs no mark: its place (or its verdict) says it.
            solution:
              correct === undefined || correct === zone
                ? null
                : { category: correct, label: t('ui.solution') },
          };
        })
        .sort(byId),
    };
  }
  const multiple = component.kind === 'multiple';
  return {
    kind: 'choice',
    group: verdictExpected(feedback?.group, t),
    options: order.map((id) => {
      const slot = multiple ? id : component.id;
      const checked = multiple ? answers[id] === FLAG_SELECTED : answers[component.id] === id;
      const correct =
        solution !== null && (multiple ? solution[id] === FLAG_SELECTED : solution[slot] === id);
      // One indicator per option: a correct pick shows its "correct" verdict, not also the solution mark.
      const verdict = checked ? (feedback?.slots[slot] ?? null) : null;
      return {
        id,
        checked,
        locked: state.disabled,
        verdict: verdictExpected(verdict, t),
        solution: correct && verdict !== 'correct' ? t('ui.solutionMark') : null,
      };
    }),
  };
}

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
