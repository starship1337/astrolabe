/**
 * examples/static-html: HTML with answers. Scenarios 1 (keyboard, verdicts, live region, no network), 2 (persist)
 * and 6 (axe), plus the screenshots.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import { STATIC_ORIGIN } from './support/env.js';
import { compileExercise, IN_BROWSER_SECRET, scoreText, ui } from './support/exercise.js';
import { repoRoot } from './support/fixtures.mjs';
import {
  expectNoSeriousViolations,
  expectVerdict,
  LABELS,
  player,
  screenshots,
  solveAndCheckEach,
  solveByKeyboard,
  waitReady,
} from './support/player.js';

const PATH = '/examples/static-html/index.html';
/** The bundle folder: astrolabe.js, its chunks and astrolabe.css. */
const CDN = '/packages/astrolabe/dist/cdn/';
const html = readFileSync(join(repoRoot, 'examples/static-html/index.html'), 'utf8');
const source = /<astl-doc[\s\S]*?<\/astl-doc>/.exec(html)?.[0] ?? '';
// astrolabe.js compiles with its public secret and the page path as salt: the same ids as in the browser.
const exercise = await compileExercise(source, IN_BROWSER_SECRET, PATH);
const id = exercise.resolve;

test('the static page and the node-server example play the same exercise', () => {
  const normal = (text: string) => text.replace(/\s+/g, ' ').trim();
  const backend = readFileSync(join(repoRoot, 'examples/node-server/exercise.html'), 'utf8');
  expect(normal(source)).toBe(normal(backend));
});

test('Given the static page, When a student types "Gray", ticks options and presses "Check" with the keyboard only, Then verdicts show word and icon, the result is announced and nothing goes over the network', async ({
  page: tab,
}) => {
  const requests: string[] = [];
  tab.on('request', (request) => requests.push(new URL(request.url()).pathname));
  await tab.goto(STATIC_ORIGIN + PATH);
  await waitReady(tab);
  const files = requests.filter((path) => path !== PATH);
  expect(
    files.filter((path) => !path.startsWith(CDN)),
    'only files under dist/cdn/',
  ).toEqual([]);
  expect(files).toEqual(expect.arrayContaining([`${CDN}astrolabe.js`, `${CDN}astrolabe.css`]));
  const ready = requests.length;
  await expectNoSeriousViolations(tab);

  const answers = {
    // The alternative answer, capitalised: accepted (case does not matter by default).
    [await id('g1')]: 'Gray',
    [await id('g2')]: 'fish',
    [await id('q1/a')]: 'true',
    [await id('q1/c')]: 'true',
  };
  // Each question has its own Check: practice checks one question at a time, and the overall result follows.
  await solveAndCheckEach(tab, answers);

  const result = exercise.engine.grade(exercise.key, answers);
  expect({ score: result.score, max: result.max }).toEqual({ score: 3, max: 5 });
  await expect(player(tab).locator('.result .score')).toHaveText(scoreText(result));
  // The last check, of page 2's empty choice, says its verdict, then the overall result.
  const announcement = [
    `${ui('verdict.empty')}.`,
    ui('result.announce', { score: scoreText(result) }),
    ui('result.countAnnounce', { verdict: ui('verdict.correct'), count: 3 }),
    ui('result.countAnnounce', { verdict: ui('verdict.empty'), count: 2 }),
  ].join(' ');
  await expect(player(tab).locator('.live')).toHaveText(announcement);
  await expect(player(tab).locator('.live')).toHaveAttribute('aria-live', 'polite');
  // Back on page 1. Gaps: a visible icon, the word for assistive technology (aria-describedby). Choices: icon and
  // visible word.
  await player(tab).getByRole('button', { name: LABELS.previous, exact: true }).click();
  for (const ref of ['g1', 'g2']) {
    const verdict = await expectVerdict(tab, await id(ref), 'correct');
    await expect(verdict.locator('svg')).toBeVisible();
    await expect(player(tab).locator(`[id="${await id(ref)}"] input`)).toHaveAttribute(
      'aria-describedby',
      'verdict',
    );
  }
  const group = await expectVerdict(tab, await id('q1'), 'correct');
  await expect(group).toBeVisible();
  await expect(group.locator('.astl-verdict-word')).toBeVisible();

  expect(requests.slice(ready), 'nothing after ready: every chunk loaded, graded in the browser').toEqual([]);
  await expectNoSeriousViolations(tab);
  await screenshots(tab, 'static-html-checked');
});

test('Given persist, When a student answers page 1, goes to page 2 and reloads, Then the answers and the page come back', async ({
  page: tab,
}) => {
  await tab.goto(STATIC_ORIGIN + PATH);
  await waitReady(tab);
  await solveByKeyboard(tab, { [await id('g1')]: 'grey', [await id('q1/c')]: 'true' }, LABELS.next);
  const counter = player(tab).locator('.counter');
  await expect(counter).toHaveText(ui('page.counter', { n: 2, total: 2 }));
  const viewHash = await player(tab).evaluate((p) => (p as unknown as { viewHash: string }).viewHash);
  await expect
    .poll(() => tab.evaluate((key) => localStorage.getItem(key), `astl:snapshot:${viewHash}`))
    .toContain('"page":1');

  await tab.reload();
  await waitReady(tab);
  await expect(counter).toHaveText(ui('page.counter', { n: 2, total: 2 }));
  await solveByKeyboard(tab, {}, LABELS.previous);
  await expect(counter).toHaveText(ui('page.counter', { n: 1, total: 2 }));
  await expect(player(tab).locator(`[id="${await id('g1')}"] input`)).toHaveValue('grey');
  await expect(player(tab).locator(`input[value="${await id('q1/c')}"]`)).toBeChecked();
  await expect(player(tab).locator(`input[value="${await id('q1/a')}"]`)).not.toBeChecked();
});
