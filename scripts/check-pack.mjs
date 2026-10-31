// What npm users get. Packs every public package the way the release does (`pnpm pack`, as Changesets runs it),
// extracts the tarballs into a temporary node_modules and checks them: the files (no tests, test helpers, fixtures
// or build caches, except the conformance fixtures of @astrolabe/components), the manifest, that every exports and
// types target exists, and that every entry a server can load imports in Node from the tarballs, with `astl` run
// from its tarball. Needs `pnpm build` first (`pnpm check:pack` does both); `--keep` keeps the temporary folder.
// Exits 1 on any problem.
import { execFileSync, spawnSync } from 'node:child_process';
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  realpathSync,
  rmSync,
  statSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, relative, sep } from 'node:path';

const root = new URL('..', import.meta.url).pathname;
const REPOSITORY = 'git+https://github.com/starship1337/astrolabe.git';
const HOMEPAGE = 'https://astrolabe.starship.education';
const NODE_ENGINE = '>=22.12';
/** The third-party runtime dependencies a package may have. Anything else is a mistake (very-nice-mermaid, say). */
const THIRD_PARTY = /^(?:lit|parse5|@tiptap\/(?:core|pm|starter-kit))$/;
/** Entries that need a DOM when they load; the browser tests import them. */
const BROWSER_ONLY = new Set(['@astrolabe/editor-tiptap/tiptap']);
/** Entries behind a pattern export (`./*`): the ones the docs name. */
const PATTERN_ENTRIES = { '@astrolabe/components': ['definitions', 'manifests', 'editors', 'elements'] };
const DEPENDENCY_FIELDS = ['dependencies', 'devDependencies', 'peerDependencies', 'optionalDependencies'];
const INSTALL_SCRIPTS = ['preinstall', 'install', 'postinstall', 'prepare'];

