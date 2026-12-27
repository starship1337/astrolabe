/**
 * Formatted answers (a long answer with `tools`) as a student meets them on the backend example: written with the
 * keyboard alone, a drawing in one too, and handed in, and over a bad connection. The editor and its engine come with
 * the first one a student can write in; until then, and if they never come, the plain field takes the answer. What the
 * editor does with a text is in its own tests (packages/components/src/long-answer/).
 */
import { expect, type Locator, type Page, test } from '@playwright/test';
import { FIXTURES_ORIGIN, STATIC_ORIGIN } from './support/env.js';
import { ui } from './support/exercise.js';
import { recordExchanges } from './support/leaks.js';
import { expectNoSeriousViolations, LABELS, player, reach, waitReady } from './support/player.js';

const EDITOR = '**/chunks/writing-*.js';

const page = (exercise: string, mode: 'practice' | 'test') =>
  `${FIXTURES_ORIGIN}/?${new URLSearchParams({ exercise, mode })}`;

/** Opens the exercise and gives the scripts it asks for, from then on too. */
async function open(tab: Page, exercise: string, mode: 'practice' | 'test'): Promise<readonly string[]> {
  const scripts: string[] = [];
  tab.on('request', (request) => {
    const { pathname } = new URL(request.url());
    if (pathname.endsWith('.js')) scripts.push(pathname);
  });
  await tab.goto(page(exercise, mode));
  await waitReady(tab);
  return scripts;
}

const answer = (tab: Page): Locator => player(tab).locator('astl-long-answer');
const text = (tab: Page): Locator => answer(tab).locator('.text[contenteditable="true"]');
const plain = (tab: Page): Locator => answer(tab).locator('textarea');
/** The answer as the player has it. */
const written = (tab: Page): Promise<string | undefined> =>
  player(tab).evaluate(
    (el) => Object.values((el as unknown as { getAnswers(): Record<string, string> }).getAnswers())[0],
  );

test('Given a test with a formatted answer, When a student with only a keyboard writes a list with a formula and hands in, Then the answer is sent as it is kept, and shown as it looks with nothing left to change', async ({
  page: tab,
}) => {
  const exchanges = recordExchanges(tab, FIXTURES_ORIGIN);
  const scripts = await open(tab, 'long-answer/long-answer-formatted', 'test');
  await expect(text(tab)).toBeVisible();
  const editors = () => scripts.filter((script) => script.includes('/chunks/writing-'));
  expect(editors()).toHaveLength(1);
  // The field of formulas comes once a student writes.
  const fields = () => scripts.filter((script) => script.includes('/chunks/formula-field-'));
  expect(fields()).toHaveLength(0);
  for (let step = 0; step < 10 && !(await text(tab).evaluate((el) => el.matches(':focus'))); step++)
    await tab.keyboard.press('Tab');
  await expect(text(tab)).toBeFocused();
  await expect(text(tab)).toHaveAccessibleName(/^Show that the sum of any three/);
  await expect.poll(fields).toHaveLength(1);

  await tab.keyboard.type('Take ');
  await tab.keyboard.press('ControlOrMeta+e');
  const field = answer(tab).locator('.formula-input');
  await expect(field).toBeFocused();
  await tab.keyboard.type('n+(n+1)+(n+2)=3n+3');
  await tab.keyboard.press('Escape');
  await expect(text(tab)).toBeFocused();
  await tab.keyboard.type(', then:');
  await tab.keyboard.press('Enter');
  await tab.keyboard.type('* both ');
  await tab.keyboard.press('ControlOrMeta+b');
  await tab.keyboard.type('terms');
  await tab.keyboard.press('ControlOrMeta+b');
  await tab.keyboard.type(' are.');
  await expect(text(tab).locator('ul strong')).toHaveText('terms');
  await expectNoSeriousViolations(tab);

  await reach(tab, LABELS.submit);
  await tab.keyboard.press('Enter');
  await expect(player(tab).locator('.result .teacher')).toHaveText(ui('result.teacher.sent'));
  const kept = 'Take $n+(n+1)+(n+2)=3n+3$, then:\n* both **terms** are.';
  const submit = (await exchanges()).find((e) => e.path.endsWith('/submit'));
  expect(Object.values(submit?.answers ?? {})).toEqual([kept]);
  await expect(text(tab)).toHaveCount(0);
  await expect(answer(tab).locator('.text li strong')).toHaveText('terms');
  await expect(answer(tab).locator('.text math')).toBeVisible();
  await expect(answer(tab).getByRole('button')).toHaveCount(0);
  await expectNoSeriousViolations(tab);
  expect(editors()).toHaveLength(1);
});

