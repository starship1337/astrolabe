/**
 * examples/tiptap-editor, built for production: `<astl-editor>` with its TipTap surface. An author inserts a gap,
 * answers it and tries the exercise in the preview; breaks the page and joins it back by keyboard; under the strict
 * CSP of the security checklist the editor works with no violation, and TipTap adds no `<style>` element; a TipTap
 * chunk that fails to load is reported in place.
 */
import { expect, type Page, test } from '@playwright/test';
import { TIPTAP_ORIGIN } from './support/env.js';
import { scoreText } from './support/exercise.js';
import { LABELS } from './support/player.js';

/** The same string as in apps/docs/src/content/docs/guides/security.md and csp.spec.ts. */
const POLICY =
  "default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'self'; img-src 'self'; base-uri 'none'; frame-ancestors 'self'";

const editor = (page: Page) => page.locator('astl-editor');
const surface = (page: Page) => editor(page).getByRole('textbox', { name: 'Exercise content' });

async function strictPolicy(page: Page): Promise<void> {
  await page.route(`${TIPTAP_ORIGIN}/`, async (route) => {
    const response = await route.fetch();
    await route.fulfill({ response, headers: { ...response.headers(), 'content-security-policy': POLICY } });
  });
  await page.addInitScript(() => {
    const seen: string[] = [];
    (window as unknown as { cspViolations: string[] }).cspViolations = seen;
    document.addEventListener('securitypolicyviolation', (event) =>
      seen.push(`${event.effectiveDirective}: ${event.blockedURI || 'inline'}`),
    );
  });
}

/**
 * Clicks a paragraph of the surface and moves the caret to the end of its line from the keyboard: End, which on
 * macOS scrolls instead, so there Cmd+Right. Then checks that the caret is in the paragraph, after its last character.
 */
async function caretAtEnd(page: Page, paragraph: string): Promise<void> {
  const target = surface(page).locator('p', { hasText: paragraph });
  await target.click();
  // ProseMirror takes the clicked caret a moment later; until then a selected gap keeps the selection, and an arrow
  // key would move the caret next to that gap instead.
  await expect(surface(page).locator('.ProseMirror-selectednode')).toHaveCount(0);
  await page.keyboard.press(process.platform === 'darwin' ? 'Meta+ArrowRight' : 'End');
  await expect
    .poll(() =>
      target.evaluate((p) => {
        const selection = document.getSelection();
        const caret = selection?.focusNode ?? null;
        if (selection === null || !selection.isCollapsed || caret === null || !p.contains(caret))
          return 'no caret in the paragraph';
        const after = document.createRange();
        after.selectNodeContents(p);
        after.setStart(caret, selection.focusOffset);
        return `text after the caret: "${after.toString()}"`;
      }),
    )
    .toBe('text after the caret: ""');
  // ProseMirror reads the moved caret on the `selectionchange` that follows, and the browser runs the next key event
  // before that: two frames let it run, so a paste goes where the caret is, not where the click put it.
  await page.evaluate(
    () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
  );
}

/** Puts the cursor at the end of a paragraph of the surface, inserts a gap there and gives it `answer`. */
async function insertGap(page: Page, paragraph: string, answer: string): Promise<void> {
  await caretAtEnd(page, paragraph);
  await editor(page)
    .getByRole('button', { name: /^Gap\b/ })
    .click();
  await expect(editor(page).locator('astl-inspector h2')).toHaveText('Gap gap-2');
  await editor(page).getByRole('textbox', { name: 'Answer', exact: true }).fill(answer);
  await expect(surface(page).locator('.astl-chip').nth(1)).toHaveText(`[${answer}]`);
}

