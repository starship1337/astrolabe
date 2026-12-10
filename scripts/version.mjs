// The version step of a release (release.yml runs it for the version pull request; RELEASING.md): `changeset version`,
// which moves the public packages to their next version and writes their changelogs, then the host app's pin
// (examples/host-app/package.json) moves to that version too, as a host bumps it. So the release's own commit has the
// host app on the version it publishes, which `pnpm host --published` then installs from npm. Last, the CDN addresses
// in the README and the docs move to the new minor (apps/docs/scripts/cdn-pins.mjs), so their snippets load it.
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { writePins } from '../apps/docs/scripts/cdn-pins.mjs';

const root = new URL('..', import.meta.url).pathname;
execFileSync(join(root, 'node_modules', '.bin', 'changeset'), ['version'], { cwd: root, stdio: 'inherit' });

const { version } = JSON.parse(readFileSync(join(root, 'packages', 'astrolabe', 'package.json'), 'utf8'));
const file = join(root, 'examples', 'host-app', 'package.json');
const app = JSON.parse(readFileSync(file, 'utf8'));
const before = app.dependencies['@astl/astrolabe'];
app.dependencies['@astl/astrolabe'] = version;
writeFileSync(file, `${JSON.stringify(app, null, 2)}\n`);
console.log(`examples/host-app: @astl/astrolabe ${before} -> ${version}`);
const pinned = writePins(root);
console.log(`CDN addresses: ${pinned.length === 0 ? 'up to date' : pinned.join(', ')}`);
