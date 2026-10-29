/**
 * examples/node-server: HTML + backend. Scenarios 3 (practice, every response scanned for key data), 4 (test mode)
 * and 6 (axe), the integrity check, plus the screenshots.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, type Page, test } from '@playwright/test';
import { findLeaks, keySecrets } from '../packages/server/src/testing/leaks.js';
import { E2E_SECRET, EXAMPLE_ORIGIN } from './support/env.js';
import { compileExercise, scoreText, ui } from './support/exercise.js';
import { repoRoot } from './support/fixtures.mjs';
import { expectNoKeyData, recordExchanges } from './support/leaks.js';
import {
  confirmSubmit,
  expectNoSeriousViolations,
  expectVerdict,
  LABELS,
  player,
  screenshots,
  solveByKeyboard,
  waitReady,
} from './support/player.js';

const source = readFileSync(join(repoRoot, 'examples/node-server/exercise.html'), 'utf8');
// The server compiles with its secret and the exercise name as salt: the same key and ids as here.
const exercise = await compileExercise(source, E2E_SECRET, 'exercise');
const id = exercise.resolve;
const secrets = keySecrets(exercise.key);

async function endpoint(page: Page): Promise<string> {
  return `${EXAMPLE_ORIGIN}${await player(page).getAttribute('endpoint')}`;
}

test('Given practice mode, When the student checks, Then verdicts come back and no view or check response carries key data', async ({
  page,
}) => {
  const exchanges = recordExchanges(page, EXAMPLE_ORIGIN);
  await page.goto(`${EXAMPLE_ORIGIN}/?mode=practice`);
  await waitReady(page);
  await expect(player(page).getByRole('button', { name: LABELS.check })).toBeVisible();
  await expectNoSeriousViolations(page);

  const answers = {
    [await id('g1')]: 'Ssaki',
    [await id('g2')]: 'pstrąg',
    [await id('q1/a')]: 'true',
    [await id('q1/b')]: 'true',
  };
  await solveByKeyboard(page, answers, LABELS.check);
  const result = exercise.engine.grade(exercise.key, answers);
  await expect(player(page).locator('.result .score')).toHaveText(scoreText(result));
  await expectVerdict(page, await id('g1'), 'correct');
  await expectVerdict(page, await id('g2'), 'incorrect');
  await expectVerdict(page, await id('q1'), 'partial');
  await expectNoSeriousViolations(page);
  await screenshots(page, 'node-server-checked');

  // A second check after answering page 2 as well.
  const page2 = { [await id('g3')]: '0,5', [await id('q2')]: await id('q2/b') };
  await solveByKeyboard(page, page2, LABELS.check);
  const both = exercise.engine.grade(exercise.key, { ...answers, ...page2 });
  await expect(player(page).locator('.result .score')).toHaveText(scoreText(both));

  const all = await exchanges();
  expect(all.filter((e) => e.path.startsWith('/v/'))).toHaveLength(1);
  expect(all.filter((e) => e.path.endsWith('/check'))).toHaveLength(2);
  expectNoKeyData(all, exercise, 'answers');
  // The literal markers: accepted answers and the key's shapes never appear; outside the view (which lists every
  // option), correct option ids come back only for options the student ticked, as their verdicts.
  for (const { path, body, answers: sent } of all.filter(
    (e) => e.path === '/' || /^\/(v|api)\//.test(e.path),
  )) {
    expect(body, path).not.toMatch(/(?<![\p{L}])(ssak|ssaki|ryba)(?![\p{L}])/iu);
    expect(body, path).not.toContain('{"correct":true}');
    if (path.startsWith('/v/')) continue;
    for (const option of secrets.correctOptions)
      if (!(option in sent)) expect(body, path).not.toContain(option);
  }

  // Practice reveals answers: a submit carries the solution, and only a submit does.
  const submitted = await page.request.post(`${await endpoint(page)}/submit`, { data: { answers } });
  expect(submitted.status()).toBe(200);
  const body = await submitted.text();
  expect(findLeaks(body, secrets, { answers }).length, 'the solution is key data').toBeGreaterThan(0);
  expect(findLeaks(body, secrets, { answers, solution: true })).toEqual([]);
  expect((JSON.parse(body) as { solution: Record<string, string> }).solution).toEqual(
    exercise.engine.solution(exercise.key),
  );
});

test('Given test mode, Then there is no "Sprawdź", a direct check gets 403, "Oddaj" shows the score and a second submit gets 409', async ({
  page,
}) => {
  const exchanges = recordExchanges(page, EXAMPLE_ORIGIN);
  await page.goto(`${EXAMPLE_ORIGIN}/?mode=test`);
  await waitReady(page);
  await expect(player(page).getByRole('button', { name: LABELS.check })).toHaveCount(0);
  await expect(player(page).getByRole('button', { name: LABELS.submit })).toBeVisible();

  const check = await page.request.post(`${await endpoint(page)}/check`, { data: { answers: {} } });
  expect(check.status()).toBe(403);
  expect(await check.json()).toMatchObject({ code: 'check_not_allowed', status: 403 });
  expect(findLeaks(await check.text(), secrets)).toEqual([]);

  const answers = {
    [await id('g1')]: 'ssak',
    [await id('g2')]: 'ryba',
    [await id('q1/a')]: 'true',
    [await id('q1/c')]: 'true',
    [await id('g3')]: '0,5',
    [await id('q2')]: await id('q2/a'),
  };
  await solveByKeyboard(page, answers, LABELS.submit);
  await confirmSubmit(page);
  const result = exercise.engine.grade(exercise.key, answers);
  await expect(player(page).locator('.result .score')).toHaveText(scoreText(result));
  await expect(player(page).locator('.result')).toBeFocused();
  await expectVerdict(page, await id('q2'), 'incorrect');
  // reveal = score: verdicts, but no solution next to them.
  await expect(player(page).locator('[part~="solution"]')).toHaveCount(0);
  await expect(player(page).getByRole('button', { name: LABELS.submit })).toHaveCount(0);

  const again = await page.request.post(`${await endpoint(page)}/submit`, { data: { answers } });
  expect(again.status()).toBe(409);
  expect(await again.json()).toMatchObject({ code: 'attempt_closed', status: 409 });

  const all = await exchanges();
  expect(all.filter((e) => e.path.endsWith('/submit'))).toHaveLength(1);
  expectNoKeyData(all, exercise, 'score');
  await expectNoSeriousViolations(page);
  await screenshots(page, 'node-server-test-submitted');
});

test('a view changed on the way is refused: the integrity hash does not match', async ({ page }) => {
  await page.route('**/v/*.html', async (route) => {
    const response = await route.fetch();
    await route.fulfill({ response, body: (await response.text()).replace('Lis to', 'Lis to nie') });
  });
  await page.goto(`${EXAMPLE_ORIGIN}/`);
  await expect(player(page).locator('.problem')).toHaveText(ui('error.integrity_mismatch'));
  await expect(player(page).getByRole('button', { name: LABELS.check })).toHaveCount(0);
});
