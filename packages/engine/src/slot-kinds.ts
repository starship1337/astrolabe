/**
 * Built-in slot kinds. Keys are plain JSON and validated strictly, because they are stored and graded for years.
 */
import {
  DRAWING_SLOT_KIND,
  FILE_SLOT_KIND,
  FLAG_SELECTED,
  type JsonObject,
  type NormalisationProfile,
  OPEN_SLOT_KIND,
  type SlotKind,
  WRITING_SLOT_KIND,
} from '@astl/core';
import { type FormulaNotation, readFormula } from '@astl/core/formula';
import {
  formatNumber,
  normalise,
  parseFraction,
  parseNumber,
  readFraction,
  sameFractionForm,
  sameFractionValue,
  usesDecimalComma,
} from './text.js';

/** A NormalisationProfile as JSON data (an object type, so it fits JsonObject). */
export type ProfileData = { readonly [K in keyof NormalisationProfile]: NormalisationProfile[K] };

export type TextKey = {
  /** Accepted answers as the author wrote them; the first one is the solution. */
  readonly accept: readonly string[];
  readonly profile: ProfileData;
  readonly lang: string;
};

export type NumberKey = {
  /** Accepted values; the first one is the solution. */
  readonly values: readonly number[];
  /** Accepted distance from a value. */
  readonly tolerance: number;
  readonly lang: string;
  /**
   * `true`: fractions as typed count too (`3/4`, `-1/2`, `1 1/2`: parseFraction), besides the language's decimals.
   * Absent in keys written before it: decimals only.
   */
  readonly fractions?: true;
};

export type FractionKey = {
  /** Accepted fractions as a fraction gap writes them (`3/8`, `1 1/2`); the first one is the solution. */
  readonly accept: readonly string[];
  /** `true`: only the same numbers count (6/16 is not 3/8); `false`: any equal fraction does. */
  readonly exact: boolean;
};

export type MathKey = {
  /**
   * Accepted formulas as the author wrote them, in the notation students type or the LaTeX of its subset
   * (`@astl/core/formula`); the first one is the solution.
   */
  readonly accept: readonly string[];
  readonly notation: FormulaNotation;
  /** The content language: whether a comma between digits is a decimal comma. */
  readonly lang: string;
};

export type ChoiceKey = {
  /** The correct value: an opaque option id, or a fixed public value such as `true` / `false`. */
  readonly correct: string;
};

export type FlagKey = {
  /** Whether the option should be selected. */
  readonly correct: boolean;
};

export type MarkKey = {
  /** The right mark: its opaque id, or `''` for an item that takes none. */
  readonly correct: string;
};

export type CountKey = {
  /** How many of the items belong to the slot; 0: none does. */
  readonly count: number;
  /** How many items there are, numbered from 1. */
  readonly of: number;
  /** The first of the items the solution shows, which stand in a row: any others are as right. */
  readonly from: number;
};

export type LetterKey = {
  /** One letter (one code point) in NFC capitals, as the cell shows it. */
  readonly letter: string;
  /** The language capitals are made in (Turkish i and İ). */
  readonly lang: string;
};

const PROFILE_VALUES: { readonly [K in keyof NormalisationProfile]: readonly NormalisationProfile[K][] } = {
  form: ['NFC', 'NFKC'],
  space: ['strict', 'collapse'],
  case: ['sensitive', 'insensitive'],
  marks: ['strict', 'fold'],
  punctuation: ['strict', 'ignore-edge'],
  quotes: ['strict', 'fold'],
};

