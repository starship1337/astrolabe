import { type ComponentDefinition, type ElementNode, FILE_SLOT_KIND, type ValidateContext } from '@astl/core';
import { kit } from '@astl/engine';
import { says } from '../says.js';
import { uploadManifest } from './manifest.js';
import { uploadMessages } from './messages.js';

function validate(el: ElementNode, ctx: ValidateContext): void {
  const id = kit.stringAttr(el, 'id') ?? '';
  // Buttons alone never say what to take a photo of.
  const prompt = kit.children(el, 'astl-prompt')[0];
  if (prompt === undefined) ctx.report('UPLOAD_PROMPT_MISSING', { id });
  else if (!says(prompt.children)) ctx.report('UPLOAD_PROMPT_MISSING', { id }, { child: prompt });
}

/** One slot, the element id: the file's address, stored for the teacher, in no scoring group. The view keeps all. */
export const uploadDefinition: ComponentDefinition = {
  manifest: uploadManifest,
  messages: uploadMessages,
  validate,
  slots: (_el, ctx) => [{ id: ctx.opaque(), kind: FILE_SLOT_KIND, key: {} }],
  toView: (el, ctx) => kit.publicView(el, uploadManifest, ctx),
};
