// astrolabe-player.js is for HTML + backend: it must not contain the engine (parse5, compile, grade, localChecker,
// the HMAC id derivation) or any interaction definition. Minifying renames functions, so the check reads the module
// paths in the source map and string literals that survive minification. astrolabe.js must contain the same markers,
// otherwise the markers are stale and the check would prove nothing. Prints raw and gzip sizes. Exits 1 on a problem.
import { readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';

const dist = new URL('../dist/', import.meta.url);
const read = (name) => readFileSync(new URL(name, dist), 'utf8');

/** Source map entries that are answer logic. */
const SOURCES = [
  ['engine sources', /\/engine\/src\//],
  ['parse5', /\/parse5\//],
  ['an interaction definition', /\/definition\.ts$/],
];
/** Literals from the engine (HMAC ids, localChecker, createEngine), parse5 and the in-browser compiler. */
const TEXTS = [
  'HMAC',
  'localChecker: invalid answer key',
  'Engine secret must be',
  'eof-in-tag',
  'astrolabe-in-browser-key',
];

function markers(name) {
  const code = read(name);
  const { sources } = JSON.parse(read(`${name}.map`));
  return [
    ...SOURCES.filter(([, re]) => sources.some((s) => re.test(s))).map(([what]) => what),
    ...TEXTS.filter((text) => code.includes(text)).map((text) => `"${text}"`),
  ];
}

const problems = [];
const leaked = markers('astrolabe-player.js');
if (leaked.length > 0) problems.push(`astrolabe-player.js contains answer logic: ${leaked.join(', ')}`);
const expected = SOURCES.length + TEXTS.length;
const full = markers('astrolabe.js');
if (full.length !== expected)
  problems.push(`astrolabe.js has ${full.length} of ${expected} markers: update the check`);

for (const name of ['astrolabe.js', 'astrolabe-player.js', 'astrolabe.css']) {
  const bytes = readFileSync(new URL(name, dist));
  const kib = (n) => `${(n / 1024).toFixed(1)} KiB`;
  console.log(
    `${name.padEnd(20)} ${kib(bytes.length).padStart(10)} raw ${kib(gzipSync(bytes, { level: 9 }).length).padStart(10)} gzip`,
  );
}

if (problems.length > 0) {
  console.error(problems.join('\n'));
  process.exit(1);
}
console.log('player bundle ok: no engine, no definitions');
