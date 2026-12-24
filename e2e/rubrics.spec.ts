/**
 * Rubrics of open answers as a student meets them on the fixture backend: the model answer and the criteria to compare
 * their own answer with. When they come and what the browser gets before that, with a keyboard alone in practice and
 * with a finger after a test. What the comparison shows in each state is in its browser tests (packages/player).
 */
import { expect, type Locator, type Page, test } from '@playwright/test';
import { type AttemptPolicy, PRACTICE_POLICY, TEST_POLICY } from '../packages/core/dist/index.js';
import { E2E_SECRET, FIXTURES_ORIGIN } from './support/env.js';
import { compileExercise, scoreText, ui } from './support/exercise.js';
import { readFixture } from './support/fixtures.mjs';
import { type Exchange, expectNoKeyData, recordExchanges } from './support/leaks.js';
import {
  checkEach,
  expectNoSeriousViolations,
  expectNoSidewaysScroll,
  LABELS,
  player,
  reach,
  waitReady,
} from './support/player.js';
import { swipe } from './support/touch.js';

const COMPARE = ui('rubric.show', { has: 'both' });

async function open(
  page: Page,
  type: string,
  name: string,
  mode: 'practice' | 'test-rubrics',
): Promise<(policy: AttemptPolicy) => Promise<readonly Exchange[]>> {
  const { id, source } = readFixture(type, name);
  const exercise = await compileExercise(source, E2E_SECRET, id);
  const exchanges = recordExchanges(page, FIXTURES_ORIGIN);
  await page.goto(`${FIXTURES_ORIGIN}/?${new URLSearchParams({ exercise: id, mode })}`);
  await waitReady(page);
  // Scanned every time: nothing of a rubric but where the policy has it come.
  return async (policy) => {
    const all = await exchanges();
    expectNoKeyData(all, exercise, policy);
    return all.filter(({ path }) => path.startsWith('/api/'));
  };
}

const rubric = (page: Page): Locator => player(page).locator('.astl-rubric:visible');
const missing = (page: Page): Locator => rubric(page).locator('[part="rubric-missing"]');

test('Given practice and only a keyboard, When a student writes an answer and asks for the model answer, Then one check brings it with the criteria, the ticks say what is missing, and neither they nor the answer are sent', async ({
  page,
}) => {
  const requests = await open(page, 'long-answer', 'long-answer-rubric', 'practice');
  const compare = rubric(page).getByRole('button', { name: COMPARE });
  await expect(compare).toHaveAttribute('aria-disabled', 'true');
  await expect(compare).toHaveAccessibleDescription(ui('rubric.first', { kind: 'open' }));
  await reach(page, COMPARE);
  await page.keyboard.press('Enter');
  expect(await requests(PRACTICE_POLICY)).toEqual([]);

  await page.keyboard.press('Shift+Tab');
  await page.keyboard.type('Not the metal spoon.');
  await reach(page, COMPARE);
  await expect(compare).not.toHaveAttribute('aria-disabled');
  await page.keyboard.press('Enter');
  const copy = rubric(page).getByRole('group', { name: ui('rubric.model') });
  await expect(copy).toContainText('Heat travels up through metal quickly');
  await expect(rubric(page).getByRole('button', { name: ui('rubric.hide', { has: 'both' }) })).toBeFocused();
  await expect(missing(page)).toHaveText(ui('rubric.none'));
  const asked = await requests(PRACTICE_POLICY);
  expect(asked.map(({ path, answers }) => [path.split('/').at(-1), answers])).toEqual([['check', {}]]);

  await page.keyboard.press('Tab');
  await expect(rubric(page).getByRole('checkbox').first()).toBeFocused();
  await page.keyboard.press('Space');
  await expect(missing(page)).toHaveText('Missing: “Says that metal carries heat faster”.');
  await page.keyboard.press('Tab');
  await page.keyboard.press('Space');
  await expect(missing(page)).toHaveText(ui('rubric.all'));
  await expectNoSeriousViolations(page);

  // The score is the gap's alone, whatever is ticked.
  await player(page).locator('astl-gap input').fill('conductor');
  await checkEach(player(page));
  await expect(player(page).locator('.result .score')).toHaveText(scoreText({ score: 1, max: 1 }));
  await expect(rubric(page).getByRole('checkbox', { checked: true })).toHaveCount(2);
  expect(await requests(PRACTICE_POLICY)).toHaveLength(2);
});

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 760 }, hasTouch: true, isMobile: true });

  test('Given a test that shows rubrics once handed in, When a student draws and hands in, Then only then the model answer and the criteria come, under the drawing, each as wide as it', async ({
    page,
  }) => {
    const policy: AttemptPolicy = { ...TEST_POLICY, rubrics: 'submit' };
    const requests = await open(page, 'drawing', 'drawing-rubric', 'test-rubrics');
    await expect(rubric(page)).toHaveCount(0);
    const board = player(page).locator('astl-drawing').first();
    await board.getByRole('button', { name: 'Open the board' }).tap();
    const sheet = await board.locator('.sheet').boundingBox();
    if (sheet === null) throw new Error('not laid out');
    await swipe(
      page,
      [
        [40, 40],
        [80, 90],
        [140, 60],
      ].map(([x = 0, y = 0]) => [sheet.x + x, sheet.y + y]),
    );
    await board.getByRole('button', { name: 'Done' }).tap();
    await player(page).getByRole('button', { name: LABELS.submit }).tap();

    const copy = rubric(page).locator('astl-drawing');
    await expect(copy.getByRole('group', { name: ui('rubric.model') })).toBeVisible();
    await expect(copy.locator('svg.drawing > g')).toHaveCount(4);
    await expect(rubric(page).getByRole('checkbox')).toHaveCount(3);
    await expect(rubric(page).getByRole('button', { name: COMPARE })).toHaveCount(0);
    await expect(player(page).locator('.result .compared')).toHaveText(ui('rubric.result', { has: 'both' }));
    const [own, model] = [await board.boundingBox(), await copy.boundingBox()];
    // To compare line by line: the model answer's box is the student's, but for its own thin line on each side.
    expect(Math.abs((own?.width ?? 0) - (model?.width ?? 0))).toBeLessThanOrEqual(2);
    expect(await requests(policy)).toHaveLength(1);

    await rubric(page).getByText('The rectangle has the right size').tap();
    await expect(missing(page)).toHaveText(
      'Missing: “Both diagonals go from corner to corner”, “All of them are counted, the ones made of two as well”.',
    );
    await expectNoSidewaysScroll(page);
    await expectNoSeriousViolations(page);
  });
});

test('Given a test that shows rubrics once handed in, When a student hands in nothing, Then the model answer comes alone, with nothing to tick', async ({
  page,
}) => {
  const requests = await open(page, 'long-answer', 'long-answer-rubric-polish', 'test-rubrics');
  await player(page).getByRole('button', { name: LABELS.submit }).click();
  await expect(rubric(page).getByRole('group', { name: ui('rubric.model') })).toContainText('99 m siatki');
  await expect(rubric(page).getByRole('checkbox')).toHaveCount(0);
  await expect(player(page).locator('.result .compared')).toHaveText(ui('rubric.result', { has: 'model' }));
  expect(await requests({ ...TEST_POLICY, rubrics: 'submit' })).toHaveLength(1);
});
