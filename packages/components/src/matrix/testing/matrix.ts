/**
 * The component matrix: every valid fixture x theme, each with the UI locale the pairwise plan gives it, at one
 * container width (one test file per width, so the widths run in parallel). Each combination renders the compiled view in `<astl-player>`, answers every
 * grading case with the keyboard, compares what is displayed with `engine.grade`, and covers snapshot restore and
 * a revealing submit. axe runs in the pristine, answered, feedback and solution states. Test-only.
 */
import {
  type Answers,
  type AttemptPolicy,
  type CheckResponse,
  type GradeResult,
  PRACTICE_POLICY,
  type Snapshot,
  type Solution,
  type SubmitResponse,
  TEST_POLICY,
} from '@astl/core';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { page } from 'vitest/browser';
import {
  deepActiveElement,
  expectNoSeriousViolations,
  expectSelectionWithoutColour,
  TEST_THEMES,
} from '../../../../player/src/testing/index.js';
import type { ComponentModel, PlayerElement } from '../../testing/driver.js';
import { conformanceEngine, manifestOf } from '../../testing/fixtures.js';
import type { AnswerPlan, FixtureModel } from '../../testing/models.js';
import {
  expectContentLanguage,
  expectFocusWalk,
  expectLayout,
  expectReady,
  expectReference,
  expectTexts,
  expectUpgradedWithSlots,
  type Translators,
  translators,
} from './checks.js';
import { expectedSummary, feedbackOf, openAnswersOf, readSummary } from './display.js';
import { press, tabs } from './keyboard.js';
import {
  announced,
  answerScript,
  elementOf,
  enterAnswers,
  type Mounted,
  mountPlayer,
  nextResult,
  settle,
  type Theme,
  tabStops,
} from './player.js';

const WHOLE: AttemptPolicy = { ...PRACTICE_POLICY, checkScope: 'exercise' };

const engine = conformanceEngine();

/**
 * The open slots the player says go to the teacher: an ungraded type's (a long answer). An opinion's are open too, but
 * its type is graded: it is answered, not left for the teacher to mark, so the result says nothing of it.
 */
const teacherSlots = (model: FixtureModel): readonly string[] =>
  model.components.filter((c) => manifestOf(c.tag)?.graded === false).flatMap((c) => c.slots);

/** What a check sends of a plan's answers: all but the teacher's, which go with the hand-in alone. */
function checkedAnswers(model: FixtureModel, answers: Answers): Answers {
  const teachers = new Set(teacherSlots(model));
  return Object.fromEntries(Object.entries(answers).filter(([id]) => !teachers.has(id)));
}

/**
 * The UI locale each theme gets at each width: every (width, theme), (width, locale) and (theme, locale) pair occurs
 * at least once, in 9 combinations instead of all 18. A layout or contrast bug needs a pair; one that needs all three
 * values at once is rare enough not to pay for the other 9.
 */
const PAIRWISE: Readonly<Record<number, Readonly<Record<(typeof TEST_THEMES)[number], string>>>> = {
  320: { light: 'pl', dark: 'en', hc: 'pl' },
  768: { light: 'en', dark: 'pl', hc: 'en' },
  1280: { light: 'pl', dark: 'en', hc: 'pl' },
};

/**
 * Typing every grading case, editing and restoring do not depend on the theme or the width, so they run at this width
 * in the light and dark combinations only, which have one UI locale each. Every combination still renders, plays the
 * mixed plan (every state on screen) and hands in, which is where themes and widths matter.
 */
const REFERENCE_WIDTH = 768;

/**
 * Shows every page in turn (through the API), runs `check` on each component there and then `onPage`, and returns
 * to the page it started on.
 */
async function eachPage(
  mounted: Mounted,
  check: ((component: ComponentModel, element: PlayerElement) => void) | null,
  onPage?: (index: number) => Promise<void> | void,
): Promise<void> {
  const back = mounted.player.page;
  for (const [index, pageModel] of mounted.model.pages.entries()) {
    if (mounted.player.page !== index) {
      mounted.player.goTo(index);
      await settle(mounted);
    }
    if (check) for (const component of pageModel.components) check(component, elementOf(mounted, component));
    await onPage?.(index);
  }
  if (mounted.player.page !== back) {
    mounted.player.goTo(back);
    await settle(mounted);
  }
}

/** Layout invariants (and axe when asked) on every page of a state. */
function everyPage(mounted: Mounted, where: string, axe: boolean): Promise<void> {
  return eachPage(mounted, null, async (index) => {
    expectLayout(mounted, `${where}, page ${index + 1}`);
    if (axe) await expectNoSeriousViolations(mounted.host);
  });
}

interface Expected {
  readonly answers: Answers;
  readonly result: GradeResult | null;
  readonly solution: Solution | null;
  readonly disabled: boolean;
}

