/**
 * Style templates through the script-tag bundles: astrolabe.js (HTML with answers) and astrolabe-player.js (HTML +
 * backend) register the built-in templates, so a document's and a component's `style-template` restyle the player in
 * both modes, the dark scheme gets the templates' dark values, and the high contrast theme gets none.
 */
import { expect, type Locator, type Page, test } from '@playwright/test';
import { builtInStyleTemplates, tokens } from '../packages/tokens/dist/index.js';
import { FIXTURES_ORIGIN, STATIC_ORIGIN } from './support/env.js';
import { player, waitReady } from './support/player.js';

const template = (name: string) => {
  const found = builtInStyleTemplates.find((t) => t.name === name);
  if (found === undefined) throw new Error(`no built-in template ${name}`);
  return found;
};
const notebook = template('notebook');
const playful = template('playful');

/** A token as an element computes it. */
const token = (locator: Locator, name: string) =>
  locator.evaluate((el, prop) => getComputedStyle(el).getPropertyValue(prop).trim(), `--astl-${name}`);

/** The mounted questions (the source in the page's light DOM stays inert and unstyled). */
const choices = (page: Page) => player(page).locator('.canvas astl-choice');

/** The fixture with `style-template="notebook"` on the document and `playful` on its first question. */
async function expectLooks(page: Page, scheme: 'light' | 'dark'): Promise<void> {
  const root = player(page).locator('.root');
  const [first, second] = [choices(page).nth(0), choices(page).nth(1)];
  await expect(root).toHaveAttribute('data-style-template', 'notebook');
  expect(await token(root, 'canvas')).toBe(notebook[scheme]?.canvas);
  expect(await token(first, 'accent')).toBe(playful[scheme]?.accent);
  expect(await token(second, 'accent')).toBe(notebook[scheme]?.accent);
}

for (const scheme of ['light', 'dark'] as const) {
  test(`Given astrolabe.js and the ${scheme} scheme, When an exercise names a document and a component template, Then both looks apply`, async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme: scheme });
    await page.goto(`${STATIC_ORIGIN}/e2e/fixtures/choice/choice-style-templates.html`);
    await waitReady(page);
    await expectLooks(page, scheme);
  });
}

test('Given astrolabe-player.js with a backend, When the view names templates, Then they apply too', async ({
  page,
}) => {
  await page.goto(
    `${FIXTURES_ORIGIN}/?${new URLSearchParams({ exercise: 'choice/choice-style-templates', mode: 'practice' })}`,
  );
  await waitReady(page);
  await expectLooks(page, 'light');
});

test('Given the high contrast theme, Then no template applies', async ({ page }) => {
  await page.goto(`${STATIC_ORIGIN}/e2e/fixtures/choice/choice-style-templates.html`);
  await waitReady(page);
  await player(page).evaluate((el) => el.setAttribute('theme', 'hc'));
  await expect(player(page)).toHaveAttribute('data-theme', 'hc');
  const root = player(page).locator('.root');
  expect(await token(root, 'canvas')).toBe(tokens.themes.hc.canvas);
  expect(await token(choices(page).first(), 'accent')).toBe(tokens.themes.hc.accent);
});
