import {
  type CompileContext,
  type ComponentDefinition,
  type ElementNode,
  MAX_ANSWER_LENGTH,
  type NormalisationProfile,
  type SlotSpec,
  type ValidateContext,
} from '@astl/core';
import { kit, normalise, parseNumber } from '@astl/engine';
import { answerOf, typeInto } from './boxes.js';
import { gapManifest } from './manifest.js';
import { gapMessages } from './messages.js';

/** Input widths the view may ask for, in characters. */
const SIZES: readonly number[] = [4, 8, 12, 20, 40];

/** Most boxes of a gap with `variant="boxes"`: the largest `width`. */
const MAX_BOXES = 40;

function isNumberGap(el: ElementNode): boolean {
  return kit.enumAttr(el, 'type', ['text', 'number'], 'text') === 'number';
}

/** `answer` first (it is the solution), then the alternatives. */
function accepted(el: ElementNode): string[] {
  return [kit.stringAttr(el, 'answer') ?? '', ...kit.children(el, 'astl-alt').map(kit.text)];
}

/** The text of a worked example, or null for a gap to answer. */
function exampleOf(el: ElementNode): string | null {
  const example = kit.stringAttr(el, 'example');
  return example === null || example.trim() === '' ? null : example;
}

/** What the gap is sized by: the example it shows, else the answers it accepts. */
function shown(el: ElementNode): string[] {
  const example = exampleOf(el);
  return example === null ? accepted(el) : [example];
}

/** An accepted answer's words, each as its characters (code points). */
function wordsOf(answer: string): string[][] {
  return answer
    .trim()
    .split(/\s+/u)
    .filter((word) => word !== '')
    .map((word) => [...word]);
}

/**
 * The boxes of a gap with `variant="boxes"`, as the length of each run. `width` gives one run, in which a space is a
 * box of its own; else each word of the accepted answer with the most characters (`answer` first) is a run, and an
 * answer of more than MAX_BOXES characters gets one run of MAX_BOXES.
 */
function boxRuns(el: ElementNode): number[] {
  const width = kit.intAttr(el, 'width');
  if (width !== null) return [width];
  let runs: number[] = [];
  let most = -1;
  for (const answer of shown(el)) {
    const lengths = wordsOf(answer).map((word) => word.length);
    const total = lengths.reduce((sum, n) => sum + n, 0);
    if (total > most) [runs, most] = [lengths, total];
  }
  if (most > MAX_BOXES) return [MAX_BOXES];
  return runs.length === 0 ? [1] : runs;
}

/** Spaces collapsed and trimmed, as grading compares them. */
const collapsed = (text: string) => text.normalize('NFC').trim().replace(/\s+/gu, ' ');

/**
 * Whether a student typing an accepted answer into the empty boxes gets it back: what the boxes take as typed (a run
 * per word, a space to the next run; past the last box nothing) holds the whole answer.
 */
function fitsBoxes(answer: string, runs: readonly number[]): boolean {
  const empty = { cells: Array<string>(runs.reduce((sum, n) => sum + n, 0)).fill(''), caret: 0 };
  return collapsed(answerOf(typeInto(empty, answer, runs).cells, runs)) === collapsed(answer);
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
  const example = exampleOf(el);
  if (example !== null) {
    // Answered already: what it would accept is never asked for, so an answer beside it is a mistake.
    const answered = kit.stringAttr(el, 'answer') !== null || kit.children(el, 'astl-alt').length > 0;
    if (answered) ctx.report('GAP_EXAMPLE_WITH_ANSWER', { id }, { severity: 'warning' });
    const runs = boxRuns(el);
    if (kit.stringAttr(el, 'variant') === 'boxes' && !fitsBoxes(example, runs))
      ctx.report('GAP_BOXES_MISFIT', { id, value: example, boxes: runs.join(' + ') });
    return;
  }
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

  if (kit.stringAttr(el, 'variant') === 'boxes') {
    const runs = boxRuns(el);
    const boxes = runs.join(' + ');
    /** An answer that cannot be typed into the boxes; empty and overlong ones are reported above. */
    const misfit = (value: string) =>
      value.trim() !== '' && value.length <= MAX_ANSWER_LENGTH && !fitsBoxes(value, runs);
    if (misfit(answer)) ctx.report('GAP_BOXES_MISFIT', { id, value: answer, boxes });
    for (const alt of kit.children(el, 'astl-alt')) {
      const value = kit.text(alt);
      if (misfit(value)) ctx.report('GAP_BOXES_MISFIT', { id, value, boxes }, { child: alt });
    }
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
  const longest = Math.max(...shown(el).map((a) => [...a.trim()].length));
  const size = kit.intAttr(el, 'width') ?? SIZES.find((s) => s >= longest) ?? 40;
  const attrs: Record<string, string> = { ...view.attrs, size: String(size) };
  if (kit.stringAttr(el, 'variant') === 'boxes') attrs.boxes = boxRuns(el).join(' ');
  return { ...view, attrs };
}

export const gapDefinition: ComponentDefinition = {
  manifest: gapManifest,
  messages: gapMessages,
  validate,
  slots,
  example: (el) => exampleOf(el) !== null,
  toView,
};
