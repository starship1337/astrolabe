/**
 * `node --run dev`: the server with Vite's dev server inside it, for work on the pages: their modules served as they
 * are and reloaded on change, the exercises and the grading as in production. After `node --run seed`; no build.
 */
import { randomBytes } from 'node:crypto';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { fileURLToPath } from 'node:url';
import { createServer as createViteServer } from 'vite';
import { type App, createApp } from './app.ts';
import { DATA_DIR } from './seed.ts';

let app: App | null = null;
const server = createServer((req, res) => void app?.(req, res));
// Vite's hot reload talks over this server's own port, so two dev servers never meet on Vite's default one.
const vite = await createViteServer({
  root: fileURLToPath(new URL('../', import.meta.url)),
  server: { middlewareMode: true, hmr: { server } },
  appType: 'custom',
});
app = await createApp({
  dataDir: process.env.HOST_DATA_DIR || DATA_DIR,
  distDir: fileURLToPath(new URL('../dist/', import.meta.url)),
  secret: process.env.ASTL_SECRET || randomBytes(32),
  vite,
});
server.listen(Number(process.env.PORT || 8789), () => {
  console.log(`Host example (development): http://localhost:${(server.address() as AddressInfo).port}/`);
});
