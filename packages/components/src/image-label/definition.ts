import {
  type CompileContext,
  type ComponentDefinition,
  type ElementNode,
  isElement,
  MAX_ANSWER_LENGTH,
  type NormalisationProfile,
  type SlotSpec,
  type ValidateContext,
} from '@astrolabe/core';
import { kit, normalise } from '@astrolabe/engine';
import { imageLabelManifest } from './manifest.js';
import { imageLabelMessages } from './messages.js';

const PIN = 'astl-image-label-pin';

const localId = (el: ElementNode): string => kit.stringAttr(el, 'id') ?? '';

/** The answer first (it is the solution), then the alternatives; empty alternatives (`a||b`, a trailing `|`) go. */
function accepted(pin: ElementNode): string[] {
  const others = (kit.stringAttr(pin, 'alternatives') ?? '').split('|').filter((a) => a.trim() !== '');
  return [kit.stringAttr(pin, 'label') ?? '', ...others];
}

/** The comparison profile with the element's `case` applied. */
function profileOf(el: ElementNode, base: NormalisationProfile): NormalisationProfile {
  return { ...base, case: kit.enumAttr(el, 'case', ['insensitive', 'sensitive'], base.case) };
}

function validate(el: ElementNode, ctx: ValidateContext): void {
  const id = localId(el);
  // The engine requires `alt`; an empty one would leave the picture without a description.
  if ((kit.stringAttr(el, 'alt') ?? '').trim() === '') ctx.report('IMAGE_LABEL_ALT_EMPTY', { id });
  const profile = profileOf(el, ctx.profile);
  for (const pin of kit.children(el, PIN)) {
    const params = { id, pin: localId(pin) };
    const [answer = '', ...others] = accepted(pin);
    if (answer.trim() === '') ctx.report('IMAGE_LABEL_ANSWER_EMPTY', params, { child: pin });
    const seen = new Set<string>();
    for (const value of [answer, ...others]) {
      if (value.trim() === '') continue;
      // Students' answers longer than MAX_ANSWER_LENGTH count as unanswered, so such an answer could never match.
      if (value.length > MAX_ANSWER_LENGTH) {
        ctx.report('IMAGE_LABEL_ANSWER_TOO_LONG', { ...params, max: MAX_ANSWER_LENGTH }, { child: pin });
        continue;
      }
      const form = normalise(value, profile, ctx.lang);
      if (seen.has(form)) {
        ctx.report(
          'IMAGE_LABEL_ANSWER_DUPLICATE',
          { ...params, value: value.trim() },
          { severity: 'warning', child: pin },
        );
      }
      seen.add(form);
    }
  }
  for (const prompt of kit.children(el, 'astl-prompt')) {
    if (kit.text(prompt).trim() === '') {
      ctx.report('IMAGE_LABEL_PROMPT_EMPTY', { id }, { severity: 'warning', child: prompt });
    }
  }
}

/** One `text` slot per pin, in source order: its answer and alternatives, compared as a gap compares them. */
function slots(el: ElementNode, ctx: CompileContext): readonly SlotSpec[] {
  const profile = profileOf(el, ctx.profile);
  return kit.children(el, PIN).map((pin) => ({
    id: ctx.opaque(localId(pin)),
    kind: 'text',
    key: { accept: accepted(pin), profile: { ...profile }, lang: ctx.lang },
  }));
}

/** The public view: the prompt and the pins' positions; their answers and text stay out. */
function toView(el: ElementNode, ctx: CompileContext): ElementNode {
  const view = kit.publicView(el, imageLabelManifest, ctx);
  return {
    ...view,
    children: view.children.flatMap((n) =>
      isElement(n, PIN) ? [{ ...n, children: [] }] : isElement(n, 'astl-prompt') ? [n] : [],
    ),
  };
}

export const imageLabelDefinition: ComponentDefinition = {
  manifest: imageLabelManifest,
  messages: imageLabelMessages,
  validate,
  slots,
  toView,
};
