/** State appliers: put elements into a state the way a player would (test-only, excluded from the build). */
import type { Answers, ElementFeedback, Solution } from '@astrolabe/core';
import { userEvent } from 'vitest/browser';
import {
  type Dataset,
  type ElementCase,
  VERDICT_STATES,
  type VerdictCase,
  type VerdictState,
} from './datasets.js';
import { type PlayerElement, settle, tabInto } from './dom.js';

export type StateName = 'pristine' | 'answered' | VerdictState | 'solution' | 'disabled' | 'edited';

export const STATE_NAMES: readonly StateName[] = [
  'pristine',
  'answered',
  ...VERDICT_STATES,
  'solution',
  'disabled',
  'edited',
];

/** What an element must show after a state was applied. */
export interface Expectation {
  /** What `getAnswers()` returns (answered slots only). */
  readonly answers: Answers;
  readonly feedback: ElementFeedback | null;
  readonly solution: Solution | null;
  readonly disabled: boolean;
}

/** The verdict shown in the "solution" and "edited" states: incorrect when the dataset has it. */
export function feedbackState(element: ElementCase): VerdictState {
  const state = (['incorrect', 'correct', 'empty'] as const).find((s) => element.verdicts[s] !== undefined);
  if (state === undefined) throw new Error(`${element.id}: no verdict cases`);
  return state;
}

function verdictCase(element: ElementCase, state: VerdictState): VerdictCase {
  const verdict = element.verdicts[state];
  if (verdict === undefined) throw new Error(`${element.id}: no ${state} case`);
  return verdict;
}

/** States that apply to every element of the dataset (a verdict state needs a case on each element). */
export function statesOf(dataset: Dataset): StateName[] {
  return STATE_NAMES.filter(
    (state) =>
      !(VERDICT_STATES as readonly string[]).includes(state) ||
      dataset.elements.every((element) => element.verdicts[state as VerdictState] !== undefined),
  );
}

const answered = (answers: Answers): Answers =>
  Object.fromEntries(Object.entries(answers).filter(([, value]) => value !== ''));

function expectationOf(element: ElementCase, state: Exclude<StateName, 'edited'>): Expectation {
  switch (state) {
    case 'pristine':
      return { answers: {}, feedback: null, solution: null, disabled: false };
    case 'answered':
      return { answers: answered(element.answered), feedback: null, solution: null, disabled: false };
    case 'solution': {
      const verdict = verdictCase(element, feedbackState(element));
      return {
        answers: answered(verdict.answers),
        feedback: verdict.feedback,
        solution: element.solution,
        disabled: true,
      };
    }
    case 'disabled':
      return { answers: answered(element.answered), feedback: null, solution: null, disabled: true };
    default: {
      const verdict = verdictCase(element, state);
      return {
        answers: answered(verdict.answers),
        feedback: verdict.feedback,
        solution: null,
        disabled: false,
      };
    }
  }
}

/** Applies one expectation to one element through the PlayerElementApi only. */
export function applyExpectation(element: PlayerElement, expectation: Expectation): void {
  element.setAnswers(Object.fromEntries(element.slotIds.map((id) => [id, ''])));
  element.setAnswers(expectation.answers);
  element.feedback = expectation.feedback;
  element.solution = expectation.solution;
  element.disabled = expectation.disabled;
}

/**
 * Applies a state to every element and returns what each must show. `edited` applies the feedback state; finish
 * it with `editFirst`.
 */
export async function applyState(
  elements: readonly PlayerElement[],
  cases: readonly ElementCase[],
  state: StateName,
): Promise<Expectation[]> {
  const expectations = cases.map((element) =>
    expectationOf(element, state === 'edited' ? feedbackState(element) : state),
  );
  elements.forEach((element, i) => {
    const expectation = expectations[i];
    if (expectation) applyExpectation(element, expectation);
  });
  await settle(elements);
  return expectations;
}

/**
 * Edits the first element by keyboard (Tab from `start`, then its edit keys) and returns the new expectation:
 * the changed slots lose their verdicts and the group verdict goes away.
 */
export async function editFirst(
  elements: readonly PlayerElement[],
  cases: readonly ElementCase[],
  expectations: readonly Expectation[],
  start: HTMLElement,
): Promise<Expectation[]> {
  const [element, elementCase, before] = [elements[0], cases[0], expectations[0]];
  if (!element || !elementCase || !before) throw new Error('editFirst: nothing to edit');
  start.focus();
  await tabInto(element);
  await userEvent.keyboard(elementCase.editKeys);
  await settle(elements);
  const answers = element.getAnswers();
  const changed = new Set(
    [...Object.keys(answers), ...Object.keys(before.answers)].filter(
      (id) => answers[id] !== before.answers[id],
    ),
  );
  if (changed.size === 0) throw new Error(`editFirst: "${elementCase.editKeys}" changed nothing`);
  const slots = Object.fromEntries(
    Object.entries(before.feedback?.slots ?? {}).filter(([id]) => !changed.has(id)),
  );
  return [{ ...before, answers, feedback: { slots, group: null } }, ...expectations.slice(1)];
}
