// The script-tag bundles in dist/cdn/, checked through Vite's manifest over static and dynamic imports. Minifying
// renames functions, so the markers are module paths from the source maps and string literals that survive
// minification.
// - Nothing reachable from astrolabe-player.js (HTML + backend) is answer logic: no engine, parse5 or component
//   definition. astrolabe.js must reach every marker, otherwise the markers are stale and the check proves nothing.
// - No bundle reaches editor code (TipTap, ProseMirror, an editor package).
// - No chunk imports an entry: a page that loads astrolabe.js?v=2 would get a second instance of it.
// - Elements are lazy: no entry loads an element.ts up front, each built-in has its own chunk.
// - Budgets: astrolabe-player.js's first load, and what each element adds to it.
// Prints raw and gzip sizes. Exits 1 on a problem.
import { readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';

const dist = new URL('../dist/cdn/', import.meta.url);
const read = (file) => readFileSync(new URL(file, dist));
/** Chunk records by manifest key: `file`, `isEntry`, `imports` and `dynamicImports` (keys), `src`. */
const manifest = JSON.parse(read('.vite/manifest.json'));

/** Source map entries that are answer logic. */
const ANSWER_SOURCES = [
  ['engine sources', /\/engine\/src\//],
  ['parse5', /\/parse5\//],
  ['a component definition', /\/definitions?\.ts$/],
];
/** Literals from the engine (HMAC ids, localChecker, createEngine), parse5 and the in-browser compiler. */
const ANSWER_TEXTS = [
  'HMAC',
  'localChecker: invalid answer key',
  'Engine secret must be',
  'eof-in-tag',
  'astrolabe-in-browser-key',
];
/** A component's element module: lazy, never in a first load. */
const ELEMENT = /\/components\/src\/([a-z][a-z0-9-]*)\/element\.ts$/;
const KIB = 1024;
const BUDGETS = {
  firstLoad: { raw: 90 * KIB, gzip: 30 * KIB },
  element: { raw: 32 * KIB, gzip: 10 * KIB },
};
const EDITOR_SOURCES = [
  ['TipTap', /\/@tiptap\//],
  ['ProseMirror', /\/prosemirror-/],
  ['an editor package', /\/editor[^/]*\/src\//],
];

/** Manifest keys reachable from `key` through static imports, and dynamic ones too when `dynamic`. */
function closure(key, dynamic) {
  const seen = new Set();
  const visit = (k) => {
    if (seen.has(k)) return;
    seen.add(k);
    const chunk = manifest[k];
    for (const next of [...(chunk.imports ?? []), ...(dynamic ? (chunk.dynamicImports ?? []) : [])])
      visit(next);
  };
  visit(key);
  return seen;
}

const files = (keys) => [...keys].map((k) => manifest[k].file);
const sourcesOf = (file) => JSON.parse(read(`${file}.map`)).sources;

/** The markers found in these chunks. */
function markers(keys, sources, texts = []) {
  const all = files(keys).flatMap(sourcesOf);
  const code = files(keys)
    .map((file) => read(file).toString('utf8'))
    .join('\n');
  return [
    ...sources.filter(([, re]) => all.some((s) => re.test(s))).map(([what]) => what),
    ...texts.filter((text) => code.includes(text)).map((text) => `"${text}"`),
  ];
}

const kib = (n) => `${(n / 1024).toFixed(1)} KiB`;
/** Raw and gzip bytes of these files (each file is fetched and compressed on its own). */
function size(list) {
  let raw = 0;
  let gzip = 0;
  for (const file of list) {
    const bytes = read(file);
    raw += bytes.length;
    gzip += gzipSync(bytes, { level: 9 }).length;
  }
  return { raw, gzip, text: `${kib(raw).padStart(10)} raw ${kib(gzip).padStart(10)} gzip` };
}

const problems = [];
const entries = new Map(
  Object.entries(manifest)
    .filter(([, chunk]) => chunk.isEntry)
    .map(([key, chunk]) => [chunk.file, key]),
);
const entry = (file) => {
  const key = entries.get(file);
  if (key === undefined) throw new Error(`no entry ${file} in the manifest`);
  return key;
};
const player = entry('astrolabe-player.js');
const full = entry('astrolabe.js');

const leaked = markers(closure(player, true), ANSWER_SOURCES, ANSWER_TEXTS);
if (leaked.length > 0) problems.push(`astrolabe-player.js reaches answer logic: ${leaked.join(', ')}`);
const expected = ANSWER_SOURCES.length + ANSWER_TEXTS.length;
const found = markers(closure(full, true), ANSWER_SOURCES, ANSWER_TEXTS);
if (found.length !== expected) {
  problems.push(`astrolabe.js reaches ${found.length} of ${expected} answer-logic markers: update the check`);
}
for (const [file, key] of entries) {
  const editor = markers(closure(key, true), EDITOR_SOURCES);
  if (editor.length > 0) problems.push(`${file} reaches editor code: ${editor.join(', ')}`);
}
for (const chunk of Object.values(manifest)) {
  for (const imported of [...(chunk.imports ?? []), ...(chunk.dynamicImports ?? [])]) {
    if (manifest[imported]?.isEntry)
      problems.push(`${chunk.file} imports the entry ${manifest[imported].file}`);
  }
}

for (const [file, key] of entries) {
  const eager = files(closure(key, false))
    .flatMap(sourcesOf)
    .filter((source) => ELEMENT.test(source));
  if (eager.length > 0) problems.push(`${file} loads elements up front: ${eager.join(', ')}`);
}
const elements = Object.entries(manifest).filter(
  ([, chunk]) => chunk.isDynamicEntry && ELEMENT.test(`/${chunk.src}`),
);
if (elements.length === 0) problems.push('no element chunks: the built-in elements are not lazy');

const over = (what, { raw, gzip }, budget) => {
  if (raw > budget.raw || gzip > budget.gzip) {
    problems.push(
      `${what}: ${kib(raw)} raw / ${kib(gzip)} gzip, over ${kib(budget.raw)} / ${kib(budget.gzip)}`,
    );
  }
};
for (const [file, key] of entries) {
  const first = size(files(closure(key, false)));
  console.log(`${file.padEnd(24)} first load ${first.text}`);
  if (key === player) over(`${file} first load`, first, BUDGETS.firstLoad);
}
const loaded = new Set(files(closure(player, false)));
for (const [key, chunk] of elements) {
  // What the element adds once the player is loaded: its chunk and the chunks only it needs.
  const own = size(files(closure(key, false)).filter((file) => !loaded.has(file)));
  const type = ELEMENT.exec(`/${chunk.src}`)?.[1];
  console.log(`${`  + ${type}`.padEnd(24)}            ${own.text}`);
  over(`the ${type} element`, own, BUDGETS.element);
}
console.log(`${'astrolabe.css'.padEnd(24)}            ${size(['astrolabe.css']).text}`);

if (problems.length > 0) {
  console.error(problems.join('\n'));
  process.exit(1);
}
console.log(
  'bundles ok: no answer logic in astrolabe-player.js, no editor code, no chunk imports an entry, lazy elements within budget',
);
