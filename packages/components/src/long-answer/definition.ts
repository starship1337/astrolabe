import {
  type ComponentDefinition,
  type ElementNode,
  type Node,
  OPEN_SLOT_KIND,
  type ValidateContext,
} from '@astl/core';
import { kit } from '@astl/engine';
import { longAnswerManifest } from './manifest.js';
import { longAnswerMessages } from './messages.js';

/** Whether rich content says something: text, or a picture with an alt text. */
const says = (nodes: readonly Node[]): boolean =>
  nodes.some((n) =>
    n.type === 'text' ? n.value.trim() !== '' : n.tag === 'img' ? !!n.attrs.alt?.trim() : says(n.children),
  );

function validate(el: ElementNode, ctx: ValidateContext): void {
  const id = kit.stringAttr(el, 'id') ?? '';
  // The prompt is the label of the box: without one, or with one that says nothing, the box has no name.
  const prompt = kit.children(el, 'astl-prompt')[0];
  if (prompt === undefined) ctx.report('LONG_ANSWER_PROMPT_MISSING', { id });
  else if (!says(prompt.children)) ctx.report('LONG_ANSWER_PROMPT_MISSING', { id }, { child: prompt });
  const min = kit.intAttr(el, 'minlength');
  const max = kit.intAttr(el, 'maxlength');
  if (min !== null && max !== null && min > max) ctx.report('LONG_ANSWER_LIMITS', { id, min, max });
}

/** One open slot, the element id: stored for the teacher, in no scoring group. Nothing is secret: the view keeps all. */
export const longAnswerDefinition: ComponentDefinition = {
  manifest: longAnswerManifest,
  messages: longAnswerMessages,
  validate,
  slots: (_el, ctx) => [{ id: ctx.opaque(), kind: OPEN_SLOT_KIND, key: {} }],
  example: (el) => (kit.stringAttr(el, 'example') ?? '').trim() !== '',
  toView: (el, ctx) => kit.publicView(el, longAnswerManifest, ctx),
};
