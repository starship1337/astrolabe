/**
 * The end-to-end driver of `<astl-callout>` (see testing/e2e.ts): nothing to answer and nothing to focus, so the
 * keyboard never stops in it. Test-only.
 */
import type { E2eDriver } from '../../testing/e2e.js';

export const driver: E2eDriver = {
  tag: 'astl-callout',
  slots: () => [],
  enter: async () => false,
  playable: (_element, values) => values,
};
