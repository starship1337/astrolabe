/**
 * The pages on Vite's dev server, as a host works on them. Vite serves each module on its own there, and bundles the
 * dependencies it finds while the pages load; one it finds late makes it bundle again, and the modules a page asked
 * for before answer 504 "Outdated Optimize Dep". So: every entry of the editor's "Elements" inserted once (a picture,
 * a formula and a figure through their dialogs), the preview, then each student page, with no failed module request and
 * no console error (fixtures.ts).
 */
import type { AstlEditor } from '@astl/astrolabe/editor';
import { expect, test } from '../fixtures.ts';
import { editor, storedExercises, waitEditor, waitPlayer } from '../support.ts';

test('every element inserted and previewed, then the student pages', async ({ page, baseURL }) => {
  test.setTimeout(180_000);
  await page.goto('/author');
  await waitEditor(page);
  const source = () => editor(page).evaluate((element: AstlEditor) => element.value);
  const elements = editor(page).getByRole('button', { name: 'Elements', exact: true });
  const entries = editor(page).locator('button.insert:visible');
  await elements.click();
  const count = await entries.count();
  expect(count).toBeGreaterThan(20);
  await page.keyboard.press('Escape');

  const dialog = editor(page).getByRole('dialog', { name: 'Add a picture' });
  const formula = editor(page).getByRole('dialog', { name: 'Insert a formula' });
  const figure = editor(page).getByRole('dialog', { name: 'Figure', exact: true });
  for (let index = 0; index < count; index++) {
    await elements.click();
    const entry = entries.nth(index);
    if (!(await entry.isEnabled())) {
      await page.keyboard.press('Escape');
      continue;
    }
    const before = await source();
    await entry.click();
    // An element on a picture, and a picture, ask for the picture first: one this server serves. A formula asks for
    // the formula, and a figure is drawn.
    await expect
      .poll(
        async () =>
          (await dialog.isVisible()) ||
          (await formula.isVisible()) ||
          (await figure.isVisible()) ||
          (await source()) !== before,
      )
      .toBe(true);
    if (await formula.isVisible()) {
      await page.keyboard.type('x^2');
      await formula.getByRole('button', { name: 'Insert', exact: true }).click();
      await expect.poll(source).not.toBe(before);
    }
    if (await figure.isVisible()) {
      // The board loads what draws figures with the first of them, and what draws axes with the first of those.
      const sheet = figure.locator('.sheet');
      await figure.getByRole('button', { name: 'Figures', exact: true }).click();
      await figure.getByRole('button', { name: 'Triangle', exact: true }).click();
      await sheet.click({ position: { x: 200, y: 200 } });
      await figure.getByRole('button', { name: 'Axes and graph', exact: true }).click();
      await sheet.click({ position: { x: 700, y: 300 } });
      await figure.locator('.done').click();
      await expect.poll(source).toMatch(/<astl-figure[^>]*>.*"type":"polygon".*"type":"axes"/s);
    }
    if (await dialog.isVisible()) {
      await dialog.getByRole('textbox', { name: 'Picture address (URL)' }).fill(`${baseURL}/favicon.svg`);
      await dialog.getByRole('textbox', { name: 'Alt text' }).fill('A ring');
      await dialog.getByRole('button', { name: 'Insert', exact: true }).click();
      await expect.poll(source).not.toBe(before);
    }
  }

  await page.getByRole('button', { name: 'Try it', exact: true }).click();
  await page.waitForLoadState('networkidle');

  for (const { id } of storedExercises()) {
    await page.goto(`/learn/${id}`);
    await waitPlayer(page);
    await page.waitForLoadState('networkidle');
  }
});
