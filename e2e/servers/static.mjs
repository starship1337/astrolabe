// Serves the repository root (examples load ../../packages/astrolabe/dist/cdn/*), for the e2e suite and for trying the static
// example by hand, plus one generated page per fixture at /e2e/fixtures/<type>/<name>.html: the fixture source pasted
// inside <astl-player locale="en">, the way an author writes a page for HTML with answers. `?locale=pl` sets
// another UI locale (the page path, and so the compile salt, stays the same).
import { readFile, stat } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, join, normalize } from 'node:path';
import { readFixture, repoRoot } from '../support/fixtures.mjs';
import { registerScript, testComponentSource } from './test-components.mjs';

const BUNDLE = '/packages/astrolabe/dist/cdn/astrolabe.js';
/** Fixtures of test-only components load this module instead of the bundle: it imports the bundle and adds them. */
const TEST_PAGE_SCRIPT = '/e2e/test-components.js';

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.map': 'application/json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
};
const FIXTURE_PAGE = /^\/e2e\/fixtures\/([a-z][a-z0-9-]*)\/([a-z0-9-]+)\.html$/;

function fixturePage(fixture, locale) {
  return `<!doctype html>
<html lang="${locale}">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>${fixture.id}</title>
    <link rel="icon" href="data:," />
    <script type="module" src="${fixture.testOnly ? TEST_PAGE_SCRIPT : BUNDLE}"></script>
    <style>
      astl-player:not(:defined) { visibility: hidden; }
      body { margin: 0; background: #f3f4f6; color: #16191d; font-family: system-ui, sans-serif; }
      main { max-inline-size: 760px; margin-inline: auto; padding-block: 24px; }
      h1 { margin: 0; padding-inline: 16px; font-size: 1.25rem; }
    </style>
  </head>
  <body>
    <main>
      <h1>${fixture.id}</h1>
      <astl-player locale="${locale}">
${fixture.source}
      </astl-player>
    </main>
  </body>
</html>
`;
}

const server = createServer(async (req, res) => {
  const reply = (status, body, headers = {}) => {
    res.writeHead(status, {
      'content-type': 'text/plain; charset=utf-8',
      'cache-control': 'no-store',
      ...headers,
    });
    res.end(body);
  };
  try {
    const url = new URL(req.url ?? '/', 'http://localhost');
    const path = decodeURIComponent(url.pathname);
    if (path === TEST_PAGE_SCRIPT) {
      return reply(200, registerScript(BUNDLE, { compile: true }), { 'content-type': TYPES['.js'] });
    }
    const component = await testComponentSource(path);
    if (component !== null) return reply(200, component, { 'content-type': TYPES['.js'] });
    const generated = FIXTURE_PAGE.exec(path);
    if (generated !== null) {
      return reply(
        200,
        fixturePage(
          readFixture(generated[1], generated[2]),
          url.searchParams.get('locale') === 'pl' ? 'pl' : 'en',
        ),
        {
          'content-type': TYPES['.html'],
        },
      );
    }
    let file = normalize(join(repoRoot, path));
    if (!file.startsWith(repoRoot)) return reply(403, 'Forbidden');
    if ((await stat(file)).isDirectory()) {
      if (!url.pathname.endsWith('/')) return reply(301, '', { location: `${url.pathname}/` });
      file = join(file, 'index.html');
    }
    return reply(200, await readFile(file), {
      'content-type': TYPES[extname(file)] ?? 'application/octet-stream',
    });
  } catch {
    return reply(404, 'Not found');
  }
});

const port = Number(process.env.PORT ?? 4317);
server.listen(port, () => console.log(`static server: http://localhost:${port}/`));
