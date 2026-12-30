/**
 * The docs site (apps/docs, built by `pnpm e2e`): live examples grade in the page and take the site's colours (but
 * not on the pages that show the looks), the generated reference covers
 * every manifest (component pages, the overview, the element tables of the content format), README.md and llms.txt
 * match the manifests, the playground works in English and Polish, llms.txt carries the format and the protocol,
 * search finds issue codes, no table on any page is wider than its content column at 1280 px, and at 390 px tables
 * stack their rows and no page scrolls sideways. Diagrams are named images in the theme's colours, and scroll in their
 * own frame on a phone, which fades the drawing out on each side with more to see.
 */
import { spawnSync } from 'node:child_process';
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { expect, type Locator, type Page, test } from '@playwright/test';
import { builtInManifests } from '../packages/components/dist/manifests.js';
import {
  allAttributes,
  BLOCK_TAGS,
  CAPTION_TAG,
  type ComponentManifest,
  type EditorDescriptor,
  EngineIssue,
  FIGURE_TAG,
  INLINE_TAGS,
} from '../packages/core/dist/index.js';
import { checkStyleTemplate, tokens } from '../packages/tokens/dist/index.js';
import { selectChevron } from '../packages/tokens/src/testing/select.js';
import { DOCS_ORIGIN } from './support/env.js';
import { scoreText, ui } from './support/exercise.js';
import { repoRoot } from './support/fixtures.mjs';
import { checkEach, expectNoSeriousViolations, LABELS, labels } from './support/player.js';
import { decodePng, distance } from './support/png.js';

const docs = (path: string) => DOCS_ORIGIN + path;
const catalog = (path: string): Record<string, string> =>
  JSON.parse(readFileSync(join(repoRoot, path), 'utf8')) as Record<string, string>;

/** Every component folder, as the docs generator finds them. */
const componentsSrc = join(repoRoot, 'packages/components/src');
const types = readdirSync(componentsSrc)
  .filter((type) => existsSync(join(componentsSrc, type, 'manifest.ts')))
  .sort();

async function manifestOf(type: string): Promise<ComponentManifest> {
  const module = (await import(`../packages/components/dist/${type}/manifest.js`)) as Record<string, unknown>;
  const manifest = Object.values(module).find(
    (value): value is ComponentManifest => typeof (value as ComponentManifest | null)?.tag === 'string',
  );
  if (manifest === undefined) throw new Error(`${type}: no manifest export`);
  return manifest;
}

/** The type's editor descriptor, or null for a type without one. */
async function editorOf(type: string): Promise<EditorDescriptor | null> {
  if (!existsSync(join(componentsSrc, type, 'editor.ts'))) return null;
  const module = (await import(`../packages/components/dist/${type}/editor.js`)) as Record<string, unknown>;
  const editor = Object.values(module).find(
    (value): value is EditorDescriptor => typeof (value as EditorDescriptor | null)?.template === 'string',
  );
  if (editor === undefined) throw new Error(`${type}: no editor descriptor export`);
  return editor;
}

const whitespace = (text: string) => text.replace(/\s+/g, ' ').trim();

/** Every page of the site, from its sitemap (docs-a11y.spec.ts reads it the same way and checks it is complete). */
const pages = [
  ...readFileSync(join(repoRoot, 'apps/docs/dist/sitemap-0.xml'), 'utf8').matchAll(/<loc>([^<]+)<\/loc>/g),
].map((match) => new URL(match[1] ?? '/').pathname);

test('Given the landing page, When a visitor solves the live exercise and presses "Check", Then it grades in the page and nothing loads from another origin', async ({
  page,
}) => {
  const origins = new Set<string>();
  page.on('request', (request) => origins.add(new URL(request.url()).origin));
  await page.goto(docs('/'));
  const live = page.locator('astl-player[data-docs-live]');
  await live.locator('astl-gap input').fill('grey');
  await live.getByRole('radio', { name: 'Eight' }).check();
  await checkEach(live);
  await expect(live.locator('.result .score')).toHaveText(scoreText({ score: 2, max: 2 }));
  await expect(live.locator('.live')).toContainText(
    ui('result.announce', { score: scoreText({ score: 2, max: 2 }) }),
  );
  expect([...origins]).toEqual([DOCS_ORIGIN]);
});

test('Given the landing page, Then its grid links every built-in component to its page, and every link answers 200', async ({
  page,
}) => {
  await page.goto(docs('/'));
  const links = await page
    .locator('.docs-components a.docs-card')
    .evaluateAll((cards) => cards.map((card) => card.getAttribute('href') ?? ''));
  expect(links.toSorted()).toEqual(builtInManifests.map((m) => `/reference/components/${m.tag}/`).toSorted());
  for (const link of links) expect((await page.request.get(docs(link))).status(), link).toBe(200);
});

test('Given the landing page on a phone (390 px), Then no element is wider than the screen or sticks out of it', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(docs('/'));
  const outside = await page.evaluate(() => {
    const width = document.documentElement.clientWidth;
    const scrolls = (el: Element) => getComputedStyle(el).overflowX !== 'visible';
    const found: string[] = [];
    for (const el of document.body.querySelectorAll('*')) {
      const box = el.getBoundingClientRect();
      if (box.width === 0 || box.height === 0) continue;
      // Inside a box that scrolls or clips sideways (a code block), what lies beyond the edge is not on the page.
      let inScroller = false;
      for (let up = el.parentElement; up !== null && up !== document.body; up = up.parentElement) {
        if (scrolls(up)) inScroller = true;
      }
      const sticksOut = box.left < -1 || box.right > width + 1;
      if (box.width > width + 1 || (sticksOut && !inScroller))
        found.push(`${el.tagName.toLowerCase()}.${[...el.classList].join('.')}: ${box.left} to ${box.right}`);
    }
    return found;
  });
  expect(outside).toEqual([]);
});

