// Runs `node --run <script>` in every workspace package that defines <script>, dependencies first.
// Used instead of `pnpm -r run`, which breaks when the nested pnpm differs from the pinned one.
import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const script = process.argv[2];
if (!script) throw new Error('usage: node scripts/run-all.mjs <script>');
const root = new URL('..', import.meta.url).pathname;
const pkgs = new Map();
for (const dir of readdirSync(join(root, 'packages'))) {
  const pj = JSON.parse(readFileSync(join(root, 'packages', dir, 'package.json'), 'utf8'));
  pkgs.set(pj.name, { dir: join(root, 'packages', dir), pj });
}
const done = new Set();
function visit(name) {
  if (done.has(name) || !pkgs.has(name)) return;
  done.add(name);
  const { dir, pj } = pkgs.get(name);
  for (const dep of Object.keys({ ...pj.dependencies, ...pj.devDependencies })) visit(dep);
  if (pj.scripts?.[script]) {
    console.log(`> ${name} ${script}`);
    execFileSync(process.execPath, ['--run', script], { cwd: dir, stdio: 'inherit' });
  }
}
for (const name of pkgs.keys()) visit(name);
