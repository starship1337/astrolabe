/**
 * The Content Security Policy recommended in the docs' security checklist: the three bundles work under it, with no
 * inline script, no inline style and no eval. Their element chunks, and the editor's TipTap chunk, load with dynamic
 * import(), which `script-src 'self'` covers: same origin, from the bundle folder.
 */
import { expect, type Locator, type Page, test } from '@playwright/test';
import { FIXTURES_ORIGIN, STATIC_ORIGIN } from './support/env.js';
import { scoreText } from './support/exercise.js';
import { checkEach, player, questionChecks, waitReady } from './support/player.js';

/** The same string as in apps/docs/src/content/docs/guides/security.md. */
const POLICY =
  "default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'self'; img-src 'self'; base-uri 'none'; frame-ancestors 'self'";

const PAGE = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <title>Strict CSP</title>
    <script type="module" src="/packages/astrolabe/dist/cdn/astrolabe.js"></script>
  </head>
  <body>
    <astl-player locale="en">
      <astl-doc lang="en">
        <p>An elephant is <astl-gap id="g1" answer="grey"></astl-gap>.</p>
        <astl-choice id="q1">
          <astl-prompt>How many legs does a spider have?</astl-prompt>
          <astl-option id="a" correct>Eight</astl-option>
          <astl-option id="b">Six</astl-option>
        </astl-choice>
      </astl-doc>
    </astl-player>
  </body>
</html>`;

/** Serves `body` at `url` under the policy, and records violations and script requests (path only). */
async function strict(page: Page, url: string, body: string): Promise<{ readonly scripts: string[] }> {
  await page.route(url, (route) =>
    route.fulfill({
      status: 200,
      headers: { 'content-type': 'text/html; charset=utf-8', 'content-security-policy': POLICY },
      body,
    }),
  );
  await page.addInitScript(() => {
    const seen: string[] = [];
    (window as unknown as { cspViolations: string[] }).cspViolations = seen;
    document.addEventListener('securitypolicyviolation', (event) =>
      seen.push(`${event.effectiveDirective}: ${event.blockedURI || 'inline'}`),
    );
  });
  const scripts: string[] = [];
  page.on('request', (request) => {
    const target = new URL(request.url());
    if (target.pathname.endsWith('.js')) scripts.push(`${target.origin}${target.pathname}`);
  });
  return { scripts };
}

const violations = (page: Page) =>
  page.evaluate(() => (window as unknown as { cspViolations: string[] }).cspViolations);

/** The bundle folder, as the static server serves the repository. */
const CDN = `${STATIC_ORIGIN}/packages/astrolabe/dist/cdn/`;
/** The editor's TipTap chunk: the built-in surface, with TipTap and ProseMirror. */
const TIPTAP_CHUNK = `${CDN}chunks/surface-`;

/** An authoring page: the editor bundle and `body`, which may load more same-origin scripts. */
const editorPage = (body: string) => `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <title>Strict CSP, editor</title>
    <script type="module" src="/packages/astrolabe/dist/cdn/astrolabe-editor.js"></script>
  </head>
  <body>
    ${body}
  </body>
