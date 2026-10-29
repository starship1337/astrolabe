/**
 * The docs site (apps/docs, built by `pnpm e2e`): live examples grade in the page, the generated reference covers
 * every manifest, the playground works in English and Polish, llms.txt carries the format and the protocol, search
 * finds issue codes.
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import { allAttributes, EngineIssue, type InteractionManifest } from '../packages/core/dist/index.js';
import { DOCS_ORIGIN } from './support/env.js';
import { scoreText, ui } from './support/exercise.js';
import { repoRoot } from './support/fixtures.mjs';
import { LABELS, labels } from './support/player.js';

const docs = (path: string) => DOCS_ORIGIN + path;
const catalog = (path: string): Record<string, string> =>
  JSON.parse(readFileSync(join(repoRoot, path), 'utf8')) as Record<string, string>;

/** Every interaction folder, as the docs generator finds them. */
const interactionsSrc = join(repoRoot, 'packages/interactions/src');
const types = readdirSync(interactionsSrc)
  .filter((type) => existsSync(join(interactionsSrc, type, 'manifest.ts')))
  .sort();

async function manifestOf(type: string): Promise<InteractionManifest> {
  const module = (await import(`../packages/interactions/dist/${type}/manifest.js`)) as Record<
    string,
    unknown
  >;
  const manifest = Object.values(module).find(
    (value): value is InteractionManifest => typeof (value as InteractionManifest | null)?.tag === 'string',
  );
  if (manifest === undefined) throw new Error(`${type}: no manifest export`);
  return manifest;
}

const whitespace = (text: string) => text.replace(/\s+/g, ' ').trim();

test('Given the landing page, When a visitor solves the live exercise and presses "Check", Then it grades in the page and nothing loads from another origin', async ({
  page,
}) => {
  const origins = new Set<string>();
  page.on('request', (request) => origins.add(new URL(request.url()).origin));
  await page.goto(docs('/'));
  const live = page.locator('astl-player[data-docs-live]');
  await live.locator('astl-gap input').fill('grey');
  await live.getByRole('radio', { name: 'Eight' }).check();
  await live.getByRole('button', { name: LABELS.check }).click();
  await expect(live.locator('.result .score')).toHaveText(scoreText({ score: 2, max: 2 }));
  await expect(live.locator('.live')).toContainText(
    ui('result.announce', { score: scoreText({ score: 2, max: 2 }) }),
  );
  expect([...origins]).toEqual([DOCS_ORIGIN]);
});

test('Given the quick start, Then its snippet is the static-html example, and its live copy grades 3 of 5 for the first page', async ({
  page,
}) => {
  const example = readFileSync(join(repoRoot, 'examples/static-html/index.html'), 'utf8');
  const exercise = /<astl-doc[\s\S]*?<\/astl-doc>/.exec(example)?.[0] ?? '';
  await page.goto(docs('/start/quick-start/'));
  expect(whitespace(await page.locator('.expressive-code pre').first().innerText())).toContain(
    whitespace(exercise),
  );

  const live = page.locator('astl-player[data-docs-live]');
  const gaps = live.locator('astl-gap input');
  await gaps.nth(0).fill('Gray');
  await gaps.nth(1).fill('fish');
  await live.getByRole('checkbox', { name: 'Otter' }).check();
  await live.getByRole('checkbox', { name: 'Mole' }).check();
  await live.getByRole('button', { name: LABELS.check }).click();
  await expect(live.locator('.result .score')).toHaveText(scoreText({ score: 3, max: 5 }));
});

test('Given the custom interaction guide, Then its <acme-yes-no> example plays and grades next to the built-ins', async ({
  page,
}) => {
  await page.goto(docs('/guides/custom-interaction/'));
  const live = page.locator('astl-player[data-docs-live]');
  await live.getByRole('radio', { name: 'Yes' }).first().check();
  await live.getByRole('radio', { name: 'Yes' }).nth(1).check();
  await live.getByRole('button', { name: LABELS.check }).click();
  await expect(live.locator('.result .score')).toHaveText(scoreText({ score: 1, max: 2 }));
});

for (const type of types) {
  test(`Given the generated page of ${type}, Then it lists every attribute, child, scoring mode, issue code with its English and Polish message, key and part`, async ({
    page,
  }) => {
    const manifest = await manifestOf(type);
    const en = catalog(`packages/interactions/src/${type}/messages/en.json`);
    const pl = catalog(`packages/interactions/src/${type}/messages/pl.json`);
    await page.goto(docs(`/reference/interactions/${manifest.tag}/`));
    await expect(page.locator('h1')).toHaveText(`<${manifest.tag}>`);
    const text = await page.locator('main').innerText();
    const expected = [
      ...allAttributes(manifest).map((a) => a.name),
      ...manifest.children.map((c) => `<${c.tag}>`),
      ...Object.keys(manifest.scoring?.modes ?? {}),
      ...manifest.slotKinds,
      ...manifest.a11y.keys,
      ...manifest.cssParts,
      ...manifest.issues.flatMap((code) => [
        code,
        en[code] ?? `${code}: no English message`,
        pl[code] ?? `${code}: no Polish message`,
      ]),
    ];
    expect(expected.filter((item) => !text.includes(item))).toEqual([]);
    // The live example from a fixture is on the page and plays.
    await expect(page.locator('astl-player[data-docs-live]')).toHaveJSProperty('state', 'ready');
  });
}

test('Given the issue codes page, Then every engine and interaction issue code is there with a severity and both messages', async ({
  page,
}) => {
  await page.goto(docs('/reference/issue-codes/'));
  const text = await page.locator('main').innerText();
  const en = catalog('packages/engine/src/messages/en.json');
  const pl = catalog('packages/engine/src/messages/pl.json');
  const expected = Object.values(EngineIssue).flatMap((code) => [code, en[code] ?? code, pl[code] ?? code]);
  for (const type of types) expected.push(...(await manifestOf(type)).issues);
  expect(expected.filter((item) => !text.includes(item))).toEqual([]);
  await expect(page.locator('main tr', { hasText: 'NO_INTERACTIONS' })).toContainText('warning');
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
  await expect(issues).toContainText('Question q1 has no correct answer.');
  await playground.getByLabel('UI language').selectOption('pl');
  await expect(issues).toContainText('Pytanie q1 nie ma poprawnej odpowiedzi.');
  await playground.getByRole('tab', { name: 'View' }).click();
  await expect(playground.locator('#docs-pg-panel-view')).toContainText('The source has errors');

  const source = playground.getByLabel('Source (HTML)');
  const fixed = (await source.inputValue()).replace('<astl-option id="b">', '<astl-option id="b" correct>');
  await source.fill(fixed);
  await expect(issues).not.toContainText('Pytanie q1');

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
  await player.getByRole('button', { name: labels('pl').check }).click();
  await expect(player.locator('.result .score')).toHaveText(scoreText({ score: 1, max: 1 }, 'pl'));

  await playground.getByRole('button', { name: 'Copy a link' }).click();
  await expect(page).toHaveURL(/#source=[A-Za-z0-9_-]+$/);
  const shared = await context.newPage();
  await shared.goto(page.url());
  await expect(shared.getByLabel('Source (HTML)')).toHaveValue(fixed);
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
    '@astrolabe/core',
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
    'InteractionManifest',
    'PlayerElementApi',
  ])
    expect(full).toContain(text);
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
