// Deploys the docs site from this machine: builds the packages and the site for https://astrolabe.starship.education
// and pushes it as the only commit of the `gh-pages` branch, which GitHub Pages serves (Settings > Pages: deploy from
// a branch, gh-pages, /). GitHub's own Pages build then publishes it, even when the org's Actions minutes are used up.
//   node apps/docs/scripts/deploy.mjs             build and push (`pnpm docs:deploy`)
//   node apps/docs/scripts/deploy.mjs --dry-run   build and make the commit, push nothing
// Only main as it is on GitHub deploys: a clean checkout whose HEAD is origin/main, so what is live is a commit of main.
import { execFileSync } from 'node:child_process';
import { cpSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { repoRoot } from './workspace.mjs';

const SITE = 'https://astrolabe.starship.education';
const BRANCH = 'gh-pages';
const { values } = parseArgs({ options: { 'dry-run': { type: 'boolean', default: false } } });

/** Runs git in the repository and returns its trimmed output; `env` adds variables (the separate index). */
function git(args, env = {}) {
  return execFileSync('git', args, {
    cwd: repoRoot,
    encoding: 'utf8',
    env: { ...process.env, ...env },
  }).trim();
}

/** Runs a root script (`node --run`), its output shown. */
function run(script, env = {}) {
  execFileSync('node', ['--run', script], {
    cwd: repoRoot,
    stdio: 'inherit',
    env: { ...process.env, ...env },
  });
}

function fail(message) {
  console.error(message);
  process.exit(1);
}

if (git(['status', '--porcelain']) !== '')
  fail('The checkout has changes: commit them to main and push first.');
git(['fetch', '--quiet', 'origin', 'main']);
const head = git(['rev-parse', 'HEAD']);
if (head !== git(['rev-parse', 'origin/main']))
  fail('HEAD is not origin/main: deploy main as it is on GitHub.');

run('build');
run('docs:build', { ASTL_DOCS_SITE: SITE });

// The site in a scratch folder with the two files Pages reads, `.nojekyll` (serve `_astro/` as built: no Jekyll) and
// `CNAME` (the custom domain), committed through a separate index: the checkout's own index stays untouched.
const work = mkdtempSync(join(tmpdir(), 'astl-pages-'));
try {
  const site = join(work, 'site');
  cpSync(join(repoRoot, 'apps/docs/dist'), site, { recursive: true });
  writeFileSync(join(site, '.nojekyll'), '');
  writeFileSync(join(site, 'CNAME'), `${new URL(SITE).host}\n`);
  const index = { GIT_INDEX_FILE: join(work, 'index') };
  git(['--work-tree', site, 'add', '--all', '--force', '.'], index);
  const tree = git(['write-tree'], index);
  const short = head.slice(0, 7);
  const commit = git(['commit-tree', tree, '-m', `docs: the site built from main ${short}`]);
  if (values['dry-run']) {
    console.log(`Dry run: commit ${commit} holds the site of main ${short}; nothing pushed.`);
  } else {
    // One commit, replaced on every deploy: main keeps the history, the branch only what is live.
    git(['push', '--force', 'origin', `${commit}:refs/heads/${BRANCH}`]);
    console.log(
      `Pushed the site of main ${short} to ${BRANCH}; GitHub Pages publishes it in about a minute: ${SITE}`,
    );
  }
} finally {
  rmSync(work, { recursive: true, force: true });
}