/** The player's colour tokens as the page sets them (the site's, or the library's on the element's shadow root). */
async function colorsOf(player: Locator): Promise<Record<string, string>> {
  return player.evaluate(
    (element, names) =>
      Object.fromEntries(
        names.map((name) => [name, getComputedStyle(element).getPropertyValue(`--astl-${name}`).trim()]),
      ),
    Object.keys(tokens.themes.light),
  );
}

test('Given the live example of the landing page in the light and the dark theme, Then it takes the site colours, and they keep every contrast pair and pick distance a look must keep', async ({
  page,
}) => {
  const colors: Record<'light' | 'dark', Record<string, string>> = { light: {}, dark: {} };
  for (const theme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme: theme });
    await page.goto(docs('/'));
    const player = page.locator('astl-player[data-docs-live]');
    await expect(player).toHaveAttribute('data-theme', theme);
    colors[theme] = await colorsOf(player);
    const canvas = await page.evaluate(() =>
      getComputedStyle(document.documentElement).getPropertyValue('--docs-canvas').trim(),
    );
    expect(colors[theme].canvas).toBe(canvas);
    expect(colors[theme].canvas).not.toBe(tokens.themes[theme].canvas);
  }
  const site = { name: 'docs', version: 1, scopes: ['document'] as const, messages: 'docs', ...colors };
  expect(checkStyleTemplate(site)).toEqual([]);
});

test('Given the looks guide and the built-in style templates page, Then their live examples keep the library colours in both themes', async ({
  page,
}) => {
  for (const theme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme: theme });
    for (const path of ['/guides/looks/', '/reference/style-templates/']) {
      await page.goto(docs(path));
      const players = await page.locator('astl-player[data-docs-live]').all();
      expect(players.length, path).toBeGreaterThan(0);
      for (const player of players) {
        await expect(player).toHaveAttribute('data-theme', theme);
        expect((await colorsOf(player)).canvas, `${path} ${theme}`).toBe(tokens.themes[theme].canvas);
      }
    }
  }
});

test('Given the quick start, Then its snippet is the static-html example, and its live copy grades 3 of 5 for the first page', async ({
  page,
}) => {
  const example = readFileSync(join(repoRoot, 'examples/static-html/index.html'), 'utf8');
  const exercise = /<astl-doc[\s\S]*?<\/astl-doc>/.exec(example)?.[0] ?? '';
  await page.goto(docs('/start/quick-start/'));
  const snippet = page.locator('.expressive-code pre', { hasText: '<astl-doc' }).first();
  expect(whitespace(await snippet.innerText())).toContain(whitespace(exercise));

  const live = page.locator('astl-player[data-docs-live]');
  const gaps = live.locator('astl-gap input');
  await gaps.nth(0).fill('Gray');
  await gaps.nth(1).fill('fish');
  await live.getByRole('checkbox', { name: 'Otter' }).check();
  await live.getByRole('checkbox', { name: 'Mole' }).check();
  await checkEach(live);
  await expect(live.locator('.result .score')).toHaveText(scoreText({ score: 3, max: 5 }));
});

test('Given the reference sheets example, When a visitor opens a sheet and enlarges it, Then its formulas and its table show, and the exercise beside it stays on its page', async ({
  page,
}) => {
  await page.goto(docs('/examples/reference-sheets/'));
  const live = page.locator('astl-player[data-docs-live]');
  await live.getByRole('button', { name: 'Reference', exact: true }).click();
  await live.getByRole('button', { name: 'Quadratic function' }).click();
  const drawer = live.locator('.contents-drawer');
  await expect(drawer.locator('astl-reference:not([hidden]) math').first()).toBeVisible();
  await drawer.getByRole('button', { name: 'Enlarge' }).click();
  await expect(
    live.locator('.reference-dialog').getByRole('table', { name: 'How many roots' }),
  ).toBeVisible();
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  await expect(live.getByRole('heading', { name: 'Expand the brackets' })).toBeVisible();
});

test('Given the figures example, When a visitor reads the figures and answers, Then each is drawn and named by what it shows, an option too, and all of it grades', async ({
  page,
}) => {
  await page.goto(docs('/examples/figures/'));
  const live = page.locator('astl-player[data-docs-live]');
  const triangle = live.getByRole('img', { name: 'Triangle ABC. Angle A: 45°, angle B: 61°, angle C: ?' });
  await expect(triangle.locator('svg text')).toHaveText(['45°', '61°', '?', 'A', 'B', 'C']);
  const answers = live.locator('astl-gap input');
  await answers.nth(0).fill('74');
  await live.getByRole('radio', { name: 'Cylinder' }).check();
  await live.getByRole('button', { name: LABELS.next }).click();
  await expect(
    live.getByRole('img', { name: /^Coordinate axes, x from −5 to 5, y from −3 to 5\./ }),
  ).toBeVisible();
  // A letter stands for the button of an option of a grid, so a student presses the graph itself.
  await live.getByRole('img', { name: /through \(0, −1\), \(1, 1\)$/ }).click();
  await expect(live.getByRole('radio', { name: /through \(0, −1\), \(1, 1\)$/ })).toBeChecked();
  for (const [n, value] of ['4', '1', '3'].entries()) await answers.nth(1 + n).fill(value);
  await live.getByRole('button', { name: 'Back', exact: true }).click();
  await checkEach(live);
  await expect(live.locator('.result .score')).toHaveText(scoreText({ score: 6, max: 6 }));
});

test('Given the music example, When a visitor reads the music and answers, Then the song, the rhythm and the notes in the text are drawn and named by what they show, and all of it grades', async ({
  page,
}) => {
  await page.goto(docs('/examples/music/'));
  const live = page.locator('astl-player[data-docs-live]');
  const song = live.getByRole('img', { name: /^Music, treble clef, G major, 3\/4 time, tempo: Calmly/ });
  await expect(song.locator('svg text', { hasText: 'Calmly' })).toBeVisible();
  await expect(song.locator('svg text', { hasText: 'fish' })).toBeVisible();
  await expect(
    live.getByRole('img', { name: /^Rhythm, 4\/4 time\. Bar 1: 2 quarter notes/ }).locator('svg'),
  ).toBeVisible();
  const answers = live.locator('astl-gap input');
  for (const [n, value] of ['3', '2', 'G', 'C'].entries()) await answers.nth(n).fill(value);
  await checkEach(live);
  await expect(live.locator('.result .score')).toHaveText(scoreText({ score: 4, max: 4 }));
});

