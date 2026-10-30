// Screenshots of the gallery for visual review (not committed baselines): every fixture x state x theme at two
// widths, one PNG per figure, plus one contact sheet per fixture and width (themes as rows, states as columns).
//
//   node shoot.mjs [--out <dir>] [--widths 1280,390] [--themes light,dark,hc] [--locale pl] [--fixture <name>]
//                  [--template <name>]   (a built-in style template as every player's default)
//
// Starts its own Vite server on a free port. Output: <out>/<width>/<theme>/<fixture>--<state>[--page-<n>].png and
// <out>/sheets/<width>--<fixture>.png.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { chromium } from 'playwright';
import { createServer } from 'vite';

const root = dirname(fileURLToPath(import.meta.url));
const { values } = parseArgs({
  options: {
    out: { type: 'string', default: join(root, 'shots') },
    widths: { type: 'string', default: '1280,390' },
    themes: { type: 'string', default: 'light,dark,hc' },
    locale: { type: 'string', default: 'en' },
    fixture: { type: 'string', default: '' },
    template: { type: 'string', default: '' },
  },
});
const out = resolve(values.out);
const widths = values.widths.split(',').map(Number);
const themes = values.themes.split(',');

// Port 0: the OS picks a free port, so this never collides with another dev server. No watcher and no HMR: an edit
// elsewhere in the repository must not reload the page halfway through the screenshots.
const server = await createServer({
  root,
  configFile: join(root, 'vite.config.ts'),
  server: { port: 0, hmr: false, watch: null },
  logLevel: 'warn',
});
await server.listen();
const base = server.resolvedUrls?.local[0];
if (!base) throw new Error('vite did not report a URL');
// The address the fixtures name their pictures on, from its TypeScript module (through Vite, like the gallery).
const components = join(root, '../../packages/components/src');
const { FIXTURE_ASSETS } = await server.ssrLoadModule(join(components, 'testing/assets.ts'));

const browser = await chromium.launch();
/** Shot files per fixture and width: { [width]: { [fixture]: { [theme]: [{ label, file }] } } }. */
const shots = {};
let count = 0;
try {
  for (const width of widths) {
    for (const theme of themes) {
      const page = await browser.newPage({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 1 });
      // The picture and media fixtures name their files on an address that never resolves; they are files of the
      // fixture folders, found by the path alone (a query, such as a video's `?part=1`, names no file).
      await page.route(`${FIXTURE_ASSETS}**`, (route) =>
        route.fulfill({
          path: join(components, decodeURIComponent(new URL(route.request().url()).pathname)),
        }),
      );
      const errors = [];
      page.on('pageerror', (error) => errors.push(error.message));
      page.on('console', (message) => {
        if (message.type() === 'error') errors.push(message.text());
      });
      const query = new URLSearchParams({ theme, width: String(width), locale: values.locale });
      if (values.fixture) query.set('fixture', values.fixture);
      if (values.template) query.set('template', values.template);
      await page.goto(`${base}?${query}`);
      await page.waitForFunction(() => document.body.dataset.ready === 'true', null, { timeout: 120_000 });
      if (errors.length > 0) throw new Error(`gallery errors (${width}px, ${theme}):\n${errors.join('\n')}`);
      const dir = join(out, String(width), theme);
      mkdirSync(dir, { recursive: true });
      for (const figure of await page.locator('figure.state').all()) {
        const { fixture, state, page: pageNumber } = await figure.evaluate((el) => ({ ...el.dataset }));
        const pages = await page
          .locator(`figure.state[data-fixture="${fixture}"][data-state="${state}"]`)
          .count();
        const label = pages > 1 ? `${state}, page ${pageNumber}` : state;
        const file = join(dir, `${fixture}--${state}${pages > 1 ? `--page-${pageNumber}` : ''}.png`);
        await figure.screenshot({ path: file, animations: 'disabled' });
        shots[width] ??= {};
        shots[width][fixture] ??= {};
        shots[width][fixture][theme] ??= [];
        shots[width][fixture][theme].push({ label, file });
        count++;
      }
      await page.close();
    }
  }

  // Contact sheets for reviewing at a glance: per fixture and width, themes as rows and states as columns; one sheet
  // per theme when the rows would be too tall to read once scaled down.
  const sheets = join(out, 'sheets');
  mkdirSync(sheets, { recursive: true });
  const page = await browser.newPage({ viewport: { width: 800, height: 600 }, deviceScaleFactor: 1 });
  const image = (file) => `<img src="data:image/png;base64,${readFileSync(file).toString('base64')}">`;
  const sheet = async (title, rows, file) => {
    const body = rows
      .map(
        ([theme, figures]) =>
          `<tr><th>${theme}</th>${figures.map((f) => `<td>${image(f.file)}</td>`).join('')}</tr>`,
      )
      .join('');
    await page.setContent(
      `<style>body{margin:8px;font:13px system-ui;background:#fff}h1{font-size:16px;margin:0 0 4px}table{border-collapse:collapse}th{writing-mode:vertical-rl;padding:2px}td{vertical-align:top;padding:2px}img{display:block}</style><h1>${title}</h1><table>${body}</table>`,
    );
    await page.screenshot({ path: file, fullPage: true });
  };
  for (const [width, fixtures] of Object.entries(shots)) {
    for (const [fixture, byTheme] of Object.entries(fixtures)) {
      const rows = Object.entries(byTheme);
      await sheet(`${fixture} at ${width}px`, rows, join(sheets, `${width}--${fixture}.png`));
      const height = await page.evaluate(() => document.documentElement.scrollHeight);
      if (rows.length > 1 && height > 2400) {
        for (const row of rows)
          await sheet(
            `${fixture} at ${width}px, ${row[0]}`,
            [row],
            join(sheets, `${width}--${fixture}--${row[0]}.png`),
          );
      }
    }
  }
  await page.close();
  writeFileSync(join(out, 'index.json'), `${JSON.stringify(shots, null, 2)}\n`);
} finally {
  await browser.close();
  await server.close();
}
console.log(`${count} screenshots in ${out}`);
