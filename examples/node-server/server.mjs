// HTML + backend with plain Node (no framework). The exercise is compiled once at startup and its answer key stays
// in this process; the browser gets the public view, and checks and submits go through @astl/astrolabe/server.
//
//   GET  /?mode=practice|test              a new attempt and a page with <astl-player> (mode: a demo switch)
//   GET  /v/<viewHash>.html                the view (immutable: its name is its hash)
//   GET  /astrolabe-player.js, /chunks/*.js, /astrolabe.css   the files of @astl/astrolabe's dist/cdn/
//   POST /api/attempts/<id>/check|submit   grading protocol 1

import { randomBytes } from 'node:crypto';
import { existsSync } from 'node:fs';
import { readFile, stat } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname } from 'node:path';
import { Readable } from 'node:stream';
import { fileURLToPath } from 'node:url';
import {
  createEngine,
  createGradingHandler,
  createMemoryAttemptStore,
  PRACTICE_POLICY,
  TEST_POLICY,
} from '@astl/astrolabe/server';

const POLICIES = { practice: PRACTICE_POLICY, test: TEST_POLICY };
const MODES = { practice: 'Practice', test: 'Test' };
const cdn = new URL('./dist/cdn/', import.meta.resolve('@astl/astrolabe/package.json'));
/** Served from dist/cdn/: the bundles, their chunks (the player loads each element's chunk on first use), the tokens. */
const ASSET_TYPES = {
  '.js': 'text/javascript; charset=utf-8',
  '.map': 'application/json',
  '.css': 'text/css; charset=utf-8',
};

/** The file of dist/cdn/ at this URL path, or null (another type, a directory, or a path that leaves the folder). */
async function cdnFile(pathname) {
  if (!Object.hasOwn(ASSET_TYPES, extname(pathname))) return null;
  const file = new URL(`.${pathname}`, cdn);
  if (!file.href.startsWith(cdn.href)) return null;
  return (await stat(file).catch(() => null))?.isFile() ? file : null;
}

// Node <-> Fetch: the grading handler speaks the standard Request/Response, so it runs unchanged on Workers or Deno.
function toRequest(req) {
  const headers = new Headers();
  for (const [name, value] of Object.entries(req.headers)) {
    if (value !== undefined) headers.set(name, Array.isArray(value) ? value.join(', ') : value);
  }
  // The body is streamed as it arrives; the handler stops reading at its size limit.
  return new Request(new URL(req.url, 'http://localhost'), {
    method: req.method,
    headers,
    body: req.method === 'GET' || req.method === 'HEAD' ? undefined : Readable.toWeb(req),
    duplex: 'half',
  });
}

async function send(res, response) {
  res.writeHead(response.status, Object.fromEntries(response.headers));
  res.end(Buffer.from(await response.arrayBuffer()));
}

function reply(res, status, body, headers = {}) {
  res.writeHead(status, { 'content-type': 'text/plain; charset=utf-8', ...headers });
  res.end(body);
}

const escapeHtml = (text) =>
  String(text).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

function page({ title, name, names, mode, policy, viewHash, attemptId }) {
  const link = (m) => {
    const query = new URLSearchParams({ ...(names.length > 1 ? { exercise: name } : {}), mode: m });
    return `<a href="/?${query}"${m === mode ? ' aria-current="page"' : ''}>${MODES[m]}</a>`;
  };
  return `<!doctype html>
<html lang="en" data-theme="auto">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>${escapeHtml(title)}</title>
    <link rel="icon" href="data:," />
    <link rel="stylesheet" href="/astrolabe.css" />
    <style>
      astl-player:not(:defined) { visibility: hidden; }
      body { margin: 0; background: var(--astl-canvas); color: var(--astl-ink); font-family: var(--astl-font-body); line-height: 1.5; }
      main { box-sizing: border-box; max-inline-size: 760px; margin-inline: auto; padding-block: 32px 48px; }
      header { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px 24px; padding-inline: 16px; }
      h1 { margin: 0; font-size: 1.75rem; line-height: 1.2; }
      header p { flex-basis: 100%; margin: 0; color: var(--astl-ink-muted); }
      nav { display: flex; gap: 8px; }
      nav a { display: inline-flex; align-items: center; min-block-size: 44px; padding-inline: 16px; border: 2px solid var(--astl-outline); border-radius: 8px; background: var(--astl-surface); color: var(--astl-ink); font-weight: 600; text-decoration: none; }
      nav a[aria-current="page"] { border-color: var(--astl-accent); background: var(--astl-accent); color: var(--astl-on-accent); forced-color-adjust: none; }
      nav a:focus-visible { outline: 3px solid var(--astl-focus); outline-offset: 2px; }
    </style>
    <script type="module" src="/astrolabe-player.js"></script>
    <script type="module">
      // The page tells the player which buttons to show; the server enforces the policy either way.
      document.querySelector('astl-player').policy = ${JSON.stringify(policy)};
    </script>
  </head>
  <body>
    <main>
      <header>
        <h1>${escapeHtml(title)}</h1>
        <nav aria-label="Mode">${Object.keys(MODES).map(link).join('')}</nav>${names.length > 1 ? `\n        <p>${escapeHtml(name)}</p>` : ''}
      </header>
      <astl-player locale="en" src="/v/${viewHash}.html" integrity="${viewHash}" endpoint="/api/attempts/${attemptId}"></astl-player>
    </main>
  </body>
</html>
`;
}

