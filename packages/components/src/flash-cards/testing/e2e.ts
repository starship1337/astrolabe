/**
 * The end-to-end driver of `<astl-flash-cards>` (see testing/e2e.ts): nothing to answer, so the keyboard Tabs past the
 * card and the previous and next buttons. Test-only.
 */
import type { E2eDriver } from '../../testing/e2e.js';

export const driver: E2eDriver = {
  tag: 'astl-flash-cards',
  focus: (focus) =>
    focus.tag === 'astl-flash-cards' && focus.localName === 'button'
      ? { kind: focus.data.side === undefined ? 'flash-cards-nav' : 'flash-card' }
      : {},
  slots: () => [],
  enter: async () => false,
  playable: (_element, values) => values,
};
