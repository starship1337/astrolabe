// Screenshots of the gallery for visual review (not committed baselines): every fixture x state x theme at two
// widths, one PNG per figure, plus one contact sheet per fixture and width (themes as rows, states as columns).
//
//   node shoot.mjs [--out <dir>] [--widths 1280,390] [--themes light,dark,hc] [--locale pl] [--fixture <name>]
//                  [--template <name>]   (a built-in style template as every player's default)
//
// Starts its own Vite server on a free port. Output: <out>/<width>/<theme>/<fixture>--<state>[--page-<n>].png and
// <out>/sheets/<width>--<fixture>.png.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { startGallery } from './gallery-page.mjs';

const { values } = parseArgs({
  options: {
    out: { type: 'string', default: join(import.meta.dirname, 'shots') },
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

const gallery = await startGallery();
/** Shot files per fixture and width: { [width]: { [fixture]: { [theme]: [{ label, file }] } } }. */
const shots = {};
let count = 0;
try {
  for (const width of widths) {
    for (const theme of themes) {
      const { locale, fixture: only, template } = values;
      const page = await gallery.open({ theme, width: String(width), locale, fixture: only, template });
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
  const page = await gallery.browser.newPage({ viewport: { width: 800, height: 600 }, deviceScaleFactor: 1 });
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
  await gallery.close();
}
console.log(`${count} screenshots in ${out}`);
