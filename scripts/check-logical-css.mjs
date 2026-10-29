// CSS in shipped packages: logical properties only (RTL safety), and no comments inside css`` literals (they ship to
// every user; notes go in JS comments between css parts). Exits 1 on any problem.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

const root = new URL('..', import.meta.url).pathname;
const PHYSICAL = [
  /\b(margin|padding|border)-(left|right)\b/,
  /\btext-align\s*:\s*(left|right)\b/,
  /\bfloat\s*:\s*(left|right)\b/,
  /(^|[\s;{])(left|right)\s*:\s*-?[\d.]+(px|rem|em|%)/,
  /\bborder-(top|bottom)-(left|right)-radius\b/,
];
/** A css`` tagged literal; `${}` expressions without nested braces are part of it. */
const CSS_LITERAL = /(?<![\w$`])css`((?:\\[\s\S]|\$\{[^}]*\}|[^`\\])*)`/g;
/** Files that still have notes inside css literals, in other agents' areas: remove each entry once its notes move. */
const NOTES_PENDING = new Set([
  'packages/editor/src/elements/inspector.ts',
  'packages/editor/src/elements/styles.ts',
  'packages/editor-tiptap/src/styles.ts',
]);

function files(dir) {
  const out = [];
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (name === 'node_modules' || name === 'dist' || name === 'testing') continue;
    if (statSync(p).isDirectory()) out.push(...files(p));
    else if (/\.(ts|css)$/.test(name) && !/\.test\.ts$/.test(name)) out.push(p);
  }
  return out;
}

const physical = [];
const notes = [];
for (const pkg of readdirSync(join(root, 'packages'))) {
  for (const file of files(join(root, 'packages', pkg, 'src'))) {
    const rel = relative(root, file);
    const src = readFileSync(file, 'utf8');
    src.split('\n').forEach((line, i) => {
      if (PHYSICAL.some((re) => re.test(line))) physical.push(`${rel}:${i + 1}: ${line.trim()}`);
    });
    if (NOTES_PENDING.has(rel)) continue;
    for (const m of src.matchAll(CSS_LITERAL)) {
      for (const c of m[1].matchAll(/\/\*/g)) {
        const at = m.index + 'css`'.length + c.index;
        notes.push(`${rel}:${src.slice(0, at).split('\n').length}`);
      }
    }
  }
}
if (physical.length > 0) {
  console.error(`Physical CSS properties (use logical ones):\n${physical.map((p) => `  ${p}`).join('\n')}`);
}
if (notes.length > 0) {
  console.error(
    `Comments inside css literals (move them to JS comments between css parts):\n${notes.map((p) => `  ${p}`).join('\n')}`,
  );
}
if (physical.length + notes.length > 0) process.exit(1);
console.log('logical css ok, no comments in css literals');