test('Given the scratchpads example, When a visitor sketches on the one for all of it, answers and reloads the page, Then the sketch and the answer are still there, and the last task has a scratchpad of its own', async ({
  page,
}) => {
  await page.goto(docs('/examples/scratchpad/'));
  const live = page.locator('astl-player[data-docs-live]');
  const open = live.getByRole('button', { name: 'Scratchpad', exact: true });
  const board = live.getByRole('dialog', { name: 'Scratchpad', exact: true });
  const sketch = board.locator('svg.drawing rect');
  await open.click();
  await expect(board.locator('.sheet')).toBeFocused();
  await page.keyboard.press('r');
  const sheet = await board.locator('.sheet').boundingBox();
  if (sheet === null) throw new Error('not laid out');
  await page.mouse.move(sheet.x + 100, sheet.y + 100);
  await page.mouse.down();
  await page.mouse.move(sheet.x + 101, sheet.y + 101);
  await page.mouse.move(sheet.x + 340, sheet.y + 200, { steps: 4 });
  await page.mouse.up();
  await expect(sketch).toHaveCount(1);
  await board.getByRole('button', { name: 'Done' }).click();
  await expect(open).toBeFocused();
  const path = live.locator('astl-gap input').first();
  await path.fill('26');
  // The player saves a moment after the last change.
  await expect
    .poll(() => page.evaluate(() => Object.values(localStorage).some((kept) => /"26"/.test(kept))))
    .toBe(true);

  await page.reload();
  await expect(path).toHaveValue('26');
  await open.click();
  await expect(sketch).toHaveCount(1);
  await board.getByRole('button', { name: 'Done' }).click();

  await live.getByRole('button', { name: LABELS.next, exact: true }).click();
  await live.getByRole('button', { name: 'Scratchpad for task 3' }).click();
  await expect(live.getByRole('dialog', { name: 'Scratchpad for task 3' }).locator('.sheet')).toBeFocused();
  await expect(live.locator('astl-scratchpad')).toContainText('It leaves at 9:40 and goes 210 km at 84 km/h');
  await expect(sketch).toHaveCount(0);
});

test('Given the open answers example, When a visitor works a task out step by step and reloads the page, Then every step is there again', async ({
  page,
}) => {
  await page.goto(docs('/examples/open-answers/'));
  const live = page.locator('astl-player[data-docs-live]');
  await live.getByRole('button', { name: LABELS.next }).click();
  const answer = live.locator('astl-long-answer:visible');
  await answer.getByRole('textbox').click();
  await answer.getByRole('button', { name: 'Formulas and calculations' }).click();
  await expect(answer.getByRole('textbox', { name: 'Formula in the answer' })).toBeFocused();
  for (const step of ['25*10*1.6=400', '400/20=20']) {
    await page.keyboard.type(step);
    await page.keyboard.press('Enter');
  }
  await page.keyboard.press('Enter');
  await page.keyboard.type('It takes 20 hours.');
  const lines = answer.locator('.text p');
  await expect(lines).toHaveCount(3);
  // The player saves a moment after the last change.
  await expect
    .poll(() => page.evaluate(() => Object.values(localStorage).some((kept) => /20 hours\./.test(kept))))
    .toBe(true);

  await page.reload();
  await expect(lines).toHaveCount(3);
  await expect(lines.nth(1).locator('math')).toHaveText(/^400\s*20\s*=\s*20$/);
  await expect(lines.last()).toHaveText('It takes 20 hours.');
});

test('Given the guide to files from students, When a visitor attaches a photo and comes back, Then it is there from their own browser, nothing was sent, and it is forgotten after 30 days', async ({
  page,
}) => {
  const sent: string[] = [];
  page.on('request', (request) => {
    if (request.method() !== 'GET') sent.push(request.url());
  });
  const live = page.locator('astl-player[data-docs-live]');
  const question = live.locator('astl-upload').filter({ has: page.locator('.zone') });
  const attach = async (name: string) => {
    const buffer = await page.screenshot({ clip: { x: 0, y: 0, width: 400, height: 300 } });
    await question
      .locator('input[type="file"]')
      .first()
      .setInputFiles({ name, mimeType: 'image/png', buffer });
    await expect(question).toContainText(name);
    await expect(question).toContainText('The picture is attached.');
  };
  /** The files the example's store has in the browser. */
  const kept = () =>
    page.evaluate(
      () =>
        new Promise<string[]>((resolve) => {
          const opening = indexedDB.open('student-files');
          opening.onsuccess = () => {
            const asked = opening.result.transaction('files').objectStore('files').getAll();
            asked.onsuccess = () => resolve(asked.result.map(({ file }: { file: File }) => file.name).sort());
          };
        }),
    );
  await page.goto(docs('/guides/files/'));
  await attach('chain.png');
  await expect(question.locator('canvas')).toBeVisible();
  // The player saves a moment after the last change.
  await expect
    .poll(() => page.evaluate(() => Object.values(localStorage).some((work) => /chain\.png/.test(work))))
    .toBe(true);

  await page.reload();
  await expect(question).toContainText('chain.png');
  await expect(question.locator('canvas')).toBeVisible();
  expect(await kept()).toEqual(['chain.png']);

  // Taken out, it is gone at once; one nobody asks for goes with the first file after 30 days.
  await question.getByRole('button', { name: 'Remove' }).click();
  await expect.poll(kept).toEqual([]);
  await attach('page.png');
  await page.goto(docs('/'));
  await page.evaluate(() => localStorage.clear());
  await page.goto(docs('/guides/files/'));
  await attach('today.png');
  expect(await kept()).toEqual(['page.png', 'today.png']);
  await page.clock.setSystemTime(Date.now() + 31 * 24 * 60 * 60 * 1000);
  await attach('later.png');
  expect(await kept()).toEqual(['later.png']);
  expect(sent).toEqual([]);
});

