/**
 * An important hint (`<astl-hint importance="key">`) as a student meets it on the backend example (HTML + backend),
 * keyboard only, under a host's own stylesheet: the host's rules for each level reach the button that offers it, the
 * hint and its label through the player's parts, its words say how much it matters, and its text comes from the server
 * alone. The look the player gives it without a host's rules is tested in the player's help-layout.browser.test.ts.
 */
import { expect, test } from '@playwright/test';
import { FIXTURES_ORIGIN } from './support/env.js';
import { expectNoSeriousViolations, focused, player, reach, waitReady } from './support/player.js';

const IMPORTANT = 'Najpierw zamień godzinę na minuty: 1 godzina to 60 minut.';

test('Given an important hint and a host with rules of its own for it, When a student asks for the hints from the keyboard, Then it comes in the host\'s look and says "Important hint", and a usual one stays as it was', async ({
  page,
}) => {
  const url = `${FIXTURES_ORIGIN}/?${new URLSearchParams({ exercise: 'gap/gap-help-key-polish', mode: 'practice' })}`;
  await page.goto(url);
  await waitReady(page);
  expect(await page.content()).not.toContain(IMPORTANT);
  await page.addStyleTag({
    content: `
      astl-player::part(hint) { border-inline-start-width: 3px; background-color: rgb(250, 250, 250); }
      astl-player::part(hint-key) { border-inline-start-width: 9px; background-color: rgb(255, 240, 200); }
      astl-player::part(hint-label-key) { color: rgb(90, 50, 0); }
      astl-player::part(hint-button-key) { background-color: rgb(255, 240, 200); color: rgb(90, 50, 0); }
    `,
  });

  await reach(page, 'Hint 1 of 2');
  await page.keyboard.press('Enter');
  // The next one is offered as what it is: the host's colours on its button, and the words.
  const offer = player(page).locator('[part~="hint-button-key"]').first();
  await expect(offer).toHaveText('Important hint 2 of 2');
  await expect(offer).toHaveCSS('background-color', 'rgb(255, 240, 200)');
  expect((await focused(page)).text.trim()).toBe('Important hint 2 of 2');
  await page.keyboard.press('Enter');

  const hints = player(page).locator('[part~="hint"]');
  await expect(hints).toHaveCount(2);
  await expect(hints.first()).toHaveText(/^\s*Hint 1\s*Ile minut ma godzina\?\s*$/);
  await expect(hints.first()).toHaveCSS('border-left-width', '3px');
  await expect(hints.first()).toHaveCSS('background-color', 'rgb(250, 250, 250)');
  const important = hints.nth(1);
  await expect(important).toContainText('Important hint 2');
  await expect(important).toContainText(IMPORTANT);
  await expect(important).toHaveCSS('border-left-width', '9px');
  await expect(important).toHaveCSS('background-color', 'rgb(255, 240, 200)');
  await expect(important.locator('[part~="hint-label-key"]')).toHaveCSS('color', 'rgb(90, 50, 0)');
  await expect(player(page).locator('.live')).toHaveText(`Important hint 2: ${IMPORTANT}`);
  await expectNoSeriousViolations(page);
});
