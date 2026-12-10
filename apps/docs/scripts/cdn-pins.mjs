// The CDN addresses in the READMEs and the docs name the published minor version
// (`https://cdn.jsdelivr.net/npm/@astl/astrolabe@0.24/dist/cdn/astrolabe.js`), so a snippet copied from them loads
// the release they describe:
//   node apps/docs/scripts/cdn-pins.mjs           writes the current minor into every address (`pnpm fix`, and the
//                                                 version step of a release, scripts/version.mjs)
//   node apps/docs/scripts/cdn-pins.mjs --check   fails when an address names another version (`pnpm lint`)
//   --root <dir>                                  another folder with the same layout (tests)
// The version is the umbrella's (packages/astrolabe/package.json). Node built-ins only: the version step runs it.
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

const repoRoot = fileURLToPath(new URL('../../..', import.meta.url));

/** Files, and folders searched for `.md` and `.mdx`, whose CDN addresses follow the release. */
const PLACES = [
  'README.md',
  'RELEASING.md',
  'packages/astrolabe/README.md',
  'apps/docs/src/content/docs',
  'apps/docs/src/lib/examples.ts',
];
/** Written on every docs build and never committed: they take the version from the sources above. */
const GENERATED = [
  'apps/docs/src/content/docs/reference/generated',
  'apps/docs/src/content/docs/reference/api',
];
const PIN = /(cdn\.jsdelivr\.net\/npm\/@astl\/astrolabe@)\d+\.\d+(?=\/)/g;

/** `0.24` of `0.24.1`. */
export function minorOf(version) {
  const [major, minor] = String(version).split('.');
  return `${major}.${minor}`;
}

/** `text` with every CDN address of the umbrella naming `minor`. */
export function withPins(text, minor) {
  return text.replace(PIN, (_, prefix) => `${prefix}${minor}`);
}

function walk(root, path) {
  const full = join(root, path);
  if (!existsSync(full) || GENERATED.includes(path)) return [];
  if (!statSync(full).isDirectory()) return [path];
  return readdirSync(full)
    .sort()
    .flatMap((name) => {
      const child = `${path}/${name}`;
      return statSync(join(root, child)).isDirectory() || /\.mdx?$/.test(name) ? walk(root, child) : [];
    });
}

/** Each file under `root` whose addresses name another minor than the umbrella's, with its corrected text. */
export function stalePins(root = repoRoot) {
  const pkg = JSON.parse(readFileSync(join(root, 'packages/astrolabe/package.json'), 'utf8'));
  const minor = minorOf(pkg.version);
  const stale = [];
  for (const path of PLACES.flatMap((place) => walk(root, place))) {
    const text = readFileSync(join(root, path), 'utf8');
    const pinned = withPins(text, minor);
    if (pinned !== text) stale.push({ path, text: pinned });
  }
  return { minor, stale };
}

/** Writes the umbrella's minor into every address under `root`; returns the paths it changed. */
export function writePins(root = repoRoot) {
  const { stale } = stalePins(root);
  for (const { path, text } of stale) writeFileSync(join(root, path), text);
  return stale.map(({ path }) => path);
}

function main() {
  const { values } = parseArgs({ options: { check: { type: 'boolean' }, root: { type: 'string' } } });
  const root = values.root ?? repoRoot;
  const { minor, stale } = stalePins(root);
  const names = stale.map(({ path }) => relative(root, join(root, path))).join(', ');
  if (values.check) {
    if (stale.length === 0) return;
    console.error(
      `${names}: CDN addresses name another version than ${minor}. Run \`pnpm fix\` ` +
        '(node apps/docs/scripts/cdn-pins.mjs) and commit the result.',
    );
    process.exitCode = 1;
    return;
  }
  writePins(root);
  console.log(
    `cdn-pins: @astl/astrolabe@${minor}; ${stale.length === 0 ? 'every address was up to date' : `wrote ${names}`}`,
  );
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main();