/** What a tarball may hold: the manifest, legal and release notes, the build, and the TypeScript sources. */
const ALLOWED = [
  /^(?:package\.json|LICENSE|README\.md|CHANGELOG\.md)$/,
  /^dist\/.+\.(?:js|js\.map|d\.ts|d\.ts\.map|json|css)$/,
  /^src\/.+\.(?:ts|json)$/,
];
/** What it may never hold, whatever the rules above say. */
const DENIED = [
  [/(?:^|\/)testing\//, 'a test helper'],
  [/\.test\.|\.spec\./, 'a test'],
  [/(?:^|\/)fixtures\//, 'a fixture'],
  [/(?:^|\/)\.vite\//, 'a build manifest'],
  [/\.tsbuildinfo$/, 'a TypeScript build cache'],
  [/(?:^|\/)node_modules\//, 'an installed dependency'],
  [/^dist\/bundles\//, 'the TypeScript output of the bundle entries (dist/cdn/ has the bundles)'],
];
/** Files one package ships on purpose: the fixtures `astl conformance` checks when given no folder. */
const SHIPPED_ON_PURPOSE = {
  components: /^src\/([a-z][a-z0-9-]*)\/fixtures\/\1-[a-z0-9-]+\/[^/]+$/,
};
/** Sources with no file in dist/: the umbrella's bundle entries, built into dist/cdn/ by Vite. */
const NOT_IN_DIST = { astrolabe: /^src\/bundles\// };

const problems = [];
const report = (where, msg) => problems.push(`${where}: ${msg}`);

function walk(dir, base = dir) {
  const out = [];
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) out.push(...walk(p, base));
    else out.push(relative(base, p).split(sep).join('/'));
  }
  return out;
}

/** Every target of an exports value, with the conditions on the way to it. */
function targets(value, conditions = []) {
  if (typeof value === 'string') return [{ conditions, target: value }];
  if (value === null || typeof value !== 'object') return [];
  return Object.entries(value).flatMap(([condition, v]) => targets(v, [...conditions, condition]));
}

const tmp = mkdtempSync(join(realpathSync(tmpdir()), 'astrolabe-pack-'));
const modules = join(tmp, 'node_modules');
const keep = process.argv.includes('--keep');

try {
  const packages = [];
  for (const folder of readdirSync(join(root, 'packages')).sort()) {
    const dir = join(root, 'packages', folder);
    const source = JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8'));
    if (source.private) continue;
    const tarball = join(tmp, 'tarballs', `${folder}.tgz`);
    mkdirSync(dirname(tarball), { recursive: true });
    execFileSync('pnpm', ['pack', '--out', tarball, '--json'], {
      cwd: dir,
      stdio: ['ignore', 'pipe', 'inherit'],
    });
    const into = join(modules, ...source.name.split('/'));
    mkdirSync(into, { recursive: true });
    execFileSync('tar', ['-xzf', tarball, '-C', into, '--strip-components=1']);
    const manifest = JSON.parse(readFileSync(join(into, 'package.json'), 'utf8'));
    packages.push({ folder, dir, into, manifest, files: walk(into), size: statSync(tarball).size });
  }

  const version = packages[0]?.manifest.version;
  const names = new Set(packages.map((p) => p.manifest.name));

  for (const { folder, into, manifest: m, files } of packages) {
    const where = m.name ?? folder;
    const has = new Set(files);

    // The files: each one allowed and none denied, and every source with its build.
    let denied = 0;
    for (const file of files) {
      if (SHIPPED_ON_PURPOSE[folder]?.test(file)) continue;
      const deny = DENIED.find(([re]) => re.test(file));
      const why = deny ? deny[1] : ALLOWED.some((re) => re.test(file)) ? undefined : 'not part of a package';
      if (why !== undefined) {
        if (denied++ < 5) report(where, `ships ${file} (${why})`);
        continue;
      }
      const ts = /^src\/(.+)\.ts$/.exec(file)?.[1];
      if (ts !== undefined && !has.has(`dist/${ts}.js`) && !NOT_IN_DIST[folder]?.test(file))
        report(where, `ships ${file} without dist/${ts}.js (build first)`);
    }
    if (denied > 5) report(where, `ships ${denied - 5} more such files`);
    for (const file of ['package.json', 'LICENSE']) if (!has.has(file)) report(where, `has no ${file}`);

    // The manifest.
    if (m.name !== `@astrolabe/${folder}`) report(where, `is named ${m.name}, not @astrolabe/${folder}`);
    if (m.version !== version) report(where, `is at ${m.version}, the others at ${version}`);
    if (m.license !== 'Apache-2.0') report(where, `has license ${m.license}`);
    if (m.type !== 'module') report(where, 'is not "type": "module"');
    if (m.sideEffects === undefined) report(where, 'has no sideEffects');
    if (m.publishConfig?.access !== 'public') report(where, 'has no publishConfig.access "public"');
    if (m.engines?.node !== NODE_ENGINE)
      report(where, `has engines.node ${m.engines?.node}, not ${NODE_ENGINE}`);
    if (m.repository?.url !== REPOSITORY || m.repository?.directory !== `packages/${folder}`)
      report(where, `has repository ${JSON.stringify(m.repository)}`);
    if (typeof m.homepage !== 'string' || !m.homepage.startsWith(HOMEPAGE))
      report(where, `has homepage ${m.homepage}, not the docs`);
    for (const script of INSTALL_SCRIPTS)
      if (m.scripts?.[script] !== undefined) report(where, `runs a ${script} script on install`);
    for (const field of DEPENDENCY_FIELDS) {
      for (const [dep, range] of Object.entries(m[field] ?? {})) {
        if (/^(?:workspace|catalog):/.test(range)) report(where, `keeps ${field} ${dep}@${range}`);
        if (field === 'devDependencies') continue;
        if (dep.startsWith('@astrolabe/')) {
          if (!names.has(dep)) report(where, `depends on ${dep}, which is not a public package`);
          else if (range !== version) report(where, `depends on ${dep}@${range}, not ${version}`);
        } else if (!THIRD_PARTY.test(dep)) report(where, `depends on ${dep}, which is not on the list`);
        else if (!/^\d+\.\d+\.\d+$/.test(range))
          report(where, `depends on ${dep}@${range}, not an exact version`);
      }
    }
    for (const sideEffect of Array.isArray(m.sideEffects) ? m.sideEffects : []) {
      const path = sideEffect.replace(/^\.\//, '').replace(/\/\*\*$/, '');
      if (!files.some((f) => f === path || f.startsWith(`${path}/`)))
        report(where, `sideEffects ${sideEffect} matches nothing`);
    }

    // Every exports and types target exists. A pattern (`./*`) maps each built file to its other targets.
    if (m.types !== undefined && !has.has(m.types.replace(/^\.\//, '')))
      report(where, `types ${m.types} is missing`);
    for (const [subpath, value] of Object.entries(m.exports ?? {})) {
      const list = targets(value);
      if (!subpath.includes('*')) {
        for (const { conditions, target } of list) {
          if (!has.has(target.replace(/^\.\//, '')))
            report(where, `exports ${subpath} (${conditions.join(' > ') || 'default'}) ${target} is missing`);
        }
        continue;
      }
      const main = list.find((t) => t.conditions.at(-1) === 'default');
      if (main === undefined) {
        report(where, `exports ${subpath} has no default target`);
        continue;
      }
      const [before, after] = main.target.replace(/^\.\//, '').split('*');
      const matches = files.filter((f) => f.startsWith(before) && f.endsWith(after));
      if (matches.length === 0) report(where, `exports ${subpath} matches no file`);
      for (const file of matches) {
        const star = file.slice(before.length, file.length - after.length);
        for (const { conditions, target } of list) {
          const path = target.replace(/^\.\//, '').replace('*', star);
          if (!has.has(path))
            report(where, `exports ${subpath} (${conditions.join(' > ')}) ${path} is missing`);
        }
      }
    }

    // The bin runs with Node.
    for (const [bin, target] of Object.entries(m.bin ?? {})) {
      const path = join(into, target);
      if (!existsSync(path)) report(where, `bin ${bin} ${target} is missing`);
      else if (!readFileSync(path, 'utf8').startsWith('#!/usr/bin/env node\n'))
        report(where, `bin ${bin} ${target} has no node shebang`);
    }

    // Third-party dependencies, as installed in the repository at the pinned version.
    for (const [dep, range] of Object.entries(m.dependencies ?? {})) {
      if (dep.startsWith('@astrolabe/')) continue;
      const link = join(modules, ...dep.split('/'));
      const installed = join(root, 'packages', folder, 'node_modules', ...dep.split('/'));
      if (!existsSync(installed)) {
        report(where, `${dep} is not installed in packages/${folder}`);
        continue;
      }
      const real = realpathSync(installed);
      const found = JSON.parse(readFileSync(join(real, 'package.json'), 'utf8')).version;
      if (found !== range) report(where, `${dep} is installed at ${found}, the manifest pins ${range}`);
      if (existsSync(link)) {
        if (realpathSync(link) !== real) report(where, `${dep} differs from another package's ${dep}`);
        continue;
      }
      mkdirSync(dirname(link), { recursive: true });
      symlinkSync(real, link, 'dir');
    }
  }

  // The fixed group of .changeset/config.json holds exactly the public packages, so all share one version.
  const config = JSON.parse(readFileSync(join(root, '.changeset', 'config.json'), 'utf8'));
  const fixed = config.fixed?.length === 1 ? [...config.fixed[0]].sort() : [];
  if (fixed.join() !== [...names].sort().join())
    report(
      '.changeset/config.json',
      `the one fixed group is ${JSON.stringify(fixed)}, not the public packages`,
    );

  // Every JavaScript entry a server can load imports in Node from the tarballs, never from the repository.
  const entries = [];
  for (const { manifest: m } of packages) {
    for (const [subpath, value] of Object.entries(m.exports ?? {})) {
      if (!targets(value).some(({ target }) => target.endsWith('.js'))) continue;
      const specs = subpath.includes('*')
        ? (PATTERN_ENTRIES[m.name] ?? []).map((e) => `${m.name}/${e}`)
        : [subpath === '.' ? m.name : `${m.name}/${subpath.slice(2)}`];
      entries.push(...specs.filter((s) => !BROWSER_ONLY.has(s)));
    }
  }
  const probe = join(tmp, 'probe.mjs');
  writeFileSync(
    probe,
    `const problems = [];
for (const spec of ${JSON.stringify(entries)}) {
  const url = import.meta.resolve(spec);
  if (!url.startsWith(${JSON.stringify(`file://${modules}/`)})) problems.push(\`\${spec}: resolves to \${url}\`);
  else
    try {
      const m = await import(spec);
      if (Object.keys(m).length === 0) problems.push(\`\${spec}: exports nothing\`);
    } catch (error) {
      problems.push(\`\${spec}: \${error.message.split('\\n')[0]}\`);
    }
}
console.log(JSON.stringify(problems));
`,
  );
  const probed = spawnSync(process.execPath, [probe], { cwd: tmp, encoding: 'utf8' });
  if (probed.status !== 0) report('node import', probed.stderr.trim().split('\n').slice(-3).join(' '));
  else for (const p of JSON.parse(probed.stdout)) report('node import', p);

  // `astl` from its tarball: the help, and the conformance fixtures shipped in @astrolabe/components.
  let fixtures = 0;
  const devkit = packages.find((p) => p.folder === 'devkit');
  const cli = devkit?.manifest.bin?.astl;
  if (cli === undefined) report('@astrolabe/devkit', 'has no astl bin');
  else {
    const run = (...args) =>
      spawnSync(process.execPath, [join(devkit.into, cli), ...args], { cwd: tmp, encoding: 'utf8' });
    const help = run('--help');
    if (help.status !== 0 || !help.stdout.includes('astl conformance'))
      report('astl --help', `exits ${help.status}`);
    const conformance = run('conformance');
    const summary = /(\d+) fixtures, (\d+) failed/.exec(conformance.stdout);
    fixtures = Number(summary?.[1] ?? 0);
    if (conformance.status !== 0 || summary === null)
      report(
        'astl conformance',
        `exits ${conformance.status}: ${(summary?.[0] ?? conformance.stderr).trim()}`,
      );
  }

  if (problems.length > 0) {
    console.error(`Pack problems:\n${problems.map((p) => `  ${p}`).join('\n')}`);
    process.exitCode = 1;
  } else {
    const kib = (n) => `${(n / 1024).toFixed(0)} KiB`;
    for (const p of packages)
      console.log(
        `  ${p.manifest.name.padEnd(26)} ${String(p.files.length).padStart(5)} files  ${kib(p.size)}`,
      );
    console.log(
      `pack ok: ${packages.length} packages at ${version}, ${entries.length} entries import in Node, ` +
        `astl conformance passes on the ${fixtures} shipped fixtures`,
    );
  }
} finally {
  if (keep) console.log(`kept ${tmp}`);
  else rmSync(tmp, { recursive: true, force: true });
}
