/**
 * Slot kinds: the open registry of grading semantics. The engine never switches on a kind; it asks the registered
 * SlotKind. Built-ins (engine): `text`, `number`, `fraction`, `math`, `choice`, `flag`, `mark`, `count`, `letter`, and
 * the ones stored for a teacher and never graded, `open` (text), `writing` (formatted text), `drawing` and `file` (the
 * address of an attached file). Hosts and third parties may register more.
 */
import type { JsonObject } from './json.js';

export interface GradeContext {
  /** Content language of the slot (BCP 47), for locale-aware comparisons. */
  readonly lang: string;
}

export interface SlotKind<TKey extends JsonObject = JsonObject> {
  readonly kind: string;
  /** Selection slots, flags, marks and counts: one left unselected is right when nothing belongs in it (scoring.ts). */
  readonly selection: boolean;
  /** Whether an answer selects a selection slot; one that does not leaves it unselected. Default: only `'true'` does. */
  selects?(answer: string): boolean;
  /**
   * False for a kind that is stored but never graded (the built-in `open`, `writing`, `drawing` and `file`): its slots
   * belong to no scoring group, get no verdict and add nothing to the maximum, and only ungraded types
   * (`graded: false`) produce them. Default true: graded types produce only graded kinds.
   */
  readonly graded?: boolean;
  /** Validates a stored key (compile output, or a key loaded from storage). */
  isKey(key: JsonObject): key is TKey;
  /** `answer` is never empty here: the engine handles unanswered slots before calling. */
  isCorrect(key: TKey, answer: string, context: GradeContext): boolean;
  /** The answer that shows the solution. `''` = leave the slot empty (an unselected flag, a word without a mark). */
  solution(key: TKey): string;
}

/**
 * How typed text is compared. Resolved at compile time and stored inside each text key, so stored keys grade the same
 * forever, whatever the defaults are later.
 */
export interface NormalisationProfile {
  /** Unicode normalisation applied first. */
  readonly form: 'NFC' | 'NFKC';
  /** `collapse`: trim and turn every whitespace run into one space. */
  readonly space: 'strict' | 'collapse';
  /** `insensitive`: locale-aware lower-casing with the content language (Turkish dotless i works). */
  readonly case: 'sensitive' | 'insensitive';
  /** `fold`: ignore diacritics (ą = a, ł = l, ø = o, ß = ss). `strict` keeps them: żółw != zolw. */
  readonly marks: 'strict' | 'fold';
  /** `ignore-edge`: drop punctuation at the start and end ("ssak." = "ssak"). */
  readonly punctuation: 'strict' | 'ignore-edge';
  /** `fold`: typographic quotes, apostrophes and dashes compare equal to ASCII ones. */
  readonly quotes: 'strict' | 'fold';
}

export const DEFAULT_PROFILE: NormalisationProfile = {
  form: 'NFC',
  space: 'collapse',
  case: 'insensitive',
  marks: 'strict',
  punctuation: 'ignore-edge',
  quotes: 'fold',
};