test('Given a text answer that takes drawings, When a student with only a keyboard draws between two lines and hands in, Then the board comes with the first drawing, and the answer handed in shows a picture in its place', async ({
  page: tab,
}) => {
  const exchanges = recordExchanges(tab, FIXTURES_ORIGIN);
  const scripts = await open(tab, 'long-answer/long-answer-drawn', 'test');
  await expect(text(tab)).toBeVisible();
  const boards = () => scripts.filter((script) => script.includes('/chunks/sheet-'));
  for (let step = 0; step < 10 && !(await text(tab).evaluate((el) => el.matches(':focus'))); step++)
    await tab.keyboard.press('Tab');
  await tab.keyboard.type('My sketch:');
  // The tools are one stop, and the arrow keys go along them.
  await tab.keyboard.press('Shift+Tab');
  const pen = answer(tab).getByRole('button', { name: 'Drawing', exact: true });
  for (let step = 0; step < 10 && !(await pen.evaluate((el) => el.matches(':focus'))); step++)
    await tab.keyboard.press('ArrowRight');
  expect(boards()).toHaveLength(0);
  await tab.keyboard.press('Enter');
  const sheet = answer(tab).locator('.sheet');
  await expect(sheet).toBeFocused();
  expect(boards()).toHaveLength(1);
  // The first arrow shows the cursor, Space puts a corner where it is.
  for (const key of [
    'r',
    'ArrowRight',
    'Space',
    ...Array<string>(6).fill('ArrowRight'),
    'ArrowDown',
    'ArrowDown',
  ])
    await tab.keyboard.press(key);
  await tab.keyboard.press('Space');
  await expect.poll(() => written(tab)).toMatch(/^My sketch:\n\{"format":"drawing\/1"/);
  await expectNoSeriousViolations(tab);
  // Out of what was drawn, then out of the sheet.
  await tab.keyboard.press('Escape');
  await tab.keyboard.press('Escape');
  await expect(sheet).toHaveCount(0);
  await expect(text(tab)).toBeFocused();
  await tab.keyboard.type('So it is 26 m.');
  await expect(text(tab).getByRole('img')).toHaveAccessibleName('Drawing, 1 item');

  await reach(tab, LABELS.submit);
  await tab.keyboard.press('Enter');
  await expect(player(tab).locator('.result .teacher')).toHaveText(ui('result.teacher.sent'));
  const submit = (await exchanges()).find((e) => e.path.endsWith('/submit'));
  const [first, drawing, last, ...more] = (Object.values(submit?.answers ?? {})[0] ?? '').split('\n');
  expect([first, last, more]).toEqual(['My sketch:', 'So it is 26 m.', []]);
  expect(JSON.parse(drawing ?? '')).toMatchObject({
    format: 'drawing/1',
    items: [{ type: 'rect', size: [120, 40] }],
  });
  await expect(text(tab)).toHaveCount(0);
  const kept = answer(tab).locator('.text').first();
  await expect(kept.locator('p').first()).toHaveText('My sketch:');
  await expect(kept.getByRole('img')).toHaveAccessibleName('Drawing, 1 item');
  await expect(kept.locator('p').last()).toHaveText('So it is 26 m.');
  await expectNoSeriousViolations(tab);
  expect(boards()).toHaveLength(1);
});

test('Given a slow connection, When the editor of a formatted answer comes while a student is writing in the plain field, Then they go on in it where they were, with no letter lost', async ({
  page: tab,
}) => {
  let arrives = () => {};
  const late = new Promise<void>((resolve) => {
    arrives = resolve;
  });
  await tab.route(EDITOR, async (route) => {
    await late;
    return route.continue();
  });
  await open(tab, 'long-answer/long-answer-formatted', 'practice');
  await expect(plain(tab)).toBeVisible();
  await expectNoSeriousViolations(tab);
  await plain(tab).click();
  await tab.keyboard.type('Take n.');
  await tab.keyboard.press('Enter');
  await tab.keyboard.type('Add tree of them.');
  // They have gone back to a letter that is missing.
  for (let i = 0; i < 'ree of them.'.length; i++) await tab.keyboard.press('ArrowLeft');
  arrives();
  await expect(text(tab)).toBeFocused();
  await expect(plain(tab)).toHaveCount(0);
  await tab.keyboard.type('h');
  await expect.poll(() => written(tab)).toBe('Take n.\nAdd three of them.');
  await expect(text(tab).locator('p')).toHaveText(['Take n.', 'Add three of them.']);
});

test('Given a slow connection, When a student opens a formula in the moment they come to the text, Then it stays open until its field is there, which takes what they type', async ({
  page: tab,
}) => {
  let arrives = () => {};
  const late = new Promise<void>((resolve) => {
    arrives = resolve;
  });
  await tab.route('**/chunks/formula-field-*.js', async (route) => {
    await late;
    return route.continue();
  });
  await open(tab, 'long-answer/long-answer-formatted', 'practice');
  await text(tab).evaluate(async (el) => {
    const root = el.getRootNode() as ShadowRoot;
    root.querySelector<HTMLElement>('.tool')?.focus();
    el.focus();
    const command = /Mac/.test(navigator.platform) ? { metaKey: true } : { ctrlKey: true };
    el.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'e', ...command, bubbles: true, cancelable: true, composed: true }),
    );
    // Whatever the page does a moment after the focus moved is over.
    await new Promise((resolve) => setTimeout(resolve, 50));
  });
  await expect(answer(tab).locator('.dock')).toBeVisible();
  arrives();
  await expect(answer(tab).locator('.formula-input')).toBeFocused();
  await tab.keyboard.type('3n');
  await tab.keyboard.press('Escape');
  await expect.poll(() => written(tab)).toBe('$3n$');
});

