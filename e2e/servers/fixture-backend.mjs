// The node-server example's app with every valid fixture as an exercise (salt = fixture id), at
// /?exercise=<type>/<name>&mode=practice|test: the HTML + backend flows then run over all datasets, not one exercise.
// mode=test-rubrics is a test that shows the rubrics of its open answers once it is handed in, with the score alone;
// mode=test-points one whose open answers a teacher gives points: POST /teacher/<attempt> with { "<slot>": points }
// grades what the attempt kept once more, and answers with what its student sees now; mode=test-timed one that takes
// an hour from the moment its page is asked for.
// Fixtures of the test-only components (never in the umbrella) get the same flow from a small app of their own:
// an engine with their definitions, pages that register their elements, views under /testing/v/ and attempts under
// /testing/api/attempts/.
// It is also the host of the docs' guide on students' files, with the code that stands there: files under /files, and
// /files.js, which gives a page's player its store, or /recordings.js, whose store takes recordings too. No page loads
// these scripts by itself: files are off by default.
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { stripTypeScriptTypes } from 'node:module';
import { Readable } from 'node:stream';
import { createFiles } from '../../apps/docs/src/examples/files/server.ts';
import { createApp } from '../../examples/node-server/server.mjs';
import { builtInDefinitions } from '../../packages/components/dist/definitions.js';
import { PRACTICE_POLICY, TEST_POLICY } from '../../packages/core/dist/index.js';
import { createEngine, gradeSubmission } from '../../packages/engine/dist/index.js';
import { latexConverter } from '../../packages/engine/dist/latex.js';
import { createGradingHandler, createMemoryAttemptStore } from '../../packages/server/dist/index.js';
import { allFixtures } from '../support/fixtures.mjs';
import { registerScript, testComponentSource, testDefinitions } from './test-components.mjs';

const valid = allFixtures().filter((fixture) => fixture.valid);
const exercises = Object.fromEntries(
  valid.filter((fixture) => !fixture.testOnly).map((fixture) => [fixture.id, fixture.source]),
);
const policies = {
  practice: PRACTICE_POLICY,
  test: TEST_POLICY,
  'test-rubrics': { ...TEST_POLICY, rubrics: 'submit' },
  'test-points': { ...TEST_POLICY, teacherPoints: true },
  get 'test-timed'() {
    return { ...TEST_POLICY, deadline: new Date(Date.now() + 60 * 60_000).toISOString() };
  },
};
const attempts = createMemoryAttemptStore();
const app = await createApp({
  exercises,
  secret: process.env.ASTL_SECRET,
  title: 'Datasets',
  policies,
  attempts,
});
const grader = createEngine({ components: builtInDefinitions, secret: process.env.ASTL_SECRET });
const testApp = await createTestApp(
  valid.filter((fixture) => fixture.testOnly),
  process.env.ASTL_SECRET,
);
const files = createFiles(() => 'the one student');
const store = new URL('../../apps/docs/src/examples/files/store.ts', import.meta.url);
const storeScript = stripTypeScriptTypes(await readFile(store, 'utf8')).replace(
  '@astl/astrolabe/player',
  '/astrolabe-player.js',
);
const storeScripts = {
  '/files.js': `${storeScript}
document.querySelector('astl-player').fileStore = files;
`,
  '/recordings.js': `${storeScript}
document.querySelector('astl-player').fileStore = { ...files, kinds: ['image', 'pdf', 'audio'] };
`,
};
const port = Number(process.env.PORT ?? 8791);
createServer(async (req, res) => {
  const url = new URL(req.url ?? '/', 'http://localhost');
  const script = storeScripts[url.pathname];
  if (script !== undefined) {
    res.writeHead(200, { 'content-type': 'text/javascript', 'cache-control': 'no-store' });
    return res.end(script);
  }
  const marked = /^\/teacher\/([^/]+)$/.exec(url.pathname);
  if (marked !== null) return respond(req, res, (request) => mark(marked[1], request));
  // A student who stops sending leaves half a form.
  if (/^\/files(\/|$)/.test(url.pathname)) return respond(req, res, files).catch(() => res.destroy());
  const test = url.pathname.startsWith('/testing/') || testApp.has(url.searchParams.get('exercise') ?? '');
  return test ? testApp.listener(req, res) : app(req, res);
}).listen(port, () => console.log(`fixture backend: http://localhost:${port}/`));

