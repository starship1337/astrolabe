/**
 * examples/tiptap-editor, built for production: `<astl-editor>` with its TipTap surface. An author inserts a gap,
 * answers it and tries the exercise in the preview; breaks the page and joins it back by keyboard; works by keyboard
 * alone through the toolbar, its insert menus, a question's correct markers and the inspector's actions; under the strict CSP of the security
 * checklist the editor works with no violation, and TipTap adds no `<style>` element; a TipTap chunk that fails to
 * load is reported in place; a table goes in from "Layout", Tab goes through its cells and its card merges them; a
 * formula goes in from "Elements", typed as students type it, and a double-click changes it; a figure goes in from the
 * board students draw on, and a double-click opens it there again; music goes in and is written in its card.
 */
import { expect, type Page, test } from '@playwright/test';
import { TIPTAP_ORIGIN } from './support/env.js';
import { scoreText } from './support/exercise.js';
import { checkEach, LABELS, questionChecks } from './support/player.js';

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
 * ProseMirror writes its own selection into the text 20 ms after the text takes the focus (`handlers.focus` of
 * prosemirror-view), so what faster keys than a person's select before that is lost. A timer as long, set later, runs
 * after it.
 */
const focusSettled = (page: Page) => page.evaluate(() => new Promise((resolve) => setTimeout(resolve, 20)));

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
  // On a busy runner ProseMirror can take the clicked caret after the key, back in the middle of the line (full.yml
  // saw it once in a shard): the key goes again with each look until the caret is at the end, where it changes nothing.
  const end = process.platform === 'darwin' ? 'Meta+ArrowRight' : 'End';
  await expect
    .poll(async () => {
      await page.keyboard.press(end);
      return target.evaluate((p) => {
        const selection = document.getSelection();
        const caret = selection?.focusNode ?? null;
        if (selection === null || !selection.isCollapsed || caret === null || !p.contains(caret))
          return 'no caret in the paragraph';
        const after = document.createRange();
        after.selectNodeContents(p);
        after.setStart(caret, selection.focusOffset);
        return `text after the caret: "${after.toString()}"`;
      });
    })
    .toBe('text after the caret: ""');
  // ProseMirror reads the moved caret on the `selectionchange` that follows, and the browser runs the next key event
  // before that: two frames let it run, so a paste goes where the caret is, not where the click put it.
  await page.evaluate(
    () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
  );
}

/** Puts the cursor at the end of a paragraph of the surface, inserts a gap there from "Elements" and gives it `answer`. */
async function insertGap(page: Page, paragraph: string, answer: string): Promise<void> {
  await caretAtEnd(page, paragraph);
  await editor(page).getByRole('button', { name: 'Elements', exact: true }).click();
  await editor(page)
    .getByRole('button', { name: /^Gap\b/ })
    .click();
  await expect(editor(page).locator('astl-inspector h2')).toHaveText('Gap');
  await expect(editor(page).locator('astl-inspector h2')).toHaveAttribute('data-id', 'gap-2');
  await editor(page).getByRole('textbox', { name: 'Answer', exact: true }).fill(answer);
  // The chip shows the answer.
  await expect(surface(page).locator('.astl-chip').nth(1)).toHaveText(answer);
}

/**
 * Presses Tab once for each control and checks that it has the focus: its role and accessible name (each page has its
 * own "Delete block 1", so the focused one).
 */
async function tabThrough(page: Page, controls: readonly (readonly [Role, string])[]): Promise<void> {
  for (const [role, name] of controls) {
    await page.keyboard.press('Tab');
    await expect(
      editor(page).getByRole(role, { name, exact: true }).and(page.locator(':focus')),
    ).toBeFocused();
  }
}
type Role = 'button' | 'textbox' | 'spinbutton' | 'combobox';

/**
 * The text block with the caret as an author sees it (a chip shows its answer): `|` at the caret, the selection in
 * `[` and `]`. Null while the caret is not in the surface's text.
 */
const caret = (page: Page) =>
  surface(page).evaluate((root) => {
    const selection = document.getSelection();
    const range = selection !== null && selection.rangeCount > 0 ? selection.getRangeAt(0) : null;
    const node = range?.startContainer ?? null;
    const block = (node instanceof Element ? node : node?.parentElement)?.closest(
      'p, .astl-child-text, .astl-child',
    );
    if (range === null || block === null || block === undefined || !root.contains(block)) return null;
    const before = document.createRange();
    before.selectNodeContents(block);
    before.setEnd(range.startContainer, range.startOffset);
    const after = document.createRange();
    after.selectNodeContents(block);
    after.setStart(range.endContainer, range.endOffset);
    const mark = range.collapsed ? '|' : `[${range.toString()}]`;
    return `${before.toString()}${mark}${after.toString()}`;
  });

/**
 * What the editor holds as selected, read from its adapter: the browser shows a selection before the editor reads
 * it, and a key that moves the focus in between would lose it.
 */
