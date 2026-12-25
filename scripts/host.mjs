// `pnpm host`: examples/host-app installed and checked the way a host installs a release, outside this repository.
// Builds, packs the ten public packages as the release does (pack.mjs), copies the example into a new folder under the
// system's temporary folder, points every @astl/* package there at the tarballs (pnpm overrides, so the packages they
// depend on come from the tarballs too), installs it with the example's own pnpm settings, then runs the
// example's own scripts: typecheck, seed, build, test, e2e (Playwright on the built app) and smoke:dev (the pages on
// Vite's dev server). Prints the time of each step; exits 1 when one fails.
//
//   --published   the version the example pins, from npm: no build, no tarballs
//   --wait <min>  with --published, first waits until npm serves the pinned version of every public package, at most
//                 that many minutes (after a release: release.yml)
//   --node        the steps in Node only, without a browser: no e2e, no smoke:dev
//   --keep        keeps the folder and prints how to start the app there
//   --optional    on a Node older than the app needs, says so in one line and passes (pnpm check)
import { spawnSync } from 'node:child_process';
import {
  appendFileSync,
  cpSync,
  existsSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  realpathSync,
  rmSync,
} from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join, relative, sep } from 'node:path';
import { parseArgs } from 'node:util';
import { packPublicPackages } from './pack.mjs';

const root = new URL('..', import.meta.url).pathname;
const example = join(root, 'examples', 'host-app');
const USAGE = 'Usage: pnpm host [--published [--wait <minutes>]] [--node] [--keep] [--optional]';
let options;
try {
  ({ values: options } = parseArgs({
    options: {
      published: { type: 'boolean', default: false },
      wait: { type: 'string', default: '0' },
      node: { type: 'boolean', default: false },
      keep: { type: 'boolean', default: false },
      optional: { type: 'boolean', default: false },
    },
  }));
} catch (error) {
  console.error(`${error.message}\n${USAGE}`);
  process.exit(2);
}
const wait = Number(options.wait);
if (!Number.isFinite(wait) || wait < 0 || (wait > 0 && !options.published)) {
  console.error(`--wait takes minutes, with --published only.\n${USAGE}`);
  process.exit(2);
}
// The app runs its TypeScript in Node, which strips the types on its own from 22.18 on.
const [major = 0, minor = 0] = process.versions.node.split('.').map(Number);
if (major < 22 || (major === 22 && minor < 18)) {
  const why = `the host app needs Node 22.18 or later (this is ${process.versions.node}): it runs TypeScript in Node.`;
  if (options.optional) {
    console.log(`pnpm host skipped: ${why}`);
    process.exit(0);
  }
  console.error(`pnpm host: ${why}`);
  process.exit(2);
}
const { published, node: nodeOnly, keep } = options;
/** What the example's own folder holds but a fresh checkout of it would not. */
const NOT_COPIED = new Set(['node_modules', 'dist', 'data', 'test-results', 'playwright-report']);
/** The app's port when started by hand: next to the node-server example's 8787. */
const PORT = 8789;

// The steps run as in a host's own shell: without what `pnpm host` puts into this script's environment (npm_config_*
// and the rest), which would carry this repository's settings into the app's install.
const env = Object.fromEntries(
  Object.entries(process.env).filter(
    ([name]) => !name.startsWith('npm_') && name !== 'PNPM_SCRIPT_SRC_DIR' && name !== 'INIT_CWD',
  ),
);

/** Runs a command with its output shown, with more environment if given; throws when it fails. */
function run(cwd, command, args, more = {}) {
  const result = spawnSync(command, args, { cwd, env: { ...env, ...more }, stdio: 'inherit' });
  if (result.status !== 0)
    throw new Error(`${[command, ...args].join(' ')} failed (${result.status ?? result.signal})`);
}

/** A TCP port nothing listens on now: the e2e server's, so that no other server on this machine is in the way. */
const freePort = () =>
  new Promise((resolve, reject) => {
    const probe = createServer();
    probe.on('error', reject);
    probe.listen(0, () => {
      const { port } = probe.address();
      probe.close(() => resolve(port));
    });
  });

const times = [];
async function step(name, body) {
  console.log(`\n> ${name}`);
  const started = performance.now();
  try {
    return await body();
  } finally {
    times.push([name, (performance.now() - started) / 1000]);
  }
}

/** The names of the public packages, which a release publishes together at one version. */
const publicPackages = () =>
  readdirSync(join(root, 'packages'))
    .map((folder) => JSON.parse(readFileSync(join(root, 'packages', folder, 'package.json'), 'utf8')))
    .filter((manifest) => !manifest.private)
    .map((manifest) => manifest.name);

/**
 * Until the npm registry lists `version` of every public package in the document pnpm resolves from (the abbreviated
 * one) and serves its tarball; each takes some minutes after a publish. The version's own address answers sooner than
 * the document (0.18.1's host job failed with ERR_PNPM_NO_MATCHING_VERSION), and the document lists a version before
 * its tarball is there (0.35.0's failed on a 404 of one).
 */
async function waitForNpm(version, minutes) {
  const names = publicPackages();
  const deadline = Date.now() + minutes * 60_000;
  for (;;) {
    const missing = [];
    for (const name of names) {
      const response = await fetch(`https://registry.npmjs.org/${name.replace('/', '%2f')}`, {
        headers: { accept: 'application/vnd.npm.install-v1+json' },
      });
      const tarball = response.ok && (await response.json()).versions?.[version]?.dist.tarball;
      if (!tarball || !(await fetch(tarball, { method: 'HEAD' })).ok) missing.push(name);
    }
    if (missing.length === 0) return console.log(`npm serves ${version} of all ${names.length} packages`);
    if (Date.now() > deadline)
      throw new Error(`after ${minutes} minutes npm still has no ${version} of ${missing.join(', ')}`);
    console.log(`npm has no ${version} of ${missing.length} of ${names.length} packages yet; again in 20 s`);
    await new Promise((resolve) => setTimeout(resolve, 20_000));
  }
}

