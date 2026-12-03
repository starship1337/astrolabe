/**
 * examples/node-server: HTML + backend. Scenarios 3 (practice, every response scanned for key data), 4 (test mode)
 * and 6 (axe), the integrity check, plus the screenshots.
 */
import { spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, type Page, test } from '@playwright/test';
import { PRACTICE_POLICY, TEST_POLICY } from '../packages/core/dist/index.js';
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
  questionChecks,
  screenshots,
  solveAndCheckEach,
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
  // Each question has a Check, its own or one it shares with the gaps beside it: practice checks one question at a
  // time.
  await expect(questionChecks(player(page)).first()).toBeVisible();
  await expectNoSeriousViolations(page);

  const answers = {
    [await id('g1')]: 'Gray',
    [await id('g2')]: 'trout',
    [await id('q1/a')]: 'true',
    [await id('q1/b')]: 'true',
  };
  // Every question checked once, page 2's still empty: the overall result is the whole grade.
  await solveAndCheckEach(page, answers);
  const result = exercise.engine.grade(exercise.key, answers);
  await expect(player(page).locator('.result .score')).toHaveText(scoreText(result));
  await expectVerdict(page, await id('g1'), 'correct');
  await expectVerdict(page, await id('g2'), 'incorrect');
  await expectVerdict(page, await id('q1'), 'partial');
  await expectNoSeriousViolations(page);
  await screenshots(page, 'node-server-checked');

  // Page 2 answered and its two questions checked again: the overall result follows.
  const page2 = { [await id('g3')]: '0.5', [await id('q2')]: await id('q2/b') };
  await solveAndCheckEach(page, page2);
  const both = exercise.engine.grade(exercise.key, { ...answers, ...page2 });
  await expect(player(page).locator('.result .score')).toHaveText(scoreText(both));

  const all = await exchanges();
  expect(all.filter((e) => e.path.startsWith('/v/'))).toHaveLength(1);
  // A check per question, the two gaps of page 1's sentence sharing one: four, then page 2's two again.
  expect(all.filter((e) => e.path.endsWith('/check'))).toHaveLength(6);
  expectNoKeyData(all, exercise, PRACTICE_POLICY);
  // The literal markers: accepted answers and the key's shapes never appear; outside the view (which lists every
  // option), correct option ids come back only for options the student ticked, as their verdicts.
  for (const { path, body, answers: sent } of all.filter(
    (e) => e.path === '/' || /^\/(v|api)\//.test(e.path),
  )) {
    expect(body, path).not.toMatch(/(?<![\p{L}])(grey|gray|fish)(?![\p{L}])/iu);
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

test('Given test mode, Then there is no "Check", a direct check gets 403, "Hand in" shows the score and a second submit gets 409', async ({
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
    [await id('g1')]: 'grey',
    [await id('g2')]: 'fish',
    [await id('q1/a')]: 'true',
    [await id('q1/c')]: 'true',
    [await id('g3')]: '0.5',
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
  expectNoKeyData(all, exercise, TEST_POLICY);
  await expectNoSeriousViolations(page);
  await screenshots(page, 'node-server-test-submitted');
});

test('a view changed on the way is refused: the integrity hash does not match', async ({ page }) => {
  await page.route('**/v/*.html', async (route) => {
    const response = await route.fetch();
    await route.fulfill({
      response,
      body: (await response.text()).replace('An elephant is', 'An elephant is not'),
    });
  });
  await page.goto(`${EXAMPLE_ORIGIN}/`);
  await expect(player(page).locator('.problem')).toHaveText(ui('error.integrity_mismatch'));
  await expect(player(page).getByRole('button', { name: LABELS.check })).toHaveCount(0);
});

test('extra path segments cannot reach another attempt: only /api/attempts/<id>/<action> is routed', async ({
  request,
}) => {
  const endpointOf = async () => {
    const html = await (await request.get(`${EXAMPLE_ORIGIN}/?mode=test`)).text();
    return /endpoint="([^"]+)"/.exec(html)?.[1] ?? '';
  };
  const mine = await endpointOf();
  const victim = await endpointOf();
  const victimId = victim.split('/').at(-1) ?? '';
  expect(victimId).toMatch(/^[0-9a-f-]{36}$/);
  const sneaky = await request.post(`${EXAMPLE_ORIGIN}${mine}/x/${victimId}/submit`, {
    data: { answers: {} },
  });
  expect(sneaky.status()).toBe(404);
  // Both attempts are untouched: each still takes its one submit.
  for (const endpoint of [victim, mine]) {
    const submitted = await request.post(`${EXAMPLE_ORIGIN}${endpoint}/submit`, { data: { answers: {} } });
    expect(submitted.status(), endpoint).toBe(200);
  }
});

test('without ASTL_SECRET the example warns and uses a random secret per process, never a fixed one', async () => {
  const start = () =>
    new Promise<{ url: string; stderr: () => string; stop: () => void }>((resolve, reject) => {
      const child = spawn(process.execPath, ['examples/node-server/server.mjs'], {
        cwd: repoRoot,
        env: { PORT: '0' },
      });
      let out = '';
      let err = '';
      child.stderr.on('data', (chunk) => {
        err += chunk;
      });
      child.stdout.on('data', (chunk) => {
        out += chunk;
        const url = /http:\/\/localhost:\d+\//.exec(out)?.[0];
        if (url) resolve({ url, stderr: () => err, stop: () => child.kill() });
      });
      child.on('exit', (code) => reject(new Error(`the example exited (${code}): ${err}`)));
    });
  const viewHash = async (url: string) =>
    /integrity="([0-9a-f]{64})"/.exec(await (await fetch(url)).text())?.[1];
  const first = await start();
  const second = await start();
  try {
    const hashes = [await viewHash(first.url), await viewHash(second.url)];
    expect(hashes[0]).toMatch(/^[0-9a-f]{64}$/);
    expect(hashes[1], 'another process, another secret, another view').not.toBe(hashes[0]);
    await expect.poll(() => first.stderr()).toContain('ASTL_SECRET is not set');
    expect(second.stderr()).toContain('openssl rand -base64 32');
  } finally {
    first.stop();
    second.stop();
  }
});