const selected = (page: Page) =>
  editor(page).evaluate((el) =>
    (el as unknown as { adapter: { selectedText(): string } }).adapter.selectedText(),
  );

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
  await checkEach(player);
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
  await expect(editor(page).locator('astl-inspector h2')).toHaveText('Gap');
  await expect(editor(page).locator('astl-inspector h2')).toHaveAttribute('data-id', 'gap-1');
  await page.keyboard.press('ControlOrMeta+C');
  await caretAtEnd(page, 'A mole lives underground');
  await page.keyboard.press('ControlOrMeta+V');
  // Each chip shows the answer and how many others count.
  await expect(chips).toHaveText(['grey+1', 'grey+1']);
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
  await checkEach(player);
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
  await expect(editor(page).locator('.astl-page-number')).toHaveText(['Page 1 of 2', 'Page 2 of 2']);
  // The page's controls follow the text in the Tab order: the first page's "Check this page", its paper and "Delete
  // page" (it has no join button), its title and "Remove title", then the new page's "Add title" (the text runs
  // unframed, with no controls of its own). "Add title" shows the field and puts the cursor in it.
  await tabThrough(page, [
    ['button', 'Check this page Page 1 of 2'],
    ['combobox', 'Paper Page 1 of 2'],
    ['button', 'Delete page Page 1 of 2'],
    ['textbox', 'Title of page 1'],
    ['button', 'Remove title Page 1 of 2'],
    ['button', 'Add title Page 2 of 2'],
  ]);
  await page.keyboard.press('Enter');
  await expect(editor(page).getByRole('textbox', { name: 'Title of page 2', exact: true })).toBeFocused();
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

  // From the new page's title, two steps back reach its join button (before its "Delete page").
  await titles.nth(1).click();
  await page.keyboard.press('Shift+Tab');
  await page.keyboard.press('Shift+Tab');
  const join = editor(page).getByRole('button', { name: 'Join with page 1' });
  await expect(join).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(titles).toHaveCount(1);
  await expect(editor(page).locator('.astl-page-number')).toHaveText(['Page 1 of 1']);
  await expect(status).toHaveText('Page 2 joined with page 1');
  await expect(surface(page)).toBeFocused();
  await expect(out).toHaveText(
    '<astl-doc lang="en"><astl-page id="animals" label="Animals"><p>An elephant is <astl-gap id="gap-1" answer="grey">' +
      '<astl-alt>gray</astl-alt></astl-gap>.</p><p>A mole lives underground, and an otter lives by the river.</p>' +
      '</astl-page></astl-doc>',
  );
});

test('Given the TipTap example, When an author works by keyboard alone: bold from the toolbar, a gap from a word and a question from "Elements", its correct answer, the question moved from the inspector and the move undone, Then the source follows each step', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(`${TIPTAP_ORIGIN}/`);
  await expect(surface(page)).toBeVisible();
  const out = page.locator('#source-out');
  const toolbar = editor(page).getByRole('toolbar', { name: 'Format and insert' });
  const status = editor(page).locator('.status');
  const lineStart = process.platform === 'darwin' ? 'Meta+ArrowLeft' : 'Home';

  // The toolbar is one tab stop; the next is the text, the caret at its start.
  await page.keyboard.press('Tab');
  await expect(toolbar.getByRole('button', { name: 'Text style: Paragraph' })).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(surface(page)).toBeFocused();
  await expect.poll(() => caret(page)).toBe('|An elephant is grey+1.');
  await focusSettled(page);

  // Bold: select a word, Shift+Tab to the toolbar, the arrow keys to Bold, Enter; the text keeps the focus and the
  // selection.
  for (let i = 0; i < 3; i++) await page.keyboard.press('ArrowRight');
  for (let i = 0; i < 8; i++) await page.keyboard.press('Shift+ArrowRight');
  await expect.poll(() => selected(page)).toBe('elephant');
  await page.keyboard.press('Shift+Tab');
  for (let i = 0; i < 3; i++) await page.keyboard.press('ArrowRight');
  const bold = toolbar.getByRole('button', { name: 'Bold', exact: true });
  await expect(bold).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(out).toContainText('<p>An <strong>elephant</strong> is <astl-gap id="gap-1"');
  await expect(surface(page)).toBeFocused();
  await expect.poll(() => caret(page)).toBe('An [elephant] is grey+1.');
  await expect(bold).toHaveAttribute('aria-pressed', 'true');
  await focusSettled(page);

  // A gap from a word: the word becomes the gap's answer, and its chip shows it.
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press(lineStart);
  for (let i = 0; i < 2; i++) await page.keyboard.press('ArrowRight');
  for (let i = 0; i < 4; i++) await page.keyboard.press('Shift+ArrowRight');
  await expect.poll(() => selected(page)).toBe('mole');
  await page.keyboard.press('Shift+Tab');
  await expect(bold).toBeFocused();
  // From bold to "Elements": the marks, link, colours, hand-drawn mark, alignment, spacing, lists and clear.
  for (let i = 0; i < 12; i++) await page.keyboard.press('ArrowRight');
  const elements = toolbar.getByRole('button', { name: 'Elements', exact: true });
  await expect(elements).toBeFocused();
  await page.keyboard.press('Enter');
  const search = editor(page).getByRole('searchbox', { name: 'Search' });
  await expect(search).toBeFocused();
  await page.keyboard.type('gap');
  await page.keyboard.press('Enter');
  await expect(search).toBeHidden();
  await expect(out).toContainText('<p>A <astl-gap id="gap-2" answer="mole"></astl-gap> lives underground');
  await expect(surface(page).locator('.astl-chip').nth(1)).toHaveText('mole');
  await expect(surface(page)).toBeFocused();

  // A closed question from "Elements": the toolbar remembers its button, Enter inserts the first match after the
  // block.
  await page.keyboard.press('Shift+Tab');
  await expect(elements).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(search).toBeFocused();
  await page.keyboard.type('closed question');
  await page.keyboard.press('Enter');
  await expect(search).toBeHidden();
  await expect(out).toContainText(
    'by the river.</p><astl-choice id="choice-1"><astl-prompt>Type the question</astl-prompt>' +
      '<astl-option id="a" correct="">Correct answer</astl-option><astl-option id="b">Wrong answer</astl-option>',
  );
  await expect(surface(page)).toBeFocused();
  await expect.poll(() => caret(page)).toBe('|Type the question');

  // Its correct answer by the markers: Tab walks the page's controls in order; Space toggles a marker, and the
  // issues follow.
  await tabThrough(page, [
    ['button', 'Check this page Page 1 of 1'],
    ['combobox', 'Paper Page 1 of 1'],
    ['textbox', 'Title of page 1'],
    ['button', 'Remove title Page 1 of 1'],
    ['button', 'Correct answers: Correct answer'],
  ]);
  await page.keyboard.press('Space');
  await expect(editor(page).getByRole('button', { name: 'Correct answers: Correct answer' })).toHaveAttribute(
    'aria-pressed',
    'false',
  );
  await expect(editor(page).locator('astl-issues .issue')).toHaveText([
    /Question 2 on page 1 has no correct answer\./,
  ]);
  await tabThrough(page, [['button', 'Correct answers: Wrong answer']]);
  await page.keyboard.press('Space');
  await expect(out).toContainText(
    '<astl-option id="a">Correct answer</astl-option><astl-option id="b" correct="">Wrong answer</astl-option>',
  );
  await expect(editor(page).locator('astl-issues .summary')).toHaveText('No errors or warnings.');

  // The question, framed under its tab, moved up above the text from the inspector's head, said in the live region;
  // at the page's start "Move up" keeps the focus. One undo in the text puts it back.
  await expect(editor(page).locator('.astl-frame-type')).toHaveText(['Closed question']);
  await expect(editor(page).locator('.astl-frame-meta')).toHaveText(['3 items', '1 pt']);
  const before = await out.textContent();
  const up = editor(page).locator('astl-inspector').getByRole('button', { name: 'Move up', exact: true });
  for (let i = 0; i < 6 && !(await up.evaluate((b) => b.matches(':focus'))); i++)
    await page.keyboard.press('Tab');
  await expect(up).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(status).toHaveText('Block moved up, now block 1');
  await expect(up).toBeFocused();
  await expect(up).toHaveAttribute('aria-disabled', 'true');
  await expect(out).toContainText('<astl-page id="animals" label="Animals"><astl-choice id="choice-1">');
  for (let i = 0; i < 10 && !(await surface(page).evaluate((s) => s.matches(':focus'))); i++) {
    await page.keyboard.press('Shift+Tab');
  }
  await expect(surface(page)).toBeFocused();
  await page.keyboard.press('ControlOrMeta+Z');
  await expect(out).toHaveText(before ?? '');
  expect(errors).toEqual([]);
});