/** The points a teacher gives the open answers of an attempt: what it kept, graded once more with them. */
async function mark(id, request) {
  const { key, policy, hintsUsed } = await attempts.get(id);
  const { answers, response } = await attempts.submission(id);
  const external = Object.fromEntries(
    Object.entries(await request.json()).map(([slot, points]) => [slot, { points, by: 'teacher' }]),
  );
  return Response.json(
    gradeSubmission(grader, key, answers, policy, { hintsUsed, submittedAt: response.submittedAt, external }),
  );
}

/** Answers with what a handler of standard requests says. */
async function respond(req, res, handler) {
  const headers = new Headers();
  for (const [name, value] of Object.entries(req.headers)) {
    if (value !== undefined) headers.set(name, Array.isArray(value) ? value.join(', ') : value);
  }
  const request = new Request(new URL(req.url ?? '/', 'http://localhost'), {
    method: req.method,
    headers,
    body: req.method === 'GET' || req.method === 'HEAD' ? undefined : Readable.toWeb(req),
    duplex: 'half',
  });
  const response = await handler(request);
  res.writeHead(response.status, Object.fromEntries(response.headers));
  res.end(Buffer.from(await response.arrayBuffer()));
}

/** The example's flow for the test-only components' fixtures; CDN files stay with the example's app. */
async function createTestApp(fixtures, secret) {
  const engine = createEngine({
    components: [...builtInDefinitions, ...testDefinitions],
    secret,
    latex: latexConverter,
  });
  const compiled = new Map();
  const views = new Map();
  for (const fixture of fixtures) {
    const result = await engine.compile(fixture.source, { salt: fixture.id });
    if (!result.ok) throw new Error(`${fixture.id}: ${result.issues.map((i) => i.code).join(', ')}`);
    compiled.set(fixture.id, result);
    views.set(result.viewHash, result.view);
  }
  const attempts = createMemoryAttemptStore();
  const grading = createGradingHandler({ engine, attempts });
  const reply = (res, status, body, type = 'text/plain; charset=utf-8') => {
    res.writeHead(status, { 'content-type': type, 'cache-control': 'no-store' });
    res.end(body);
  };
  const page = (title, policy, viewHash, attemptId) => `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <title>${title}</title>
    <link rel="icon" href="data:," />
    <link rel="stylesheet" href="/astrolabe.css" />
    <script type="module" src="/testing/register.js"></script>
    <script type="module">document.querySelector('astl-player').policy = ${JSON.stringify(policy)};</script>
  </head>
  <body>
    <main>
      <astl-player locale="en" src="/testing/v/${viewHash}.html" integrity="${viewHash}" endpoint="/testing/api/attempts/${attemptId}"></astl-player>
    </main>
  </body>
</html>
`;
  const listener = async (req, res) => {
    const url = new URL(req.url ?? '/', 'http://localhost');
    try {
      const api = /^\/testing\/api\/attempts\/([^/]+)\/([^/]+)$/.exec(url.pathname);
      if (api !== null) return await respond(req, res, (request) => grading(request, { attemptId: api[1] }));
      if (url.pathname === '/testing/register.js') {
        return reply(res, 200, registerScript('/astrolabe-player.js', { compile: false }), 'text/javascript');
      }
      const component = await testComponentSource(url.pathname);
      if (component !== null) return reply(res, 200, component, 'text/javascript');
      const view = /^\/testing\/v\/([0-9a-f]{64})\.html$/.exec(url.pathname);
      if (view !== null && views.has(view[1])) {
        return reply(res, 200, views.get(view[1]), 'text/html; charset=utf-8');
      }
      const exercise = compiled.get(url.searchParams.get('exercise') ?? '');
      if (url.pathname === '/' && exercise !== undefined) {
        const policy = url.searchParams.get('mode') === 'test' ? TEST_POLICY : PRACTICE_POLICY;
        const attempt = await attempts.create({ key: exercise.key, policy });
        return reply(
          res,
          200,
          page('Datasets', policy, exercise.viewHash, attempt.id),
          'text/html; charset=utf-8',
        );
      }
      return reply(res, 404, 'Not found');
    } catch (error) {
      console.error(error);
      return reply(res, 500, 'Internal server error');
    }
  };
  return { listener, has: (id) => compiled.has(id) };
}