test('Given a slow connection, When a student opens a formula at the end of a long answer in a low window, Then the formula is in sight over its dock once the field has come', async ({
  page: tab,
}) => {
  let arrives = () => {};
  const late = new Promise<void>((resolve) => {
    arrives = resolve;
  });
  await tab.route('**/chunks/formula-field-*.js', async (route) => {
    await late;
    return route.continue();
  });
  await tab.setViewportSize({ width: 1280, height: 520 });
  await open(tab, 'long-answer/long-answer-formatted', 'practice');
  await text(tab).click();
  for (let line = 0; line < 20; line++) {
    await tab.keyboard.type('Line.');
    await tab.keyboard.press('Enter');
  }
  await tab.keyboard.press('ControlOrMeta+e');
  const dock = answer(tab).locator('.dock');
  await expect(dock).toBeVisible();
  arrives();
  await expect(answer(tab).locator('.formula-input')).toBeFocused();
  // Nothing is typed yet: what the student sees is where the formula will be.
  await expect
    .poll(async () => {
      const [formula, over] = [await text(tab).locator('.open').boundingBox(), await dock.boundingBox()];
      return (over?.y ?? 0) - ((formula?.y ?? 0) + (formula?.height ?? 0));
    })
    .toBeGreaterThanOrEqual(0);
});

test('Given a slow connection, When a student opens a formula and presses something else as its field comes, Then the field leaves the focus where they are, and the formula is done with nothing in it', async ({
  page: tab,
}) => {
  let arrives = () => {};
  const late = new Promise<void>((resolve) => {
    arrives = resolve;
  });
  await tab.route('**/chunks/formula-field-*.js', async (route) => {
    await late;
    return route.continue();
  });
  await open(tab, 'long-answer/long-answer-formatted', 'practice');
  await text(tab).click();
  await tab.keyboard.press('ControlOrMeta+e');
  await expect(answer(tab).locator('.dock')).toBeVisible();
  // Held: a formula is done once a press beside it is over, and until then its dock stands where it was.
  const link = tab.getByRole('link', { name: 'Test', exact: true });
  await link.hover();
  await tab.mouse.down();
  await expect(link).toBeFocused();
  const came = tab.waitForResponse('**/chunks/formula-field-*.js');
  arrives();
  await (await came).finished();
  await expect(answer(tab).locator('.formula-input')).toBeVisible();
  await expect(link).toBeFocused();
  // Let go somewhere else, so that the link is not followed.
  await tab.mouse.move(1, 1);
  await tab.mouse.up();
  await expect(answer(tab).locator('.dock')).toHaveCount(0);
  await expect(text(tab).locator('.formula')).toHaveCount(0);
});

