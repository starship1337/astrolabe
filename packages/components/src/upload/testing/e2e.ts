/**
 * The end-to-end driver of `<astl-upload>` (see testing/e2e.ts). The pages the fixtures are played on have no place for
 * files, so the question only says so: a file chosen, dropped, shown again after a reload and handed in is in
 * e2e/files.spec.ts, on a page that has one. Test-only.
 */
import type { E2eDriver } from '../../testing/e2e.js';

export const driver: E2eDriver = {
  tag: 'astl-upload',
  slots: () => [],
  enter: () => Promise.resolve(false),
  playable: () => null,
};
