import {
  type CompileContext,
  type ElementNode,
  type InteractionDefinition,
  MAX_ANSWER_LENGTH,
  type NormalisationProfile,
  type SlotSpec,
  type ValidateContext,
} from '@astrolabe/core';
import { kit, normalise, parseNumber } from '@astrolabe/engine';
import { gapManifest } from './manifest.js';
import { gapMessages } from './messages.js';

/** Input widths the view may ask for, in characters. */
const SIZES: readonly number[] = [4, 8, 12, 20, 40];

function isNumberGap(el: ElementNode): boolean {
  return kit.enumAttr(el, 'type', ['text', 'number'], 'text') === 'number';
}

/** `answer` first (it is the solution), then the alternatives. */
function accepted(el: ElementNode): string[] {
  return [kit.stringAttr(el, 'answer') ?? '', ...kit.children(el, 'astl-alt').map(kit.text)];
}

/** The comparison profile with this gap's `case` and `marks` applied. */
function profileOf(el: ElementNode, base: NormalisationProfile): NormalisationProfile {
  return {
    ...base,
    case: kit.enumAttr(el, 'case', ['insensitive', 'sensitive'], base.case),
    marks: kit.enumAttr(el, 'marks', ['strict', 'fold'], base.marks),
  };
}

function validate(el: ElementNode, ctx: ValidateContext): void {
  const id = kit.stringAttr(el, 'id') ?? '';
  const number = isNumberGap(el);
  const answer = kit.stringAttr(el, 'answer') ?? '';
  const profile = profileOf(el, ctx.profile);
  /** How an accepted answer compares; null for a value of a number gap that is not a number. */
  const comparable = (value: string): string | null => {
    if (!number) return normalise(value, profile, ctx.lang);
    const parsed = parseNumber(value, ctx.lang);
    return parsed === null ? null : String(parsed);
  };
  const seen = new Set<string>();
  // Students' answers longer than MAX_ANSWER_LENGTH count as unanswered, so such an accepted answer could never
  // match; it is also not worth normalising.
  const tooLong = { id, max: MAX_ANSWER_LENGTH };

  if (answer.trim() === '') {
    ctx.report('GAP_ANSWER_MISSING', { id });
  } else if (answer.length > MAX_ANSWER_LENGTH) {
    ctx.report('GAP_ANSWER_TOO_LONG', tooLong);
  } else {
    const form = comparable(answer);
    if (form === null) ctx.report('GAP_NUMBER_INVALID', { id, value: answer });
    else seen.add(form);
  }

  for (const alt of kit.children(el, 'astl-alt')) {
    const value = kit.text(alt);
    if (value.length > MAX_ANSWER_LENGTH) {
      ctx.report('GAP_ANSWER_TOO_LONG', tooLong, { child: alt });
      continue;
    }
    const form = value.trim() === '' ? undefined : comparable(value);
    if (form === undefined) ctx.report('GAP_ALT_EMPTY', { id }, { child: alt });
    else if (form === null) ctx.report('GAP_NUMBER_INVALID', { id, value }, { child: alt });
    else if (seen.has(form))
      ctx.report('GAP_ALT_DUPLICATE', { id, value }, { severity: 'warning', child: alt });
    else seen.add(form);
  }

  if (!number && kit.stringAttr(el, 'tolerance') !== null) {
    ctx.report('GAP_TOLERANCE_TEXT', { id }, { severity: 'warning' });
  }
}

function slots(el: ElementNode, ctx: CompileContext): readonly SlotSpec[] {
  const id = ctx.opaque();
  const answers = accepted(el);
  if (isNumberGap(el)) {
    const values = answers.map((a) => parseNumber(a, ctx.lang)).filter((n): n is number => n !== null);
    const tolerance = kit.numberAttr(el, 'tolerance') ?? 0;
    return [{ id, kind: 'number', key: { values, tolerance, lang: ctx.lang } }];
  }
  return [
    {
      id,
      kind: 'text',
      key: { accept: answers, profile: { ...profileOf(el, ctx.profile) }, lang: ctx.lang },
    },
  ];
}

function toView(el: ElementNode, ctx: CompileContext): ElementNode {
  const view = kit.publicView(el, gapManifest, ctx);
  const longest = Math.max(...accepted(el).map((a) => [...a.trim()].length));
  const size = kit.intAttr(el, 'width') ?? SIZES.find((s) => s >= longest) ?? 40;
  return { ...view, attrs: { ...view.attrs, size: String(size) } };
}

export const gapDefinition: InteractionDefinition = {
  manifest: gapManifest,
  messages: gapMessages,
  validate,
  slots,
  toView,
};