test('Given the page of <astl-upload>, When a visitor attaches a photo, Then it shows, and the page forgets it', async ({
  page,
}) => {
  await page.goto(docs('/reference/components/astl-upload/'));
  const question = page
    .locator('astl-player[data-docs-live] astl-upload')
    .filter({ has: page.locator('.zone') });
  const buffer = await page.screenshot({ clip: { x: 0, y: 0, width: 400, height: 300 } });
  const file = { name: 'model.png', mimeType: 'image/png', buffer };
  await question.locator('input[type="file"]').first().setInputFiles(file);
  await expect(question).toContainText('The picture is attached.');
  await expect(question.locator('canvas')).toBeVisible();
  await page.reload();
  await expect(question).toContainText('Choose a file');
  await expect(question).not.toContainText('model.png');
});

test('Given the guide to files from students, When a visitor records and comes back, Then the recording is there from their own browser, and nothing was sent', async ({
  page,
}) => {
  const sent: string[] = [];
  page.on('request', (request) => {
    if (request.method() !== 'GET') sent.push(request.url());
  });
  await page.goto(docs('/guides/files/#recordings'));
  const question = page
    .locator('astl-player[data-docs-live] astl-recording')
    .filter({ has: page.locator('.zone') });
  await question.getByRole('button', { name: 'Record' }).click();
  await expect(question).toContainText('0:01 of 0:30');
  await question.getByRole('button', { name: 'Stop' }).click();
  await question.getByRole('button', { name: 'Keep the recording' }).click();
  await expect(question).toContainText('The recording is attached.');
  // The player saves a moment after the last change.
  await expect
    .poll(() => page.evaluate(() => Object.values(localStorage).some((work) => /recording\./.test(work))))
    .toBe(true);
  await page.reload();
  await question.getByRole('button', { name: 'Play the recording' }).click();
  await expect(question.getByRole('button', { name: 'Pause the recording' })).toBeVisible();
  expect(sent).toEqual([]);
});

test('Given the custom component guide, Then its <acme-yes-no> example plays and grades next to the built-ins', async ({
  page,
}) => {
  await page.goto(docs('/guides/custom-component/'));
  const live = page.locator('astl-player[data-docs-live]');
  await live.getByRole('radio', { name: 'Yes' }).first().check();
  await live.getByRole('radio', { name: 'Yes' }).nth(1).check();
  await checkEach(live);
  await expect(live.locator('.result .score')).toHaveText(scoreText({ score: 1, max: 2 }));
});

for (const type of types) {
  test(`Given the generated page of ${type}, Then it lists every attribute, child, variant, scoring mode, slot kind, issue code and starter with its English and Polish text, key and part, and plays a fixture`, async ({
    page,
  }) => {
    const manifest = await manifestOf(type);
    const editor = await editorOf(type);
    // The authoring strings, and the insert menus' lines (a catalog of their own).
    const messagesIn = (locale: string) => ({
      ...catalog(`packages/components/src/${type}/messages/${locale}.json`),
      ...catalog(`packages/components/src/${type}/messages/menu/${locale}.json`),
    });
    const en = messagesIn('en');
    const pl = messagesIn('pl');
    /** A message in English and in Polish. */
    const both = (key: string | undefined) =>
      key === undefined
        ? []
        : [en[key] ?? `${key}: no English message`, pl[key] ?? `${key}: no Polish message`];
    await page.goto(docs(`/reference/components/${manifest.tag}/`));
    await expect(page.locator('h1')).toHaveText(`<${manifest.tag}>`);
    const text = await page.locator('main').innerText();
    const expected = [
      ...allAttributes(manifest).map((a) => a.name),
      ...manifest.children.map((c) => `<${c.tag}>`),
      ...(manifest.variants?.values ?? []),
      ...Object.keys(manifest.scoring?.modes ?? {}),
      ...manifest.slotKinds,
      ...manifest.a11y.keys,
      ...manifest.cssParts,
      ...manifest.issues.flatMap((code) => [code, ...both(code)]),
      // Starters: the type's insert menu entry and its named starters, with names and descriptions.
      ...both(editor?.label),
      ...both(editor?.description),
      ...(editor?.templates ?? []).flatMap((t) => [t.id, ...both(t.label), ...both(t.description)]),
    ];
    expect(expected.filter((item) => !text.includes(item))).toEqual([]);
    // A type that wraps rich content says what it holds and where its children sit.
    if (manifest.content === 'flow') {
      // The text from the heading to the next one.
      const rich = await page.locator('h2#rich-content').evaluate((heading) => {
        let text = '';
        let node = heading.closest('.sl-heading-wrapper') ?? heading;
        for (
          node = node.nextElementSibling as Element;
          node !== null;
          node = node.nextElementSibling as Element
        ) {
          if (node.matches('h2, .level-h2')) break;
          text += node.textContent;
        }
        return text;
      });
      for (const item of [
        EngineIssue.PAGE_NESTED,
        EngineIssue.COMPONENT_NESTED,
        ...manifest.children.map((c) => `<${c.tag}>`),
      ])
        expect(rich).toContain(item);
    } else await expect(page.locator('h2#rich-content')).toHaveCount(0);
    // The live example from a fixture is on the page and plays.
    await expect(page.locator('astl-player[data-docs-live]')).toHaveJSProperty('state', 'ready');
  });
}

