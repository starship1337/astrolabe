import {
  type CompileContext,
  type ComponentDefinition,
  type ElementNode,
  MAX_ANSWER_LENGTH,
  type NormalisationProfile,
  type SlotSpec,
  type ValidateContext,
} from '@astl/core';
import { type FormulaNotation, readFormula } from '@astl/core/formula';
import {
  type FractionParts,
  formatFraction,
  kit,
  normalise,
  parseNumber,
  readFraction,
  usesDecimalComma,
} from '@astl/engine';
import { answerOf, typeInto } from './boxes.js';
import { gapManifest } from './manifest.js';
import { gapMessages } from './messages.js';

/** Input widths the view may ask for, in characters. */
const SIZES: readonly number[] = [4, 8, 12, 20, 40];

/** Most boxes of a gap with `variant="boxes"`: the largest `width`. */
const MAX_BOXES = 40;

/** What a gap takes: a word, a number, a fraction, a formula or a chemical formula. */
type GapType = 'text' | 'number' | 'fraction' | 'math' | 'chemistry';

const TYPES: readonly GapType[] = ['text', 'number', 'fraction', 'math', 'chemistry'];

function typeOf(el: ElementNode): GapType {
  return kit.enumAttr(el, 'type', TYPES, 'text');
}

/** The notation of a formula gap; null for the other types. */
function notationOf(type: GapType): FormulaNotation | null {
  return type === 'math' ? 'maths' : type === 'chemistry' ? 'chemistry' : null;
}

/** Fraction gaps and formula gaps draw their own fields: the text variants do not apply. */
const ownFields = (type: GapType): boolean => type === 'fraction' || notationOf(type) !== null;

function gcd(a: bigint, b: bigint): bigint {
  let [x, y] = [a < 0n ? -a : a, b];
  while (y !== 0n) [x, y] = [y, x % y];
  return x;
}