test('Given the strict CSP of the security checklist, When an author edits and previews in the TipTap example, Then there is no policy violation and no <style> element', async ({
  page,
}) => {
  await strictPolicy(page);
  await page.goto(`${TIPTAP_ORIGIN}/`);
  await expect(surface(page)).toBeVisible();
  await insertGap(page, 'A mole lives underground', 'lake');
  // Styles through the toolbar and the form, which loads now: the CSSOM writes them, a parser never meets them. The
  // gap is still selected and takes no text style, so back to the text: the last character of the first paragraph.
  await caretAtEnd(page, 'An elephant is');
  await page.keyboard.press('Shift+ArrowLeft');
  const toolbar = editor(page).getByRole('toolbar', { name: 'Format and insert' });
  await toolbar.getByRole('button', { name: 'Text colour', exact: true }).click();
  await editor(page).locator('#color button.swatch[data-n="3"]').click();
  await toolbar.getByRole('button', { name: /^Font: / }).click();
  await editor(page).locator('#font [data-value^="Georgia"]').click();
  await expect(surface(page).locator('p span[style*="Georgia"]')).toHaveText('.');
  await toolbar.getByRole('button', { name: /^Text style: / }).click();
  await editor(page).getByRole('menuitem', { name: 'Manage styles…' }).click();
  const rules = editor(page).locator('#panel astl-style-rules');
  await rules.locator('#new-style').fill('Frame');
  await rules.locator('[data-add]').click();
  const form = rules.locator('li[data-style="frame"] astl-style-form');
  await form.locator('#own').fill('background-color: #fff3cd; position: fixed');
  await form.locator('#own').press('Tab');
  await expect(form.locator('li[data-refused="position"]')).toBeVisible();
  await editor(page).locator('#panel [data-close]').click();
  await editor(page).getByRole('button', { name: 'Preview', exact: true }).click();
  const player = editor(page).locator('astl-preview astl-player');
  await expect(questionChecks(player).first()).toBeVisible();
  // The surface is styled by its adopted sheet: the page title field keeps its 44px target.
  const label = editor(page).locator('.astl-page-label');
  expect((await label.boundingBox())?.height).toBeGreaterThanOrEqual(44);
  expect(await page.locator('style').count()).toBe(0);
  expect(await page.evaluate(() => (window as unknown as { cspViolations: string[] }).cspViolations)).toEqual(
    [],
  );
});

