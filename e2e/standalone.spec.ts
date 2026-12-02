/**
 * astrolabe.standalone.js: one classic script, served from a folder that holds only it and the page, plays and grades
 * an exercise, defines the editor and puts the tokens on the page, with no other request.
 */
import { copyFileSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import { compileExercise, IN_BROWSER_SECRET } from './support/exercise.js';
import { repoRoot } from './support/fixtures.mjs';
import { expectVerdict, LABELS, player, waitReady } from './support/player.js';

const FILE = 'astrolabe.standalone.js';
const SOURCE =
  '<astl-doc lang="en"><p>An elephant is <astl-gap id="g1" answer="grey"><astl-alt>gray</astl-alt></astl-gap>.</p></astl-doc>';
const PAGE = `<!doctype html>
<html lang="en">
<meta charset="utf-8">
<title>One file</title>
<script src="${FILE}"></script>
<astl-player locale="en">${SOURCE}</astl-player>
<astl-editor locale="en"></astl-editor>
</html>`;

/** The folder's two files on 127.0.0.1, a secure context (the in-browser compiler needs WebCrypto). */
async function serve(folder: string): Promise<{ readonly origin: string; readonly server: Server }> {
  const files = new Set(['index.html', FILE]);
  const server = createServer((request, response) => {
    const name = new URL(request.url ?? '/', 'http://localhost').pathname.slice(1);
    if (!files.has(name)) {
      response.writeHead(404).end();
      return;
    }
    response.writeHead(200, {
      'content-type': name === FILE ? 'text/javascript' : 'text/html; charset=utf-8',
    });
    response.end(readFileSync(join(folder, name)));
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address() as { readonly port: number };
  return { origin: `http://127.0.0.1:${port}`, server };
}

test('Given a folder with only a page and astrolabe.standalone.js, When a student types the answer and presses "Check", Then the page grades it, the editor is defined, the tokens are on the page and nothing else is requested', async ({
  page,
}) => {
  const folder = mkdtempSync(join(tmpdir(), 'astl-standalone-'));
  copyFileSync(join(repoRoot, 'packages/astrolabe/dist/cdn', FILE), join(folder, FILE));
  writeFileSync(join(folder, 'index.html'), PAGE);
  const { origin, server } = await serve(folder);
  try {
    const requests: string[] = [];
    const errors: string[] = [];
    page.on('request', (request) => requests.push(new URL(request.url()).pathname));
    page.on('pageerror', (error) => errors.push(error.message));
    await page.goto(`${origin}/index.html`);
    await waitReady(page);

    // The in-browser compiler uses its public secret and the page path as salt: the same ids as here.
    const exercise = await compileExercise(SOURCE, IN_BROWSER_SECRET, '/index.html');
    const gap = await exercise.resolve('g1');
    await player(page).locator(`[id="${gap}"] input`).fill('Gray');
    await player(page).getByRole('button', { name: LABELS.check }).click();
    await expectVerdict(page, gap, 'correct');

    // TipTap, a chunk of its own in astrolabe-editor.js, is in the same file here.
    await expect(page.locator('astl-editor [contenteditable="true"]')).toBeVisible();
    const state = await page.evaluate(() => ({
      exports: typeof (window as { Astrolabe?: { defineEditor?: unknown } }).Astrolabe?.defineEditor,
      tokensFirst: document.head.firstElementChild?.matches('style[data-astl-tokens]') ?? false,
      token: getComputedStyle(document.documentElement).getPropertyValue('--astl-font-body').trim() !== '',
    }));
    expect(state).toEqual({ exports: 'function', tokensFirst: true, token: true });

    expect(requests.filter((path) => path !== '/favicon.ico')).toEqual(['/index.html', `/${FILE}`]);
    expect(errors).toEqual([]);
  } finally {
    server.close();
  }
});