/** True when `value` is a complete NormalisationProfile with known values only. */
export function isProfile(value: unknown): value is NormalisationProfile {
  if (!isPlainObject(value) || !hasExactly(value, Object.keys(PROFILE_VALUES))) return false;
  return Object.entries(PROFILE_VALUES).every(([name, allowed]) =>
    (allowed as readonly unknown[]).includes(value[name]),
  );
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function hasExactly(value: Record<string, unknown>, names: readonly string[]): boolean {
  const keys = Object.keys(value);
  return keys.length === names.length && names.every((n) => Object.hasOwn(value, n));
}

function isNonEmptyArray(value: unknown): value is readonly unknown[] {
  return Array.isArray(value) && value.length > 0;
}

/** Typed text compared with the stored normalisation profile. */
export const textSlot: SlotKind<TextKey> = {
  kind: 'text',
  selection: false,
  isKey(key: JsonObject): key is TextKey {
    return (
      hasExactly(key, ['accept', 'profile', 'lang']) &&
      isNonEmptyArray(key.accept) &&
      key.accept.every((a) => typeof a === 'string' && a !== '') &&
      isProfile(key.profile) &&
      typeof key.lang === 'string'
    );
  },
  isCorrect(key: TextKey, answer: string): boolean {
    const typed = normalise(answer, key.profile, key.lang);
    return key.accept.some((a) => normalise(a, key.profile, key.lang) === typed);
  },
  solution(key: TextKey): string {
    return key.accept[0] ?? '';
  },
};

/** A number in the content language's notation, within a tolerance. */
export const numberSlot: SlotKind<NumberKey> = {
  kind: 'number',
  selection: false,
  isKey(key: JsonObject): key is NumberKey {
    const fractions = Object.hasOwn(key, 'fractions');
    return (
      hasExactly(
        key,
        fractions ? ['values', 'tolerance', 'lang', 'fractions'] : ['values', 'tolerance', 'lang'],
      ) &&
      (!fractions || key.fractions === true) &&
      isNonEmptyArray(key.values) &&
      key.values.every((v) => typeof v === 'number' && Number.isFinite(v)) &&
      typeof key.tolerance === 'number' &&
      Number.isFinite(key.tolerance) &&
      key.tolerance >= 0 &&
      typeof key.lang === 'string'
    );
  },
  isCorrect(key: NumberKey, answer: string): boolean {
    const value = (key.fractions === true ? parseFraction(answer) : null) ?? parseNumber(answer, key.lang);
    // The epsilon absorbs binary rounding, e.g. 0.1 + 0.2 against 0.3.
    return value !== null && key.values.some((v) => Math.abs(value - v) <= key.tolerance + 1e-9);
  },
  solution(key: NumberKey): string {
    const first = key.values[0];
    return first === undefined ? '' : formatNumber(first, key.lang);
  },
};

/**
 * A fraction from a fraction gap (`3/8`, a mixed number `1 1/2`): equal in value to an accepted one, or with `exact`
 * written with the same numbers. Compared as integers, so 1/3 is 2/6 exactly.
 */
export const fractionSlot: SlotKind<FractionKey> = {
  kind: 'fraction',
  selection: false,
  isKey(key: JsonObject): key is FractionKey {
    return (
      hasExactly(key, ['accept', 'exact']) &&
      isNonEmptyArray(key.accept) &&
      key.accept.every((a) => typeof a === 'string' && readFraction(a) !== null) &&
      typeof key.exact === 'boolean'
    );
  },
  isCorrect(key: FractionKey, answer: string): boolean {
    const typed = readFraction(answer);
    if (typed === null) return false;
    return key.accept.some((a) => {
      const accepted = readFraction(a);
      if (accepted === null) return false;
      return key.exact ? sameFractionForm(typed, accepted) : sameFractionValue(typed, accepted);
    });
  },
  solution(key: FractionKey): string {
    return key.accept[0] ?? '';
  },
};

/**
 * A formula from a formula gap: its normal form (`@astl/core/formula`) equals an accepted one's. Spaces, braces and the
 * spelling of a sign do not count; the order of terms and the form (2x or 2·x) do. A formula with a problem (a part
 * still to type, an unknown command) is wrong. The answer is the value the field stores, LaTeX.
 */
export const mathSlot: SlotKind<MathKey> = {
  kind: 'math',
  selection: false,
  isKey(key: JsonObject): key is MathKey {
    return (
      hasExactly(key, ['accept', 'notation', 'lang']) &&
      isNonEmptyArray(key.accept) &&
      key.accept.every((a) => typeof a === 'string' && a !== '') &&
      (key.notation === 'maths' || key.notation === 'chemistry') &&
      typeof key.lang === 'string'
    );
  },
  isCorrect(key: MathKey, answer: string): boolean {
    const options = { notation: key.notation, decimalComma: usesDecimalComma(key.lang) };
    const typed = readFormula(answer, options);
    if (typed.problems.length > 0) return false;
    return key.accept.some((a) => readFormula(a, options).key === typed.key);
  },
  solution(key: MathKey): string {
    const first = key.accept[0];
    return first === undefined
      ? ''
      : readFormula(first, { notation: key.notation, decimalComma: usesDecimalComma(key.lang) }).latex;
  },
};

/** One picked value: an option's opaque id, or one of a fixed set of public values. */
export const choiceSlot: SlotKind<ChoiceKey> = {
  kind: 'choice',
  selection: false,
  isKey(key: JsonObject): key is ChoiceKey {
    return hasExactly(key, ['correct']) && typeof key.correct === 'string' && key.correct !== '';
  },
  isCorrect(key: ChoiceKey, answer: string): boolean {
    return answer === key.correct;
  },
  solution(key: ChoiceKey): string {
    return key.correct;
  },
};

/** A selectable option (`'true'` when selected). Unselected flags are graded by the engine (see scoring). */
export const flagSlot: SlotKind<FlagKey> = {
  kind: 'flag',
  selection: true,
  isKey(key: JsonObject): key is FlagKey {
    return hasExactly(key, ['correct']) && typeof key.correct === 'boolean';
  },
  isCorrect(key: FlagKey, answer: string): boolean {
    return (answer === FLAG_SELECTED) === key.correct;
  },
  solution(key: FlagKey): string {
    return key.correct ? FLAG_SELECTED : '';
  },
};

/**
 * One of several marks put on an item, or none (words coloured as nouns and verbs): the answer is the mark's opaque id.
 * An item that takes no mark is right when it is left alone, as an unselected flag is.
 */
export const markSlot: SlotKind<MarkKey> = {
  kind: 'mark',
  selection: true,
  selects: () => true,
  isKey(key: JsonObject): key is MarkKey {
    return hasExactly(key, ['correct']) && typeof key.correct === 'string';
  },
  isCorrect(key: MarkKey, answer: string): boolean {
    return answer === key.correct;
  },
  solution(key: MarkKey): string {
    return key.correct;
  },
};

const isWhole = (value: unknown, min: number): value is number =>
  Number.isSafeInteger(value) && (value as number) >= min;

/**
 * How many items of a set are marked, whichever they are (three of a circle's eight parts painted blue): the answer
 * lists their numbers with a space between them, `1 2 5`. Where none belongs, it is right when it is left alone, as an
 * unselected flag is.
 */
export const countSlot: SlotKind<CountKey> = {
  kind: 'count',
  selection: true,
  selects: () => true,
  isKey(key: JsonObject): key is CountKey {
    const { count, of, from } = key;
    return (
      hasExactly(key, ['count', 'of', 'from']) &&
      isWhole(count, 0) &&
      isWhole(of, 1) &&
      isWhole(from, 1) &&
      from + count - 1 <= of
    );
  },
  isCorrect(key: CountKey, answer: string): boolean {
    const items = answer.split(' ');
    return (
      items.length === key.count &&
      new Set(items).size === key.count &&
      items.every((item) => /^[1-9]\d*$/.test(item) && Number(item) <= key.of)
    );
  },
  solution(key: CountKey): string {
    return Array.from({ length: key.count }, (_, i) => key.from + i).join(' ');
  },
};

function upperCase(value: string, lang: string): string {
  try {
    return value.toLocaleUpperCase(lang);
  } catch {
    // A malformed language tag in a stored key must not break grading.
    return value.toUpperCase();
  }
}

/**
 * One letter in a square (a crossword cell): the answer in NFC capitals of the key's language, spaces around it
 * ignored, equals the key's letter. Anything longer is wrong.
 */
export const letterSlot: SlotKind<LetterKey> = {
  kind: 'letter',
  selection: false,
  isKey(key: JsonObject): key is LetterKey {
    return (
      hasExactly(key, ['letter', 'lang']) &&
      typeof key.letter === 'string' &&
      [...key.letter].length === 1 &&
      typeof key.lang === 'string'
    );
  },
  isCorrect(key: LetterKey, answer: string): boolean {
    return upperCase(answer.trim().normalize('NFC'), key.lang).normalize('NFC') === key.letter;
  },
  solution(key: LetterKey): string {
    return key.letter;
  },
};

export type OpenKey = Record<string, never>;

/**
 * An open answer (a long answer): stored with the attempt for a teacher, never graded, at most 2000 code points. Its
 * key is empty: there is nothing to compare with.
 */
export const openSlot: SlotKind<OpenKey> = {
  kind: OPEN_SLOT_KIND,
  selection: false,
  graded: false,
  isKey(key: JsonObject): key is OpenKey {
    return hasExactly(key, []);
  },
  isCorrect: () => false,
  solution: () => '',
};

/**
 * A formatted answer (`@astl/core/writing`, at most 20,000 code points of text and 100,000 of drawings): stored and never
 * graded, like an open one.
 */
export const writingSlot: SlotKind<OpenKey> = { ...openSlot, kind: WRITING_SLOT_KIND };

/** A drawing (`@astl/core/drawing`, at most 100,000 code points): stored and never graded, like an open answer. */
export const drawingSlot: SlotKind<OpenKey> = { ...openSlot, kind: DRAWING_SLOT_KIND };

/** The address of an attached file, which the host gave it: stored and never graded, like an open answer. */
export const fileSlot: SlotKind<OpenKey> = { ...openSlot, kind: FILE_SLOT_KIND };

export const BUILT_IN_SLOT_KINDS: readonly SlotKind[] = [
  textSlot,
  numberSlot,
  fractionSlot,
  mathSlot,
  choiceSlot,
  flagSlot,
  markSlot,
  countSlot,
  letterSlot,
  openSlot,
  writingSlot,
  drawingSlot,
  fileSlot,
];