test('Given the strict CSP, When an author inserts a formula from "Elements", typed as students type it with a sign from the palette, Then the source has its LaTeX, the student view draws it, a double-click changes it and nothing breaks the policy', async ({
  page,
}) => {
  await strictPolicy(page);
  await page.goto(`${TIPTAP_ORIGIN}/`);
  await expect(surface(page)).toBeVisible();
  await caretAtEnd(page, 'A mole lives underground');
  await editor(page).getByRole('button', { name: 'Elements', exact: true }).click();
  await editor(page)
    .getByRole('button', { name: /^Formula\b/ })
    .click();
  const dialog = editor(page).getByRole('dialog', { name: 'Insert a formula' });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole('textbox', { name: 'Formula', exact: true })).toBeFocused();
  await page.keyboard.type('3/4 + x');
  await dialog.getByRole('button', { name: 'Power', exact: true }).click();
  await page.keyboard.type('2');
  await expect(dialog.locator('.source code')).toHaveText('<astl-latex>\\frac{3}{4}+x^{2}</astl-latex>');
  await dialog.getByRole('button', { name: 'Insert', exact: true }).click();
  await expect(dialog).toBeHidden();
  await expect(page.locator('#source-out')).toContainText(
    'by the river.<astl-latex>\\frac{3}{4}+x^{2}</astl-latex></p>',
  );
  const formula = surface(page).locator('.astl-formula-latex');
  await expect(formula.locator('math mfrac')).toBeVisible();
  // A double-click opens it again, as typed; Save puts the new one in its place.
  await formula.dblclick();
  const change = editor(page).getByRole('dialog', { name: 'Change the formula' });
  await expect(change.getByRole('textbox', { name: 'Formula', exact: true })).toHaveValue('3/4 + x^2');
  await change.getByRole('textbox', { name: 'Formula', exact: true }).fill('1/2');
  await change.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.locator('#source-out')).toContainText(
    'by the river.<astl-latex>\\frac{1}{2}</astl-latex></p>',
  );
  await editor(page).getByRole('button', { name: 'Preview', exact: true }).click();
  const player = editor(page).locator('astl-preview astl-player');
  await expect(player.locator('math mfrac')).toBeVisible();
  expect(await page.locator('style').count()).toBe(0);
  expect(await page.evaluate(() => (window as unknown as { cspViolations: string[] }).cspViolations)).toEqual(
    [],
  );
});

test('Given the strict CSP, When an author draws a triangle with "Figure or graph" from "Elements" and writes its caption, Then the source holds the drawing, a double-click opens the board with it, the student view draws and names it and nothing breaks the policy', async ({
  page,
}) => {
  await strictPolicy(page);
  await page.goto(`${TIPTAP_ORIGIN}/`);
  await expect(surface(page)).toBeVisible();
  await caretAtEnd(page, 'A mole lives underground');
  await editor(page).getByRole('button', { name: 'Elements', exact: true }).click();
  await editor(page)
    .getByRole('button', { name: /^Figure or graph\b/ })
    .click();
  const board = editor(page).getByRole('dialog', { name: 'Figure', exact: true });
  // The board's own: the panel of labels has one too, which closes only the panel.
  const done = board.locator('.done');
  await expect(board.locator('.sheet')).toBeFocused();
  await board.getByRole('button', { name: 'Figures', exact: true }).click();
  await board.getByRole('button', { name: 'Triangle', exact: true }).click();
  const sheet = await board.locator('.sheet').boundingBox();
  if (sheet === null) throw new Error('not laid out');
  await page.mouse.click(sheet.x + 300, sheet.y + 200);
  await board.getByRole('textbox', { name: 'Angle A' }).fill('40');
  // A bare number is one of degrees, once it is written.
  await page.keyboard.press('Tab');
  await expect(board.locator('svg.drawing text')).toHaveText(['40°', 'A', 'B', 'C']);
  await done.click();
  await expect(board).toBeHidden();
  // Under the paragraph, the caret in its caption.
  await page.keyboard.type('The triangle');
  const source = page.locator('#source-out');
  await expect(source).toContainText('<figcaption>The triangle</figcaption></figure>');
  await expect(source).toContainText('<figure><astl-figure id="figure-1">{"format":"drawing/3","items":[');
  const figure = surface(page).getByRole('img', { name: 'Triangle ABC. Angle A: 40°' });
  await expect(figure.locator('svg')).toBeVisible();
  // A double-click opens it again on the board, with what is on it to be changed.
  await figure.dblclick();
  await expect(board.locator('svg.drawing text')).toHaveText(['40°', 'A', 'B', 'C']);
  await page.keyboard.press('ControlOrMeta+a');
  await page.keyboard.press('Enter');
  await board.getByRole('textbox', { name: 'Angle B' }).fill('?');
  await done.click();
  await expect(
    surface(page).getByRole('img', { name: 'Triangle ABC. Angle A: 40°, angle B: ?' }),
  ).toBeVisible();
  await expect(source).toContainText('<figcaption>The triangle</figcaption></figure>');
  await editor(page).getByRole('button', { name: 'Preview', exact: true }).click();
  const player = editor(page).locator('astl-preview astl-player');
  await expect(
    player.getByRole('img', { name: 'Triangle ABC. Angle A: 40°, angle B: ?' }).locator('svg'),
  ).toBeVisible();
  expect(await page.locator('style').count()).toBe(0);
  expect(await page.evaluate(() => (window as unknown as { cspViolations: string[] }).cspViolations)).toEqual(
    [],
  );
});