/** Every element shows the answers, the engine's verdicts and solution, and its lock, as `expected` says. */
async function expectShown(
  mounted: Mounted,
  t: Translators,
  expected: Expected,
  where: string,
): Promise<void> {
  await eachPage(mounted, (component, element) => {
    const state = {
      answers: expected.answers,
      feedback: expected.result === null ? null : feedbackOf(component, expected.result),
      solution: expected.solution,
      disabled: expected.disabled,
    };
    expect(component.driver.read(element, component), `${where}: <${component.tag}#${component.id}>`).toEqual(
      component.driver.expected(component, state, t.of(component)),
    );
  });
}

/**
 * The grade of what the UI sent equals the grade of the case's own answers (malformed values count as unanswered
 * either way) and, for whole-document cases, the score and verdicts the case expects. Per-page cases are graded on
 * the whole document here: the player's Check grades everything.
 */
function expectCaseGrade(model: FixtureModel, plan: AnswerPlan, result: GradeResult): void {
  // Values the elements rejected were never sent: the case (engine semantics for raw answers) no longer applies.
  if (plan.rejected.length > 0) return;
  expect(result, 'the UI answers grade like the case answers').toEqual(
    engine.grade(model.key, plan.resolved.answers),
  );
  if (plan.case.page !== undefined) return;
  const { score, max, correct } = plan.case.expect;
  expect({ score: result.score, max: result.max, correct: result.correct }, 'case score').toEqual({
    score,
    max,
    correct,
  });
  for (const [id, verdict] of Object.entries(plan.resolved.verdicts)) {
    expect(result.groups.find((g) => g.id === id)?.verdict, `case verdict of ${id}`).toBe(verdict);
  }
}

/** Units that show no answer for a plan (what the player counts as empty before a submit), as each driver counts. */
function emptyUnits(model: FixtureModel, plan: AnswerPlan): number {
  return model.components.reduce((sum, i) => sum + i.driver.emptyUnits(i, plan.sent), 0);
}

/** Answers the plan and presses Check with the keyboard; returns the response and the announcement. */
async function answerAndCheck(
  mounted: Mounted,
  plan: AnswerPlan,
  options: { readonly theme: Theme; readonly states?: boolean },
): Promise<{ readonly response: CheckResponse; readonly announcement: string }> {
  const result = nextResult(mounted);
  let response: CheckResponse | undefined;
  if (options.states) {
    await enterAnswers(mounted, plan, false);
    expect(mounted.player.getAnswers(), 'answered: the player holds the planned answers').toEqual(plan.sent);
    // Showing other pages moves focus to their headings: the script continues from the control it left. A media
    // element's own controls (a stop listed n times) take the focus at the element, the first: Tab on to the last.
    const focused = deepActiveElement() as HTMLElement | null;
    await everyPage(mounted, 'answered', true);
    focused?.focus();
    if (focused instanceof HTMLMediaElement) {
      await press(tabs(tabStops(mounted).filter((stop) => stop === focused).length - 1));
    }
    if (options.theme === 'hc') {
      for (const i of mounted.model.components) expectSelectionWithoutColour(elementOf(mounted, i));
    }
  }
  const announcement = await announced(mounted, async () => {
    if (options.states) await press(answerScript(mounted, plan).finish);
    else await enterAnswers(mounted, plan, true);
    response = (await result) as CheckResponse;
    await settle(mounted);
  });
  return { response: response as CheckResponse, announcement };
}

/**
 * Edits the first component with slots on the current page with the keyboard (its driver's `edit`); returns the slots
 * that changed, or null when the page has nothing to answer.
 */
async function editFirst(
  mounted: Mounted,
): Promise<{ readonly component: ComponentModel; readonly slots: readonly string[] } | null> {
  const component = mounted.model.pages[mounted.player.page]?.components.find((c) => c.slots.length > 0);
  if (component === undefined) return null;
  if (component.driver.edit === undefined)
    throw new Error(`<${component.tag}> has slots but its driver no edit`);
  const element = elementOf(mounted, component);
  const before = element.getAnswers();
  const { focus, steps } = component.driver.edit(element, component);
  focus.focus();
  await press(steps);
  await settle(mounted);
  const after = element.getAnswers();
  const slots = [...new Set([...Object.keys(before), ...Object.keys(after)])].filter(
    (s) => (after[s] ?? '') !== (before[s] ?? ''),
  );
  return { component, slots };
}

export interface MatrixOptions {
  readonly width: number;
  readonly models: readonly FixtureModel[];
}

