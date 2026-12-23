/**
 * What `<astl-player persist>` keeps, as a student meets it: a reload in the middle of the work, with no pause before
 * it, on a page that begins a new attempt with a new order at every visit, as hosts with a backend do. The rules of
 * the entries, the line above the card and a full or blocked storage are in the player's own browser tests; here are
 * the real reload, the real storage and the real backend.
 */
import { expect, type Locator, type Page, test } from '@playwright/test';
import { FIXTURES_ORIGIN, STATIC_ORIGIN } from './support/env.js';
import { recordExchanges } from './support/leaks.js';
import {
  expectNoSeriousViolations,
  expectNoSidewaysScroll,
  focused,
  LABELS,
  player,
  reach,
  waitReady,
} from './support/player.js';

const START_OVER = 'Start over';
const SOURCE = `<astl-doc lang="en">
  <astl-page id="animals" label="Animals">
    <astl-choice id="swims" shuffle>
      <astl-prompt>Which one swims?</astl-prompt>
      <astl-option id="a" correct>A trout</astl-option>
      <astl-option id="b">A mole</astl-option>
      <astl-option id="c">A hen</astl-option>
      <astl-option id="d">A fox</astl-option>
      <astl-option id="e">A hare</astl-option>
    </astl-choice>
  </astl-page>
  <astl-page id="garden" label="A garden">
    <astl-long-answer id="plan"><astl-prompt>Describe your garden.</astl-prompt></astl-long-answer>
    <astl-drawing id="drawn"><astl-prompt>Draw it.</astl-prompt></astl-drawing>
  </astl-page>
</astl-doc>`;

/** A page of a host that keeps progress and begins an attempt of its own, with an order of its own, at every visit. */
async function visit(page: Page): Promise<void> {
  let visits = 0;
  await page.route(`${STATIC_ORIGIN}/saved.html`, (route) => {
    visits++;
    return route.fulfill({
      status: 200,
      headers: { 'content-type': 'text/html; charset=utf-8' },
      body: `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Saved work</title>
        <script type="module" src="/packages/astrolabe/dist/cdn/astrolabe.js"></script>
        <script type="module">
          const player = document.querySelector('astl-player');
          await customElements.whenDefined('astl-player');
          player.policy = { ...player.policy, seed: 'visit-${visits}' };
        </script></head>
        <body><main><h1>Saved work</h1><astl-player locale="en" persist scratchpad page-nav="contents">${SOURCE}</astl-player></main></body></html>`,
    });
  });
  await page.goto(`${STATIC_ORIGIN}/saved.html`);
  await waitReady(page);
}

/** What the student sees of their work: the options in their order, the picked one, the texts and the drawings. */
const work = (page: Page) =>
  player(page).evaluate((element) => {
    const root = element.shadowRoot as ShadowRoot;
    const radios = [
      ...(root.querySelector('astl-choice')?.shadowRoot?.querySelectorAll<HTMLInputElement>('input') ?? []),
    ];
    const snapshot = (
      element as unknown as { getSnapshot(): { answers: object; page: number } }
    ).getSnapshot();
    return {
      order: radios.map(({ value }) => value),
      picked: radios.findIndex(({ checked }) => checked),
      text: root.querySelector('astl-long-answer')?.shadowRoot?.querySelector('textarea')?.value,
      drawn: root.querySelector('astl-drawing')?.shadowRoot?.querySelector('svg.drawing text')?.textContent,
      scratchpad: (snapshot as { scratchpad?: string }).scratchpad,
      answers: snapshot.answers,
      page: snapshot.page,
    };
  });

const line = (page: Page): Locator => player(page).locator('.saved');
const entries = (page: Page) =>
  page.evaluate(() => Object.keys(localStorage).filter((key) => key.startsWith('astl:snapshot:')).length);

/** Puts a text on a board with the keyboard, and stays in it: as it is being typed, it counts already. */
async function writeOn(page: Page, sheet: Locator, text: string): Promise<void> {
  await sheet.focus();
  await page.keyboard.press('t');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await expect(player(page).getByRole('textbox', { name: 'Text on the board' })).toBeFocused();
  await page.keyboard.type(text);
}

test('Given a page with a new attempt at every visit, When a student reloads it in the middle of a word, Then every answer, drawing and note is back in the order they saw, and the next student can start over', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await visit(page);
  const first = (await work(page)).order;
  // Another visit has another order: else what follows says nothing of the order.
  await page.reload();
  await waitReady(page);
  expect((await work(page)).order).not.toEqual(first);
  expect(await entries(page), 'nothing to come back to yet').toBe(0);
  await expect(line(page)).toHaveCount(0);

  const { order } = await work(page);
  await player(page).getByRole('radio').first().focus();
  await page.keyboard.press('ArrowDown');
  await reach(page, LABELS.next);
  await page.keyboard.press('Enter');
  await writeOn(page, player(page).locator('astl-drawing .sheet'), 'pond');
  await page.keyboard.press('Escape');
  await player(page).getByRole('button', { name: 'Scratchpad', exact: true }).click();
  const pad = player(page).getByRole('region', { name: 'Scratchpad' });
  await writeOn(page, pad.locator('.sheet'), '3 beds');
  await page.keyboard.press('Escape');
  await player(page).getByRole('textbox', { name: 'Describe your garden.' }).focus();
  await page.keyboard.type('Two trees and a po');
  const before = await work(page);
  expect(before).toMatchObject({ order, picked: 1, text: 'Two trees and a po', drawn: 'pond', page: 1 });
  expect(before.scratchpad).toContain('3 beds');

  // At once: what was typed last is not a third of a second old.
  await page.reload();
  await waitReady(page);
  expect(await work(page)).toEqual(before);
  await expect(line(page)).toHaveText(
    /^\s*Work saved in this browser on \w+\s\d+ at \d+:\d\d\s[AP]M\.\s+Start over\s*$/,
  );
  await expectNoSeriousViolations(page);
  await expectNoSidewaysScroll(page);

  // The next student at the same computer, with the keyboard only.
  await page.locator('h1').click();
  await reach(page, START_OVER);
  await page.keyboard.press('Enter');
  await expect(player(page).locator('.confirm')).toBeFocused();
  await expect(player(page).locator('.confirm')).toContainText(
    'Start over? This deletes all your answers and your scratchpad.',
  );
  await expectNoSeriousViolations(page);
  await page.keyboard.press('Escape');
  expect((await focused(page)).text).toBe(START_OVER);
  expect((await work(page)).answers).toEqual(before.answers);
  await page.keyboard.press('Enter');
  await reach(page, 'Delete and start over');
  await page.keyboard.press('Enter');
  await expect(line(page)).toHaveCount(0);
  const empty = { picked: -1, text: '', page: 0, answers: {} };
  expect(await work(page)).toMatchObject(empty);
  await page.reload();
  await waitReady(page);
  expect(await work(page)).toMatchObject(empty);
  expect((await work(page)).scratchpad).toBeUndefined();
  await expect(line(page)).toHaveCount(0);
});