test('Given the strict CSP, When an author picks "Music" from "Elements" and writes its notes and words in its card, Then the page and the card draw them as they are typed, a slip is named with its line while the rest is drawn, the student view shows the same and nothing breaks the policy', async ({
  page,
}) => {
  await strictPolicy(page);
  await page.goto(`${TIPTAP_ORIGIN}/`);
  await expect(surface(page)).toBeVisible();
  await caretAtEnd(page, 'A mole lives underground');
  await editor(page).getByRole('button', { name: 'Elements', exact: true }).click();
  await editor(page)
    .getByRole('button', { name: /^Music\b/ })
    .click();
  const source = page.locator('#source-out');
  await expect(source).toContainText('<figure><astl-music id="music-1">M:4/4');
  const notes = editor(page).getByRole('textbox', { name: 'Notes (ABC notation)' });
  await notes.fill('M:2/4\nL:1/8\nK:G\nG2 G2 | HB A2 |]\nw: Row, row, row your');
  const music = surface(page).getByRole('img', { name: /^Music, treble clef, G major, 2\/4 time/ });
  await expect(music.locator('svg text')).toHaveText(['Row,', 'row,', 'row', 'your']);
  await expect(
    editor(page)
      .getByText(/^Line 4 of the music: “H” is not a note\./)
      .first(),
  ).toBeVisible();
  await notes.fill('M:2/4\nL:1/8\nK:G\nG2 G2 | GA B2 |]\nw: Row, row, row your boat');
  await expect(editor(page).getByText(/^Line 4 of the music/)).toHaveCount(0);
  await expect(music.locator('svg text')).toHaveText(['Row,', 'row,', 'row', 'your', 'boat']);
  await expect(source).toContainText('w: Row, row, row your boat</astl-music></figure>');
  await editor(page).getByRole('button', { name: 'Preview', exact: true }).click();
  const played = editor(page).locator('astl-preview astl-player').getByRole('img', {
    name: 'Music, treble clef, G major, 2/4 time. Bar 1: quarter notes G, G. Bar 2: eighth notes G, A, quarter note B. Words: Row, row, row your boat',
  });
  await expect(played.locator('svg text')).toHaveText(['Row,', 'row,', 'row', 'your', 'boat']);
  expect(await page.locator('style').count()).toBe(0);
  expect(await page.evaluate(() => (window as unknown as { cspViolations: string[] }).cspViolations)).toEqual(
    [],
  );
});

test('Given the strict CSP, When an author inserts a table from "Layout", writes in it with Tab, makes a gap of a word in a cell and merges two cells from the table\'s card, Then the source has the table, the student view grades the gap and nothing breaks the policy', async ({
  page,
}) => {
  await strictPolicy(page);
  await page.goto(`${TIPTAP_ORIGIN}/`);
  await expect(surface(page)).toBeVisible();
  await caretAtEnd(page, 'A mole lives underground');
  const toolbar = editor(page).getByRole('toolbar', { name: 'Format and insert' });
  await toolbar.getByRole('button', { name: 'Layout', exact: true }).click();
  await editor(page)
    .getByRole('button', { name: /^Table\b/ })
    .click();
  // The picker's grid has the focus: the arrow keys size the table, Enter puts it in, the caret in its first cell.
  const grid = editor(page).getByRole('button', { name: /^Insert a table: / });
  await expect(grid).toBeFocused();
  await page.keyboard.press('ArrowLeft');
  await expect(grid).toHaveAccessibleName('Insert a table: 2 columns × 2 rows');
  await page.keyboard.press('Enter');
  for (const [i, word] of ['Animal', 'Home', 'mole', 'burrow'].entries()) {
    if (i > 0) await page.keyboard.press('Tab');
    await page.keyboard.type(word);
  }
  await expect(page.locator('#source-out')).toContainText(
    '<table><thead><tr><th scope="col">Animal</th><th scope="col">Home</th></tr></thead><tbody><tr><td>mole</td><td>burrow</td></tr><tr><td></td><td></td></tr></tbody></table>',
  );
  // A gap of the word in the cell, from "Elements": it stays in the cell. The word selected from the keyboard: Shift
  // and Home, on macOS Shift and Cmd+Left (Home scrolls there).
  await page.keyboard.press(process.platform === 'darwin' ? 'Shift+Meta+ArrowLeft' : 'Shift+Home');
  await expect.poll(() => selected(page)).toBe('burrow');
  await editor(page).getByRole('button', { name: 'Elements', exact: true }).click();
  await editor(page)
    .getByRole('button', { name: /^Gap\b/ })
    .click();
  await expect(page.locator('#source-out')).toContainText(
    '<td>mole</td><td><astl-gap id="gap-2" answer="burrow"></astl-gap></td>',
  );
  // On to the empty row, and its two cells merged from the table's card.
  await page.keyboard.press('Tab');
  await toolbar.getByRole('button', { name: /^Text style: / }).click();
  await editor(page).getByRole('menuitem', { name: 'Table style…' }).click();
  const card = editor(page).locator('#panel astl-style-form');
  await card.getByRole('button', { name: 'Merge right', exact: true }).click();
  await expect(page.locator('#source-out')).toContainText('<tr><td colspan="2"></td></tr></tbody></table>');
  await editor(page).locator('#panel [data-close]').click();
  await editor(page).getByRole('button', { name: 'Preview', exact: true }).click();
  const player = editor(page).locator('astl-preview astl-player');
  await expect(player.locator('table astl-gap')).toHaveCount(1);
  await player.locator('astl-gap input').nth(0).fill('grey');
  await player.locator('table astl-gap input').fill('burrow');
  await checkEach(player);
  await expect(player.locator('.result .score')).toHaveText(scoreText({ score: 2, max: 2 }));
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
  const elements = editor(page).getByRole('button', { name: 'Elements', exact: true });
  const issues = editor(page).locator('astl-issues');
  await expect(status).toHaveText('Loading the editor…');
  await expect(status).toHaveAttribute('role', 'status');
  await expect(elements).toBeDisabled();
  await expect(elements).toHaveCSS('border-inline-start-style', 'dashed');
  await expect(issues.locator('.summary')).toBeHidden();
  release();
  await expect(status).toHaveText('The editor could not be loaded. Reload the page to try again.');
  await expect(elements).toBeDisabled();
  await expect(issues.locator('.summary')).toBeHidden();
  // Only the card's title: no checking message that never ends.
  await expect(issues.locator('.kit')).toHaveText('Problems');
  await expect(surface(page)).toHaveCount(0);
});