/**
 * Compiles `exercises` (name -> source; the name is the compile salt) and returns a node:http request listener.
 * The first exercise is the one at `/`; others are at `/?exercise=<name>`. `policies`: what an attempt allows, by mode;
 * `attempts`: where they are kept, for a host that reads them too.
 */
export async function createApp({
  exercises,
  secret,
  title = 'Animals and numbers',
  policies = POLICIES,
  attempts = createMemoryAttemptStore(),
}) {
  // Every built-in component and look; the secret from the environment, never a default.
  const engine = createEngine({ secret });
  const compiled = new Map();
  const views = new Map();
  for (const [name, source] of Object.entries(exercises)) {
    const result = await engine.compile(source, { salt: name });
    if (!result.ok)
      throw new Error(`${name}: ${result.issues.map((i) => engine.describe(i, 'en')).join(' ')}`);
    compiled.set(name, result);
    views.set(result.viewHash, result.view);
  }
  const names = [...compiled.keys()];
  const grading = createGradingHandler({ engine, attempts });

  return async (req, res) => {
    const url = new URL(req.url, 'http://localhost');
    try {
      // This route is the only place the attempt id comes from, and the handler gets it from here, never from the
      // URL: /api/attempts/5/x/7/submit does not match, so it cannot reach attempt 7.
      const api = /^\/api\/attempts\/([^/]+)\/([^/]+)$/.exec(url.pathname);
      if (api !== null) {
        // A real host authorises here: is the signed-in student the owner of attempt api[1]?
        return await send(res, await grading(toRequest(req), { attemptId: api[1] }));
      }
      if (url.pathname.startsWith('/api/')) return reply(res, 404, 'Not found');
      if (req.method !== 'GET' && req.method !== 'HEAD')
        return reply(res, 405, 'Method not allowed', { allow: 'GET' });
      if (url.pathname === '/') {
        const name = url.searchParams.get('exercise') ?? names[0];
        const version = compiled.get(name);
        if (version === undefined) return reply(res, 404, 'Unknown exercise');
        // Demo switch, so the example shows both modes. In production the policy comes from the server-side
        // assignment (the teacher set this attempt up as a test), never from the URL: a student could pick practice.
        const asked = url.searchParams.get('mode') ?? '';
        const mode = Object.hasOwn(policies, asked) ? asked : 'practice';
        const policy = policies[mode];
        // One attempt per page load; a real host would tie it to the signed-in student.
        const attempt = await attempts.create({ key: version.key, policy });
        const { viewHash } = version;
        const html = page({ title, name, names, mode, policy, viewHash, attemptId: attempt.id });
        return reply(res, 200, html, {
          'content-type': 'text/html; charset=utf-8',
          'cache-control': 'no-store',
        });
      }
      const view = /^\/v\/([0-9a-f]{64})\.html$/.exec(url.pathname);
      if (view !== null && views.has(view[1])) {
        return reply(res, 200, views.get(view[1]), {
          'content-type': 'text/html; charset=utf-8',
          'cache-control': 'public, max-age=31536000, immutable',
        });
      }
      const asset = await cdnFile(url.pathname);
      if (asset !== null) {
        return reply(res, 200, await readFile(asset), {
          'content-type': ASSET_TYPES[extname(url.pathname)],
          'cache-control': 'no-cache',
        });
      }
      return reply(res, 404, 'Not found');
    } catch (error) {
      console.error(error);
      return reply(res, 500, 'Internal server error');
    }
  };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (!existsSync(new URL('astrolabe-player.js', cdn))) {
    console.error('Build the bundles first: pnpm build (in the repository root).');
    process.exit(1);
  }
  let secret = process.env.ASTL_SECRET;
  if (!secret) {
    // Never a fixed fallback: with a known secret anyone can undo the keyed option shuffle and map opaque ids back
    // to source ids.
    secret = randomBytes(32);
    console.warn(
      'ASTL_SECRET is not set: using a random secret for this process, so views and ids change on every restart. ' +
        'Create one with `openssl rand -base64 32` and keep it.',
    );
  }
  const source = await readFile(new URL('./exercise.html', import.meta.url), 'utf8');
  const app = await createApp({ exercises: { exercise: source }, secret });
  const server = createServer(app);
  server.listen(Number(process.env.PORT ?? 8787), () => {
    console.log(`Astrolabe example: http://localhost:${server.address().port}/`);
  });
}