test('Given a backend that opens an attempt at every visit, When a student reloads in the middle of a test and hands it in, Then the new attempt gets the answers given before, and the visit after it begins empty', async ({
  page,
}) => {
  const url = `${FIXTURES_ORIGIN}/?${new URLSearchParams({ exercise: 'gap/gap-pages-two', mode: 'test' })}`;
  await page.route(url, async (route) => {
    const response = await route.fetch();
    const html = await response.text();
    const seeded = html.replace('"seed":null', `"seed":"${Math.random()}"`);
    expect(seeded, 'the policy of the page has a seed to give').not.toBe(html);
    await route.fulfill({ response, body: seeded.replace('<astl-player ', '<astl-player persist ') });
  });
  const exchanges = recordExchanges(page, FIXTURES_ORIGIN);
  const attempt = () => player(page).evaluate((element) => element.getAttribute('endpoint'));
  const fields = player(page).locator('astl-gap input');
  await page.goto(url);
  await waitReady(page);
  const before = await attempt();
  await fields.first().fill('puppy');
  await page.reload();
  await waitReady(page);
  expect(await attempt()).not.toBe(before);
  await expect(fields.first()).toHaveValue('puppy');

  await player(page).getByRole('button', { name: LABELS.submit }).click();
  await player(page).getByRole('button', { name: LABELS.confirm }).click();
  await expect(player(page).locator('.result')).toBeFocused();
  const sent = (await exchanges()).filter(({ path }) => path.endsWith('/submit'));
  expect(sent.map(({ status, answers }) => [status, Object.values(answers)])).toEqual([[200, ['puppy']]]);
  expect(sent[0]?.path).toBe(`${await attempt()}/submit`);

  await page.reload();
  await waitReady(page);
  await expect(fields.first()).toHaveValue('');
  await expect(fields.first()).toBeEditable();
  await expect(line(page)).toHaveCount(0);
});

test('Given a browser whose storage is full of other work, When a student answers, Then the oldest work makes room; and where the rest is not the exercises, the student hears once that nothing is kept', async ({
  page,
}) => {
  await visit(page);
  const answer = player(page).getByRole('textbox', { name: 'Describe your garden.' });
  /** Fills what is left of the storage, to the last character, under a key of the host's. */
  const fill = () =>
    page.evaluate(() => {
      let size = 4_000_000;
      let data = '';
      while (size >= 1) {
        try {
          localStorage.setItem('host:data', data + 'x'.repeat(size));
          data += 'x'.repeat(size);
        } catch {
          size = Math.floor(size / 2);
        }
      }
      return data.length;
    });
  const old = (name: string, day: number) => ({
    key: `astl:snapshot:${name}`,
    value: JSON.stringify({
      savedAt: new Date(Date.now() - day * 86_400_000).toISOString(),
      work: 'z'.repeat(3000),
    }),
  });
  const others = [old('older', 3), old('newer', 1)];
  await page.evaluate((all) => {
    for (const { key, value } of all) localStorage.setItem(key, value);
  }, others);
  expect(await fill()).toBeGreaterThan(1_000_000);
  const left = () =>
    page.evaluate(
      (all) => all.filter(({ key }) => localStorage.getItem(key) !== null).map(({ key }) => key),
      others,
    );

  await player(page).getByRole('button', { name: LABELS.next }).click();
  await answer.fill('Two trees and a pond.');
  await expect.poll(left).toEqual(['astl:snapshot:newer']);
  expect(await entries(page), 'the newer one, and this exercise').toBe(2);
  await expect(player(page).locator('.problem')).toHaveCount(0);

  // Now the host's own data takes all there is, and the answer grows.
  await page.evaluate(() => localStorage.removeItem('astl:snapshot:newer'));
  await fill();
  await answer.fill('Two trees and a pond. '.repeat(20));
  await expect(player(page).locator('.problem')).toHaveText(
    'This browser is not saving your answers. Do not close or reload this page until you finish.',
  );
  await expectNoSeriousViolations(page);
  // The last that fitted stays, and what the host keeps.
  await page.reload();
  await waitReady(page);
  await expect(answer).toHaveValue('Two trees and a pond.');
  expect(await page.evaluate(() => (localStorage.getItem('host:data') ?? '').length)).toBeGreaterThan(
    1_000_000,
  );
});
