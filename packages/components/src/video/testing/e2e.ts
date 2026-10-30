/**
 * The end-to-end driver of `<astl-video>` (see testing/e2e.ts): nothing to answer, so the keyboard Tabs past the Play
 * button of a provider video (never pressing it) or the browser's player of a file. Test-only.
 */
import type { E2eDriver } from '../../testing/e2e.js';

export const driver: E2eDriver = {
  tag: 'astl-video',
  focus: (focus) =>
    focus.tag !== 'astl-video' ? {} : { kind: focus.localName === 'button' ? 'video-play' : 'video-player' },
  slots: () => [],
  enter: async () => false,
  playable: (_element, values) => values,
};