test('Given the TipTap example on a phone (390x844, then 320x568), Then the inserts, the view switch and undo are on the screen and only the formats scroll; When the author taps "Elements", then "HTML", Then the menu opens, then the HTML shows', async ({
  page,
}) => {
  for (const viewport of [
    { width: 390, height: 844 },
    { width: 320, height: 568 },
  ]) {
    await page.setViewportSize(viewport);
    await page.goto(`${TIPTAP_ORIGIN}/`);
    await expect(surface(page)).toBeVisible();
    const toolbar = editor(page).getByRole('toolbar', { name: 'Format and insert' });
    const elements = toolbar.getByRole('button', { name: 'Elements', exact: true });
    const html = toolbar.getByRole('radio', { name: 'HTML', exact: true });
    for (const control of [
      elements,
      toolbar.getByRole('button', { name: 'Templates', exact: true }),
      toolbar.getByRole('radio', { name: 'Visual', exact: true }),
      html,
      toolbar.getByRole('button', { name: 'Undo', exact: true }),
      toolbar.getByRole('button', { name: 'Redo', exact: true }),
    ]) {
      const box = await control.boundingBox();
      const inside = box !== null && box.x >= 0 && box.x + box.width <= viewport.width;
      expect(inside, `${viewport.width}: ${await control.getAttribute('data-id')}`).toBe(true);
    }
    // The bar itself does not scroll; its formats row does.
    expect(await toolbar.evaluate((bar) => bar.scrollWidth <= bar.clientWidth)).toBe(true);
    expect(await toolbar.locator('.formats').evaluate((row) => row.scrollWidth > row.clientWidth)).toBe(true);
    await elements.click();
    await expect(editor(page).getByRole('searchbox', { name: 'Search' })).toBeVisible();
    await page.keyboard.press('Escape');
    await html.click();
    await expect(editor(page).getByRole('textbox', { name: 'The exercise as HTML' })).toBeVisible();
  }
});

test('Given the TipTap example on a phone with larger text (200% by font size or by zoom, at 390 and 320 px, in English and Polish), When the student view shows a closed question, Then it keeps a usable width, an option takes a press and the page does not scroll sideways; at 390 px with 100% text every padding is as before', async ({
  page,
}) => {
  const SOURCE =
    '<astl-doc lang="en"><astl-page id="p1" label="Present Simple"><astl-choice id="q1">' +
    '<astl-prompt>Which sentence is right?</astl-prompt>' +
    '<astl-option id="a" correct>He goes to school every day.</astl-option>' +
    '<astl-option id="b">He go to school every day.</astl-option></astl-choice></astl-page></astl-doc>';
  /** The page scrolls sideways: something runs past the screen's edge. */
  const sideways = () =>
    page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
  /**
   * The student view at `width`, the text enlarged as a host does it (the root's font size or the body's zoom), in
   * the editor's UI `locale`; the page must not scroll sideways, the author's view first.
   */
  const open = async (
    width: number,
    text: { readonly size?: number; readonly zoom?: number; readonly locale?: 'en' | 'pl' },
  ) => {
    await page.setViewportSize({ width, height: 844 });
    await page.goto(`${TIPTAP_ORIGIN}/`);
    await expect(surface(page)).toBeVisible();
    await page.evaluate(
      ({ source, size, zoom, locale }) => {
        if (size !== undefined) document.documentElement.style.fontSize = `${size}%`;
        if (zoom !== undefined) document.body.style.zoom = String(zoom);
        const element = document.querySelector('astl-editor') as HTMLElement & { value: string };
        element.setAttribute('locale', locale ?? 'en');
        element.value = source;
      },
      { source: SOURCE, ...text },
    );
    // The author's view: the closed question's frame and its "Add option" inside the screen.
    await expect(editor(page).locator('.astl-block-add button').first()).toBeVisible();
    expect(await sideways(), `${width} px, ${JSON.stringify(text)}: the author's view`).toBe(false);
    const preview = text.locale === 'pl' ? 'Podgląd' : 'Preview';
    await editor(page).getByRole('button', { name: preview, exact: true }).click();
    const player = editor(page).locator('astl-preview astl-player');
    await expect(player.locator('astl-option').first()).toBeVisible();
    return player;
  };

  await open(390, {});
  /** The inline padding of the page, the column's three cards, the player and its card. */
  const paddings = () =>
    page.evaluate(() => {
      const side = (element: Element | null | undefined) =>
        element ? getComputedStyle(element).paddingInlineStart : 'missing';
      const root = document.querySelector('astl-editor')?.shadowRoot;
      const card = (tag: string) => side(root?.querySelector(tag)?.shadowRoot?.querySelector('.kit'));
      const player = root?.querySelector('astl-preview')?.shadowRoot?.querySelector('astl-player');
      return {
        page: side(document.querySelector('main.page')),
        cards: [card('astl-issues'), card('astl-inspector'), card('astl-preview')],
        player: side(player?.shadowRoot?.querySelector('.root')),
        canvas: side(player?.shadowRoot?.querySelector('.canvas')),
      };
    });
  expect(await paddings()).toEqual({
    page: '16px',
    cards: ['16px', '16px', '16px'],
    player: '16px',
    canvas: '24px',
  });

  for (const [width, text] of [
    [390, { size: 200 }],
    [390, { zoom: 2 }],
    [320, { size: 200 }],
    [320, { size: 200, locale: 'pl' }],
  ] as const) {
    const at = `${width} px, ${JSON.stringify(text)}`;
    const player = await open(width, text);
    // The column's cards take their smaller padding together.
    expect(new Set((await paddings()).cards).size, `${at}: the cards' padding`).toBe(1);
    const option = player.locator('astl-option').first();
    // At 390 px every word of the option whole on its line (each letter had a line of its own). At 320 px the closed
    // question's own controls leave too little for a long word in wider fonts (Linux's): there its text keeps at least
    // two and a half of its letters' height across, where it had under one.
    const room = await option.evaluate((element) => {
      const zoom = (element as HTMLElement & { currentCSSZoom?: number }).currentCSSZoom ?? 1;
      return (
        element.getBoundingClientRect().width / (Number.parseFloat(getComputedStyle(element).fontSize) * zoom)
      );
    });
    expect(room, at).toBeGreaterThanOrEqual(2.5);
    const broken = await option.evaluate((element) => {
      const words: string[] = [];
      const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
      for (let node = walker.nextNode(); node !== null; node = walker.nextNode()) {
        for (const word of (node.nodeValue ?? '').matchAll(/\S+/g)) {
          const range = document.createRange();
          range.setStart(node, word.index);
          range.setEnd(node, word.index + word[0].length);
          if (new Set([...range.getClientRects()].map((rect) => Math.round(rect.top))).size > 1)
            words.push(word[0]);
        }
      }
      return words;
    });
    if (width === 390) expect(broken, at).toEqual([]);
    expect(
      await player.locator('.canvas').evaluate((canvas) => canvas.scrollWidth <= canvas.clientWidth),
      at,
    ).toBe(true);
    await option.click();
    await expect(
      player.getByRole('radio', { name: 'He goes to school every day.', exact: true }),
      at,
    ).toBeChecked();
    expect(await sideways(), `${at}: the student's view`).toBe(false);
  }
});