test('Given the TipTap example, When an author inserts a gap, answers it and previews, Then the page has the new source and the student view grades it', async ({
  page,
}) => {
  const requests: string[] = [];
  page.on('request', (request) => requests.push(new URL(request.url()).pathname));
  await page.goto(`${TIPTAP_ORIGIN}/`);
  await expect(surface(page)).toBeVisible();
  // TipTap comes in its own chunk, after the page's entry.
  expect(requests.filter((path) => /\/assets\/surface-[\w-]+\.js$/.test(path))).toHaveLength(1);
  await expect(editor(page).locator('.astl-page-label')).toHaveValue('Animals');
  await insertGap(page, 'A mole lives underground', 'lake');
  // At the end of the line, where the caret was.
  await expect(page.locator('#source-out')).toContainText(
    'by the river.<astl-gap id="gap-2" answer="lake"></astl-gap></p>',
  );
  await expect(editor(page).locator('astl-issues .summary')).toHaveText('No errors or warnings.');

  await editor(page).getByRole('button', { name: 'Preview', exact: true }).click();
  const player = editor(page).locator('astl-preview astl-player');
  await expect(player.locator('astl-gap')).toHaveCount(2);
  await player.locator('astl-gap input').nth(0).fill('grey');
  await player.locator('astl-gap input').nth(1).fill('lake');
  await player.getByRole('button', { name: LABELS.check }).click();
  await expect(player.locator('.result .score')).toHaveText(scoreText({ score: 2, max: 2 }));
});

test('Given the TipTap example, When an author copies the gap and pastes it at the end of a line, Then the copy has an id of its own, no issue, and grades on its own in the preview', async ({
  page,
}) => {
  await page.goto(`${TIPTAP_ORIGIN}/`);
  await expect(surface(page)).toBeVisible();
  const chips = surface(page).locator('.astl-chip');
  // A click on the chip selects the whole gap.
  await chips.first().click();
  await expect(editor(page).locator('astl-inspector h2')).toHaveText('Gap gap-1');
  await page.keyboard.press('ControlOrMeta+C');
  await caretAtEnd(page, 'A mole lives underground');
  await page.keyboard.press('ControlOrMeta+V');
  await expect(chips).toHaveText(['[grey]', '[grey]']);
  // The id of the menu's next gap; the answer and the alternative come along.
  await expect(page.locator('#source-out')).toContainText(
    'by the river.<astl-gap id="gap-2" answer="grey"><astl-alt>gray</astl-alt></astl-gap></p>',
  );
  await expect(editor(page).locator('astl-issues .summary')).toHaveText('No errors or warnings.');

  await editor(page).getByRole('button', { name: 'Preview', exact: true }).click();
  const player = editor(page).locator('astl-preview astl-player');
  await expect(player.locator('astl-gap')).toHaveCount(2);
  await player.locator('astl-gap input').nth(0).fill('grey');
  await player.locator('astl-gap input').nth(1).fill('lake');
  await player.getByRole('button', { name: LABELS.check }).click();
  await expect(player.locator('.result .score')).toHaveText(scoreText({ score: 1, max: 2 }));
});

