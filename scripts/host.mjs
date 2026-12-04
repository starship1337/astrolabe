// `pnpm host`: examples/host-app installed and checked the way a host installs a release, outside this repository.
// Builds, packs the ten public packages as the release does (pack.mjs), copies the example into a new folder under the
// system's temporary folder, points every @astl/* package there at the tarballs (pnpm overrides, so the packages they
// depend on come from the tarballs too), installs it with the example's own pnpm settings and lockfile, then runs the
// example's own scripts: typecheck, seed, build, test, e2e (Playwright on the built app) and smoke:dev (the pages on
// Vite's dev server). Prints the time of each step; exits 1 when one fails.
//
//   --published   the versions the example pins, from npm, with its lockfile as it is: no build, no tarballs
//   --node        the steps in Node only, without a browser: no e2e, no smoke:dev
//   --keep        keeps the folder and prints how to start the app there
import { spawnSync } from 'node:child_process';
import { appendFileSync, cpSync, existsSync, mkdtempSync, readFileSync, realpathSync, rmSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join, relative, sep } from 'node:path';
import { packPublicPackages } from './pack.mjs';

const root = new URL('..', import.meta.url).pathname;
const example = join(root, 'examples', 'host-app');
const FLAGS = ['--published', '--node', '--keep'];
const args = process.argv.slice(2);
const unknown = args.filter((arg) => !FLAGS.includes(arg));
if (unknown.length > 0) {
  console.error(`Unknown option ${unknown.join(' ')}. Usage: pnpm host [--published] [--node] [--keep]`);
  process.exit(2);
}
// The app runs its TypeScript in Node, which strips the types on its own from 22.18 on.
const [major = 0, minor = 0] = process.versions.node.split('.').map(Number);
if (major < 22 || (major === 22 && minor < 18)) {
  console.error(
    `pnpm host needs Node 22.18 or later (this is ${process.versions.node}): the app runs TypeScript in Node.`,
  );
  process.exit(2);
}
const published = args.includes('--published');
const nodeOnly = args.includes('--node');
const keep = args.includes('--keep');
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
function step(name, body) {
  console.log(`\n> ${name}`);
  const started = performance.now();
  try {
    return body();
  } finally {
    times.push([name, (performance.now() - started) / 1000]);
  }
}

const pin = JSON.parse(readFileSync(join(example, 'package.json'), 'utf8')).dependencies['@astl/astrolabe'];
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
    step('build packages', () => run(root, process.execPath, ['--run', 'build']));
    tarballs = step('pack', () => packPublicPackages(root, join(work, 'tarballs')));
  }

  step('copy', () => {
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

  step('install', () => {
    // A candidate changes the lockfile (the tarballs); a release installs exactly what it locks.
    run(app, 'pnpm', ['install', published ? '--frozen-lockfile' : '--no-frozen-lockfile']);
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
    step(script, () => run(app, process.execPath, ['--run', script]));
  if (!nodeOnly) {
    for (const script of ['e2e', 'smoke:dev']) {
      const port = String(await freePort());
      step(script, () => run(app, process.execPath, ['--run', script], { PORT: port }));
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
