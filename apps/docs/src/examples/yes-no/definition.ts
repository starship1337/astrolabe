import type { InteractionDefinition } from '@astrolabe/core';
import { kit } from '@astrolabe/engine';
import { yesNoManifest } from './manifest.js';
import { yesNoMessages } from './messages.js';

export const yesNoDefinition: InteractionDefinition = {
  manifest: yesNoManifest,
  messages: yesNoMessages,
  // The engine has already checked everything the manifest says: `answer` is there and is `yes` or `no`.
  validate() {},
  slots(el, ctx) {
    const correct = kit.enumAttr(el, 'answer', ['yes', 'no'], 'yes');
    return [{ id: ctx.opaque(), kind: 'choice', key: { correct } }];
  },
  toView(el, ctx) {
    return kit.publicView(el, yesNoManifest, ctx); // drops `answer`, writes the opaque id and `v`
  },
};
