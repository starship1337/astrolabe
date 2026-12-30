/**
 * The end-to-end driver of `<astl-recording>` (see testing/e2e.ts). The pages the fixtures are played on have no place
 * for recordings, so the question only says so: one that is made, listened to, kept, shown again after a reload and handed
 * in is in e2e/files.spec.ts, on a page that has one. Test-only.
 */
import type { E2eDriver } from '../../testing/e2e.js';

export const driver: E2eDriver = {
  tag: 'astl-recording',
  slots: () => [],
  enter: () => Promise.resolve(false),
  playable: () => null,
};