/** A fraction's value in lowest terms, so two equal fractions read the same (6/16 and 3/8: `3/8`). */
function fractionValue(parts: FractionParts): string {
  const top = (parts.negative ? -1n : 1n) * (parts.whole * parts.denominator + parts.numerator);
  const g = gcd(top, parts.denominator) || 1n;
  return `${top / g}/${parts.denominator / g}`;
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

/** A scratch field: the student's own working, never graded (`scratch`). */
const isScratch = (el: ElementNode): boolean => kit.boolAttr(el, 'scratch');

/**
 * What the gap is sized by: the example it shows, else the answers it accepts; a scratch field by its `width` alone,
 * so an answer kept beside it never shapes the view.
 */
function shown(el: ElementNode): string[] {
  if (isScratch(el)) return [''];
  const example = exampleOf(el);
  return example === null ? accepted(el) : [example];
}

/** The widest part of a fraction gap's fractions, in digits: each box is that wide. */
function fractionDigits(values: readonly string[]): number {
  let most = 1;
  for (const value of values) {
    const parts = readFraction(value);
    if (parts === null) continue;
    const digits = [parts.whole, parts.numerator, parts.denominator].map((n) => String(n).length);
    most = Math.max(most, ...digits);
  }
  return most;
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
  const type = typeOf(el);
  const notation = notationOf(type);
  const options = { notation: notation ?? 'maths', decimalComma: usesDecimalComma(ctx.lang) };
  const variant = kit.stringAttr(el, 'variant');
  if (ownFields(type) && (variant === 'resizable' || variant === 'boxes'))
    ctx.report('GAP_VARIANT_IGNORED', { id, variant }, { severity: 'warning' });
  /**
   * Reports what keeps a fraction or a formula from being one a student can type; true when it is one. Text and
   * numbers are checked below.
   */
  // Each report's options are a literal object (the docs read their severity from it), the child spread in.
  const typable = (value: string, child?: ElementNode): boolean => {
    if (type === 'fraction') {
      if (readFraction(value) !== null) return true;
      ctx.report('GAP_FRACTION_INVALID', { id, value }, { ...(child && { child }) });
      return false;
    }
    if (notation === null) return true;
    const formula = readFormula(value, options);
    const unsupported = formula.problems.find((p) => p.code === 'unsupported');
    if (unsupported !== undefined && unsupported.code === 'unsupported')
      ctx.report(
        'GAP_FORMULA_UNSUPPORTED',
        { id, value, command: unsupported.command },
        { ...(child && { child }) },
      );
    else if (formula.problems.length > 0)
      ctx.report('GAP_FORMULA_INVALID', { id, value }, { ...(child && { child }) });
    return formula.problems.length === 0;
  };
  if (isScratch(el)) {
    // Never graded: what it would accept is never asked for, so an answer beside it is a mistake.
    const answered =
      (kit.stringAttr(el, 'answer') ?? '').trim() !== '' || kit.children(el, 'astl-alt').length > 0;
    if (answered) ctx.report('GAP_SCRATCH_WITH_ANSWER', { id }, { severity: 'warning' });
    return;
  }
  const example = exampleOf(el);
  if (example !== null) {
    // Answered already: what it would accept is never asked for, so an answer beside it is a mistake.
    const answered = kit.stringAttr(el, 'answer') !== null || kit.children(el, 'astl-alt').length > 0;
    if (answered) ctx.report('GAP_EXAMPLE_WITH_ANSWER', { id }, { severity: 'warning' });
    typable(example);
    const runs = boxRuns(el);
    if (!ownFields(type) && variant === 'boxes' && !fitsBoxes(example, runs))
      ctx.report('GAP_BOXES_MISFIT', { id, value: example, boxes: runs.join(' + ') });
    return;
  }
  const number = type === 'number';
  const exact = kit.boolAttr(el, 'exact');
  const mixed = kit.boolAttr(el, 'mixed');
  const answer = kit.stringAttr(el, 'answer') ?? '';
  const profile = profileOf(el, ctx.profile);
  /**
   * How an accepted answer compares; null for a value of a number gap that is not a number (reported by the caller),
   * undefined for a fraction or a formula a student cannot type (reported here).
   */
  const comparable = (value: string, child?: ElementNode): string | null | undefined => {
    if (type === 'text') return normalise(value, profile, ctx.lang);
    if (number) {
      const parsed = parseNumber(value, ctx.lang);
      return parsed === null ? null : String(parsed);
    }
    if (!typable(value, child)) return undefined;
    if (type === 'fraction') {
      const parts = readFraction(value) as FractionParts;
      // With exact, a whole part needs the whole box: the same numbers cannot be typed without it.
      if (exact && !mixed && parts.whole !== 0n)
        ctx.report('GAP_FRACTION_MIXED', { id, value }, { ...(child && { child }) });
      return exact ? formatFraction(parts) : fractionValue(parts);
    }
    return readFormula(value, options).key;
  };
  /** The value a student's answer is stored as, whose length counts. */
  const stored = (value: string): string =>
    notation === null ? value : readFormula(value, { ...options, notation }).latex;
  const seen = new Set<string>();
  // Students' answers longer than MAX_ANSWER_LENGTH count as unanswered, so such an accepted answer could never
  // match; it is also not worth normalising.
  const tooLong = { id, max: MAX_ANSWER_LENGTH };

  if (answer.trim() === '') {
    ctx.report('GAP_ANSWER_MISSING', { id });
  } else if (stored(answer).length > MAX_ANSWER_LENGTH) {
    ctx.report('GAP_ANSWER_TOO_LONG', tooLong);
  } else {
    const form = comparable(answer);
    if (form === null && number) ctx.report('GAP_NUMBER_INVALID', { id, value: answer });
    else if (typeof form === 'string') seen.add(form);
  }

  for (const alt of kit.children(el, 'astl-alt')) {
    const value = kit.text(alt);
    if (stored(value).length > MAX_ANSWER_LENGTH) {
      ctx.report('GAP_ANSWER_TOO_LONG', tooLong, { child: alt });
      continue;
    }
    if (value.trim() === '') {
      ctx.report('GAP_ALT_EMPTY', { id }, { child: alt });
      continue;
    }
    const form = comparable(value, alt);
    if (form === null && number) ctx.report('GAP_NUMBER_INVALID', { id, value }, { child: alt });
    else if (typeof form !== 'string') continue;
    else if (seen.has(form))
      ctx.report('GAP_ALT_DUPLICATE', { id, value }, { severity: 'warning', child: alt });
    else seen.add(form);
  }

  if (!number && kit.stringAttr(el, 'tolerance') !== null) {
    ctx.report('GAP_TOLERANCE_TEXT', { id }, { severity: 'warning' });
  }

  if (!ownFields(type) && variant === 'boxes') {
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
  // Kept with the answers, never graded: an open slot, in no scoring group.
  if (isScratch(el)) return [{ id, kind: 'open', key: {} }];
  const answers = accepted(el);
  const type = typeOf(el);
  if (type === 'fraction') {
    const accept = answers
      .map(readFraction)
      .filter((p): p is FractionParts => p !== null)
      .map(formatFraction);
    return [{ id, kind: 'fraction', key: { accept, exact: kit.boolAttr(el, 'exact') } }];
  }
  const notation = notationOf(type);
  if (notation !== null) {
    // Stored as the LaTeX a field writes, which reads the same whatever shortcuts the author typed.
    const options = { notation, decimalComma: usesDecimalComma(ctx.lang) };
    const accept = answers.filter((a) => a.trim() !== '').map((a) => readFormula(a, options).latex);
    return [{ id, kind: 'math', key: { accept, notation, lang: ctx.lang } }];
  }
  if (type === 'number') {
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
  const type = typeOf(el);
  const notation = notationOf(type);
  if (type === 'fraction') {
    // Each box as wide as the widest part of the fractions it takes, and at least two digits.
    const size = kit.intAttr(el, 'width') ?? Math.max(2, fractionDigits(shown(el)));
    return { ...view, attrs: { ...view.attrs, size: String(size) } };
  }
  const options = { notation: notation ?? 'maths', decimalComma: usesDecimalComma(ctx.lang) };
  // A formula gap is sized by the text a student types for its answer (`(a+b)/2`), not by its LaTeX.
  const lengths = shown(el).map(
    (a) => [...(notation === null ? a.trim() : readFormula(a, options).shown)].length,
  );
  const longest = Math.max(...lengths);
  const size = kit.intAttr(el, 'width') ?? SIZES.find((s) => s >= longest) ?? 40;
  const attrs: Record<string, string> = { ...view.attrs, size: String(size) };
  if (!ownFields(type) && kit.stringAttr(el, 'variant') === 'boxes') attrs.boxes = boxRuns(el).join(' ');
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
