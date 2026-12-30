import { type ComponentDefinition, type ElementNode, FILE_SLOT_KIND, type ValidateContext } from '@astl/core';
import { kit } from '@astl/engine';
import { says } from '../says.js';
import { recordingManifest } from './manifest.js';
import { recordingMessages } from './messages.js';

function validate(el: ElementNode, ctx: ValidateContext): void {
  const id = kit.stringAttr(el, 'id') ?? '';
  // A microphone alone never says what to sing into it.
  const prompt = kit.children(el, 'astl-prompt')[0];
  if (prompt === undefined) ctx.report('RECORDING_PROMPT_MISSING', { id });
  else if (!says(prompt.children)) ctx.report('RECORDING_PROMPT_MISSING', { id }, { child: prompt });
}

/** One slot, the element id: the file's address, stored for the teacher, in no scoring group. The view keeps all. */
export const recordingDefinition: ComponentDefinition = {
  manifest: recordingManifest,
  messages: recordingMessages,
  validate,
  slots: (_el, ctx) => [{ id: ctx.opaque(), kind: FILE_SLOT_KIND, key: {} }],
  toView: (el, ctx) => kit.publicView(el, recordingManifest, ctx),
};