test('Given the components overview, Then one table lists every component with its description, grading and variants, linked to its page', async ({
  page,
}) => {
  await page.goto(docs('/reference/components/'));
  const table = page.locator('main table');
  await expect(table).toHaveCount(1);
  await expect(table.locator('tbody tr')).toHaveCount(types.length);
  for (const type of types) {
    const manifest = await manifestOf(type);
    const editor = await editorOf(type);
    const row = table.locator('tbody tr', {
      has: page.locator(`a[href="/reference/components/${manifest.tag}/"]`),
    });
    await expect(row).toContainText(manifest.graded ? 'yes' : 'no');
    for (const variant of manifest.variants?.values ?? []) await expect(row).toContainText(variant);
    if (editor !== null)
      await expect(row).toContainText(
        catalog(`packages/components/src/${type}/messages/menu/en.json`)[editor.description] ??
          editor.description,
      );
  }
});

test('Given the content format page, Then it lists every rich text element and every component and child element of the manifests, each component linked to its page', async ({
  page,
}) => {
  await page.goto(docs('/reference/content-format/'));
  const text = await page.locator('main').innerText();
  const elements = [...BLOCK_TAGS, ...INLINE_TAGS, FIGURE_TAG, CAPTION_TAG];
  for (const type of types) {
    const manifest = await manifestOf(type);
    await expect(page.locator(`main a[href="/reference/components/${manifest.tag}/"]`).first()).toBeVisible();
    elements.push(`<${manifest.tag}>`, ...manifest.children.map((c) => `<${c.tag}>`));
  }
  expect(elements.filter((item) => !text.includes(item))).toEqual([]);
  // The rules the brief names: pictures, figures, rich blocks and where everything may sit.
  for (const heading of ['Pictures', 'Elements', 'Slot kinds'])
    await expect(page.getByRole('heading', { name: heading, exact: true })).toBeVisible();
  for (const rule of ['--astl-picture-display', "content: 'flow'", 'PLACEMENT_INVALID', 'FIGURE_INVALID'])
    expect(text).toContain(rule);
});

/** Runs the summaries script (README.md and llms.txt from the manifests) and returns its exit code and output. */
function summaries(...args: string[]) {
  const run = spawnSync(process.execPath, [join(repoRoot, 'apps/docs/scripts/summaries.mjs'), ...args], {
    encoding: 'utf8',
  });
  return { status: run.status, output: `${run.stdout}${run.stderr}` };
}

