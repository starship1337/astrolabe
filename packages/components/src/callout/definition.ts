import type { ComponentDefinition } from '@astrolabe/core';
import { kit } from '@astrolabe/engine';
import { calloutManifest } from './manifest.js';
import { calloutMessages } from './messages.js';

/** Ungraded and without slots: nothing to answer, nothing secret. The view keeps the content as written. */
export const calloutDefinition: ComponentDefinition = {
  manifest: calloutManifest,
  messages: calloutMessages,
  validate(el, ctx) {
    // Text, or a picture with an alt text: a callout that says nothing is a box with a label only.
    if (kit.label(el) === '')
      ctx.report('CALLOUT_EMPTY', { id: kit.stringAttr(el, 'id') ?? '' }, { severity: 'warning' });
  },
  slots: () => [],
  toView: (el, ctx) => kit.publicView(el, calloutManifest, ctx),
};
