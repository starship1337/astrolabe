/**
 * The end-to-end driver of `<astl-audio>` (see testing/e2e.ts): nothing to answer, so the keyboard Tabs past the
 * browser's player and the transcript's summary. Test-only.
 */
import type { E2eDriver } from '../../testing/e2e.js';

export const driver: E2eDriver = {
  tag: 'astl-audio',
  focus: (focus) =>
    focus.tag !== 'astl-audio' ? {} : { kind: focus.localName === 'summary' ? 'transcript' : 'audio-player' },
  slots: () => [],
  enter: async () => false,
  playable: (_element, values) => values,
};
