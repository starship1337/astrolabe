// The visual check (`pnpm check:visual`): every valid fixture of the gallery in every state, measured in the DOM and
// its computed styles (no screenshots), in the default look across the matrix's pairwise widths, themes and UI
// locales, and in the playful and notebook looks. The rules are in visual-rules.js (--rules lists them); accepted
// exceptions in check-visual-allow.mjs. Prints one line per failure and exits 1 when any is left, and a notice per
// content language this browser cannot hyphenate (headless Chromium on Linux has no Polish dictionary): `word-break`
// does not judge words in `hyphens: auto` boxes of such a language, which a reader's browser would hyphenate.
//
//   node check-visual.mjs [--fixture <name>] [--look default|playful|notebook] [--media screen|print] [--rule <name>]
//                         [--rules]
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { ALLOWED } from './check-visual-allow.mjs';
import { startGallery } from './gallery-page.mjs';

const { values } = parseArgs({
  options: {
    fixture: { type: 'string', default: '' },
    look: { type: 'string', default: '' },
    media: { type: 'string', default: '' },
    rule: { type: 'string', default: '' },
    rules: { type: 'boolean', default: false },
    allowed: { type: 'boolean', default: false },
  },
});

/**
 * The runs. The default look takes the matrix's pairwise plan: every (width, theme), (width, locale) and (theme,
 * locale) pair once, in 9 runs. The looks are off in hc: light and dark at both ends of the width range, the UI
 * locales alternating. One run prints (print media, at a page's width): what a page shows on paper.
 */
const RUNS = [
  { look: 'default', width: 320, theme: 'light', locale: 'pl' },
  { look: 'default', width: 320, theme: 'dark', locale: 'en' },
  { look: 'default', width: 320, theme: 'hc', locale: 'pl' },
  { look: 'default', width: 768, theme: 'light', locale: 'en' },
  { look: 'default', width: 768, theme: 'dark', locale: 'pl' },
  { look: 'default', width: 768, theme: 'hc', locale: 'en' },
  { look: 'default', width: 1280, theme: 'light', locale: 'pl' },
  { look: 'default', width: 1280, theme: 'dark', locale: 'en' },
  { look: 'default', width: 1280, theme: 'hc', locale: 'pl' },
  ...['playful', 'notebook'].flatMap((look) => [
    { look, width: 320, theme: 'light', locale: 'en' },
    { look, width: 320, theme: 'dark', locale: 'pl' },
    { look, width: 1280, theme: 'light', locale: 'pl' },
    { look, width: 1280, theme: 'dark', locale: 'en' },
  ]),
  { look: 'default', width: 768, theme: 'light', locale: 'pl', media: 'print' },
]
  .map((run) => ({ media: 'screen', ...run }))
  .filter((run) => values.look === '' || run.look === values.look)
  .filter((run) => values.media === '' || run.media === values.media);

const rulesScript = join(import.meta.dirname, 'visual-rules.js');
const allowed = (failure) =>
  ALLOWED.find(
    (entry) =>
      entry.rule === failure.rule &&
      (entry.type === undefined || entry.type === failure.type) &&
      (entry.fixture === undefined || entry.fixture === failure.fixture) &&
      (entry.width === undefined || entry.width === failure.width) &&
      (entry.element === undefined || failure.element.includes(entry.element)) &&
      (entry.detail === undefined || failure.detail.includes(entry.detail)),
  );

const gallery = await startGallery();
let failures = [];
let excused = 0;
/** Per language this browser cannot hyphenate, the words `word-break` did not judge (over every run). */
const unjudged = new Map();
try {
  if (values.rules) {
    const page = await gallery.browser.newPage();
    await page.addScriptTag({ path: rulesScript });
    const rules = await page.evaluate(() => window.astlVisualRules);
    for (const [name, text] of Object.entries(rules)) console.log(`${name.padEnd(15)} ${text}`);
    process.exit(0);
  }
  // Two pages at a time: each lays out every fixture in every state, which keeps a core busy.
  const queue = [...RUNS];
  const work = async () => {
    for (let run = queue.shift(); run !== undefined; run = queue.shift()) {
      const started = Date.now();
      const page = await gallery.open(
        {
          theme: run.theme,
          width: String(run.width),
          locale: run.locale,
          template: run.look === 'default' ? '' : run.look,
          fixture: values.fixture,
        },
        { width: Math.max(1440, run.width + 200), height: 1000 },
      );
      if (run.media === 'print') await page.emulateMedia({ media: 'print' });
      await page.addScriptTag({ path: rulesScript });
      // Media metadata and captions load lazily: give them a moment before they are judged.
      await page.waitForTimeout(500);
      const { failures: found, unhyphenated } = await page.evaluate(() => window.astlVisualCheck());
      await page.close();
      for (const [lang, words] of Object.entries(unhyphenated)) {
        unjudged.set(lang, (unjudged.get(lang) ?? 0) + words);
      }
      const lines = found
        .filter((f) => values.rule === '' || f.rule === values.rule)
        .map((f) => ({
          ...f,
          look: run.media === 'print' ? `${run.look} print` : run.look,
          theme: run.theme,
          width: run.width,
          locale: run.locale,
        }));
      const kept = lines.filter((f) => !allowed(f));
      excused += lines.length - kept.length;
      failures = failures.concat(values.allowed ? lines : kept);
      const seconds = ((Date.now() - started) / 1000).toFixed(0);
      console.error(
        `${run.look}${run.media === 'print' ? ' print' : ''} ${run.theme} ${run.width}px ${run.locale}: ${kept.length} failures (${seconds} s)`,
      );
    }
  };
  await Promise.all([work(), work()]);
} finally {
  await gallery.close();
}

const order = (f) => [f.rule, f.type, f.fixture, f.state, f.look, f.theme, f.width].join(' ');
failures.sort((a, b) => order(a).localeCompare(order(b)));
for (const f of failures) {
  console.log(
    [f.rule, f.type, f.fixture, f.state, f.look, f.theme, `${f.width}px`, f.locale, f.element, f.detail].join(
      '  ',
    ),
  );
}
for (const [lang, words] of [...unjudged].sort()) {
  console.log(
    `notice  word-break  this browser cannot hyphenate lang ${lang}: ${words} broken words in hyphens: auto boxes not judged`,
  );
}
const counts = Object.entries(Object.groupBy(failures, (f) => f.rule)).map(
  ([rule, list]) => `${rule} ${list.length}`,
);
console.log(
  `\n${failures.length} failures${counts.length ? ` (${counts.join(', ')})` : ''}, ${excused} allowed`,
);
process.exit(failures.length > 0 ? 1 : 0);