</html>`;

test('Given the strict CSP of the security checklist, When a student answers and presses "Check", Then astrolabe.js loads its element chunks and grades with no policy violation', async ({
  page,
}) => {
  const { scripts } = await strict(page, `${STATIC_ORIGIN}/strict-csp.html`, PAGE);
  await page.goto(`${STATIC_ORIGIN}/strict-csp.html`);
  await waitReady(page);
  await player(page).locator('astl-gap input').fill('grey');
  await player(page).getByRole('radio', { name: 'Eight' }).check();
  await checkEach(player(page));
  await expect(player(page).locator('.result .score')).toHaveText(scoreText({ score: 2, max: 2 }));
  // The player's styles apply (constructable stylesheets are not inline styles): a question's Check is styled.
  await expect(questionChecks(player(page)).first()).not.toHaveCSS('min-block-size', 'auto');
  const cdn = `${STATIC_ORIGIN}/packages/astrolabe/dist/cdn/`;
  expect(scripts.every((script) => script.startsWith(cdn))).toBe(true);
  for (const chunk of ['chunks/runtime-', 'chunks/gap-', 'chunks/choice-']) {
    expect(
      scripts.some((script) => script.startsWith(cdn + chunk)),
      chunk,
    ).toBe(true);
  }
  // A source without formulas never loads the LaTeX converter.
  expect(scripts.some((script) => script.startsWith(`${cdn}chunks/latex-`))).toBe(false);
  expect(await violations(page)).toEqual([]);
});

test('Given the strict CSP and a source with LaTeX and chemistry, When the page compiles it in the browser, Then the converter loads with it, the formulas are MathML and nothing is refused', async ({
  page,
}) => {
  const body = PAGE.replace(
    '<p>An elephant is',
    '<p>Half and a quarter: <astl-latex>\\frac{1}{2} + \\frac{1}{4}</astl-latex>, water: ' +
      '<astl-latex>\\ce{2H2 + O2 -> 2H2O}</astl-latex>.</p><p>An elephant is',
  );
  const { scripts } = await strict(page, `${STATIC_ORIGIN}/strict-csp-formulas.html`, body);
  await page.goto(`${STATIC_ORIGIN}/strict-csp-formulas.html`);
  await waitReady(page);
  const formulas = player(page).locator('math');
  await expect(formulas).toHaveCount(2);
  await expect(formulas.first()).toHaveAttribute('aria-label', '1/2 + 1/4');
  await expect(formulas.nth(1)).toHaveAttribute('aria-label', '2 H₂ + O₂ → 2 H₂O');
  expect(await formulas.first().evaluate((el) => el.namespaceURI)).toBe('http://www.w3.org/1998/Math/MathML');
  expect(scripts.some((script) => script.startsWith(`${CDN}chunks/latex-`))).toBe(true);
  expect(await violations(page)).toEqual([]);
});

test('Given the strict CSP and a backend, When a student checks an answer, Then astrolabe-player.js loads its element chunks and grades through the endpoint with no policy violation', async ({
  page,
}) => {
  // A real attempt of the fixture backend; its page carries an inline script, so this page has the player only.
  const { scripts } = await strictAttempt(page, 'gap/gap-basic');
  await page.goto(`${FIXTURES_ORIGIN}/strict-csp.html`);
  await waitReady(page);
  await player(page).locator('astl-gap input').first().fill('Paris');
  await checkEach(player(page));
  await expect(player(page).locator('.result .score')).toHaveText(scoreText({ score: 1, max: 4 }));
  expect(scripts.every((script) => script.startsWith(`${FIXTURES_ORIGIN}/`))).toBe(true);
  expect(scripts.some((script) => script.startsWith(`${FIXTURES_ORIGIN}/chunks/gap-`))).toBe(true);
  // A view with no style and no layout never asks for them, nor one without hand-drawn marks, diagrams, charts,
  // figures, music, drawing boards or formatted answers for theirs, nor a player that keeps nothing in the browser for
  // what does.
  // (The module of formulas comes with help, as help texts may hold formulas.)
  expect(scripts.some((script) => script.includes('/chunks/styled-'))).toBe(false);
  expect(scripts.some((script) => script.includes('/chunks/ink-'))).toBe(false);
  expect(scripts.some((script) => script.includes('/chunks/diagram-'))).toBe(false);
  expect(scripts.some((script) => script.includes('/chunks/chart-'))).toBe(false);
  expect(scripts.some((script) => script.includes('/chunks/figure-'))).toBe(false);
  expect(scripts.some((script) => script.includes('/chunks/music-'))).toBe(false);
  expect(scripts.some((script) => script.includes('/chunks/drawing-'))).toBe(false);
  expect(scripts.some((script) => script.includes('/chunks/writing-'))).toBe(false);
  expect(scripts.some((script) => script.includes('/chunks/saved-'))).toBe(false);
  expect(await violations(page)).toEqual([]);
});

test('Given the strict CSP and a backend, When a view holds formulas, Then the player draws them natively, named, with their module only and no converter, and nothing is refused', async ({
  page,
}) => {
  const { scripts } = await strictAttempt(page, 'choice/choice-formulas-polish');
  await page.goto(`${FIXTURES_ORIGIN}/strict-csp.html`);
  await waitReady(page);
  const formulas = player(page).locator('math');
  await expect(formulas).toHaveCount(10);
  await expect(player(page).locator('math[display="block"]')).toHaveCSS('display', 'block math');
  await expect(player(page).getByRole('radio', { name: 'H₂O' })).toBeVisible();
  await expect(player(page).getByRole('radio', { name: 'jon SO₄²⁻' })).toBeVisible();
  await player(page).getByRole('radio', { name: '3/4' }).check();
  await player(page).getByRole('radio', { name: 'H₂O' }).check();
  await checkEach(player(page));
  await expect(player(page).locator('.result .score')).toHaveText(scoreText({ score: 2, max: 2 }));
  expect(scripts.some((script) => script.includes('/chunks/math'))).toBe(true);
  expect(scripts.some((script) => script.includes('/chunks/latex-'))).toBe(false);
  expect(await violations(page)).toEqual([]);
});

test("Given the strict CSP, When a view writes words in the handwriting face, Then they are drawn in the token's face, a host's too, with no policy violation", async ({
  page,
}) => {
  await strictAttempt(page, 'gap/gap-hand-polish');
  await page.goto(`${FIXTURES_ORIGIN}/strict-csp.html`);
  await waitReady(page);
  const title = player(page).locator('h2');
  await expect(title).toHaveCSS('font-family', /^"Segoe Print", .*cursive$/);
  // A host's face, set on the player through the CSSOM as the policy allows.
  await page.locator('astl-player').evaluate((el) => {
    (el as HTMLElement).style.setProperty('--astl-font-hand', '"Astl Test Hand", cursive');
  });
  await expect(title).toHaveCSS('font-family', '"Astl Test Hand", cursive');
  await expect(player(page).locator('li')).toHaveCSS('font-family', '"Astl Test Hand", cursive');
  expect(await styleViolations(page)).toEqual([]);
});

test('Given the strict CSP, When a page is on lines, Then its paper reaches the card and every block starts on a rule, with no policy violation', async ({
  page,
}) => {
  await strictAttempt(page, 'gap/gap-paper-lines');
  await page.goto(`${FIXTURES_ORIGIN}/strict-csp.html`);
  await waitReady(page);
  const sheet = player(page).locator('astl-page:not([hidden])');
  await expect(sheet).toHaveCSS('background-image', /^linear-gradient/);
  // How far off its rule the worst block is, in lines. The player writes their margins a frame after they show.
  const off = () =>
    sheet.evaluate((el) => {
      const top = el.getBoundingClientRect().top + Number.parseFloat(getComputedStyle(el).paddingTop);
      const line = Number.parseFloat(getComputedStyle(el.querySelector('p') as Element).lineHeight);
      const offsets = [...el.querySelectorAll(':scope > :is(h2, p, ul, astl-box)')].map(
        (block) => ((block.getBoundingClientRect().top - top) / line) % 1,
      );
      return Math.max(...offsets.map((offset) => Math.min(offset, 1 - offset)));
    });
  await expect.poll(off).toBeLessThan(0.02);
  expect(await styleViolations(page)).toEqual([]);
});

test('Given the strict CSP, When a view has reference sheets, Then the module they come with, their paper and "Enlarge" work with no policy violation', async ({
  page,
}) => {
  const { scripts } = await strictAttempt(page, 'gap/gap-reference-pages');
  await page.goto(`${FIXTURES_ORIGIN}/strict-csp.html`);
  await waitReady(page);
  expect(scripts.filter((script) => script.includes('/chunks/reference-'))).toHaveLength(1);
  await player(page).getByRole('button', { name: 'Reference' }).click();
  await player(page).getByRole('button', { name: 'Quadratic function' }).click();
  const sheet = player(page).locator('astl-reference:not([hidden])');
  await expect(sheet).toHaveCSS('background-image', /^linear-gradient/);
  await player(page).getByRole('button', { name: 'Enlarge' }).click();
  await expect(player(page).getByRole('dialog', { name: 'Quadratic function' })).toBeVisible();
  await expect(sheet).toBeVisible();
  expect(await styleViolations(page)).toEqual([]);
});

test('Given the strict CSP, When a student draws on a board, writes a formula on it and opens its whole window, Then its modules load with it, all of it is drawn and no policy is violated', async ({
  page,
}) => {
  const { scripts } = await strictAttempt(page, 'drawing/drawing-basic');
  await page.goto(`${FIXTURES_ORIGIN}/strict-csp.html`);
  await waitReady(page);
  expect(scripts.some((script) => script.includes('/chunks/drawing-'))).toBe(true);
  expect(scripts.some((script) => script.includes('/chunks/formula-field-'))).toBe(false);
  const board = player(page).locator('astl-drawing');
  const sheet = board.locator('.sheet');
  await expect(sheet).toHaveCSS('background-image', /^linear-gradient/);
  await board.getByRole('button', { name: 'Full window' }).click();
  await expect(board.getByRole('dialog')).toBeVisible();
  const box = await sheet.boundingBox();
  const [x, y] = [box?.x ?? 0, box?.y ?? 0];
  await page.mouse.move(x + 40, y + 160);
  await page.mouse.down();
  await page.mouse.move(x + 240, y + 60, { steps: 8 });
  await page.mouse.up();
  await expect(board.locator('svg.drawing path')).toHaveCount(1);
  await page.keyboard.press('f');
  await page.mouse.click(x + 320, y + 74);
  await expect(board.getByRole('textbox', { name: 'Formula on the board' })).toBeFocused();
  expect(scripts.some((script) => script.includes('/chunks/formula-field-'))).toBe(true);
  await page.keyboard.type('d^2=24^2+10^2');
  // Drawn where it was typed: the place of an item is its own style.
  const typed = await board.locator('.typed math').boundingBox();
  await page.keyboard.press('Escape');
  const formula = await board.locator('svg.drawing math').boundingBox();
  expect(formula?.x).toBeCloseTo(typed?.x ?? 0, 0);
  expect(formula?.y).toBeCloseTo(typed?.y ?? 0, 0);
  await board.getByRole('button', { name: 'Zoom in' }).click();
  await expect(sheet).not.toHaveCSS('width', `${box?.width}px`);
  await board.getByRole('button', { name: 'Done' }).click();
  await expect(board.locator('svg.drawing math')).toBeVisible();
  expect(await violations(page)).toEqual([]);
});

test('Given the strict CSP, When a student sets axes on a board and types a formula for them, Then the code of graphs loads with the first axes, the graph is drawn without any eval and no policy is violated', async ({
  page,
}) => {
  const { scripts } = await strictAttempt(page, 'drawing/drawing-graphs');
  await page.goto(`${FIXTURES_ORIGIN}/strict-csp.html`);
  await waitReady(page);
  const graphCode = () => scripts.filter((script) => script.includes('/chunks/graphs-'));
  const board = player(page).locator('astl-drawing');
  await expect(board.locator('.sheet')).toHaveCSS('background-image', /^linear-gradient/);
  expect(graphCode()).toEqual([]);
  const box = await board.locator('.sheet').boundingBox();
  await board.getByRole('button', { name: 'Axes and graph' }).click();
  await page.mouse.click((box?.x ?? 0) + 240, (box?.y ?? 0) + 200);
  await expect(board.getByRole('textbox', { name: 'Formula of graph 1' })).toBeFocused();
  expect(graphCode()).toHaveLength(1);
  await page.keyboard.type('y=1/x');
  // Both sides of its pole, and no line between them.
  await expect(board.locator('svg.drawing path[stroke-width="2.75"]')).toHaveAttribute('d', /^M[^M]+M[^M]+$/);
  await board.getByRole('button', { name: 'Axes 1 square = 0.5' }).click();
  await expect(board.getByRole('group', { name: 'Axis x' })).toBeVisible();
  await page.keyboard.press('Escape');
  expect(await violations(page)).toEqual([]);
});

test('Given the strict CSP, When a student takes a figure on a board and labels it, Then the code of figures loads with the tool, the figure and its labels are drawn and no policy is violated', async ({
  page,
}) => {
  const { scripts } = await strictAttempt(page, 'drawing/drawing-figures');
  await page.goto(`${FIXTURES_ORIGIN}/strict-csp.html`);
  await waitReady(page);
  const figureCode = () => scripts.filter((script) => script.includes('/chunks/figures-'));
  const board = player(page).locator('astl-drawing');
  await expect(board.locator('.sheet')).toHaveCSS('background-image', /^linear-gradient/);
  expect(figureCode()).toEqual([]);
  const box = await board.locator('.sheet').boundingBox();
  await board.getByRole('button', { name: 'Figures' }).click();
  await board.getByRole('button', { name: 'Right triangle' }).click();
  expect(figureCode()).toHaveLength(1);
  await page.mouse.click((box?.x ?? 0) + 240, (box?.y ?? 0) + 80);
  await expect(board.getByRole('textbox', { name: 'Corner 1' })).toBeFocused();
  await board.getByRole('textbox', { name: 'Side AB' }).fill('3 m');
  await expect(board.locator('svg.drawing text')).toHaveText(['3 m', 'A', 'B', 'C']);
  // Its right angle has its mark, and the label a halo in the colour of the paper: attributes, no styles.
  await expect(board.locator('svg.drawing text').last()).toHaveCSS('paint-order', 'stroke');
  await page.keyboard.press('Escape');
  expect(await violations(page)).toEqual([]);
});

test('Given the strict CSP, When a student writes a formatted answer with a formula, pastes into it and opens its whole window, Then its editor loads with it, all of it is drawn and no policy is violated', async ({
  page,
}) => {
  const { scripts } = await strictAttempt(page, 'long-answer/long-answer-formatted');
  await page.goto(`${FIXTURES_ORIGIN}/strict-csp.html`);
  await waitReady(page);
  const answer = player(page).locator('astl-long-answer');
  const text = answer.getByRole('textbox', { name: /^Show that the sum/ });
  await expect(text).toHaveAttribute('contenteditable', 'true');
  expect(scripts.filter((script) => script.includes('/chunks/writing-'))).toHaveLength(1);
  await text.click();
  await page.keyboard.type('Take ');
  await answer.getByRole('button', { name: 'Formulas and calculations' }).click();
  await expect(answer.locator('.formula-input')).toBeFocused();
  await page.keyboard.type('3n+3');
  await page.keyboard.press('Escape');
  await expect(text).toBeFocused();
  // From another page, with a look of its own that goes nowhere.
  await text.evaluate((el) => {
    const clipboardData = new DataTransfer();
    clipboardData.setData('text/html', '<p style="color: red"> and <b style="font-size: 40px">so on</b></p>');
    el.dispatchEvent(new ClipboardEvent('paste', { clipboardData, bubbles: true, cancelable: true }));
  });
  await expect(text.locator('strong')).toHaveText('so on');
  await expect(text.locator('[style]')).toHaveCount(0);
  await answer.getByRole('button', { name: 'Full window' }).click();
  await expect(answer.getByRole('dialog')).toBeVisible();
  await expect(text.locator('math')).toBeVisible();
  // The place of the text in its frame is set through the CSSOM: it fills the window under the bar.
  const [window, sheet] = [await answer.getByRole('dialog').boundingBox(), await text.boundingBox()];
  expect(sheet?.height).toBeGreaterThan((window?.height ?? 0) / 2);
  await answer.getByRole('button', { name: 'Done' }).click();
  await expect(text.locator('math')).toBeVisible();
  expect(await violations(page)).toEqual([]);
});

test('Given the strict CSP, When a student draws between the lines of a formatted answer, on the page and in the whole window, and compares it with the model answer, Then the sheet and the pictures are drawn in their places and no policy is violated', async ({
  page,
}) => {
  await strictAttempt(page, 'long-answer/long-answer-drawn');
  await page.goto(`${FIXTURES_ORIGIN}/strict-csp.html`);
  await waitReady(page);
  const answer = player(page).locator('astl-long-answer');
  const text = answer.getByRole('textbox', { name: /^A garden is/ });
  await expect(text).toHaveAttribute('contenteditable', 'true');
  await text.click();
  await page.keyboard.type('My sketch:');
  await answer.getByRole('button', { name: 'Drawing', exact: true }).click();
  const sheet = answer.locator('.sheet');
  await expect(sheet).toHaveCSS('background-image', /^linear-gradient/);
  /** Draws a line on the sheet, from one corner of a box to the other. */
  const draw = async (from: readonly [number, number], to: readonly [number, number]) => {
    const box = await sheet.boundingBox();
    const [x, y] = [box?.x ?? 0, box?.y ?? 0];
    await page.mouse.move(x + from[0], y + from[1]);
    await page.mouse.down();
    await page.mouse.move(x + to[0], y + to[1], { steps: 8 });
    await page.mouse.up();
  };
  await draw([40, 40], [240, 100]);
  await answer.getByRole('button', { name: 'Done' }).click();
  const picture = text.getByRole('img');
  await expect(picture).toHaveAccessibleName('Drawing, 1 item');
  await expect(picture.locator('svg')).toBeVisible();
  await answer.getByRole('button', { name: 'Full window' }).click();
  await expect(answer.getByRole('dialog')).toBeVisible();
  await picture.click();
  await answer.getByRole('button', { name: 'Draw on' }).click();
  await expect(sheet).toHaveCSS('background-image', /^linear-gradient/);
  // The bar and the dock of the sheet stand in the window, whose rows are the text's own: over the text, and under it.
  const [window, bar] = [
    await answer.getByRole('dialog').boundingBox(),
    await answer.getByRole('toolbar').first().boundingBox(),
  ];
  expect((bar?.y ?? 0) - (window?.y ?? 0)).toBeLessThan(80);
  await draw([80, 140], [240, 180]);
  await answer.getByRole('button', { name: 'Done' }).click();
  await expect(picture).toHaveAccessibleName('Drawing, 2 items');
  await answer.getByRole('button', { name: 'Done' }).click();
  await expect(answer.getByRole('dialog')).toHaveCount(0);
  await player(page).getByRole('button', { name: 'Show the model answer' }).click();
  await expect(player(page).locator('[part="model-answer"]').getByRole('img')).toHaveAccessibleName(
    'Drawing, 5 items',
  );
  expect(await violations(page)).toEqual([]);
});

test('Given the strict CSP, When a student compares a drawing with the model answer, Then the module and its look come with the view, the copy of the board is drawn and no policy is violated', async ({
  page,
}) => {
  const { scripts } = await strictAttempt(page, 'drawing/drawing-rubric');
  await page.goto(`${FIXTURES_ORIGIN}/strict-csp.html`);
  await waitReady(page);
  expect(scripts.filter((script) => script.includes('/chunks/rubric-'))).toHaveLength(1);
  const box = await player(page).locator('astl-drawing .sheet').boundingBox();
  const [x, y] = [box?.x ?? 0, box?.y ?? 0];
  // Above the bar of styles, which stands on the sheet's last squares.
  await page.mouse.move(x + 40, y + 100);
  await page.mouse.down();
  await page.mouse.move(x + 240, y + 40, { steps: 8 });
  await page.mouse.up();
  await player(page).getByRole('button', { name: 'Show the model answer' }).click();
  const copy = player(page).locator('[part="model-answer"]');
  await expect(copy.locator('svg.drawing > g')).toHaveCount(4);
  await expect(copy.locator('.sheet')).toHaveCSS('background-image', /^linear-gradient/);
  await player(page).getByRole('checkbox', { name: 'The rectangle has the right size' }).check();
  await expect(player(page).locator('[part="criterion"]').first()).toHaveCSS('display', 'flex');
  expect(await violations(page)).toEqual([]);
});

test('Given the strict CSP, When a hand-in leaves points to a teacher, Then their module comes with that result alone, its lines are laid out and no policy is violated', async ({
  page,
}) => {
  const { scripts } = await strictAttempt(page, 'long-answer/long-answer-rubric', '', '', 'test-points');
  await page.goto(`${FIXTURES_ORIGIN}/strict-csp.html`);
  await waitReady(page);
  const modules = () => scripts.filter((script) => script.includes('/chunks/teacher-points-'));
  expect(modules()).toEqual([]);
  await player(page).evaluate((el) => (el as unknown as { submit(): Promise<unknown> }).submit());
  await expect(player(page).locator('[part~="teacher-points-waiting"]')).toHaveCSS('display', 'flex');
  expect(modules()).toHaveLength(1);
  expect(await violations(page)).toEqual([]);
});

/** A page with the player only, on the attempt the fixture backend makes of a fixture, served under the policy. */
async function strictAttempt(page: Page, exercise: string, attributes = '', script = '', mode = 'practice') {
  const backend = await (
    await page.request.get(`${FIXTURES_ORIGIN}/?exercise=${exercise}&mode=${mode}`)
  ).text();
  const element = /<astl-player [^>]*><\/astl-player>/
    .exec(backend)?.[0]
    .replace('<astl-player', `<astl-player ${attributes}`);
  expect(element).toBeDefined();
  const body = `<!doctype html><html lang="en"><head><meta charset="utf-8" /><title>Strict CSP, backend</title>
    <script type="module" src="/astrolabe-player.js"></script>${script && `<script type="module" src="${script}"></script>`}</head>
    <body>${element}</body></html>`;
  return strict(page, `${FIXTURES_ORIGIN}/strict-csp.html`, body);
}

/** What the policy says of styles. The pictures of a dataset come from an address it does not list, on purpose. */
const styleViolations = async (page: Page) =>
  (await violations(page)).filter((violation) => violation.startsWith('style-src'));

test("Given the strict CSP, When a view has authors' styles and layouts, Then they are drawn with no policy violation, and only then the module of styles is requested", async ({
  page,
}) => {
  const { scripts } = await strictAttempt(page, 'gap/gap-styled');
  await page.goto(`${FIXTURES_ORIGIN}/strict-csp.html`);
  await waitReady(page);
  await expect(player(page).locator('h2')).toHaveCSS('color', 'rgb(47, 86, 217)');
  await expect(player(page).locator('h2')).toHaveCSS('text-align', 'center');
  await expect(player(page).locator('astl-doc')).toHaveCSS('font-family', /Georgia/);
  await expect(player(page).locator('astl-gap').first()).toHaveCSS('font-weight', '700');
  await player(page).locator('astl-gap input').first().fill('hive');
  await checkEach(player(page));
  await expect(player(page).locator('.result .score')).toHaveText(scoreText({ score: 1, max: 3 }));
  expect(scripts.filter((script) => script.includes('/chunks/styled-'))).toHaveLength(1);
  expect(await styleViolations(page)).toEqual([]);
});

test("Given the strict CSP, When a view has speech bubbles, Then their module comes with it, an author's style dresses the box of the words, and no style is refused", async ({
  page,
}) => {
  const { scripts } = await strictAttempt(page, 'select/select-bubbles');
  await page.goto(`${FIXTURES_ORIGIN}/strict-csp.html`);
  await waitReady(page);
  expect(scripts.filter((script) => script.includes('/chunks/bubbles-'))).toHaveLength(1);
  const parrot = player(page).locator('astl-bubble').last();
  await expect(parrot.locator('.astl-bubble-face')).toHaveCSS('border-radius', '50%');
  await expect(parrot.locator('.astl-bubble-words')).toHaveCSS('background-color', 'rgb(246, 236, 250)');
  // Where the bubble stands is the whole row's, its colours are not.
  await expect(parrot).toHaveCSS('margin-bottom', '8px');
  await expect(parrot).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
  expect(await styleViolations(page)).toEqual([]);
});

test('Given the strict CSP, When a view has margin notes, Then their module comes with it, they stand in the margin with their arrows drawn, and no style is refused', async ({
  page,
}) => {
  const { scripts } = await strictAttempt(page, 'choice/choice-notes-polish');
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto(`${FIXTURES_ORIGIN}/strict-csp.html`);
  await waitReady(page);
  expect(scripts.filter((script) => script.includes('/chunks/notes-'))).toHaveLength(1);
  const [text, note] = [
    player(page).locator('astl-page > p').first(),
    player(page).locator('astl-note').first(),
  ];
  // The place of a note and the line of its arrow are worked out here and set through the CSSOM.
  await expect(note).toHaveCSS('position', 'absolute');
  await expect
    .poll(async () => {
      const [a, b] = [await text.boundingBox(), await note.boundingBox()];
      return a !== null && b !== null && b.x >= a.x + a.width;
    })
    .toBe(true);
  const arrows = player(page).locator('.astl-note-arrow path');
  await expect(arrows.first()).toHaveAttribute('d', /^M/);
  await expect(arrows.first()).toHaveCSS('stroke-width', '2.5px');
  expect(await styleViolations(page)).toEqual([]);
});

test('Given the strict CSP, When a component copies its styled content into its shadow root, Then the copy keeps its style with no policy violation', async ({
  page,
}) => {
  await strictAttempt(page, 'mark-words/mark-words-styled');
  await page.goto(`${FIXTURES_ORIGIN}/strict-csp.html`);
  await waitReady(page);
  await expect(player(page).locator('astl-mark-words .text span[style]').first()).toHaveCSS(
    'color',
    'rgb(138, 59, 18)',
  );
  expect(await styleViolations(page)).toEqual([]);
});

test('Given the strict CSP, When a view has styled horizontal rules, Then each draws its line as written with no policy violation', async ({
  page,
}) => {
  await strictAttempt(page, 'gap/gap-rule-styled-polish');
  await page.goto(`${FIXTURES_ORIGIN}/strict-csp.html`);
  await waitReady(page);
  const rules = player(page).locator('hr');
  await expect(rules).toHaveCount(2);
  await expect(rules.first()).toHaveCSS('border-top-style', 'dashed');
  await expect(rules.first()).toHaveCSS('border-top-width', '3px');
  await expect(rules.first()).toHaveCSS('border-top-color', 'rgb(47, 107, 216)');
  await expect(rules.nth(1)).toHaveCSS('border-top-color', 'rgb(183, 121, 31)');
  await expect(rules.nth(1)).toHaveCSS('margin-top', '32px');
  const [half, column] = await rules
    .first()
    .evaluate((rule) => [rule.getBoundingClientRect().width, (rule.parentElement as Element).clientWidth]);
  expect(half).toBeCloseTo((column as number) / 2, 0);
  expect(await styleViolations(page)).toEqual([]);
});

test("Given the strict CSP, When a view has a styled table, Then it is drawn in its box with the author's corners and tints and no policy violation, and a gap in a cell works", async ({
  page,
}) => {
  await strictAttempt(page, 'gap/gap-table-styled-polish');
  await page.goto(`${FIXTURES_ORIGIN}/strict-csp.html`);
  await waitReady(page);
  const table = player(page).locator('.astl-table > .astl-table-scroll > table');
  await expect(table).toHaveCount(1);
  await expect(table).toHaveCSS('border-top-left-radius', '12px');
  await expect(table).toHaveCSS('border-top-color', 'rgb(181, 101, 29)');
  await expect(table.locator('thead th').first()).toHaveCSS('background-color', 'rgb(253, 240, 213)');
  await expect(table.locator('td').nth(1)).toHaveCSS('background-color', 'rgb(230, 242, 251)');
  const input = table.locator('astl-gap input').first();
  await input.fill('na pustyni');
  await expect(input).toHaveValue('na pustyni');
  expect(await styleViolations(page)).toEqual([]);
});

test("Given the strict CSP, When a passage to mark words in holds rules, Then its copy draws them with the author's style and no policy violation", async ({
  page,
}) => {
  await strictAttempt(page, 'mark-words/mark-words-rule');
  await page.goto(`${FIXTURES_ORIGIN}/strict-csp.html`);
  await waitReady(page);
  const copies = player(page).locator('astl-mark-words .text hr');
  await expect(copies).toHaveCount(2);
  await expect(copies.first()).toHaveCSS('border-top-style', 'solid');
  await expect(copies.nth(1)).toHaveCSS('border-top-style', 'dotted');
  await expect(copies.nth(1)).toHaveCSS('border-top-color', 'rgb(47, 107, 216)');
  expect(await styleViolations(page)).toEqual([]);
});

test('Given the strict CSP, When a view has badges, Then each is drawn in its shape and colours with no policy violation, and a gap beside one works', async ({
  page,
}) => {
  const { scripts } = await strictAttempt(page, 'gap/gap-badges');
  await page.goto(`${FIXTURES_ORIGIN}/strict-csp.html`);
  await waitReady(page);
  const shield = player(page).locator('h2 astl-badge');
  await expect(shield).toHaveText('7');
  await expect(shield).toHaveCSS('clip-path', /^polygon/);
  await expect(shield).not.toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
  await expect(player(page).locator('li astl-badge').first()).toHaveCSS('border-top-left-radius', '50%');
  await expect(player(page).locator('figcaption astl-badge')).toHaveCSS('clip-path', /^polygon/);
  await player(page).locator('astl-gap input').first().fill('Jupiter');
  await checkEach(player(page));
  await expect(player(page).locator('.result .score')).toHaveText(scoreText({ score: 1, max: 2 }));
  expect(scripts.filter((script) => script.includes('/chunks/styled-'))).toHaveLength(1);
  expect(await styleViolations(page)).toEqual([]);
});

test('Given the strict CSP, When a view has hand-drawn marks, Then the player draws each, a long one line by line on a phone, with no policy violation, and asks for their module only then', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 900 });
  const { scripts } = await strictAttempt(page, 'gap/gap-ink-shapes');
  await page.goto(`${FIXTURES_ORIGIN}/strict-csp.html`);
  await waitReady(page);
  for (const shape of ['underline', 'double', 'wavy', 'circle', 'box', 'strike'])
    await expect(
      player(page).locator(`astl-ink[shape="${shape}"] > svg.astl-ink path`).first(),
    ).toBeAttached();
  const long = player(page).locator('astl-ink:not([shape])');
  await expect(long.locator('svg.astl-ink path')).toHaveCount(
    await long.evaluate((el) => el.getClientRects().length),
  );
  expect(await long.evaluate((el) => el.getClientRects().length)).toBeGreaterThan(1);
  await expect(player(page).locator('astl-ink svg.astl-ink').first()).toHaveAttribute('aria-hidden', 'true');
  await expect(player(page).locator('astl-ink[shape="highlight"]')).toHaveCSS(
    'background-image',
    /linear-gradient/,
  );
  await expect(player(page).locator('astl-ink[shape="strike"]')).toHaveAttribute('role', 'deletion');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  await player(page).locator('astl-gap input').first().fill('forty');
  await checkEach(player(page));
  await expect(player(page).locator('.result .score')).toHaveText(scoreText({ score: 1, max: 1 }));
  // Their module and their look (tokens' ink.ts, a chunk of its own as the editor's surface takes it too).
  expect(scripts.some((script) => script.includes('/chunks/ink-'))).toBe(true);
  // Marks bring their own look: a view with nothing else styled never asks for the module of styles.
  expect(scripts.some((script) => script.includes('/chunks/styled-'))).toBe(false);
  expect(await styleViolations(page)).toEqual([]);
});

test("Given the strict CSP, When a view has charts, Then the player draws a pie with its patterns and a pictogram with a cut icon, the student's stars follow what they type, with no policy violation, and asks for their module only then", async ({
  page,
}) => {
  const { scripts } = await strictAttempt(page, 'gap/gap-chart-pie-pictogram');
  await page.goto(`${FIXTURES_ORIGIN}/strict-csp.html`);
  await waitReady(page);
  const [pie, pictogram] = await player(page).locator('astl-chart').all();
  if (pie === undefined || pictogram === undefined) throw new Error('no charts');
  await expect(pie.locator('svg.astl-chart-svg path.astl-chart-slice')).toHaveCount(6);
  await expect(pie.locator('.astl-chart-legend li').first()).toHaveText('sleep: 9 h (37.5%)');
  await expect(pictogram.locator('svg.astl-chart-svg clipPath')).toHaveCount(1);
  await pictogram.locator('astl-gap input').fill('14');
  await expect(pictogram.locator('svg.astl-chart-svg polygon.astl-chart-icon')).toHaveCount(22);
  await expect(pie.locator('.astl-chart-summary')).toHaveText('Pie chart, 6 slices');
  // Their module and their look (tokens' chart.ts, which the editor's surface takes too), with the numbers they read;
  // their tables come with the module of styles, as any table.
  expect(scripts.some((script) => script.includes('/chunks/chart-'))).toBe(true);
  expect(await styleViolations(page)).toEqual([]);
});

test('Given the strict CSP, When a view has diagrams, Then the player lays each out for its width, its boxes placed through the CSSOM and its lines drawn, with no policy violation, and asks for their module only then', async ({
  page,
}) => {
  const { scripts } = await strictAttempt(page, 'gap/gap-diagram-tchart-radial');
  await page.goto(`${FIXTURES_ORIGIN}/strict-csp.html`);
  await waitReady(page);
  const tchart = player(page).locator('astl-diagram[shape="tchart"]');
  const radial = player(page).locator('astl-diagram[shape="radial"]');
  await expect(tchart).toHaveAttribute('data-layout', 'columns');
  await expect(radial).toHaveAttribute('data-layout', 'ring');
  for (const diagram of [tchart, radial]) {
    await expect(diagram).toHaveAttribute('data-laid', '');
    await expect(diagram.locator('svg.astl-diagram-lines path').first()).toBeAttached();
  }
  // The middle and a feature round it: placed apart by the layout, not one under the other in the flow.
  const [middle, feature] = await radial
    .locator(':scope > astl-node')
    .evaluateAll((nodes) => nodes.slice(0, 2).map((node) => node.getBoundingClientRect().toJSON()));
  await expect(radial.locator(':scope > astl-node').first()).toHaveCSS('position', 'absolute');
  expect(feature.bottom).toBeLessThanOrEqual(middle.top + 1);
  await expect(player(page).getByRole('list', { name: /^Radial diagram, 6 boxes$/ })).toHaveCount(1);
  const input = tchart.locator('astl-gap input');
  await input.fill('sen');
  await expect(input).toHaveValue('sen');
  // Their module and their look (tokens' diagram.ts, a chunk of its own as the editor's surface takes it too).
  expect(scripts.some((script) => script.includes('/chunks/diagram-'))).toBe(true);
  // Diagrams bring their own look: a view with nothing else styled never asks for the module of styles.
  expect(scripts.some((script) => script.includes('/chunks/styled-'))).toBe(false);
  expect(await styleViolations(page)).toEqual([]);
});

test('Given the strict CSP, When a view has figures its author drew, Then their module comes with it, each is drawn at its size and named, in the text and in a table, with no policy violation', async ({
  page,
}) => {
  const { scripts } = await strictAttempt(page, 'gap/gap-figures');
  await page.goto(`${FIXTURES_ORIGIN}/strict-csp.html`);
  await waitReady(page);
  const figure = (name: string | RegExp) => player(page).getByRole('img', { name });
  const triangle = figure('Triangle ABC. Angle A: 40°, angle B: 75°, angle C: ?');
  await expect(triangle.locator('svg text')).toHaveText(['40°', '75°', '?', 'A', 'B', 'C']);
  // 280 px of triangle, and room for its names on both sides.
  const box = await triangle.locator('svg').boundingBox();
  expect(box?.width).toBeGreaterThan(300);
  expect(box?.width).toBeLessThan(350);
  await expect(triangle.locator('svg text').last()).toHaveCSS('paint-order', 'stroke');
  await expect(figure(/^Number line from −3 to 4\./)).toBeVisible();
  await expect(
    player(page).locator('table').getByRole('img', { name: 'Sphere. Radius: r = 2' }),
  ).toBeVisible();
  // The curve through the points, its module with it: both colours of a graph are the theme's.
  await expect(figure(/^A graph of a plant/).locator('svg path[stroke-width="2.75"]')).toHaveCount(1);
  expect(scripts.some((script) => script.includes('/chunks/figure-'))).toBe(true);
  // No board comes with them.
  expect(scripts.some((script) => script.includes('/chunks/board-'))).toBe(false);
  await player(page).locator('astl-gap input').first().fill('65');
  expect(await violations(page)).toEqual([]);
});

test('Given the strict CSP, When a view has music, Then its module comes with it, a song breaks at its bars on a phone with its words as large and whole, a metre stands in its sentence, and nothing is refused', async ({
  page,
}) => {
  const { scripts } = await strictAttempt(page, 'gap/gap-music');
  await page.goto(`${FIXTURES_ORIGIN}/strict-csp.html`);
  await waitReady(page);
  const music = (name: string | RegExp) => player(page).getByRole('img', { name });
  const song = music(/^Music, treble clef, G major, 3\/4 time, tempo: Calmly, quarter note = 88, 8 bars\./);
  const word = song.locator('svg text', { hasText: /^swims$/ });
  const boxOf = async (what: Locator) => (await what.boundingBox()) ?? { x: 0, y: 0, width: 0, height: 0 };
  const [wide, large] = [await boxOf(song), await boxOf(word)];
  expect(wide.width).toBeGreaterThan(400);
  expect(scripts.some((script) => script.includes('/chunks/music-'))).toBe(true);
  await page.setViewportSize({ width: 390, height: 844 });
  await expect.poll(async () => (await boxOf(song)).height).toBeGreaterThan(1.7 * wide.height);
  expect((await boxOf(word)).height).toBeCloseTo(large.height, 0);
  for (const text of await song.locator('svg text').all()) {
    const box = await boxOf(text);
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(390);
  }
  await expect(
    player(page)
      .getByText(/^The song is in/)
      .getByRole('img', { name: '3/4' }),
  ).toBeVisible();
  await player(page).locator('astl-gap input').first().fill('3');
  expect(await violations(page)).toEqual([]);
});

test('Given the strict CSP, When a view has frames, Then each title place, look and icon is drawn with no policy violation, each frame a named region, and a gap in one works', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 900 });
  const { scripts } = await strictAttempt(page, 'gap/gap-box-title-places');
  await page.goto(`${FIXTURES_ORIGIN}/strict-csp.html`);
  await waitReady(page);
  const pill = player(page).locator('astl-box[title-place="pill"] > astl-box-title');
  await expect(pill).not.toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
  await expect(player(page).locator('astl-box[variant="soft"]')).not.toHaveCSS(
    'background-color',
    'rgba(0, 0, 0, 0)',
  );
  await expect(
    player(page).locator('astl-box[icon="book"] > astl-box-title > svg.astl-box-icon'),
  ).toHaveCount(1);
  await expect(page.getByRole('region', { name: 'Remember', exact: true })).toHaveCount(1);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  await player(page).locator('astl-gap input').first().fill('Jupiter');
  await checkEach(player(page));
  await expect(player(page).locator('.result .score')).toHaveText(scoreText({ score: 1, max: 4 }));
  expect(scripts.filter((script) => script.includes('/chunks/styled-'))).toHaveLength(1);
  expect(await styleViolations(page)).toEqual([]);
});

test('Given the strict CSP, When a view has tasks, Then each is a named region with its number, stars, tags and lettered parts, its own Check checks its questions, with no policy violation', async ({
  page,
}) => {
  const { scripts } = await strictAttempt(page, 'gap/gap-task-parts');
  await page.goto(`${FIXTURES_ORIGIN}/strict-csp.html`);
  await waitReady(page);
  const second = page.getByRole('region', { name: 'Task 2', exact: true });
  await expect(second).toHaveCount(1);
  await expect(second.locator('.astl-task-number')).toHaveText('2');
  await expect(second.locator('.astl-task-number')).not.toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
  await expect(second.locator('.astl-task-marks > svg')).toHaveCount(2);
  await expect(second.locator('astl-tag > svg')).toHaveCount(2);
  await expect(second.locator('.astl-subtask-marker')).toHaveText(['a)Alevel A', 'b)Blevel B', 'c)Clevel C']);
  const inputs = second.locator('astl-gap input');
  await inputs.nth(0).fill('year');
  await inputs.nth(1).fill('satellite');
  await second.getByRole('button', { name: /Check the task/ }).click();
  await expect(second.locator('.help-summary')).toHaveText('2 of 3 correct');
  expect(scripts.filter((script) => script.includes('/chunks/styled-'))).toHaveLength(1);
  expect(await styleViolations(page)).toEqual([]);
});

test('Given the strict CSP, When a view has steps, Then their module comes with them, their titles stand in one row placed through the CSSOM and down the page at 320 px, with no policy violation', async ({
  page,
}) => {
  const { scripts } = await strictAttempt(page, 'gap/gap-steps-strip');
  await page.goto(`${FIXTURES_ORIGIN}/strict-csp.html`);
  await waitReady(page);
  const steps = player(page).locator('astl-steps');
  await expect(steps).toHaveAttribute('data-row', '');
  const boxes = () =>
    steps
      .locator('astl-step-title')
      .evaluateAll((titles) => titles.map((title) => title.getBoundingClientRect().toJSON()));
  const row = await boxes();
  expect(row).toHaveLength(5);
  row.slice(1).forEach((box, i) => {
    expect(box.top).toBe(row[i].top);
    expect(box.left).toBeGreaterThan(row[i].left + 40);
  });
  await page.setViewportSize({ width: 320, height: 900 });
  await expect(steps).not.toHaveAttribute('data-row');
  const column = await boxes();
  column.slice(1).forEach((box, i) => {
    expect(box.top).toBeGreaterThan(column[i].bottom);
    expect(box.left).toBe(column[i].left);
  });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  await player(page).locator('astl-gap input').first().fill('70');
  await checkEach(player(page));
  await expect(player(page).locator('.result .score')).toHaveText(scoreText({ score: 1, max: 2 }));
  // Their module and their look (tokens' steps.ts, a chunk of its own as the editor's surface takes it too).
  expect(scripts.some((script) => script.includes('/chunks/steps-'))).toBe(true);
  expect(await styleViolations(page)).toEqual([]);
});

test('Given the strict CSP, When a student works a written calculation out, Then its squares follow the width it has through the CSSOM, the digits go in from the right and no policy is violated', async ({
  page,
}) => {
  await strictAttempt(page, 'arithmetic/arithmetic-long');
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto(`${FIXTURES_ORIGIN}/strict-csp.html`);
  await waitReady(page);
  const sheet = player(page).locator('astl-arithmetic');
  const square = () =>
    sheet
      .locator('.square')
      .first()
      .evaluate((box) => Math.round(box.getBoundingClientRect().width));
  expect(await square()).toBe(46);
  await page.setViewportSize({ width: 320, height: 900 });
  // Nine squares in the width of a phone.
  await expect.poll(square).toBeLessThan(32);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  const ones = sheet.getByRole('textbox', { name: /Partial product 1/ }).last();
  await ones.click();
  await page.keyboard.type('30111111');
  await checkEach(player(page));
  await expect(player(page).locator('.result .score')).toHaveText(scoreText({ score: 8, max: 24 }));
  expect(await styleViolations(page)).toEqual([]);
});

test('Given the strict CSP, When a student paints areas of a picture, Then each colour is drawn with its pattern, every verdict stands in the middle of its area through the CSSOM and no style is refused', async ({
  page,
}) => {
  await strictAttempt(page, 'color/color-robot');
  await page.goto(`${FIXTURES_ORIGIN}/strict-csp.html`);
  await waitReady(page);
  const robot = player(page).locator('astl-color');
  const paint = async (color: string, area: string) => {
    await robot.locator('.swatch', { hasText: color }).click();
    // Near its corner: in the middle of the body there is a button, an area of its own.
    await robot.getByRole('button', { name: area }).click({ position: { x: 12, y: 12 } });
    await expect(robot.getByRole('button', { name: area })).toHaveAttribute('aria-pressed', 'true');
  };
  await paint('czworokąty', 'Tułów');
  await paint('trójkąty', 'Noga po lewej');
  const layers = robot.locator('.paint > g');
  await expect(layers).toHaveCount(2);
  await expect(layers.first()).toHaveCSS('mask-image', /^url\("#paint-/);
  await expect(layers.first().locator('rect').last()).toHaveCSS('fill', /^url\("#grain-/);
  await checkEach(player(page));
  await expect(player(page).locator('.result .score')).toHaveText(scoreText({ score: 1, max: 8 }));
  const [leg, body] = await Promise.all(
    ['incorrect', 'correct'].map(async (verdict) => {
      const area = await robot.locator(`.mark[data-verdict="${verdict}"]`).boundingBox();
      const badge = await robot.locator(`.badge[data-verdict="${verdict}"]`).boundingBox();
      if (area === null || badge === null) throw new Error(`no mark for ${verdict}`);
      return {
        x: (badge.x + badge.width / 2 - area.x) / area.width,
        y: (badge.y + badge.height / 2 - area.y) / area.height,
      };
    }),
  );
  expect(leg?.x).toBeCloseTo(0.5, 1);
  expect(leg?.y).toBeCloseTo(0.5, 1);
  // The body's mark keeps off the button on it, but stays on the body.
  for (const share of [body?.x, body?.y]) {
    expect(share).toBeGreaterThan(0.1);
    expect(share).toBeLessThan(0.9);
  }
  expect(await styleViolations(page)).toEqual([]);
});

test('Given the strict CSP, When a layout has columns with a block component, Then at 320 px a student gets one column in reading order with no policy violation', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await strictAttempt(page, 'choice/choice-in-columns');
  await page.goto(`${FIXTURES_ORIGIN}/strict-csp.html`);
  await waitReady(page);
  const [first, second] = await player(page)
    .locator('astl-columns > astl-column')
    .evaluateAll((columns) => columns.map((column) => column.getBoundingClientRect().toJSON()));
  expect(second.top).toBeGreaterThanOrEqual(first.bottom);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  expect(await styleViolations(page)).toEqual([]);
});

test('Given the strict CSP, When a student draws on the scratchpad beside the card, then over the whole window, by hand and from a formula, Then its module, its board, its graphs and their looks come with no policy violation', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  const { scripts } = await strictAttempt(page, 'gap/gap-pages-two');
  await page.goto(`${FIXTURES_ORIGIN}/strict-csp.html`);
  await waitReady(page);
  expect(scripts.some((script) => script.includes('/chunks/scratchpad-'))).toBe(false);
  await player(page).evaluate((el) => el.setAttribute('scratchpad', ''));
  await player(page).getByRole('button', { name: 'Scratchpad', exact: true }).click();
  const sheet = player(page).locator('astl-scratchpad .sheet');
  await expect(sheet).toHaveCSS('background-image', /^linear-gradient/);
  await expect(player(page).getByRole('region', { name: 'Scratchpad' })).toHaveCSS('position', 'sticky');
  for (const items of [1, 2]) {
    const box = await sheet.boundingBox();
    const [x, y] = [box?.x ?? 0, (box?.y ?? 0) + items * 80];
    await page.mouse.move(x + 40, y);
    await page.mouse.down();
    await page.mouse.move(x + 240, y + 60, { steps: 8 });
    await page.mouse.up();
    await expect(player(page).locator('astl-scratchpad svg.drawing path')).toHaveCount(items);
    if (items === 1) await player(page).getByRole('button', { name: 'Full window' }).click();
    await expect(player(page).getByRole('dialog', { name: 'Scratchpad' })).toBeVisible();
  }
  await player(page).getByRole('button', { name: 'Axes and graph' }).click();
  await sheet.click({ position: { x: 420, y: 420 } });
  await expect(player(page).getByRole('textbox', { name: 'Formula of graph 1' })).toBeFocused();
  await page.keyboard.type('y=x+1');
  await expect(player(page).locator('astl-scratchpad svg.drawing path[stroke-width="2.75"]')).toHaveCount(1);
  expect(scripts.some((script) => script.includes('/chunks/graphs-'))).toBe(true);
  expect(await styleViolations(page)).toEqual([]);
});

test('Given the strict CSP and an exercise that gives each task a scratchpad, When a student draws on that of a task, over the whole window and beside the card, Then the board, what the task says over it and the small picture of it come with no policy violation', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await strictAttempt(page, 'gap/gap-task-parts', 'scratchpad');
  await page.goto(`${FIXTURES_ORIGIN}/strict-csp.html`);
  await waitReady(page);
  const opener = player(page).getByRole('button', { name: 'Scratchpad for task 1' });
  await opener.click();
  const dialog = player(page).getByRole('dialog', { name: 'Scratchpad for task 1' });
  await expect(dialog).toBeVisible();
  // A line in smaller type over the task: 15/16 of the text's 19px.
  await expect(player(page).locator('astl-scratchpad .astl-pad-name')).toHaveCSS(
    'font-size',
    `${(19 * 15) / 16}px`,
  );
  const draw = async (by: number) => {
    const box = await player(page).locator('astl-scratchpad .sheet').boundingBox();
    const [x, y] = [box?.x ?? 0, (box?.y ?? 0) + by];
    await page.mouse.move(x + 40, y);
    await page.mouse.down();
    await page.mouse.move(x + 240, y + 60, { steps: 8 });
    await page.mouse.up();
  };
  await draw(80);
  await dialog.getByRole('button', { name: 'Done' }).click();
  await expect(opener.locator('.pad-picture > svg')).toBeVisible();
  await page.setViewportSize({ width: 1440, height: 900 });
  await opener.click();
  await expect(player(page).getByRole('region', { name: 'Scratchpad for task 1' })).toHaveCSS(
    'position',
    'sticky',
  );
  await draw(160);
  await expect(player(page).locator('astl-scratchpad svg.drawing path')).toHaveCount(2);
  expect(await styleViolations(page)).toEqual([]);
});

test('Given the strict CSP and a player that keeps the work in the browser, When the student comes back to it, Then the line about it and its question show with no policy violation', async ({
  page,
}) => {
  const { scripts } = await strictAttempt(page, 'gap/gap-basic', 'persist');
  await page.goto(`${FIXTURES_ORIGIN}/strict-csp.html`);
  await waitReady(page);
  await player(page).locator('astl-gap input').first().fill('Paris');
  await page.reload();
  await waitReady(page);
  await expect(player(page).locator('astl-gap input').first()).toHaveValue('Paris');
  await expect(player(page).locator('.saved')).toHaveCSS('display', 'flex');
  await player(page).locator('.saved').getByRole('button', { name: 'Start over' }).click();
  await expect(player(page).locator('.confirm')).toBeFocused();
  expect(scripts.filter((script) => script.includes('/chunks/saved-')).length).toBeGreaterThan(0);
  expect(await violations(page)).toEqual([]);
});

test('Given the strict CSP and a page that keeps files, When a student attaches a photo and comes back to it, Then the picture is drawn each time with no picture from the memory of the page, and no policy is violated', async ({
  page,
}) => {
  await strictAttempt(page, 'upload/upload-basic', 'persist', '/files.js');
  await page.goto(`${FIXTURES_ORIGIN}/strict-csp.html`);
  await waitReady(page);
  const question = player(page).locator('astl-upload');
  const buffer = await page.screenshot({ clip: { x: 0, y: 0, width: 80, height: 60 } });
  const input = question.locator('input[type="file"]').last();
  await input.setInputFiles({ name: 'model.png', mimeType: 'image/png', buffer });
  await expect(question).toContainText('The picture is attached.');
  await expect(question.locator('canvas')).toBeVisible();
  await page.reload();
  await waitReady(page);
  await expect(question).toContainText('model.png');
  await expect(question.locator('canvas')).toBeVisible();
  expect(await violations(page)).toEqual([]);
});

test('Given the strict CSP and a page that takes recordings, When a student records, keeps it and plays it after a reload, Then it is heard with no media from the memory of the page, and no policy is violated', async ({
  page,
}) => {
  await strictAttempt(page, 'recording/recording-basic', 'persist', '/recordings.js');
  await page.goto(`${FIXTURES_ORIGIN}/strict-csp.html`);
  await waitReady(page);
  const question = player(page).locator('astl-recording');
  const button = (name: string) => question.getByRole('button', { name, exact: true });
  await button('Record').click();
  await expect(question).toContainText('0:01 of 1:00');
  await button('Stop').click();
  await button('Keep the recording').click();
  await expect(question).toContainText('The recording is attached.');
  await page.reload();
  await waitReady(page);
  await button('Play the recording').click();
  await expect(button('Pause the recording')).toBeVisible();
  await expect(button('Play the recording')).toBeVisible();
  expect(await violations(page)).toEqual([]);
});

test('Given a view with styles, When the module of styles cannot be fetched, Then the exercise still plays, unstyled', async ({
  page,
}) => {
  await strictAttempt(page, 'gap/gap-styled');
  await page.route('**/chunks/styled-*', (route) => route.abort());
  await page.goto(`${FIXTURES_ORIGIN}/strict-csp.html`);
  await waitReady(page);
  await expect(player(page).locator('h2')).not.toHaveCSS('color', 'rgb(47, 86, 217)');
  expect(await player(page).locator('[style]').count()).toBe(0);
  await player(page).locator('astl-gap input').first().fill('hive');
  await checkEach(player(page));
  await expect(player(page).locator('.result .score')).toHaveText(scoreText({ score: 1, max: 3 }));
  expect(await styleViolations(page)).toEqual([]);
});

test('Given the strict CSP, When an author types, inserts a gap, sets its answer and previews in astrolabe-editor.js, Then TipTap loads as its own chunk with no policy violation and no <style> element', async ({
  page,
}) => {
  const { scripts } = await strict(
    page,
    `${STATIC_ORIGIN}/strict-csp-editor.html`,
    editorPage('<astl-editor locale="en"></astl-editor>'),
  );
  await page.goto(`${STATIC_ORIGIN}/strict-csp-editor.html`);
  const editor = page.locator('astl-editor');
  const surface = editor.getByRole('textbox', { name: 'Exercise content' });
  await surface.click();
  await page.keyboard.type('A young cat is a ');
  await editor.getByRole('button', { name: 'Elements', exact: true }).click();
  await editor.getByRole('button', { name: /^Gap\b/ }).click();
  await expect(editor.locator('astl-inspector h2')).toHaveText('Gap');
  await expect(editor.locator('astl-inspector h2')).toHaveAttribute('data-id', 'gap-1');
  await editor.getByRole('textbox', { name: 'Answer', exact: true }).fill('kitten');
  await expect(surface.locator('.astl-chip')).toHaveText('kitten');
  await expect(editor.locator('astl-issues .summary')).toHaveText('No errors or warnings.');

  await editor.getByRole('button', { name: 'Preview', exact: true }).click();
  const preview = editor.locator('astl-preview astl-player');
  await preview.locator('astl-gap input').fill('kitten');
  await checkEach(preview);
  await expect(preview.locator('.result .score')).toHaveText(scoreText({ score: 1, max: 1 }));

  expect(scripts.every((script) => script.startsWith(CDN))).toBe(true);
  expect(scripts.filter((script) => script.startsWith(TIPTAP_CHUNK))).toHaveLength(1);
  expect(scripts.some((script) => script.startsWith(`${CDN}chunks/gap-`))).toBe(true);
  expect(await page.locator('style').count()).toBe(0);
  expect(await violations(page)).toEqual([]);
});

/** All three: a named style and a tag's rule, an element's own style, and a layout with a gap in a column. */
const STYLED_SOURCE = `<astl-doc lang="en">
  <astl-style name="note" label="Note" style="padding-inline-start: 8px"></astl-style>
  <astl-style for="h2" style="color: rgb(47, 86, 217)"></astl-style>
  <h2>Animal homes</h2>
  <p class="note" style="font-weight: 700">Read this first.</p>
  <astl-columns style="gap: 24px">
    <astl-column style="flex-grow: 2">
      <p>Bees live in a <astl-gap id="bees" answer="hive" style="color: rgb(47, 86, 217)"></astl-gap>.</p>
    </astl-column>
    <astl-column><p>Ants live in a nest.</p></astl-column>
  </astl-columns>
