/**
 * The end-to-end driver of `<astl-word-bank>` (see testing/e2e.ts): no slots of its own, so the keyboard passes its
 * words; its gaps' driver (`drop/testing/e2e.ts`) enters the answers from the gaps. Test-only.
 */
import type { E2eDriver } from '../../testing/e2e.js';

export const driver: E2eDriver = {
  tag: 'astl-word-bank',
  slots: () => [],
  enter: async () => false,
  playable: () => ({}),
};