test('Given the TipTap example with hint-position="top" on the editor, When the author previews a question with a hint, Then the round "?" sits at the end of the question\'s first line, which keeps room for it, its box above the question taking none, in the DOM and the tab order before the question and its Check, in a group of its own; When the host sets row, Then the hint is back in the row after Check and the question stays where it was', async ({
  page,
}) => {
  const SOURCE =
    '<astl-doc lang="en"><astl-page id="p1" label="Rivers"><astl-choice id="q1">' +
    '<astl-prompt>Which animal lives by the river?</astl-prompt>' +
    '<astl-option id="a" correct>An otter</astl-option>' +
    '<astl-option id="b">A mole</astl-option>' +
    '<astl-hint><p>It swims.</p></astl-hint></astl-choice></astl-page></astl-doc>';
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto(`${TIPTAP_ORIGIN}/`);
  await expect(surface(page)).toBeVisible();
  await page.evaluate((source) => {
    const element = document.querySelector('astl-editor') as HTMLElement & { value: string };
    element.setAttribute('hint-position', 'top');
    element.value = source;
  }, SOURCE);
  await editor(page).getByRole('button', { name: 'Preview', exact: true }).click();
  const player = editor(page).locator('astl-preview astl-player');
  const question = player.locator('astl-choice');
  const top = player.getByRole('group', { name: 'Hints for this question', exact: true });
  const row = player.getByRole('group', { name: 'Help with this question', exact: true });
  const hint = top.getByRole('button', { name: 'Hint 1 of 1', exact: true });
  const check = row.getByRole('button', { name: 'Check this question', exact: true });
  await expect(hint).toBeVisible();
  await expect(check).toBeVisible();
  // A round "?" of at least 24 px at the end of the question's first line, the prompt's words before it; its box,
  // right above the question, takes no room.
  const box = async (locator: typeof hint) => {
    const found = await locator.boundingBox();
    if (found === null) throw new Error('not laid out');
    return found;
  };
  const prompt = question.locator('astl-prompt');
  // The box has no height, which Playwright's boundingBox() reads as not visible.
  const group = await top.evaluate((element) => {
    const { y, height } = element.getBoundingClientRect();
    return { y, height };
  });
  const [button, area, words] = [await box(hint), await box(question), await box(prompt)];
  // Where the question stands in its player, whatever the page's scroll.
  const offset = () =>
    player.evaluate((element) => {
      const question = (element.shadowRoot as ShadowRoot).querySelector('astl-choice') as Element;
      return question.getBoundingClientRect().top - element.getBoundingClientRect().top;
    });
  const standing = await offset();
  expect(button.width).toBeGreaterThanOrEqual(24);
  expect(Math.abs(button.width - button.height)).toBeLessThanOrEqual(1);
  expect(await hint.textContent()).toContain('?');
  expect(button.y + button.height / 2).toBeGreaterThan(words.y);
  expect(button.y + button.height / 2).toBeLessThan(words.y + words.height);
  expect(words.x + words.width).toBeLessThanOrEqual(button.x);
  expect(Math.abs(button.x + button.width - (area.x + area.width))).toBeLessThan(2);
  expect(group.height).toBe(0);
  expect(group.y).toBeLessThanOrEqual(area.y + 1);
  // In the DOM as on screen: the hint, the question, then its Check.
  expect(
    await player.evaluate((element) => {
      const shadow = element.shadowRoot as ShadowRoot;
      const [hint, question, check] = ['[part~="hint-button"]', 'astl-choice', '[part~="check-button"]'].map(
        (selector) => shadow.querySelector(selector) as Element,
      ) as [Element, Element, Element];
      const after = (a: Node, b: Node) =>
        Boolean(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);
      return after(hint, question) && after(question, check);
    }),
  ).toBe(true);
  // The tab order follows: the hint, the question's options, its Check.
  await hint.focus();
  await page.keyboard.press('Tab');
  await expect(player.getByRole('radio', { name: 'An otter', exact: true })).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(check).toBeFocused();

  await page.evaluate(() => document.querySelector('astl-editor')?.setAttribute('hint-position', 'row'));
  const inRow = row.getByRole('button', { name: 'Hint 1 of 1', exact: true });
  await expect(inRow).toBeVisible();
  await expect(top).toHaveCount(0);
  // After its question's Check, under the question, which stays where it was: the hint took no room above it.
  const [moved, checked, below] = [await box(inRow), await box(check), await box(question)];
  expect(moved.x).toBeGreaterThan(checked.x + checked.width - 1);
  expect(moved.y).toBeGreaterThanOrEqual(below.y + below.height - 1);
  expect(Math.abs((await offset()) - standing)).toBeLessThan(1);
});

