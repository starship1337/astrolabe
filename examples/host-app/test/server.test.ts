/**
 * The server, as a student's and an author's browser talk to it: a page with the exercise and nothing of its key,
 * checks in practice, a test handed in once, and drafts validated in Node. Needs the build (`node --run build`).
 */
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { createEngine } from '@astl/astrolabe/server';
import { CSP, createApp, TOKEN_HEADER } from '../server/app.ts';
import { type StoredExercise, seed } from '../server/seed.ts';

const SECRET = 'host-example-tests-only';
let server: Server;
let origin: string;
let exercises: readonly StoredExercise[];
let dataDir: string;
const engine = createEngine();

before(async () => {
  dataDir = mkdtempSync(join(tmpdir(), 'host-server-'));
  ({ exercises } = await seed({ dataDir, secret: SECRET }));
  const distDir = fileURLToPath(new URL('../dist/', import.meta.url));
  const app = await createApp({ dataDir, distDir, secret: SECRET });
  server = createServer((req, res) => void app(req, res));
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

after(() => {
  server?.close();
  rmSync(dataDir, { recursive: true, force: true });
});

const exercise = (id: string): StoredExercise => {
  const found = exercises.find((e) => e.id === id);
  assert.ok(found, id);
  return found;
};

/** Opens an exercise as a student would: the page, and the attempt it holds. */
async function open(id: string, query = '') {
  const response = await fetch(`${origin}/learn/${id}${query}`);
  const html = await response.text();
  const endpoint = /data-endpoint="([^"]+)"/.exec(html)?.[1];
  const token = /data-token="([^"]+)"/.exec(html)?.[1];
  assert.ok(endpoint && token, 'the page names its attempt');
  const post = (action: string, body: unknown, headers: Record<string, string> = { [TOKEN_HEADER]: token }) =>
    fetch(`${origin}${endpoint}/${action}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...headers },
      body: JSON.stringify(body),
    });
  return { response, html, post };
}

const text = (html: string) =>
  html
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

test('the student page holds the exercise in its player, and nothing of its key', async () => {
  for (const stored of exercises) {
    const { response, html } = await open(stored.id);
    assert.equal(response.status, 200);
    assert.equal(response.headers.get('content-security-policy'), CSP);
    assert.ok(html.includes(stored.view), `${stored.id}: the view is in the page`);
    assert.match(html, /<astl-player locale="[a-z]+" hint-position="top"/);
    assert.match(html, /<script type="module" crossorigin src="\/assets\/student-[^"]+\.js"><\/script>/);
    // What would give the answers away: typed answers, the help texts, and the source's answer attributes.
    const solution = engine.solution(stored.key);
    for (const [slot, { kind }] of Object.entries(stored.key.slots)) {
      const answer = solution[slot];
      if (kind !== 'text' || answer === undefined) continue;
      assert.doesNotMatch(html, new RegExp(`\\b${answer}\\b`, 'i'), `${stored.id}: the answer "${answer}"`);
    }
    for (const help of Object.values(stored.key.help ?? {})) {
      const texts = [
        ...help.hints.map((hint) => hint.html),
        help.explanation ?? '',
        ...Object.values(help.feedback),
      ];
      for (const said of texts.map(text).filter((t) => t !== '')) assert.ok(!html.includes(said), said);
    }
    assert.doesNotMatch(html, /\scorrect[\s>=]|\sanswer=/);
  }
});

test('practice: a check gives verdicts, and only to the page that holds the attempt', async () => {
  const weather = exercise('weather');
  const { post } = await open('weather');
  const right = engine.solution(weather.key);
  const checked = await post('check', { answers: right });
  assert.equal(checked.status, 200);
  const { result } = (await checked.json()) as { result: { correct: boolean; score: number; max: number } };
  assert.equal(result.correct, true);
  assert.equal(result.score, result.max);

  // One typed answer wrong: its own verdict says so.
  const [gap] = Object.entries(weather.key.slots).find(([, slot]) => slot.kind === 'text') ?? [];
  assert.ok(gap);
  const wrong = await (await post('check', { answers: { ...right, [gap]: 'sunshine' } })).json();
  assert.equal(wrong.result.slots[gap], 'incorrect');

  const stranger = await post('check', { answers: right }, {});
  assert.equal(stranger.status, 401);
  assert.equal((await stranger.json()).code, 'unauthorized');
});

test('test: no check before the hand-in, and one hand-in, graded', async () => {
  const animals = exercise('animal-homes');
  const { html, post } = await open('animal-homes', '?mode=test');
  assert.match(html, /data-mode="test"/);
  const answers = engine.solution(animals.key);
  const check = await post('check', { answers });
  assert.equal(check.status, 403);
  assert.equal((await check.json()).code, 'check_not_allowed');
  const handIn = await post('submit', { answers });
  assert.equal(handIn.status, 200);
  const submitted = (await handIn.json()) as { result: { correct: boolean }; passed: boolean };
  assert.equal(submitted.result.correct, true);
  const again = await post('submit', { answers });
  assert.equal(again.status, 409);
  assert.equal((await again.json()).code, 'attempt_closed');
});

test("an author's draft is validated in Node: one with errors is not saved, a valid one is played", async () => {
  const save = (source: string, id?: string) =>
    fetch(`${origin}/api/drafts${id === undefined ? '' : `/${id}`}`, {
      method: id === undefined ? 'POST' : 'PUT',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ source }),
    });
  const broken = await save(
    '<astl-doc lang="en"><astl-choice id="q"><astl-prompt>Which one floats?</astl-prompt><astl-option id="a">A stone</astl-option><astl-option id="b">A brick</astl-option></astl-choice></astl-doc>',
  );
  assert.equal(broken.status, 422);
  const refused = await broken.json();
  assert.equal(refused.saved, false);
  assert.equal(refused.errors, 1);
  assert.match(refused.issues[0].message, /has no correct answer/);

  const source =
    '<astl-doc lang="en"><astl-page id="p" label="Floating"><astl-choice id="q"><astl-prompt>Which one floats?</astl-prompt><astl-option id="a" correct>A cork</astl-option><astl-option id="b">A brick</astl-option></astl-choice></astl-page></astl-doc>';
  const valid = await save(source);
  assert.equal(valid.status, 201);
  const saved = await valid.json();
  assert.deepEqual([saved.saved, saved.title, saved.errors], [true, 'Floating', 0]);
  const played = await fetch(`${origin}${saved.href}`);
  assert.equal(played.status, 200);
  assert.match(await played.text(), /Which one floats\?/);
  assert.match(await (await fetch(`${origin}/`)).text(), /Floating/);

  // The author page opens it again, and saves it in place.
  const opened = (id: string) => fetch(`${origin}/api/drafts/${id}`);
  assert.equal((await (await opened(saved.id)).json()).source, source);
  const changed = source.replace('A cork', 'A leaf');
  const resaved = await save(changed, saved.id);
  assert.equal(resaved.status, 200);
  assert.equal((await resaved.json()).id, saved.id);
  assert.equal((await (await opened(saved.id)).json()).source, changed);
  assert.match(await (await fetch(`${origin}${saved.href}`)).text(), /A leaf/);
  assert.equal((await opened('draft-999')).status, 404);
  assert.equal((await save(changed, 'draft-999')).status, 404);
});

test('serves the built pages and their assets, and nothing else', async () => {
  const author = await fetch(`${origin}/author`);
  assert.equal(author.status, 200);
  const page = await author.text();
  assert.match(page, /<astl-editor locale="en" hint-position="top">/);
  const script = /src="(\/assets\/author-[^"]+\.js)"/.exec(page)?.[1];
  assert.ok(script);
  const asset = await fetch(`${origin}${script}`);
  assert.equal(asset.status, 200);
  assert.match(asset.headers.get('cache-control') ?? '', /immutable/);
  for (const path of ['/data/exercises.json', '/server/app.ts', '/assets/../../package.json', '/learn/nope'])
    assert.equal((await fetch(`${origin}${path}`)).status, 404, path);
});
