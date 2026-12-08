/**
 * Built-in slot kinds. Keys are plain JSON and validated strictly, because they are stored and graded for years.
 */
import {
  FLAG_SELECTED,
  type JsonObject,
  type NormalisationProfile,
  OPEN_SLOT_KIND,
  type SlotKind,
} from '@astl/core';
import { formatNumber, normalise, parseFraction, parseNumber } from './text.js';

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

export type ChoiceKey = {
  /** The correct value: an opaque option id, or a fixed public value such as `true` / `false`. */
  readonly correct: string;
};

export type FlagKey = {
  /** Whether the option should be selected. */
  readonly correct: boolean;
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

export const BUILT_IN_SLOT_KINDS: readonly SlotKind[] = [
  textSlot,
  numberSlot,
  choiceSlot,
  flagSlot,
  letterSlot,
  openSlot,
];