const manifest = (path) => JSON.parse(readFileSync(join(root, path), 'utf8'));
const { dependencies, devDependencies } = manifest('examples/host-app/package.json');
const pin = dependencies['@astl/astrolabe'];
// The pin is the repository's version: the release's version step (scripts/version.mjs) moves both at once.
const version = manifest('packages/astrolabe/package.json').version;
if (!published && pin !== version) {
  console.error(
    `examples/host-app pins @astl/astrolabe ${pin}, but the packages are at ${version}: ` +
      'version the packages with `node scripts/version.mjs`, which moves the pin too.',
  );
  process.exit(1);
}
// Its tools are the catalog's (pnpm-workspace.yaml): the browser of its Playwright is the one CI installs.
const catalog = readFileSync(join(root, 'pnpm-workspace.yaml'), 'utf8');
const drift = Object.entries(devDependencies).filter(
  ([name, range]) => !new RegExp(`^  '?${name}'?: ${range.replaceAll('.', '\\.')}$`, 'm').test(catalog),
);
if (drift.length > 0) {
  console.error(
    `examples/host-app pins ${drift.map(([name, range]) => `${name} ${range}`).join(', ')}, not the catalog's ` +
      'versions in pnpm-workspace.yaml: keep them the same.',
  );
  process.exit(1);
}
const work = mkdtempSync(join(realpathSync(tmpdir()), 'astrolabe-host-'));
const app = join(work, 'app');
let failed = null;
try {
  console.log(
    published
      ? `host example on @astl/astrolabe ${pin} from npm, in ${app}`
      : `host example on this checkout's packages, packed, in ${app}`,
  );
  let tarballs = [];
  if (!published) {
    await step('build packages', () => run(root, process.execPath, ['--run', 'build']));
    tarballs = await step('pack', () => packPublicPackages(root, join(work, 'tarballs')));
  } else if (wait > 0) await step('wait for npm', () => waitForNpm(pin, wait));

  await step('copy', () => {
    cpSync(example, app, {
      recursive: true,
      filter: (path) => !NOT_COPIED.has(relative(example, path).split(sep)[0] ?? ''),
    });
    if (tarballs.length === 0) return;
    // The example's own settings stay; the overrides come on top, for direct and indirect dependencies alike.
    const lines = tarballs.map(({ name, tarball }) => `  '${name}': 'file:${tarball}'`);
    appendFileSync(
      join(app, 'pnpm-workspace.yaml'),
      `\n# scripts/host.mjs: every @astl/* package from this checkout's tarballs.\noverrides:\n${lines.join('\n')}\n`,
    );
  });

  await step('install', () => {
    // The example has no lockfile (its .gitignore says why): pnpm resolves, where CI would ask for a frozen one.
    run(app, 'pnpm', ['install', '--no-frozen-lockfile']);
    // What got installed, by the lockfile's package keys ('@astl/core@0.4.2', '@astl/core@file:../tarballs/core.tgz').
    const lock = readFileSync(join(app, 'pnpm-lock.yaml'), 'utf8');
    const resolved = new Map(
      [...lock.matchAll(/^ {2}'(@astl\/[a-z-]+)@([^']+)':$/gm)].map((m) => [m[1], m[2]]),
    );
    const wrong = [...resolved]
      .filter(([, spec]) => (published ? spec !== pin : !spec.startsWith('file:../tarballs/')))
      .map(([name, spec]) => `${name}@${spec}`);
    if (resolved.size === 0 || wrong.length > 0)
      throw new Error(
        `the lockfile has ${wrong.join(', ') || 'no @astl/* package'}, not the packages under test`,
      );
    console.log(
      `${resolved.size} @astl/* packages, all ${published ? `${pin} from npm` : 'from the tarballs'}`,
    );
  });

  for (const script of ['typecheck', 'seed', 'build', 'test'])
    await step(script, () => run(app, process.execPath, ['--run', script]));
  if (!nodeOnly) {
    for (const script of ['e2e', 'smoke:dev']) {
      const port = String(await freePort());
      await step(script, () => run(app, process.execPath, ['--run', script], { PORT: port }));
    }
  }
} catch (error) {
  failed = error;
} finally {
  console.log('');
  for (const [name, seconds] of times)
    console.log(`  ${name.padEnd(14)} ${seconds.toFixed(1).padStart(6)} s`);
  if (failed !== null) {
    console.error(`host example failed at ${times.at(-1)?.[0]}: ${failed.message}`);
    process.exitCode = 1;
    // What Playwright saw (traces, screenshots), where CI uploads it: test-results/host.
    const results = join(root, 'test-results', 'host');
    rmSync(results, { recursive: true, force: true });
    if (existsSync(join(app, 'test-results'))) {
      cpSync(join(app, 'test-results'), results, { recursive: true });
      console.error(`Playwright's results: ${relative(root, results)}`);
    }
  } else
    console.log(
      `host example ok (${published ? `${pin} from npm` : 'this checkout'}${nodeOnly ? ', Node part' : ''})`,
    );
  if (keep) {
    console.log(`kept ${work}; start the app with:\n  cd ${app} && PORT=${PORT} node --run start`);
    console.log(`then open http://localhost:${PORT}/ and http://localhost:${PORT}/author`);
  } else rmSync(work, { recursive: true, force: true });
}
