// Runs the astro CLI the same way on every shell: telemetry off (no usage data leaves the machine), and `dev` and
// `preview` always in the foreground (`--ignore-lock`; Astro otherwise moves them to the background when it detects
// a coding agent, and `pnpm dev` and the e2e suite need them as child processes they can stop).
// It goes through pnpm's bin shim, which puts Astro's own dependencies on NODE_PATH: the prerender build bundles
// Astro's native Markdown binding, and only finds its platform package there.
import { spawn } from 'node:child_process';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const windows = process.platform === 'win32';
const bin = join(
  fileURLToPath(new URL('..', import.meta.url)),
  'node_modules',
  '.bin',
  windows ? 'astro.cmd' : 'astro',
);
const args = process.argv.slice(2);
if ((args[0] === 'dev' || args[0] === 'preview') && !args.includes('--ignore-lock'))
  args.push('--ignore-lock');

const child = spawn(bin, args, {
  stdio: 'inherit',
  shell: windows,
  env: { ...process.env, ASTRO_TELEMETRY_DISABLED: '1' },
});
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => child.kill(signal));
child.on('exit', (code, signal) => process.exit(code ?? (signal ? 1 : 0)));