test('Given a slow connection, When the editor comes to a student who has gone on to something else, Then what they wrote is in it and the focus stays with them', async ({
  page: tab,
}) => {
  let arrives = () => {};
  const late = new Promise<void>((resolve) => {
    arrives = resolve;
  });
  await tab.route(EDITOR, async (route) => {
    await late;
    return route.continue();
  });
  await open(tab, 'long-answer/long-answer-formatted', 'practice');
  await plain(tab).fill('Take **n**.');
  const link = tab.getByRole('link', { name: 'Test', exact: true });
  await link.focus();
  arrives();
  await expect(text(tab).locator('strong')).toHaveText('n');
  await expect(link).toBeFocused();
});

test('Given a connection that fails, When the editor of a formatted answer never comes, Then the plain field takes the answer and it is handed in', async ({
  page: tab,
}) => {
  await tab.route(EDITOR, (route) => route.abort());
  const exchanges = recordExchanges(tab, FIXTURES_ORIGIN);
  await open(tab, 'long-answer/long-answer-formatted', 'test');
  await expect(plain(tab)).toBeVisible();
  await expect(plain(tab)).toHaveAccessibleName(/^Show that the sum of any three/);
  await plain(tab).fill('Take $n$.\n* 3n + 3');
  await player(tab).getByRole('button', { name: LABELS.submit }).click();
  await expect(player(tab).locator('.result .teacher')).toHaveText(ui('result.teacher.sent'));
  const submit = (await exchanges()).find((e) => e.path.endsWith('/submit'));
  expect(Object.values(submit?.answers ?? {})).toEqual(['Take $n$.\n* 3n + 3']);
  // What only shows an answer came: the answer looks as it would have in the editor.
  await expect(answer(tab).locator('.text li')).toHaveText('3n + 3');
  await expect(answer(tab).locator('.text math')).toBeVisible();
});

test('Given an answer handed in, When the student comes back to it, Then it stands there as it did, and no editor is loaded for it', async ({
  page: tab,
}) => {
  await tab.route(`${STATIC_ORIGIN}/handed-in.html`, (route) =>
    route.fulfill({
      status: 200,
      headers: { 'content-type': 'text/html; charset=utf-8' },
      body: `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Handed in</title>
        <script type="module" src="/packages/astrolabe/dist/cdn/astrolabe.js"></script>
        <script type="module">
          const player = document.querySelector('astl-player');
          await customElements.whenDefined('astl-player');
          player.policy = { ...player.policy, mode: 'test' };
        </script></head>
        <body><main><h1>Handed in</h1><astl-player locale="en" persist><astl-doc lang="en">
          <astl-long-answer id="why" tools="format"><astl-prompt>Why is it so?</astl-prompt></astl-long-answer>
        </astl-doc></astl-player></main></body></html>`,
    }),
  );
  await tab.goto(`${STATIC_ORIGIN}/handed-in.html`);
  await waitReady(tab);
  await text(tab).click();
  await tab.keyboard.type('* one');
  await player(tab).getByRole('button', { name: LABELS.submit }).click();
  await expect(answer(tab).locator('.written li')).toHaveText('one');

  const scripts: string[] = [];
  tab.on('request', (request) => scripts.push(new URL(request.url()).pathname));
  await tab.reload();
  await expect(answer(tab).locator('.written li')).toHaveText('one');
  expect(scripts.some((script) => script.includes('/chunks/written-'))).toBe(true);
  expect(scripts.some((script) => script.includes('/chunks/writing-'))).toBe(false);
});
