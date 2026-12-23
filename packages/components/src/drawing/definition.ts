import {
  type ComponentDefinition,
  DRAWING_SLOT_KIND,
  type ElementNode,
  type ValidateContext,
} from '@astl/core';
import { kit } from '@astl/engine';
import { says } from '../says.js';
import { drawingManifest } from './manifest.js';
import { drawingMessages } from './messages.js';

function validate(el: ElementNode, ctx: ValidateContext): void {
  const id = kit.stringAttr(el, 'id') ?? '';
  // The prompt is the board's name: without one, or with one that says nothing, the board has none.
  const prompt = kit.children(el, 'astl-prompt')[0];
  if (prompt === undefined) ctx.report('DRAWING_PROMPT_MISSING', { id });
  else if (!says(prompt.children)) ctx.report('DRAWING_PROMPT_MISSING', { id }, { child: prompt });
  // What one draws on is never decoration.
  if (kit.stringAttr(el, 'src') !== null && !kit.stringAttr(el, 'alt')?.trim())
    ctx.report('DRAWING_ALT_MISSING', { id });
}

/** One slot, the element id: stored for the teacher, in no scoring group. Nothing is secret: the view keeps all. */
export const drawingDefinition: ComponentDefinition = {
  manifest: drawingManifest,
  messages: drawingMessages,
  validate,
  slots: (_el, ctx) => [{ id: ctx.opaque(), kind: DRAWING_SLOT_KIND, key: {} }],
  toView: (el, ctx) => kit.publicView(el, drawingManifest, ctx),
};