</astl-doc>`;

test('Given the strict CSP and a source with styles, a layout and named styles, When an author opens it on the TipTap surface, edits a gap in a column, pastes styled text and previews, Then all of it shows and stays in the source with no policy violation and no <style> element', async ({
  page,
}) => {
  const { scripts } = await strict(
    page,
    `${STATIC_ORIGIN}/strict-csp-editor-styled.html`,
    editorPage('<astl-editor locale="en"></astl-editor>'),
  );
  await page.goto(`${STATIC_ORIGIN}/strict-csp-editor-styled.html`);
  const editor = page.locator('astl-editor');
  const surface = editor.getByRole('textbox', { name: 'Exercise content' });
  await surface.click();
  await editor.evaluate((el, source) => {
    (el as HTMLElement & { value: string }).value = source;
  }, STYLED_SOURCE);

  await expect(surface.locator('h2')).toHaveCSS('color', 'rgb(47, 86, 217)');
  const note = surface.locator('p', { hasText: 'Read this first.' });
  await expect(note).toHaveCSS('padding-inline-start', '8px');
  await expect(note).toHaveCSS('font-weight', '700');
  const columns = surface.locator('astl-column');
  await expect(columns).toHaveCount(2);
  const [left, right] = [await columns.nth(0).boundingBox(), await columns.nth(1).boundingBox()];
  expect(right?.y).toBe(left?.y);
  expect(right?.x).toBeGreaterThan((left?.x ?? 0) + (left?.width ?? 0));

  // The inspector writes the component back through the adapter, from a source that holds a style.
  await surface.locator('.astl-chip').click();
  await editor.getByRole('textbox', { name: 'Answer', exact: true }).fill('beehive');
  await expect(surface.locator('.astl-chip')).toHaveText('beehive');

  // The first and last pasted blocks join the text around them: the middle one keeps its own look.
  await note.click();
  await expect(editor.locator('astl-inspector h2')).not.toHaveText('Gap');
  await surface.evaluate((el) => {
    const clipboardData = new DataTransfer();
    clipboardData.setData(
      'text/html',
      '<p>Head</p><p style="color: rgb(47, 86, 217); position: fixed">Pasted line</p><p>Tail</p>',
    );
    el.dispatchEvent(new ClipboardEvent('paste', { clipboardData, bubbles: true, cancelable: true }));
  });
  const pasted = surface.locator('p', { hasText: 'Pasted line' });
  await expect(pasted).toHaveCSS('color', 'rgb(47, 86, 217)');
  await expect(pasted).toHaveCSS('position', 'static');

  const value = await editor.evaluate((el) => (el as HTMLElement & { value: string }).value);
  expect(value).toContain(
    '<astl-style name="note" label="Note" style="padding-inline-start: 8px"></astl-style>',
  );
  expect(value).toContain('<astl-style for="h2" style="color: rgb(47, 86, 217)"></astl-style>');
  expect(value).toContain('<astl-columns style="gap: 24px;">');
  expect(value).toContain('<astl-column style="flex-grow: 2;">');
  expect(value).toMatch(/<astl-gap id="bees" answer="beehive" style="color: rgb\(47, 86, 217\);">/);

  await editor.getByRole('button', { name: 'Preview', exact: true }).click();
  const preview = editor.locator('astl-preview astl-player');
  await expect(preview.locator('h2')).toHaveCSS('color', 'rgb(47, 86, 217)');
  await expect(preview.locator('astl-column')).toHaveCount(2);
  await preview.locator('astl-gap input').fill('beehive');
  await checkEach(preview);
  await expect(preview.locator('.result .score')).toHaveText(scoreText({ score: 1, max: 1 }));

  expect(scripts.filter((script) => script.startsWith(TIPTAP_CHUNK))).toHaveLength(1);
  expect(scripts.filter((script) => script.includes('/chunks/styled-'))).toHaveLength(1);
  expect(await page.locator('style').count()).toBe(0);
  expect(await violations(page)).toEqual([]);
});

test('Given astrolabe-editor.js with a <textarea slot="surface"> and its adapter, When an author inserts a gap and previews, Then no TipTap chunk is requested', async ({
  page,
}) => {
  // The page's own script, a same-origin file as the policy wants: it plugs the textarea in.
  await page.route(`${STATIC_ORIGIN}/editor-textarea.js`, (route) =>
    route.fulfill({
      status: 200,
      headers: { 'content-type': 'text/javascript; charset=utf-8' },
      body: `import { createTextareaAdapter } from '/packages/astrolabe/dist/cdn/astrolabe-editor.js';
