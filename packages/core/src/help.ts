/**
 * Help for students (content format 1, additive): hints, an explanation and feedback texts. Inside a graded component
 * they belong to that interaction; directly on a page, to the page. They usually give the answer away, so they are
 * key-side data: compile moves their content into the answer key (`AnswerKey.help`), and the view keeps only what a
 * player needs to offer them (`ElementHelp`, written as the attributes `HELP_ATTRIBUTES`).
 */
import type { GroupVerdict } from './result.js';

/** One hint, rich content; hints come in source order. `cost`: the fraction 0..1 of the points it takes off. */
export const HINT_TAG = 'astl-hint';
/** Why the answer is what it is; at most one per interaction or page. */
export const EXPLANATION_TAG = 'astl-explanation';
/** The text for one verdict, picked by `when`; at most one per `when`. */
export const FEEDBACK_TAG = 'astl-feedback';
export const HELP_TAGS: ReadonlySet<string> = new Set([HINT_TAG, EXPLANATION_TAG, FEEDBACK_TAG]);

/** The `when` of a feedback text: one per group verdict, `omitted` for `empty`. */
export type FeedbackVariant = 'correct' | 'incorrect' | 'partial' | 'omitted';
export const FEEDBACK_VARIANTS: readonly FeedbackVariant[] = ['correct', 'incorrect', 'partial', 'omitted'];

export function feedbackVariant(verdict: GroupVerdict): FeedbackVariant {
  return verdict === 'empty' ? 'omitted' : verdict;
}

/** What a view says about the help of an interaction or a page, so a player can offer it: never its text. */
export interface ElementHelp {
  /** The cost of each hint, in order (0: free). */
  readonly hints: readonly number[];
  readonly explanation: boolean;
  /** The variants with a text, in `FEEDBACK_VARIANTS` order. */
  readonly feedback: readonly FeedbackVariant[];
}

/**
 * The view attributes of `ElementHelp`, on a graded component or a page: `hints="0 0.25"` (the costs), `explanation`
 * (present when there is one) and `feedback="correct incorrect"`. Sources never carry them.
 */
export const HELP_ATTRIBUTES: readonly string[] = ['hints', 'explanation', 'feedback'];

/** The view attributes for `help`: only those with something to say. */
export function helpAttributes(help: ElementHelp): Record<string, string> {
  const out: Record<string, string> = {};
  if (help.hints.length > 0) out.hints = help.hints.map(String).join(' ');
  if (help.explanation) out.explanation = '';
  if (help.feedback.length > 0) out.feedback = help.feedback.join(' ');
  return out;
}

const COST = /^(?:0|1|0?\.\d{1,6}|1\.0{1,6})$/;

/**
 * The help a view element offers, read from its attributes (`attribute` returns null when one is absent); null when
 * it offers none. Values a view cannot hold (a cost outside 0..1, an unknown variant) are left out.
 */
export function readHelp(attribute: (name: string) => string | null): ElementHelp | null {
  const words = (name: string) => (attribute(name) ?? '').split(' ').filter(Boolean);
  const hints = words('hints').flatMap((w) => (COST.test(w) ? [Number(w)] : []));
  const written = new Set(words('feedback'));
  const feedback = FEEDBACK_VARIANTS.filter((v) => written.has(v));
  const explanation = attribute('explanation') !== null;
  return hints.length === 0 && feedback.length === 0 && !explanation
    ? null
    : { hints, explanation, feedback };
}

/** A feedback text as a student gets it: the variant of the verdict and the author's text (HTML of format 1). */
export interface Feedback {
  /** The verdict's variant; its text is the `incorrect` one when a partial verdict has none of its own. */
  readonly variant: FeedbackVariant;
  readonly html: string;
}
