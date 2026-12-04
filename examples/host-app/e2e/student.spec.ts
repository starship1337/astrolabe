/**
 * The student page: the view the server rendered into it before any script runs, and nothing of the key; answers
 * checked by the server, a hint at the top of its question, a test handed in once; the host's stylesheet on the
 * player's parts.
 */
import { expect, test } from './fixtures.ts';
import { hostParts, type PartCheck, storedExercises, typedAnswers, waitPlayer } from './support.ts';

test('the server renders the view into the page, and nothing of the key', async ({ browser, baseURL }) => {
  // No script at all: what the server sent is what there is.
  const context = await browser.newContext({ baseURL: baseURL ?? '', javaScriptEnabled: false });
  const page = await context.newPage();
  for (const exercise of storedExercises()) {
    const response = await page.goto(`/learn/${exercise.id}`);
    await expect(page.locator('astl-player > astl-doc'), exercise.id).toHaveCount(1);
    // What the server sent, byte for byte: the view as compiled, inside the player.
    const html = (await response?.text()) ?? '';
    expect(html, exercise.id).toContain(exercise.view);
    for (const answer of typedAnswers(exercise))
      expect(html, `${exercise.id}: "${answer}"`).not.toMatch(new RegExp(`\\b${answer}\\b`, 'i'));
    expect(html).not.toMatch(/\scorrect[\s>=]|\sanswer=|<astl-hint|<astl-explanation|<astl-feedback/);
  }
  await context.close();
});

test('practice: the server checks the answers and the verdict shows; a hint comes at the top', async ({
  page,
}) => {
  await page.goto('/learn/weather');
  await waitPlayer(page);
  await page.getByRole('textbox').nth(0).fill('rain');
  await page.getByRole('textbox').nth(1).fill('snow');
  const checked = page.waitForResponse((response) => response.url().endsWith('/check'));
  await page
    .getByRole('button', { name: /^Check\b/ })
    .first()
    .click();
  expect((await checked).status()).toBe(200);
  await expect(page.getByText('2 of 2 correct')).toBeVisible();

  // The question's hint, given by the server, at its top: above its prompt.
  const top = page.getByRole('group', { name: 'Hints for this question' });
  const hinted = page.waitForResponse((response) => response.url().endsWith('/hint'));
  await top.getByRole('button').click();
  expect((await hinted).status()).toBe(200);
  await expect(top).toContainText('Light is faster than sound.');
  const hint = await top.boundingBox();
  // The view's copy the server put into the page stays in it, hidden: the prompt on show is the player's.
  const prompt = await page
    .getByText('What do you see before you hear thunder?')
    .filter({ visible: true })
    .boundingBox();
  if (hint === null || prompt === null) throw new Error('the hint or the prompt is not on screen');
  expect(hint.y + hint.height).toBeLessThanOrEqual(prompt.y);
});

test('test: no Check, and the hand-in gives a score', async ({ page }) => {
  await page.goto('/learn/animal-homes?mode=test');
  await waitPlayer(page);
  await expect(page.getByRole('button', { name: /^Check\b/ })).toHaveCount(0);
  await page.getByRole('textbox').nth(0).fill('hive');
  await page.getByRole('textbox').nth(1).fill('den');
  await page.getByRole('checkbox', { name: 'Otter' }).check();
  await page.getByRole('checkbox', { name: 'Mole' }).check();
  const handedIn = page.waitForResponse((response) => response.url().endsWith('/submit'));
  await page.getByRole('button', { name: 'Hand in', exact: true }).click();
  // The beaver's home is left empty.
  await page.getByRole('button', { name: 'Hand in anyway', exact: true }).click();
  expect((await handedIn).status()).toBe(200);
  await expect(page.getByText('3 of 4 points', { exact: true })).toBeVisible();
});

test("every part of the player this host's stylesheet styles is there, and its style applies", async ({
  page,
}) => {
  // Some parts show in some states only: each must apply in one of them.
  const seen = new Map<string, PartCheck['status']>();
  const note = (checks: readonly PartCheck[]) => {
    for (const { part, status } of checks) if (seen.get(part) !== 'applies') seen.set(part, status);
  };
  // Practice, pages: the header, and the cost of a hint.
  await page.goto('/learn/weather');
  await waitPlayer(page);
  note(await hostParts(page, 'astl-player'));
  // The hints given.
  await page.getByRole('group', { name: 'Hints for this question' }).getByRole('button').click();
  await expect(page.getByText('Light is faster than sound.')).toBeVisible();
  note(await hostParts(page, 'astl-player'));
  // A test handed in: the result.
  await page.goto('/learn/animal-homes?mode=test');
  await waitPlayer(page);
  await page.getByRole('button', { name: 'Hand in', exact: true }).click();
  await page.getByRole('button', { name: 'Hand in anyway', exact: true }).click();
  await expect(page.getByText('Result', { exact: true })).toBeVisible();
  note(await hostParts(page, 'astl-player'));

  expect(seen.size).toBeGreaterThan(0);
  expect([...seen].filter(([, status]) => status !== 'applies')).toEqual([]);
});