const editor = document.querySelector('astl-editor');
editor.adapter = createTextareaAdapter(editor.querySelector('textarea'));`,
    }),
  );
  const body = `<astl-editor locale="en"><textarea slot="surface" aria-label="Source">&lt;astl-doc lang="en"&gt;&lt;p&gt;A young cat is a .&lt;/p&gt;&lt;/astl-doc&gt;</textarea></astl-editor>
    <script type="module" src="/editor-textarea.js"></script>`;
  const { scripts } = await strict(page, `${STATIC_ORIGIN}/strict-csp-textarea.html`, editorPage(body));
  await page.goto(`${STATIC_ORIGIN}/strict-csp-textarea.html`);
  const editor = page.locator('astl-editor');
  // The surface: the inspector's help form has textareas too once the gap is in.
  const textarea = editor.locator('textarea[slot="surface"]');
  await textarea.evaluate((el: HTMLTextAreaElement) => {
    const at = el.value.indexOf('.</p>');
    el.focus();
    el.setSelectionRange(at, at);
    el.dispatchEvent(new Event('select'));
  });
  await editor.getByRole('button', { name: 'Elements', exact: true }).click();
  await editor.getByRole('button', { name: /^Gap\b/ }).click();
  await expect(editor.locator('astl-inspector h2')).toHaveText('Gap');
  await expect(editor.locator('astl-inspector h2')).toHaveAttribute('data-id', 'gap-1');
  await editor.getByRole('textbox', { name: 'Answer', exact: true }).fill('kitten');
  await expect(textarea).toHaveValue(
    '<astl-doc lang="en"><p>A young cat is a <astl-gap id="gap-1" answer="kitten"></astl-gap>.</p></astl-doc>',
  );
  await editor.getByRole('button', { name: 'Preview', exact: true }).click();
  await expect(editor.locator('astl-preview astl-player astl-gap')).toHaveCount(1);
  await page.waitForLoadState('networkidle');

  expect(scripts.every((script) => script.startsWith(`${STATIC_ORIGIN}/`))).toBe(true);
  expect(scripts.filter((script) => script.startsWith(TIPTAP_CHUNK))).toEqual([]);
  expect(scripts.some((script) => script.startsWith(`${CDN}chunks/gap-`))).toBe(true);
  await expect(editor.locator('.astl-surface')).toHaveCount(0);
  expect(await violations(page)).toEqual([]);
});