test('Given the TipTap example under the strict CSP, When a host lays out the toolbar, puts a button at each of its ends and leaves the page heads only "Check this page", Then the bar shows the host\'s order with its buttons in the band, each a tab stop, the toolbar\'s size follows a wrap, an Escape that closes a menu stays with the toolbar, and nothing breaks the policy', async ({
  page,
}) => {
  await strictPolicy(page);
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto(`${TIPTAP_ORIGIN}/`);
  await expect(surface(page)).toBeVisible();
  // What a host does from its own script: the options are properties, the ends are children.
  await page.evaluate(() => {
    const element = document.querySelector('astl-editor') as HTMLElement & {
      toolbarLayout: unknown;
      pageActions: unknown;
      value: string;
    };
    element.toolbarLayout = [['undo', 'redo'], ['style'], ['bold', 'italic'], ['elements', 'views']];
    element.pageActions = ['check'];
    element.value =
      '<astl-doc lang="en"><astl-page id="one"><p>First.</p></astl-page><astl-page id="two"><p>Second.</p></astl-page></astl-doc>';
    for (const [slot, text] of [
      ['toolbar-start', 'Back'],
      ['toolbar-end', 'Save'],
    ] as const) {
      const button = Object.assign(document.createElement('button'), {
        type: 'button',
        textContent: text,
        slot,
      });
      element.append(button);
    }
    const heard: string[] = [];
    (window as unknown as { heard: string[] }).heard = heard;
    element.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') heard.push('Escape');
    });
  });
  const toolbar = editor(page).getByRole('toolbar', { name: 'Format and insert' });
  await expect(toolbar.locator('[data-item]')).toHaveCount(9);
  expect(
    await toolbar
      .locator('[data-item]')
      .evaluateAll((buttons) => buttons.map((b) => b.getAttribute('data-id'))),
  ).toEqual([
    'undo',
    'redo',
    'style',
    'bold',
    'italic',
    'elements',
    'view-visual',
    'view-source',
    // The example's own view of the styles.
    'view-styles',
  ]);
  // The host's buttons in the band, at its ends: Tab goes Back, the toolbar's one stop, Save, then the text.
  const back = page.getByRole('button', { name: 'Back', exact: true });
  const save = page.getByRole('button', { name: 'Save', exact: true });
  const band = await toolbar.boundingBox();
  const [backBox, saveBox] = [await back.boundingBox(), await save.boundingBox()];
  if (band === null || backBox === null || saveBox === null) throw new Error('not laid out');
  expect(backBox.x).toBeGreaterThanOrEqual(band.x);
  expect(saveBox.x + saveBox.width).toBeLessThanOrEqual(band.x + band.width);
  await back.focus();
  await page.keyboard.press('Tab');
  await expect(toolbar.getByRole('button', { name: 'Undo', exact: true })).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(save).toBeFocused();
  // Each page's head draws "Check this page" alone.
  const heads = surface(page).locator('.astl-page-head');
  await expect(heads).toHaveCount(2);
  for (const head of await heads.all()) {
    await expect(head.locator('button')).toHaveCount(1);
    await expect(head.locator('button')).toHaveAttribute('data-action', 'check');
  }
  // The toolbar's block size on the element, also after it wraps in a narrow window.
  const size = () =>
    page.evaluate(() => {
      const element = document.querySelector('astl-editor') as HTMLElement & { toolbar: HTMLElement };
      return [
        getComputedStyle(element).getPropertyValue('--astl-editor-toolbar-block-size').trim(),
        `${element.toolbar.getBoundingClientRect().height}px`,
      ];
    });
  await expect.poll(async () => new Set(await size()).size).toBe(1);
  const [wide] = await size();
  await page.setViewportSize({ width: 420, height: 900 });
  await expect.poll(async () => (await size())[0]).not.toBe(wide);
  await expect.poll(async () => new Set(await size()).size).toBe(1);
  // "Elements" opens and Escape closes it, back on its button: the host's listener on the editor hears nothing.
  await page.setViewportSize({ width: 1280, height: 900 });
  await toolbar.getByRole('button', { name: 'Elements', exact: true }).click();
  await expect(editor(page).getByRole('searchbox', { name: 'Search' })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(toolbar.getByRole('button', { name: 'Elements', exact: true })).toBeFocused();
  expect(await page.evaluate(() => (window as unknown as { heard: string[] }).heard)).toEqual([]);
  expect(await page.evaluate(() => (window as unknown as { cspViolations: string[] }).cspViolations)).toEqual(
    [],
  );
});
