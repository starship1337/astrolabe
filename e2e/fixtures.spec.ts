/**
 * Every fixture as a dataset, in both usage modes. For each valid fixture and each grading case a student can
 * reproduce: a generated static page (HTML with answers) and a backend attempt (HTML + backend), solved with the
 * keyboard only, checked, and compared with grading.json (score, group verdicts with word and icon, counts, live
 * region), with axe on the result and, for the backend, a leak scan of every response. Plus test mode per fixture
 * and every invalid fixture's issues reaching the author.
 */
import { expect, type Page, test } from '@playwright/test';
import { PRACTICE_POLICY, TEST_POLICY } from '../packages/core/dist/index.js';
import { E2E_SECRET, FIXTURES_ORIGIN, STATIC_ORIGIN } from './support/env.js';
import { compileExercise, engineFor, IN_BROWSER_SECRET, playableCases, ui } from './support/exercise.js';
import { allFixtures } from './support/fixtures.mjs';
import { expectNoKeyData, recordExchanges } from './support/leaks.js';
import {
  confirmSubmit,
  expectNoSeriousViolations,
  expectPracticeOnly,
  expectResult,
  LABELS,
  player,
  questionChecks,
  solveAndCheckEach,
  solveByKeyboard,
  waitReady,
} from './support/player.js';

/** Waits for what loads after the view: a written answer's editor is a module of its own. */
const everyPartLoaded = (page: Page) =>
  player(page).evaluate(async ({ shadowRoot }) => {
    for (const part of shadowRoot?.querySelectorAll('.canvas *') ?? []) {
      await (part as { updateComplete?: Promise<unknown> }).updateComplete;
    }
  });

const fixtures = allFixtures();
const staticPath = (fixture: { type: string; name: string }) =>
  `/e2e/fixtures/${fixture.type}/${fixture.name}.html`;
const backendPage = (id: string, mode: 'practice' | 'test') =>
  `${FIXTURES_ORIGIN}/?${new URLSearchParams({ exercise: id, mode })}`;

for (const fixture of fixtures.filter((f) => f.valid)) {
  const path = staticPath(fixture);
  // Compiled as astrolabe.js does (public secret, page path as salt) and as the backend does (its secret, id as salt).
  const local = await compileExercise(fixture.source, IN_BROWSER_SECRET, path);
  const remote = await compileExercise(fixture.source, E2E_SECRET, fixture.id);
  const localPlays = await playableCases(fixture, local);
  const remotePlays = await playableCases(fixture, remote);
  // Nothing to answer (flash cards, media, text alone): practice offers no Check, only the practice-only line.
  const answerable = Object.keys(local.key.slots).length > 0;
  // Graded questions: each has its own Check in practice. Open answers alone have none: nothing there to check.
  const checkable = local.key.groups.length > 0;

  test.describe(fixture.id, () => {
    test('has grading cases a student can enter', () => {
      expect(localPlays.length).toBeGreaterThan(0);
      for (const play of localPlays) {
        // Entering the answers as a student does (ticks for `true` flags only) grades as grading.json says.
        const { score, max, correct } = play.result;
        expect({ score, max, correct }, play.name).toEqual({
          score: play.expect.score,
          max: play.expect.max,
          correct: play.expect.correct,
        });
      }
    });

    for (const play of localPlays) {
      test(`HTML with answers: ${play.name}`, async ({ page }) => {
        const requests: string[] = [];
        // Pictures load as they scroll into view (lazily), media files their metadata and captions: only other
        // requests could be grading.
        page.on('request', (request) => {
          if (!['image', 'media', 'texttrack'].includes(request.resourceType())) requests.push(request.url());
        });
        await page.goto(STATIC_ORIGIN + path);
        await waitReady(page);
        await everyPartLoaded(page);
        const loaded = requests.length;
        if (checkable) {
          await solveAndCheckEach(page, play.answers);
          await expectResult(page, play);
        } else if (answerable) await expect(questionChecks(player(page))).toHaveCount(0);
        else await expectPracticeOnly(page);
        expect(requests.slice(loaded), 'graded in the browser').toEqual([]);
        await expectNoSeriousViolations(page);
      });
    }

    for (const play of remotePlays) {
      test(`HTML + backend, practice: ${play.name}`, async ({ page }) => {
        const exchanges = recordExchanges(page, FIXTURES_ORIGIN);
        await page.goto(backendPage(fixture.id, 'practice'));
        await waitReady(page);
        const questions = await questionChecks(player(page)).count();
        if (checkable) {
          await solveAndCheckEach(page, play.answers);
          await expectResult(page, play);
        } else if (answerable) expect(questions).toBe(0);
        else await expectPracticeOnly(page);
        const all = await exchanges();
        // One check per question, each pressed once.
        expect(all.filter((e) => e.path.endsWith('/check'))).toHaveLength(checkable ? questions : 0);
        expectNoKeyData(all, remote, PRACTICE_POLICY);
        await expectNoSeriousViolations(page);
      });
    }

    test('HTML + backend, test: no "Check", 403 on a direct check, one submit with the score, 409 after', async ({
      page,
    }) => {
      const play = remotePlays.find((p) => p.expect.correct) ?? remotePlays[0];
      if (play === undefined) throw new Error('no playable case');
      const exchanges = recordExchanges(page, FIXTURES_ORIGIN);
      await page.goto(backendPage(fixture.id, 'test'));
      await waitReady(page);
      await expect(player(page).getByRole('button', { name: LABELS.check })).toHaveCount(0);
      const endpoint = `${FIXTURES_ORIGIN}${await player(page).getAttribute('endpoint')}`;
      const check = await page.request.post(`${endpoint}/check`, { data: { answers: play.answers } });
      expect(check.status()).toBe(403);
      expect(await check.json()).toMatchObject({ code: 'check_not_allowed' });

      await solveByKeyboard(page, play.answers, LABELS.submit);
      await confirmSubmit(page);
      await expectResult(page, play);
      await expect(player(page).locator('[part~="solution"]')).toHaveCount(0);
      const again = await page.request.post(`${endpoint}/submit`, { data: { answers: play.answers } });
      expect(again.status()).toBe(409);
      expect(await again.json()).toMatchObject({ code: 'attempt_closed' });
      expectNoKeyData(await exchanges(), remote, TEST_POLICY);
    });
  });
}

for (const fixture of fixtures.filter((f) => !f.valid)) {
  test(`${fixture.id}: an invalid source shows a notice and gives the author its issues in the UI locale`, async ({
    page,
  }) => {
    const engine = engineFor(IN_BROWSER_SECRET);
    const errors = engine.validate(fixture.source).issues.filter((issue) => issue.severity === 'error');
    expect(errors.length).toBeGreaterThan(0);
    const logged: string[] = [];
    page.on('console', (message) => {
      if (message.type() === 'error') logged.push(message.text());
    });
    await page.goto(STATIC_ORIGIN + staticPath(fixture));
    const described = errors.map((issue) => engine.describe(issue, 'en')).join('\n');
    await expect(player(page).locator('.problem')).toHaveText(ui('error.source_invalid'));
    await expect(player(page).locator('.problem-details[role="alert"]')).toHaveText(described);
    expect(await player(page).evaluate((p) => (p as unknown as { state: string }).state)).toBe('error');
    await expect.poll(() => logged.join('\n')).toContain(described);
  });
}
