// Packs every public package (packages/*, not private) the way the release does: `pnpm pack`, as Changesets runs it,
// which writes versions over the workspace: and catalog: ranges. Needs `pnpm build` first. check-pack.mjs checks the
// tarballs; host.mjs installs them into the host example.
import { execFileSync } from 'node:child_process';
import { mkdirSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

/**
 * Packs each public package of the repository at `root` into `into/<folder>.tgz`, in folder order.
 * @param {string} root
 * @param {string} into
 * @returns {{ folder: string, dir: string, name: string, version: string, tarball: string }[]}
 */
export function packPublicPackages(root, into) {
  mkdirSync(into, { recursive: true });
  const packed = [];
  for (const folder of readdirSync(join(root, 'packages')).sort()) {
    const dir = join(root, 'packages', folder);
    const {
      name,
      version,
      private: unpublished,
    } = JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8'));
    if (unpublished) continue;
    const tarball = join(into, `${folder}.tgz`);
    execFileSync('pnpm', ['pack', '--out', tarball, '--json'], {
      cwd: dir,
      stdio: ['ignore', 'pipe', 'inherit'],
    });
    packed.push({ folder, dir, name, version, tarball });
  }
  return packed;
}