export function describeMatrix({ width, models }: MatrixOptions): void {
  beforeAll(async () => {
    document.body.style.margin = '0';
    // Tall enough that every state stays in the viewport: axe cannot measure contrast off screen.
    await page.viewport(Math.max(width + 40, 400), 3000);
  });

  afterEach(() => {
    vi.useRealTimers();
    document.body.replaceChildren();
  });

  const plan = PAIRWISE[width];
  if (plan === undefined) throw new Error(`the matrix has no pairwise plan for ${width}px`);
  const combinations = TEST_THEMES.map((theme) => ({ locale: plan[theme], theme }));

  describe.each(models)('$name', (model) => {
    describe.each(combinations)(`$locale UI, $theme theme, ${width}px`, ({ locale, theme }) => {
      const t = translators(locale);
      // One Check for everything, at the foot, whose keyboard script and result the matrix reads: practice that checks
      // each question on its own (the default policy) is the help tests' and the fixtures e2e's.
      const options = { locale, theme, width, policy: WHOLE };
      const reference = width === REFERENCE_WIDTH && theme !== 'hc';
      // Nothing to answer (flash cards, media, text alone): practice offers no Check (see expectTexts), so only the
      // rendering and the hand-in play it.
      const answerable = Object.keys(model.key.slots).length > 0;
      const plans = answerable ? (reference ? model.plans : [model.mixed]) : [];

      it('renders: upgraded, key slot order, texts, layout, Tab order with focus rings, lang/dir, axe', async () => {
        const mounted = await mountPlayer(model, options);
        expectReady(mounted);
        expectUpgradedWithSlots(mounted);
        expectContentLanguage(mounted, locale);
        for (let index = 0; index < model.pages.length; index++) {
          if (index !== mounted.player.page) {
            mounted.player.goTo(index);
            await settle(mounted);
          }
          expectTexts(mounted, t, locale);
          expectLayout(mounted, `pristine, page ${index + 1}`);
          await expectNoSeriousViolations(mounted.host);
        }
        await expectReference(mounted, locale, 'pristine');
        await expectFocusWalk(mounted);
      });

      it.runIf(plans.length > 0).each(plans)(
        'grades "$name" typed with the keyboard as engine.grade says',
        async (plan) => {
          const mounted = await mountPlayer(model, options);
          const states = plan === model.mixed;
          const { response, announcement } = await answerAndCheck(mounted, plan, { theme, states });

          expect(
            mounted.checks.map((c) => c.answers),
            'sent once, exactly the planned answers it can check',
          ).toEqual([checkedAnswers(model, plan.sent)]);
          const result = engine.grade(model.key, plan.sent);
          expect(response.result, 'the checker graded with the engine').toEqual(result);
          expectCaseGrade(model, plan, result);

          const shown = { answers: plan.sent, result, solution: null, disabled: false };
          await expectShown(mounted, t, shown, 'feedback');
          const expected = expectedSummary(response, t.player, openAnswersOf(teacherSlots(model), plan.sent));
          expect(readSummary(mounted.root), 'result summary').toEqual(expected.summary);
          expect(announcement, 'live region').toBe(expected.announcement);
          await everyPage(mounted, 'feedback', states);

          // Editing a slot clears its own verdict (and the group verdict); every other element keeps its verdicts.
          const edited = await editFirst(mounted);
          // Ungraded components only: nothing to edit (the summary was checked above).
          if (edited === null) return;
          const answers = mounted.player.getAnswers();
          expect(
            edited.slots.length > 0 && edited.slots.every((s) => (answers[s] ?? '') !== (plan.sent[s] ?? '')),
            'the edit reached the player',
          ).toBe(true);
          await eachPage(mounted, (component, element) => {
            const feedback = feedbackOf(component, result);
            const own =
              component === edited.component
                ? {
                    slots: Object.fromEntries(
                      Object.entries(feedback.slots).filter(([id]) => !edited.slots.includes(id)),
                    ),
                    group: null,
                  }
                : feedback;
            const state = { answers, feedback: own, solution: null, disabled: false };
            expect(
              component.driver.read(element, component),
              `after the edit: <${component.tag}#${component.id}>`,
            ).toEqual(component.driver.expected(component, state, t.of(component)));
          });
          expect(readSummary(mounted.root), 'the summary stays until the next check').toEqual(
            expected.summary,
          );
        },
      );

      if (reference && answerable) {
        it('restores a snapshot: same answers and page, checkable again; persist does the same', async () => {
          const plan = model.mixed;
          const first = await mountPlayer(model, options);
          const checked = await answerAndCheck(first, plan, { theme });
          const snapshot = first.player.getSnapshot() as Snapshot;
          expect(snapshot, 'snapshot').toMatchObject({
            format: 1,
            viewHash: model.viewHash,
            answers: plan.sent,
            page: model.pages.length - 1,
            checks: 1,
            submitted: false,
          });
          document.body.replaceChildren();

          const second = await mountPlayer(model, { ...options, snapshot });
          expect(second.player.getAnswers(), 'restored answers').toEqual(plan.sent);
          expect([second.player.page, second.player.state], 'restored page and state').toEqual([
            snapshot.page,
            'active',
          ]);
          await expectShown(
            second,
            t,
            { answers: plan.sent, result: null, solution: null, disabled: false },
            'restored',
          );
          const result = nextResult(second);
          let response: CheckResponse | undefined;
          const announcement = await announced(second, async () => {
            second.root.querySelector<HTMLElement>('.actions .primary')?.focus();
            await press(['Enter']);
            response = (await result) as CheckResponse;
            await settle(second);
          });
          expect(
            second.checks.map((c) => c.answers),
            'checked again with the restored answers',
          ).toEqual([checkedAnswers(model, plan.sent)]);
          expect(response?.result, 'same result as before the reload').toEqual(checked.response.result);
          const graded = engine.grade(model.key, plan.sent);
          await expectShown(
            second,
            t,
            { answers: plan.sent, result: graded, solution: null, disabled: false },
            'rechecked',
          );
          expect(announcement, 'live region').toBe(
            expectedSummary(
              response as CheckResponse,
              t.player,
              openAnswersOf(teacherSlots(model), plan.sent),
            ).announcement,
          );
          document.body.replaceChildren();

          const key = `astl:snapshot:${model.viewHash}`;
          localStorage.removeItem(key);
          const stored = await mountPlayer(model, { ...options, persist: true });
          await enterAnswers(stored, plan, false);
          document.body.replaceChildren(); // disconnecting flushes the pending snapshot
          const reloaded = await mountPlayer(model, { ...options, persist: true });
          expect([reloaded.player.getAnswers(), reloaded.player.page], 'persisted answers and page').toEqual([
            plan.sent,
            model.pages.length - 1,
          ]);
          localStorage.removeItem(key);
        });
      }

      it('hands in under a test policy: locked, verdicts and the engine solution; score-only and silent reveals', async () => {
        const plan = model.mixed;
        const policy: AttemptPolicy = { ...TEST_POLICY, reveal: 'answers' };
        const mounted = await mountPlayer(model, { ...options, policy });
        expectTexts(mounted, t, locale);
        const empty = emptyUnits(model, plan);
        const result = nextResult(mounted);
        let response: SubmitResponse | undefined;
        const announcement = await announced(mounted, async () => {
          await enterAnswers(mounted, plan, true);
          if (empty > 0) {
            // Something is empty: the confirmation takes focus; Tab past "back to the answers" to "hand in anyway".
            expect(mounted.root.querySelector('.confirm p')?.textContent, 'confirmation').toBe(
              t.player('confirm.empty', { count: empty }),
            );
            await press(['Tab', 'Tab', 'Enter']);
          }
          response = (await result) as SubmitResponse;
          await settle(mounted);
        });
        expect(mounted.player.state, 'state').toBe('submitted');
        // Before any page change (which focuses the page heading): handing in moves focus to the result.
        await vi.waitFor(() =>
          expect(mounted.root.activeElement, 'focus on the result').toBe(
            mounted.root.querySelector('.result'),
          ),
        );
        expect(
          mounted.submits.map((s) => s.answers),
          'handed in once',
        ).toEqual([plan.sent]);
        expect(mounted.root.querySelector('.actions'), 'no actions after handing in').toBeNull();
        const graded = engine.grade(model.key, plan.sent);
        const solution = engine.solution(model.key);
        expect(response?.solution, 'the solution travels with the response').toEqual(solution);
        await expectShown(
          mounted,
          t,
          { answers: plan.sent, result: graded, solution, disabled: true },
          'solution',
        );
        const expected = expectedSummary(
          response as SubmitResponse,
          t.player,
          openAnswersOf(teacherSlots(model), plan.sent),
        );
        expect(readSummary(mounted.root), 'result summary').toEqual(expected.summary);
        expect(announcement, 'live region').toBe(expected.announcement);
        await everyPage(mounted, 'solution', true);
        document.body.replaceChildren();

        for (const reveal of ['score', 'nothing'] as const) {
          const quiet = await mountPlayer(model, { ...options, policy: { ...TEST_POLICY, reveal } });
          quiet.player.setAnswers(plan.sent);
          const submitted = await quiet.player.submit();
          await settle(quiet);
          expect(submitted?.solution ?? null, `${reveal}: no solution`).toBeNull();
          const shown = {
            answers: plan.sent,
            result: reveal === 'score' ? graded : null,
            solution: null,
            disabled: true,
          };
          await expectShown(quiet, t, shown, `reveal ${reveal}`);
          expect(readSummary(quiet.root), `${reveal}: summary`).toEqual(
            expectedSummary(
              submitted as SubmitResponse,
              t.player,
              openAnswersOf(teacherSlots(model), plan.sent),
            ).summary,
          );
          document.body.replaceChildren();
        }
      });
    });
  });
}
