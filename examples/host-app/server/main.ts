/** `node --run start`: the server on PORT (default 8789), after `node --run seed` and `node --run build`. */
import { randomBytes } from 'node:crypto';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { fileURLToPath } from 'node:url';
import { createApp } from './app.ts';
import { DATA_DIR } from './seed.ts';

let secret: string | Uint8Array | undefined = process.env.ASTL_SECRET;
if (!secret) {
  // Never a fixed fallback: with a known secret anyone can undo the keyed shuffle of options.
  secret = randomBytes(32);
  console.warn('ASTL_SECRET is not set: drafts saved now get ids that change on every restart.');
}
const app = await createApp({
  dataDir: process.env.HOST_DATA_DIR || DATA_DIR,
  distDir: fileURLToPath(new URL('../dist/', import.meta.url)),
  secret,
});
const server = createServer((req, res) => void app(req, res));
server.listen(Number(process.env.PORT || 8789), () => {
  console.log(`Host example: http://localhost:${(server.address() as AddressInfo).port}/`);
});
