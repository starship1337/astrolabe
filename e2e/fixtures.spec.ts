/**
 * Every fixture as a dataset, in both usage modes. For each valid fixture and each grading case a student can
 * reproduce: a generated static page (HTML with answers) and a backend attempt (HTML + backend), solved with the
 * keyboard only, checked, and compared with grading.json (score, group verdicts with word and icon, counts, live
 * region), with axe on the result and, for the backend, a leak scan of every response. Plus test mode per fixture,
 * RTL content with Polish chrome, and every invalid fixture's issues reaching the author.
 */
import { expect, test } from '@playwright/test';
import { E2E_SECRET, FIXTURES_ORIGIN, STATIC_ORIGIN } from './support/env.js';
import { compileExercise, engineFor, IN_BROWSER_SECRET, playableCases, ui } from './support/exercise.js';
import { allFixtures } from './support/fixtures.mjs';
import { expectNoKeyData, recordExchanges } from './support/leaks.js';
import {
  confirmSubmit,
  expectNoSeriousViolations,
  expectResult,
  LABELS,
  labels,
  player,
  screenshots,
  solveByKeyboard,
  waitReady,
} from './support/player.js';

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
        page.on('request', (request) => requests.push(request.url()));
        await page.goto(STATIC_ORIGIN + path);
        await waitReady(page);
        const loaded = requests.length;
        await solveByKeyboard(page, play.answers, LABELS.check);
        await expectResult(page, play);
        expect(requests.slice(loaded), 'graded in the browser').toEqual([]);
        await expectNoSeriousViolations(page);
      });
    }

    for (const play of remotePlays) {
      test(`HTML + backend, practice: ${play.name}`, async ({ page }) => {
        const exchanges = recordExchanges(page, FIXTURES_ORIGIN);
        await page.goto(backendPage(fixture.id, 'practice'));
        await waitReady(page);
        await solveByKeyboard(page, play.answers, LABELS.check);
        await expectResult(page, play);
        const all = await exchanges();
        expect(all.filter((e) => e.path.endsWith('/check'))).toHaveLength(1);
        expectNoKeyData(all, remote, 'answers');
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
      expectNoKeyData(await exchanges(), remote, 'score');
    });
  });
}

for (const fixture of fixtures.filter((f) => f.valid && f.name.includes('-rtl-'))) {
  const local = await compileExercise(fixture.source, IN_BROWSER_SECRET, staticPath(fixture));
  const play = (await playableCases(fixture, local)).find((p) => !p.expect.correct && p.result.score > 0);

  // The examples default to English: here the UI is switched to Polish (locale="pl"), so the page checks three
  // independent axes at once: Arabic content (rtl), a Polish UI (ltr) and an English page around it.
  test(`${fixture.id}: RTL content with Polish chrome`, async ({ page }) => {
    const pl = labels('pl');
    await page.goto(`${STATIC_ORIGIN}${staticPath(fixture)}?locale=pl`);
    await waitReady(page);
    const root = player(page).locator('.root');
    await expect(root).toHaveAttribute('lang', 'pl');
    await expect(root).toHaveAttribute('dir', 'ltr');
    // The mounted view (the light-DOM source stays in the page, unrendered).
    const doc = player(page).locator('.canvas astl-doc');
    await expect(doc).toHaveAttribute('dir', 'rtl');
    await expect(doc).toHaveAttribute('lang', 'ar');
    expect(await doc.evaluate((el) => getComputedStyle(el).direction)).toBe('rtl');
    await expect(player(page).getByRole('button', { name: pl.check })).toBeVisible();
    const gaps = player(page).locator('.canvas astl-gap input');
    for (let i = 0; i < (await gaps.count()); i++) {
      await expect(gaps.nth(i)).toHaveAttribute('aria-label', ui('ui.label', { n: i + 1 }, 'astl.gap', 'pl'));
    }
    const choices = player(page).locator('.canvas astl-choice');
    for (let i = 0; i < (await choices.count()); i++) {
      const hint = (await choices.nth(i).getAttribute('multiple')) === null ? 'ui.single' : 'ui.multiple';
      await expect(choices.nth(i).locator('.hint')).toHaveText(ui(hint, {}, 'astl.choice', 'pl'));
    }
    const blocks = player(page).locator('.canvas astl-true-false');
    for (let i = 0; i < (await blocks.count()); i++) {
      const count = await blocks.nth(i).locator('astl-statement').count();
      const tf = (key: string, params = {}) => ui(key, params, 'astl.true-false', 'pl');
      await expect(blocks.nth(i).locator('.hint')).toHaveText(tf('ui.hint', { count }));
      for (const value of ['true', 'false']) {
        await expect(blocks.nth(i).getByRole('radio', { name: tf(`ui.${value}`), exact: true })).toHaveCount(
          count,
        );
      }
    }
    const selects = player(page).locator('.canvas astl-select [part~="control"]');
    for (let i = 0; i < (await selects.count()); i++) {
      await expect(selects.nth(i)).toHaveAttribute(
        'aria-label',
        ui('ui.label', { n: i + 1 }, 'astl.select', 'pl'),
      );
    }
    if (play === undefined) throw new Error('no partly correct case');
    await solveByKeyboard(page, play.answers, pl.check, pl.next);
    await expectResult(page, play, 'pl');
    await screenshots(page, `rtl-${fixture.name}`);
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