test('Given the TipTap example, When an author breaks the page by keyboard, titles the new page and previews, Then the student pages through two; When the author joins them back, Then there is one page again', async ({
  page,
}) => {
  await page.goto(`${TIPTAP_ORIGIN}/`);
  await expect(surface(page)).toBeVisible();
  const out = page.locator('#source-out');
  const status = editor(page).locator('.status');
  const titles = editor(page).locator('.astl-page-label');
  // The caret at the start of the second paragraph: the end of the first, then one step on.
  await caretAtEnd(page, 'An elephant is');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ControlOrMeta+Enter');
  await expect(out).toContainText(
    '.</p></astl-page><astl-page id="page-1"><p>A mole lives underground, and an otter lives by the river.</p>',
  );
  await expect(status).toHaveText('Page 2 added');
  await expect(editor(page).locator('.astl-page-number')).toHaveText(['Page 1', 'Page 2']);
  // The title fields follow the text in the Tab order: the first page's, then the new one's.
  await page.keyboard.press('Tab');
  await expect(editor(page).getByRole('textbox', { name: 'Page 1 title' })).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(editor(page).getByRole('textbox', { name: 'Page 2 title' })).toBeFocused();
  await page.keyboard.type('Moles');
  await expect(out).toContainText('<astl-page id="page-1" label="Moles"><p>A mole');
  await expect(editor(page).locator('astl-issues .summary')).toHaveText('No errors or warnings.');

  await editor(page).getByRole('button', { name: 'Preview', exact: true }).click();
  const player = editor(page).locator('astl-preview astl-player');
  await expect(player.locator('.counter')).toHaveText('Page 1 of 2');
  await expect(player.getByRole('heading', { name: 'Animals' })).toBeVisible();
  await player.getByRole('button', { name: LABELS.next }).click();
  await expect(player.locator('.counter')).toHaveText('Page 2 of 2');
  await expect(player.getByRole('heading', { name: 'Moles' })).toBeVisible();
  await expect(player.getByText('A mole lives underground')).toBeVisible();

  // From the new page's title, Tab reaches its join button.
  await titles.nth(1).click();
  await page.keyboard.press('Tab');
  const join = editor(page).getByRole('button', { name: 'Join with page 1' });
  await expect(join).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(titles).toHaveCount(1);
  await expect(editor(page).locator('.astl-page-number')).toHaveText(['Page 1']);
  await expect(status).toHaveText('Page 2 joined with page 1');
  await expect(surface(page)).toBeFocused();
  await expect(out).toHaveText(
    '<astl-doc lang="en"><astl-page id="animals" label="Animals"><p>An elephant is <astl-gap id="gap-1" answer="grey">' +
      '<astl-alt>gray</astl-alt></astl-gap>.</p><p>A mole lives underground, and an otter lives by the river.</p>' +
      '</astl-page></astl-doc>',
  );
});

test('Given the strict CSP of the security checklist, When an author edits and previews in the TipTap example, Then there is no policy violation and no <style> element', async ({
  page,
}) => {
  await strictPolicy(page);
  await page.goto(`${TIPTAP_ORIGIN}/`);
  await expect(surface(page)).toBeVisible();
  await insertGap(page, 'A mole lives underground', 'lake');
  await editor(page).getByRole('button', { name: 'Preview', exact: true }).click();
  const player = editor(page).locator('astl-preview astl-player');
  await expect(player.getByRole('button', { name: LABELS.check })).toBeVisible();
  // The surface is styled by its adopted sheet: the page title field keeps its 44px target.
  const label = editor(page).locator('.astl-page-label');
  expect((await label.boundingBox())?.height).toBeGreaterThanOrEqual(44);
  expect(await page.locator('style').count()).toBe(0);
  expect(await page.evaluate(() => (window as unknown as { cspViolations: string[] }).cspViolations)).toEqual(
    [],
  );
});

test('Given a slow and then failing TipTap chunk (a deploy replaced it), Then the editor says it is loading, then that it could not load, and the kit waits', async ({
  page,
}) => {
  let release = () => {};
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route('**/assets/surface-*.js', async (route) => {
    await held;
    await route.abort();
  });
  await page.goto(`${TIPTAP_ORIGIN}/`);
  const status = editor(page).locator('.status');
  // No editor yet: the kit's buttons show they are disabled (dashed, not by colour alone), and the issues card has
  // no document to check, so it says nothing.
  const gap = editor(page).getByRole('button', { name: /^Gap\b/ });
  const issues = editor(page).locator('astl-issues');
  await expect(status).toHaveText('Loading the editor…');
  await expect(status).toHaveAttribute('role', 'status');
  await expect(gap).toBeDisabled();
  await expect(gap).toHaveCSS('border-inline-start-style', 'dashed');
  await expect(issues.locator('.summary')).toBeHidden();
  release();
  await expect(status).toHaveText('The editor could not be loaded. Reload the page to try again.');
  await expect(gap).toBeDisabled();
  await expect(issues.locator('.summary')).toBeHidden();
  // Only the card's title: no checking message that never ends.
  await expect(issues.locator('.kit')).toHaveText('Problems');
  await expect(surface(page)).toHaveCount(0);
});
