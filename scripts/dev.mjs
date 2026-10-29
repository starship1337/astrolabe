// `pnpm dev`: builds the packages once, then starts every example and the docs site and prints their URLs. Ctrl+C
// stops all of them.
import { execFileSync, spawn } from 'node:child_process';
import { join } from 'node:path';

const root = new URL('..', import.meta.url).pathname;
const vite = join(root, 'node_modules/.bin/vite');

const servers = [
  {
    name: 'static-html',
    title: 'HTML with answers',
    url: 'http://localhost:4317/examples/static-html/',
    cmd: process.execPath,
    args: [join(root, 'e2e/servers/static.mjs')],
    env: { PORT: '4317' },
  },
  {
    name: 'node-server',
    title: 'HTML + backend',
    url: 'http://localhost:8787/',
    cmd: process.execPath,
    args: [join(root, 'examples/node-server/server.mjs')],
    env: { PORT: '8787' },
  },
  {
    name: 'editor',
    title: 'Authoring kit on a textarea',
    url: 'http://localhost:5301/',
    cmd: vite,
    args: ['--port', '5301', '--strictPort'],
    cwd: 'examples/editor-textarea',
  },
  {
    name: 'tiptap',
    title: 'Authoring kit on TipTap',
    url: 'http://localhost:5302/',
    cmd: vite,
    args: ['--port', '5302', '--strictPort'],
    cwd: 'examples/tiptap-editor',
  },
  {
    name: 'gallery',
    title: 'Every dataset in every state',
    url: 'http://localhost:5299/',
    cmd: vite,
    args: ['--port', '5299', '--strictPort'],
    cwd: 'examples/gallery',
  },
  {
    name: 'docs',
    title: 'Documentation site',
    url: 'http://localhost:4321/',
    // The launcher directly (not through `node --run dev`), so stopping it stops the server; the generated
    // reference is written first, below.
    cmd: process.execPath,
    args: [join(root, 'apps/docs/scripts/astro.mjs'), 'dev', '--port', '4321'],
    cwd: 'apps/docs',
  },
];

console.log('Building packages and bundles...');
execFileSync(process.execPath, ['--run', 'build'], { cwd: root, stdio: 'inherit' });
execFileSync(process.execPath, [join(root, 'apps/docs/scripts/generate-reference.mjs')], {
  cwd: join(root, 'apps/docs'),
  stdio: 'inherit',
});

const children = servers.map((s) => {
  const child = spawn(s.cmd, s.args, {
    cwd: join(root, s.cwd ?? '.'),
    env: { ...process.env, ...s.env },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  const prefix = `[${s.name}]`.padEnd(14);
  const relay = (stream, out) =>
    stream.on('data', (chunk) => {
      for (const line of String(chunk).split('\n')) if (line.trim() !== '') out.write(`${prefix} ${line}\n`);
    });
  relay(child.stdout, process.stdout);
  relay(child.stderr, process.stderr);
  child.on('exit', (code) => {
    if (code !== null && code !== 0) console.error(`${prefix} exited with code ${code} (port in use?)`);
  });
  return child;
});

setTimeout(() => {
  console.log('\nAstrolabe examples and docs (Ctrl+C stops all):');
  for (const s of servers) console.log(`  ${s.name.padEnd(12)} ${s.title.padEnd(30)} ${s.url}`);
  console.log('');
}, 1500);

const stop = () => {
  for (const child of children) child.kill('SIGTERM');
  process.exit(0);
};
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
