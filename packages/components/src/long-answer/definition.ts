import {
  type ComponentDefinition,
  type ElementNode,
  MAX_OPEN_ANSWER_LENGTH,
  OPEN_SLOT_KIND,
  tokensOf,
  type ValidateContext,
  WRITING_SLOT_KIND,
} from '@astl/core';
import { kit } from '@astl/engine';
import { says } from '../says.js';
import { longAnswerManifest } from './manifest.js';
import { longAnswerMessages } from './messages.js';

/** The answer is formatted text: the student has tools for it. */
const formatted = (el: ElementNode): boolean => tokensOf(kit.stringAttr(el, 'tools')).length > 0;

/** What a word takes, with the space after it, in the languages students write in. */
const WORD_LENGTH = 6;

function validate(el: ElementNode, ctx: ValidateContext): void {
  const id = kit.stringAttr(el, 'id') ?? '';
  // The prompt is the label of the box: without one, or with one that says nothing, the box has no name.
  const prompt = kit.children(el, 'astl-prompt')[0];
  if (prompt === undefined) ctx.report('LONG_ANSWER_PROMPT_MISSING', { id });
  else if (!says(prompt.children)) ctx.report('LONG_ANSWER_PROMPT_MISSING', { id }, { child: prompt });
  const min = kit.intAttr(el, 'minlength');
  const max = kit.intAttr(el, 'maxlength');
  if (min !== null && max !== null && min > max) ctx.report('LONG_ANSWER_LIMITS', { id, min, max });
  if (formatted(el)) {
    for (const attribute of ['paper', 'minlength', 'maxlength'])
      if (kit.stringAttr(el, attribute) !== null)
        ctx.report('LONG_ANSWER_PLAIN_ONLY', { id, attribute }, { severity: 'warning' });
    return;
  }
  const words = kit.intAttr(el, 'minwords') ?? 0;
  const room = max ?? MAX_OPEN_ANSWER_LENGTH;
  if (words * WORD_LENGTH > room)
    ctx.report('LONG_ANSWER_WORDS', { id, words, max: room }, { severity: 'warning' });
}

/** One slot, the element id: stored for the teacher, in no scoring group. Nothing is secret: the view keeps all. */
export const longAnswerDefinition: ComponentDefinition = {
  manifest: longAnswerManifest,
  messages: longAnswerMessages,
  validate,
  slots: (el, ctx) => [
    { id: ctx.opaque(), kind: formatted(el) ? WRITING_SLOT_KIND : OPEN_SLOT_KIND, key: {} },
  ],
  example: (el) => (kit.stringAttr(el, 'example') ?? '').trim() !== '',
  toView: (el, ctx) => kit.publicView(el, longAnswerManifest, ctx),
};
