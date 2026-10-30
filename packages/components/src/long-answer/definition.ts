import {
  type ComponentDefinition,
  type ElementNode,
  type Node,
  OPEN_SLOT_KIND,
  type ValidateContext,
} from '@astrolabe/core';
import { kit } from '@astrolabe/engine';
import { longAnswerManifest } from './manifest.js';
import { longAnswerMessages } from './messages.js';

/** Whether rich content says something: text, or a picture with an alt text. */
const says = (nodes: readonly Node[]): boolean =>
  nodes.some((n) =>
    n.type === 'text' ? n.value.trim() !== '' : n.tag === 'img' ? !!n.attrs.alt?.trim() : says(n.children),
  );

function validate(el: ElementNode, ctx: ValidateContext): void {
  const id = kit.stringAttr(el, 'id') ?? '';
  for (const prompt of kit.children(el, 'astl-prompt')) {
    if (!says(prompt.children)) ctx.report('LONG_ANSWER_PROMPT_EMPTY', { id }, { child: prompt });
  }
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
  toView: (el, ctx) => kit.publicView(el, longAnswerManifest, ctx),
};
