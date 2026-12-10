// `pnpm screenshots:examples`: the screenshots in the examples' READMEs, examples/<name>/screenshots/<state>.png.
// Every example runs as `pnpm dev` runs it, but on a free port, so a running dev server is no obstacle. Headless
// Chromium puts each into the state its README shows, at 1280x800 (desktop) or 390x844 (phone) with twice the
// pixels, and keeps only the content. The package script builds first: the static pages and node-server load the
// bundles of packages/astrolabe/dist/cdn/.
//
//   node scripts/screenshot-examples.mjs [--example book,node-server]
import { spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { createServer as createNetServer } from 'node:net';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { chromium } from 'playwright';
import { createServer as createViteServer } from 'vite';
import { createApp } from '../examples/node-server/server.mjs';

const root = join(import.meta.dirname, '..');
const DESKTOP = { width: 1280, height: 800 };
const PHONE = { width: 390, height: 844 };
/** A README picture above this weighs down every clone: the script fails, so the crop or the state gets smaller. */
const MAX_BYTES = 300 * 1024;

/** A free TCP port, for the static server, which takes its port from PORT. */
function freePort() {
  return new Promise((resolve, reject) => {
    const probe = createNetServer();
    probe.on('error', reject);
    probe.listen(0, () => {
      const { port } = probe.address();
      probe.close(() => resolve(port));
    });
  });
}

/** `pnpm dev:static`: the repository root over HTTP (book, static-html). */
async function staticServer() {
  const port = await freePort();
  const child = spawn(process.execPath, [join(root, 'e2e/servers/static.mjs')], {
    env: { ...process.env, PORT: String(port) },
    stdio: ['ignore', 'pipe', 'inherit'],
  });
  await new Promise((resolve, reject) => {
    child.once('exit', (code) => reject(new Error(`the static server exited with code ${code}`)));
    child.stdout.on('data', (chunk) => {
      if (String(chunk).includes('static server')) resolve();
    });
  });
  return { url: `http://localhost:${port}`, close: async () => child.kill() };
}

/** `pnpm dev:server`: examples/node-server with a secret of this run only (views and ids change, pictures do not). */
async function nodeServer() {
  const source = readFileSync(join(root, 'examples/node-server/exercise.html'), 'utf8');
  const server = createServer(await createApp({ exercises: { exercise: source }, secret: randomBytes(32) }));
  await new Promise((resolve) => server.listen(0, resolve));
  return {
    url: `http://localhost:${server.address().port}`,
    close: () =>
      new Promise((resolve) => {
        server.closeAllConnections();
        server.close(resolve);
      }),
  };
}

/** `pnpm dev:editor`, `dev:tiptap` and `dev:gallery`: the example's Vite server, without a watcher or HMR. */
async function viteServer(example) {
  const dir = join(root, 'examples', example);
  const server = await createViteServer({
    root: dir,
    configFile: join(dir, 'vite.config.ts'),
    server: { port: 0, hmr: false, watch: null },
    logLevel: 'warn',
  });
  await server.listen();
  const url = server.resolvedUrls?.local[0];
  if (!url) throw new Error(`vite did not report a URL for examples/${example}`);
  return { url: url.replace(/\/$/, ''), close: () => server.close() };
}

const SERVERS = {
  static: staticServer,
  node: nodeServer,
  'editor-textarea': () => viteServer('editor-textarea'),
  'tiptap-editor': () => viteServer('tiptap-editor'),
  gallery: () => viteServer('gallery'),
};

/** Resolves once `el` has a `state` in `states` (players and previews set it when their exercise is shown). */
function stateOf(locator, states = ['ready', 'active']) {
  return locator.evaluate(
    (el, states) =>
      new Promise((resolve) => {
        const poll = () => (states.includes(el.state) ? resolve() : setTimeout(poll, 50));
        poll();
      }),
    states,
  );
}

const playerReady = (page) => stateOf(page.locator('astl-player'));
const editorReady = (page) => page.evaluate(() => document.querySelector('astl-editor').ready);
const galleryReady = (page) =>
  page.waitForFunction(() => document.body.dataset.ready === 'true', null, { timeout: 120_000 });

/** Page 1 of "Animals and numbers" (static-html, node-server): an accepted alternative, a right gap, a wrong pick. */
async function answerAnimals(player) {
  const gaps = player.getByRole('textbox');
  await gaps.nth(0).fill('gray');
  await gaps.nth(1).fill('fish');
  await player.getByRole('checkbox', { name: 'Otter' }).check();
  await player.getByRole('checkbox', { name: 'Trout' }).check();
}

/** Page 1 checked: the Check the sentence's two gaps share, and the multiple choice's own. */
async function checkAnimals(page) {
  const player = page.locator('astl-player');
  await answerAnimals(player);
  const checks = player.locator('.astl-help:not([data-page])').getByRole('button', { name: /^Check\s/ });
  for (const check of await checks.all()) {
    if (!(await check.isVisible())) continue;
    await check.click();
    await page.waitForFunction(() => document.querySelector('astl-player')?.state !== 'checking');
  }
  await player.locator('.help-feedback, astl-choice [data-verdict]').first().waitFor();
}

/**
 * One entry per picture: the example's server, the page, the viewport, what to do there and what to keep (`crop`:
 * the box of that element; `span`: from the top of one element to the bottom of another, across the first's width;
 * none: the viewport).
 */
const SHOTS = [
  {
    example: 'book',
    state: 'two-pages',
    server: 'static',
    path: '/examples/book/',
    viewport: DESKTOP,
    ready: playerReady,
    crop: 'main',
  },
  {
    example: 'book',
    state: 'one-page-phone',
    server: 'static',
    path: '/examples/book/',
    viewport: PHONE,
    ready: playerReady,
    crop: 'main',
  },
  {
    example: 'notebook',
    state: 'checked',
    server: 'static',
    path: '/examples/notebook/',
    viewport: DESKTOP,
    ready: playerReady,
    async act(page) {
      const player = page.locator('astl-player');
      await player.getByRole('textbox').first().fill('57');
      await player.locator('astl-chart').getByRole('textbox').fill('11');
      for (const check of await player.getByRole('button', { name: /^Check/ }).all()) await check.click();
      await player.locator('span.astl-verdict[data-verdict="correct"]').nth(1).waitFor();
    },
    // Step 4's words and its chart's drawing, the student's bar framed in its verdict.
    span: {
      from: 'astl-player .canvas p:has(astl-badge):nth-last-of-type(1)',
      to: 'astl-player .canvas astl-chart > .astl-chart-figure',
    },
  },
  {
    example: 'notebook',
    state: 'phone',
    server: 'static',
    path: '/examples/notebook/pl.html',
    viewport: PHONE,
    ready: playerReady,
    // The first screen: the frames one under another.
  },
  {
    example: 'static-html',
    state: 'checked',
    server: 'static',
    path: '/examples/static-html/',
    viewport: DESKTOP,
    ready: playerReady,
    act: checkAnimals,
    crop: 'main',
  },
  {
    example: 'node-server',
    state: 'practice-checked',
    server: 'node',
    path: '/?mode=practice',
    viewport: DESKTOP,
    ready: playerReady,
    act: checkAnimals,
    crop: 'main',
  },
  {
    example: 'node-server',
    state: 'test-handed-in',
    server: 'node',
    path: '/?mode=test',
    viewport: DESKTOP,
    ready: playerReady,
    async act(page) {
      const player = page.locator('astl-player');
      await answerAnimals(player);
      await player.getByRole('button', { name: 'Next' }).click();
      await player.getByRole('textbox').fill('0.5');
      await player.getByRole('radio', { name: 'Eight' }).check();
      await player.getByRole('button', { name: 'Hand in' }).click();
      await player.locator('.result').waitFor();
    },
    crop: 'main',
  },
  {
    example: 'editor-textarea',
    state: 'editor',
    server: 'editor-textarea',
    path: '/',
    viewport: DESKTOP,
    ready: editorReady,
    async act(page) {
      // The caret into the gap's answer, moved by keyboard as an author would: the inspector follows the caret.
      const textarea = page.locator('#source');
      const at = (await textarea.inputValue()).indexOf('answer="grey"') + 'answer="g'.length;
      await textarea.focus();
      await textarea.evaluate((el, at) => el.setSelectionRange(at, at), at);
      await page.keyboard.press('ArrowRight');
      await page.getByText('Also accept').waitFor();
    },
  },
  {
    example: 'editor-textarea',
    state: 'elements-menu',
    server: 'editor-textarea',
    path: '/',
    viewport: DESKTOP,
    ready: editorReady,
    async act(page) {
      await page.getByRole('button', { name: 'Elements' }).click();
      await page.getByRole('button', { name: /^Gap/ }).waitFor();
    },
  },
  {
    example: 'editor-textarea',
    state: 'editor-phone',
    server: 'editor-textarea',
    path: '/',
    viewport: PHONE,
    ready: editorReady,
  },
  {
    example: 'tiptap-editor',
    state: 'editor',
    server: 'tiptap-editor',
    path: '/',
    viewport: DESKTOP,
    ready: editorReady,
    async act(page) {
      await page.locator('astl-editor').getByText('grey', { exact: true }).click();
      await page.getByText('Also accept').waitFor();
    },
  },
  {
    example: 'tiptap-editor',
    state: 'editor-phone',
    server: 'tiptap-editor',
    path: '/',
    viewport: PHONE,
    ready: editorReady,
  },
  {
    example: 'gallery',
    state: 'categorise',
    server: 'gallery',
    path: '/?fixture=categorise-animals',
    viewport: DESKTOP,
    ready: galleryReady,
  },
];

const { values } = parseArgs({ options: { example: { type: 'string', default: '' } } });
const only = values.example === '' ? null : new Set(values.example.split(','));
const shots = SHOTS.filter((shot) => only === null || only.has(shot.example));
if (shots.length === 0) throw new Error(`no screenshots for --example ${values.example}`);

const servers = new Map();
const browser = await chromium.launch();
let tooLarge = 0;
try {
  for (const shot of shots) {
    if (!servers.has(shot.server)) servers.set(shot.server, await SERVERS[shot.server]());
    const context = await browser.newContext({
      viewport: shot.viewport,
      deviceScaleFactor: 2,
      colorScheme: 'light',
      reducedMotion: 'reduce',
      locale: 'en-GB',
    });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('console', (message) => {
      if (message.type() === 'error') errors.push(message.text());
    });
    page.on('requestfailed', (request) => errors.push(`${request.url()}: ${request.failure()?.errorText}`));
    await page.goto(servers.get(shot.server).url + shot.path);
    await shot.ready(page);
    await shot.act?.(page);
    // No hover look on whatever was clicked last.
    await page.mouse.move(0, 0);
    await page.evaluate(() => document.fonts.ready);
    const options = { animations: 'disabled', caret: 'hide' };
    let png;
    if (shot.span) {
      // Both boxes in the page's own coordinates, the page whole, then cut to them.
      const box = async (selector) =>
        page.locator(selector).evaluate((el) => {
          const r = el.getBoundingClientRect();
          return {
            x: r.x + window.scrollX,
            y: r.y + window.scrollY,
            width: r.width,
            bottom: r.bottom + window.scrollY,
          };
        });
      const from = await box(shot.span.from);
      const to = await box(shot.span.to);
      const clip = { x: from.x, y: from.y, width: from.width, height: to.bottom - from.y };
      png = await page.screenshot({ ...options, fullPage: true, clip });
    } else
      png = shot.crop ? await page.locator(shot.crop).screenshot(options) : await page.screenshot(options);
    await context.close();
    const name = `examples/${shot.example}/screenshots/${shot.state}.png`;
    if (errors.length > 0) throw new Error(`${name}: the page reported errors:\n${errors.join('\n')}`);
    mkdirSync(join(root, `examples/${shot.example}/screenshots`), { recursive: true });
    writeFileSync(join(root, name), png);
    const size = `${png.readUInt32BE(16)}x${png.readUInt32BE(20)}`;
    const over = png.length > MAX_BYTES;
    if (over) tooLarge++;
    console.log(
      `${name.padEnd(56)} ${size.padStart(10)} ${`${Math.round(png.length / 1024)} KB`.padStart(7)}`,
      over ? ' too large' : '',
    );
  }
} finally {
  await browser.close();
  for (const server of servers.values()) await server.close();
}
if (tooLarge > 0) {
  console.error(`${tooLarge} screenshot(s) above ${MAX_BYTES / 1024} KB: crop them closer or show less.`);
  process.exitCode = 1;
}