test('Given README.md and llms.txt, Then they match the manifests; When the README table or llms.txt goes stale, Then the check fails and the fix rewrites only the generated section', async () => {
  expect(summaries('--check')).toEqual({ status: 0, output: '' });
  const llms = readFileSync(join(repoRoot, 'llms.txt'), 'utf8');
  for (const type of types) expect(llms).toContain(`<${(await manifestOf(type)).tag}>`);

  const root = mkdtempSync(join(tmpdir(), 'astl-summaries-'));
  try {
    const readme = readFileSync(join(repoRoot, 'README.md'), 'utf8');
    const start = readme.indexOf('<!-- components:start');
    const end = readme.indexOf('<!-- components:end -->');
    expect(start).toBeGreaterThan(0);
    // A component without its row, and no llms.txt at all.
    const stale = readme.replace(/\n\| `astl-gap`[^\n]*/, '');
    expect(stale).not.toBe(readme);
    writeFileSync(join(root, 'README.md'), stale);
    const check = summaries('--check', '--root', root);
    expect(check.status).toBe(1);
    expect(check.output).toContain('README.md and llms.txt');
    expect(check.output).toContain('pnpm fix');

    expect(summaries('--root', root).status).toBe(0);
    const fixed = readFileSync(join(root, 'README.md'), 'utf8');
    expect(fixed).toBe(readme);
    expect(fixed.slice(0, start)).toBe(stale.slice(0, start));
    expect(fixed.slice(fixed.indexOf('<!-- components:end -->'))).toBe(readme.slice(end));
    expect(readFileSync(join(root, 'llms.txt'), 'utf8')).toBe(llms);

    // Without its markers the README cannot be updated: the script says so.
    copyFileSync(join(repoRoot, 'llms.txt'), join(root, 'llms.txt'));
    writeFileSync(join(root, 'README.md'), readme.replace('<!-- components:end -->', ''));
    const unmarked = summaries('--check', '--root', root);
    expect(unmarked.status).toBe(1);
    expect(unmarked.output).toContain('components:end');
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

/** Runs the CDN pins script (the minor in the CDN addresses of the READMEs and the docs) and returns its result. */
function cdnPins(...args: string[]) {
  const run = spawnSync(process.execPath, [join(repoRoot, 'apps/docs/scripts/cdn-pins.mjs'), ...args], {
    encoding: 'utf8',
  });
  return { status: run.status, output: `${run.stdout}${run.stderr}` };
}

test("Given the CDN addresses in the READMEs and the docs, Then they name the umbrella's minor; When one names another, Then the check fails and the fix writes the minor into the address alone", () => {
  expect(cdnPins('--check')).toEqual({ status: 0, output: '' });
  const { version } = JSON.parse(readFileSync(join(repoRoot, 'packages/astrolabe/package.json'), 'utf8'));
  const minor = String(version).split('.').slice(0, 2).join('.');
  for (const readme of ['README.md', 'packages/astrolabe/README.md'])
    expect(readFileSync(join(repoRoot, readme), 'utf8')).toContain(
      `https://cdn.jsdelivr.net/npm/@astl/astrolabe@${minor}/dist/cdn/`,
    );

  const root = mkdtempSync(join(tmpdir(), 'astl-cdn-pins-'));
  try {
    mkdirSync(join(root, 'packages/astrolabe'), { recursive: true });
    writeFileSync(join(root, 'packages/astrolabe/package.json'), JSON.stringify({ version: '1.7.2' }));
    const old =
      '<script src="https://cdn.jsdelivr.net/npm/@astl/astrolabe@0.5/dist/cdn/astrolabe.js"></script>\n';
    const page = 'apps/docs/src/content/docs/start/quick-start.mdx';
    mkdirSync(join(root, dirname(page)), { recursive: true });
    writeFileSync(join(root, page), `Before.\n${old}Words naming @astl/astrolabe@0.5 stay.\n`);
    // A generated page is neither checked nor written: the docs build writes it from the sources.
    const generated = 'apps/docs/src/content/docs/reference/generated/page.md';
    mkdirSync(join(root, dirname(generated)), { recursive: true });
    writeFileSync(join(root, generated), old);

    const check = cdnPins('--check', '--root', root);
    expect(check.status).toBe(1);
    expect(check.output).toContain(page);
    expect(check.output).toContain('another version than 1.7');
    expect(check.output).not.toContain(generated);

    expect(cdnPins('--root', root).status).toBe(0);
    expect(readFileSync(join(root, page), 'utf8')).toBe(
      `Before.\n${old.replace('@0.5/', '@1.7/')}Words naming @astl/astrolabe@0.5 stay.\n`,
    );
    expect(readFileSync(join(root, generated), 'utf8')).toBe(old);
    expect(cdnPins('--check', '--root', root)).toEqual({ status: 0, output: '' });
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('Given the issue codes page, Then every engine and component issue code is there with a severity and both messages', async ({
  page,
}) => {
  await page.goto(docs('/reference/issue-codes/'));
  const text = await page.locator('main').innerText();
  const en = catalog('packages/engine/src/messages/en.json');
  const pl = catalog('packages/engine/src/messages/pl.json');
  const expected = Object.values(EngineIssue).flatMap((code) => [code, en[code] ?? code, pl[code] ?? code]);
  for (const type of types) expected.push(...(await manifestOf(type)).issues);
  expect(expected.filter((item) => !text.includes(item))).toEqual([]);
  await expect(page.locator('main tr', { hasText: 'NO_COMPONENTS' })).toContainText('warning');
  await expect(page.locator('main tr', { hasText: 'SOURCE_TOO_DEEP' })).toContainText('error');
});

test('Given the playground, When an author loads a choice without a correct option, Then the issue shows in English and in Polish; fixed, it compiles, plays, grades and shares', async ({
  page,
  context,
}) => {
  await page.goto(docs('/playground/'));
  const playground = page.locator('[data-docs-playground]');
  const issues = playground.locator('astl-issues');
  await playground.getByRole('button', { name: 'With an error' }).click();
  await expect(issues).toContainText('Question 1 has no correct answer.');
  await playground.getByLabel('UI language').selectOption('pl');
  await expect(issues).toContainText('Pytanie 1 nie ma poprawnej odpowiedzi.');
  await playground.getByRole('tab', { name: 'View' }).click();
  await expect(playground.locator('#docs-pg-panel-view')).toContainText('The source has errors');

  const source = playground.getByLabel('Source (HTML)');
  const fixed = (await source.inputValue()).replace('<astl-option id="b">', '<astl-option id="b" correct>');
  await source.fill(fixed);
  await expect(issues).not.toContainText('Pytanie 1');

  const view = playground.locator('[data-pg-out="view"]');
  await expect(view).toContainText('<astl-doc format="1" lang="en" dir="ltr">');
  await expect(view).not.toContainText('correct');
  await playground.getByRole('tab', { name: 'Key' }).click();
  await expect(playground.locator('[data-pg-out="key"]')).toContainText('"format": 1');
  await playground.getByRole('tab', { name: 'Metadata' }).click();
  await expect(playground.locator('[data-pg-out="metadata"]')).toContainText('"maxScore": 1');

  await playground.getByRole('tab', { name: 'Play' }).click();
  const player = playground.locator('astl-player');
  await player.getByRole('radio', { name: 'Mercury' }).check();
  await checkEach(player, labels('pl').check, labels('pl').next);
  await expect(player.locator('.result .score')).toHaveText(scoreText({ score: 1, max: 1 }, 'pl'));

  await playground.getByRole('button', { name: 'Copy a link' }).click();
  await expect(page).toHaveURL(/#source=[A-Za-z0-9_-]+$/);
  const shared = await context.newPage();
  await shared.goto(page.url());
  await expect(shared.getByLabel('Source (HTML)')).toHaveValue(fixed);
});

test('Given the playground, When an author writes a formula in LaTeX, Then it compiles to MathML and plays', async ({
  page,
}) => {
  await page.goto(docs('/playground/'));
  const playground = page.locator('[data-docs-playground]');
  await playground
    .getByLabel('Source (HTML)')
    .fill('<astl-doc lang="en"><p>A half: <astl-latex>\\frac{1}{2}</astl-latex></p></astl-doc>');
  await playground.getByRole('tab', { name: 'View' }).click();
  await expect(playground.locator('[data-pg-out="view"]')).toContainText('<mfrac>');
  await playground.getByRole('tab', { name: 'Play' }).click();
  await expect(playground.locator('astl-player math')).toBeVisible();
});

test('Given the playground, Then its "UI language" and "Theme" selects draw their own chevron, inset from the inline end with room before it', async ({
  page,
}) => {
  await page.goto(docs('/playground/'));
  for (const name of ['UI language', 'Theme']) {
    const chevron = await page.locator('[data-docs-playground]').getByLabel(name).evaluate(selectChevron);
    expect(chevron?.end, name).toBeGreaterThanOrEqual(12);
    expect(chevron?.room, name).toBeGreaterThanOrEqual(4);
    expect(chevron?.centred, name).toBe(true);
  }
});

test('Given an agent, When it fetches /llms.txt and /llms-full.txt, Then it gets the content format, the protocol and the contracts as text', async ({
  request,
}) => {
  const index = await request.get(docs('/llms.txt'));
  expect(index.ok()).toBe(true);
  const summary = await index.text();
  for (const text of [
    '# Astrolabe',
    'Content format 1',
    'POST {endpoint}/check',
    '@astl/core',
    'llms-full.txt',
  ])
    expect(summary).toContain(text);
  const full = await (await request.get(docs('/llms-full.txt'))).text();
  for (const text of [
    'Content format 1',
    '<astl-gap',
    'Grading protocol 1',
    'POST {endpoint}/submit',
    'application/problem+json',
    'ComponentManifest',
    'PlayerElementApi',
  ])
    expect(full).toContain(text);
  // The set of every component page, linked from /llms.txt.
  expect(summary).toContain('/_llms-txt/components.txt');
  const components = await (await request.get(docs('/_llms-txt/components.txt'))).text();
  for (const type of types) expect(components).toContain(`<${(await manifestOf(type)).tag}>`);
});

test('Given the search, When a reader looks for SOURCE_TOO_DEEP, Then the issue codes page is among the results', async ({
  page,
  request,
}) => {
  expect((await request.get(docs('/pagefind/pagefind.js'))).ok()).toBe(true);
  await page.goto(docs('/'));
  await page.getByRole('button', { name: 'Search' }).click();
  await page.locator('.pagefind-ui__search-input').fill('SOURCE_TOO_DEEP');
  await expect(page.locator('.pagefind-ui__result-title', { hasText: 'Issue codes' })).toBeVisible();
});

/**
 * Tables wider than their content column: they scroll sideways in their own box (Starlight makes them so). A table in a
 * live example's player (a chart's, in its shadow root, which the locator reaches) is the player's, in its own box.
 */
function wideTables(page: Page): Promise<string[]> {
  return page.locator('.sl-markdown-content table').evaluateAll((tables) =>
    tables
      .filter((table) => {
        const column = table.closest<HTMLElement>('.sl-markdown-content');
        return column !== null && table.scrollWidth > Math.min(table.clientWidth, column.clientWidth) + 1;
      })
      .map((table) => {
        const head = [...table.querySelectorAll('th')].map((th) => th.textContent?.trim()).join(' | ');
        return `${head}: ${table.scrollWidth} px in ${table.clientWidth} px`;
      }),
  );
}

test('Given a table on a phone (390 px), Then its rows stack, each cell after the first starts with its column name, and screen readers still get a table', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(docs('/reference/components/'));
  const table = page.getByRole('table');
  await expect(table.getByRole('columnheader')).toHaveText(['Element', 'Description', 'Graded', 'Variants']);
  const cells = table.getByRole('row').nth(1).getByRole('cell');
  expect(
    await cells.evaluateAll((list) =>
      list.map((cell) => [getComputedStyle(cell).display, getComputedStyle(cell, '::before').content]),
    ),
  ).toEqual([
    ['block', 'none'],
    ['block', '"Description: " / ""'],
    ['block', '"Graded: " / ""'],
    ['block', '"Variants: " / ""'],
  ]);
});

/** The diagrams (```mermaid fences, drawn at build time by apps/docs/scripts/diagrams.ts) and their names. */
const diagrams: Readonly<Record<string, string>> = {
  '/start/concepts/': 'How the pieces talk',
  '/guides/html-with-backend/': 'HTML + backend: the answers stay on the server',
  '/guides/any-editor/': 'The authoring kit between your editor, the engine and the player',
  '/reference/contracts/': 'The contracts and where they meet',
};

/** The colours a diagram is drawn in, each next to the site token it should be: [drawn, token], as computed colours. */
function paints(image: Locator): Promise<Record<string, readonly [string, string]>> {
  return image.evaluate((frame) => {
    const token = (name: string): string => {
      const probe = document.createElement('i');
      probe.style.color = `var(${name})`;
      frame.append(probe);
      const color = getComputedStyle(probe).color;
      probe.remove();
      return color;
    };
    const drawn = (selector: string, property: 'fill' | 'stroke'): string => {
      const part = frame.querySelector(selector);
      return part === null ? `no ${selector}` : getComputedStyle(part)[property];
    };
    return {
      background: [getComputedStyle(frame).backgroundColor, token('--docs-canvas')],
      box: [drawn('svg g > rect', 'fill'), token('--docs-surface')],
      border: [drawn('svg g > rect', 'stroke'), token('--docs-edge')],
      text: [drawn('svg g > text', 'fill'), token('--docs-ink')],
      line: [drawn('svg path[fill="none"]', 'stroke'), token('--docs-ink-muted')],
    } as const;
  });
}

/** How much each edge of a diagram's frame fades the drawing out: its ::before (start) and ::after (end), 0 to 1. */
function fades(image: Locator): Promise<{ readonly start: number; readonly end: number }> {
  return image.evaluate((frame) => ({
    start: Number(getComputedStyle(frame, '::before').opacity),
    end: Number(getComputedStyle(frame, '::after').opacity),
  }));
}

/** Scrolls a diagram's frame to the start, the middle or the end of the drawing. */
function scrollDiagram(image: Locator, to: 'start' | 'middle' | 'end'): Promise<void> {
  return image.evaluate((frame, to) => {
    const end = frame.scrollWidth - frame.clientWidth;
    frame.scrollLeft = to === 'start' ? 0 : to === 'end' ? end : end / 2;
  }, to);
}

/**
 * How far the last column of pixels inside a diagram frame's inline-end border, over the drawing's height, strays
 * from the frame's canvas (sampled in its top padding): the largest colour distance.
 */
async function endEdgeStray(image: Locator): Promise<number> {
  const box = await image.evaluate((frame) => {
    const style = getComputedStyle(frame);
    const px = (value: string): number => Number.parseFloat(value);
    const { width, height } = frame.getBoundingClientRect();
    return {
      width,
      border: px(style.borderInlineEndWidth),
      top: px(style.borderBlockStartWidth) + px(style.paddingBlockStart),
      bottom: height - px(style.borderBlockEndWidth) - px(style.paddingBlockEnd),
    };
  });
  // Not with animations disabled: Playwright would finish the scroll-driven fades.
  const shot = decodePng(await image.screenshot());
  const scale = shot.width / box.width;
  const canvas = shot.at(Math.floor(shot.width / 2), Math.floor((box.top / 2) * scale));
  const x = Math.floor((box.width - box.border) * scale) - 1;
  let stray = 0;
  for (let y = Math.ceil(box.top * scale); y < Math.floor(box.bottom * scale); y++)
    stray = Math.max(stray, distance(shot.at(x, y), canvas));
  return stray;
}

for (const [path, name] of Object.entries(diagrams)) {
  test(`Given the diagram on ${path}, Then it is an SVG image named "${name}" with its steps in the caption, in the colours of the theme picked on the site, and its ids are unique on the page`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.emulateMedia({ colorScheme: 'dark' });
    await page.goto(docs(path));
    const figure = page.locator('figure.docs-diagram');
    await expect(figure).toHaveCount(1);
    const image = figure.getByRole('img', { name, exact: true });
    await expect(image.locator('svg')).toBeVisible();
    await expect(figure.locator('figcaption')).toHaveText(/^\S.{40,}\.$/);
    // At 1280 px it fits its column: nothing to scroll, so it stays out of the tab order.
    expect(await image.evaluate((frame) => frame.scrollWidth <= frame.clientWidth + 1)).toBe(true);
    await expect(image).not.toHaveAttribute('tabindex');
    const ids = await figure
      .locator('[id]')
      .evaluateAll((parts) =>
        parts.map((part) => [part.id, document.querySelectorAll(`#${CSS.escape(part.id)}`).length]),
      );
    expect(ids.length).toBeGreaterThan(0);
    for (const [id, count] of ids) expect(count, `#${id}`).toBe(1);
    // The theme picked on the site wins over the system's (dark here).
    for (const theme of ['light', 'dark'] as const) {
      await page.getByRole('combobox', { name: 'Select theme' }).selectOption(theme);
      await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
      for (const [part, [drawn, token]] of Object.entries(await paints(image)))
        expect(drawn, `${theme}: ${part}`).toBe(token);
    }
  });

  test(`Given the diagram on ${path} on a phone (390 px), Then its labels stay legible, it scrolls in its own frame, which takes the keyboard, the page does not scroll sideways, and axe finds nothing in the light and the dark theme`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    for (const theme of ['light', 'dark'] as const) {
      await page.emulateMedia({ colorScheme: theme });
      await page.goto(docs(path));
      const image = page.getByRole('img', { name, exact: true });
      const fit = await image.evaluate((frame) => {
        const svg = frame.querySelector('svg') as SVGSVGElement;
        return {
          scrolls: frame.scrollWidth > frame.clientWidth + 1,
          scale: svg.getBoundingClientRect().width / Number(svg.getAttribute('width')),
        };
      });
      // A diagram shrinks to 4/5 of its size at most (src/styles/docs.css); a wider one scrolls in its frame.
      expect(fit.scale).toBeGreaterThanOrEqual(0.79);
      if (fit.scrolls) {
        await expect(image).toHaveAttribute('tabindex', '0');
        await image.focus();
        await page.keyboard.press('ArrowRight');
        await expect.poll(() => image.evaluate((frame) => frame.scrollLeft)).toBeGreaterThan(0);
      } else await expect(image).not.toHaveAttribute('tabindex');
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
      await expectNoSeriousViolations(page);
    }
  });

  test(`Given the diagram on ${path} on a phone (390 px), When it scrolls sideways, Then its frame fades the drawing out, boxes included, on each side with more to see and on no other, with no fade once the diagram fits, in the light and the dark theme`, async ({
    page,
  }) => {
    for (const theme of ['light', 'dark'] as const) {
      await page.setViewportSize({ width: 390, height: 844 });
      await page.emulateMedia({ colorScheme: theme });
      await page.goto(docs(path));
      const image = page.getByRole('img', { name, exact: true });
      await image.scrollIntoViewIfNeeded();
      // Each of these diagrams is wider than a phone's column, even at 4/5 of its size.
      expect(await image.evaluate((frame) => frame.scrollWidth - frame.clientWidth)).toBeGreaterThan(64);
      await expect.poll(() => fades(image), `${theme}, at the start`).toEqual({ start: 0, end: 1 });
      // Over the drawing: the frame's last column of pixels shows the canvas only (and the drawing without the fade).
      expect(await endEdgeStray(image), `${theme}: the end edge, faded`).toBeLessThan(16);
      await scrollDiagram(image, 'middle');
      await expect.poll(() => fades(image), `${theme}, in the middle`).toEqual({ start: 1, end: 1 });
      await scrollDiagram(image, 'end');
      await expect.poll(() => fades(image), `${theme}, at the end`).toEqual({ start: 1, end: 0 });
      // Wide enough for the whole diagram (turned from the end of the scroll): nothing to scroll, and no fade.
      await page.setViewportSize({ width: 1280, height: 800 });
      await expect.poll(() => image.evaluate((frame) => frame.scrollWidth <= frame.clientWidth)).toBe(true);
      await expect.poll(() => fades(image), `${theme}, when it fits`).toEqual({ start: 0, end: 0 });
      await page.setViewportSize({ width: 390, height: 844 });
      await scrollDiagram(image, 'start');
      await expect.poll(() => fades(image), `${theme}, at the start again`).toEqual({ start: 0, end: 1 });
      await page.addStyleTag({
        content: '.docs-diagram-frame::before, .docs-diagram-frame::after { visibility: hidden !important; }',
      });
      expect(await endEdgeStray(image), `${theme}: the end edge, without the fade`).toBeGreaterThan(40);
    }
  });
}

for (const path of pages) {
  test(`Given the page ${path}, Then at 1280 px no table is wider than its content column, and at 390 px neither a table nor the page scrolls sideways`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto(docs(path));
    expect(await wideTables(page)).toEqual([]);
    // Phones: tables stack their rows (src/styles/docs.css).
    await page.setViewportSize({ width: 390, height: 844 });
    expect(await wideTables(page)).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  });
}
