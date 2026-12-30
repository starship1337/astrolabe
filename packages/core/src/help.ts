/**
 * Help for students (content format 1, additive): hints, an explanation and feedback texts. Inside a graded component
 * they belong to that interaction; directly on a page, to the page. They usually give the answer away, so they are
 * key-side data: compile moves their content into the answer key (`AnswerKey.help`), and the view keeps only what a
 * player needs to offer them (`ElementHelp`, written as the attributes `HELP_ATTRIBUTES`).
 */
/**
 * One hint, rich content; hints come in source order. `cost`: the fraction 0..1 of the points it takes off;
 * `importance`: one of `HINT_IMPORTANCES`.
 */
export const HINT_TAG = 'astl-hint';
/** Why the answer is what it is; at most one per interaction or page. */
export const EXPLANATION_TAG = 'astl-explanation';
/** The text for one verdict, picked by `when`; at most one per `when`. */
export const FEEDBACK_TAG = 'astl-feedback';
export const HELP_TAGS: ReadonlySet<string> = new Set([HINT_TAG, EXPLANATION_TAG, FEEDBACK_TAG]);

/** The `when` of a feedback text: one per group verdict, `omitted` for `empty`. */
export type FeedbackVariant = 'correct' | 'incorrect' | 'partial' | 'omitted';
export const FEEDBACK_VARIANTS: readonly FeedbackVariant[] = ['correct', 'incorrect', 'partial', 'omitted'];

/** How much a hint matters, as its author says: `key` for one a student should not miss. */
export type HintImportance = 'normal' | 'key';
/** From the least to the most; `normal` is the default. */
export const HINT_IMPORTANCES: readonly ['normal', 'key'] = ['normal', 'key'];

/** What a view says about the help of an interaction or a page, so a player can offer it: never its text. */
export interface ElementHelp {
  /** The cost of each hint, in order (0: free). */
  readonly hints: readonly number[];
  /**
   * What each hint can take off in points (its cost times the points of the interaction, or of the questions of the
   * page or the task), in order; absent in views compiled before 0.2.
   */
  readonly hintPoints?: readonly number[];
  /** How much each hint matters, in order; absent when every one is `normal`. */
  readonly hintImportance?: readonly HintImportance[];
  readonly explanation: boolean;
  /** The variants with a text, in `FEEDBACK_VARIANTS` order. */
  readonly feedback: readonly FeedbackVariant[];
}

/**
 * The view attributes of `ElementHelp`, on a graded component, a page or a task's Check element (`astl-check` at the
 * end of a task with `check`, for the task's own help): `hints="0 0.25"` (the costs, space
 * separated), `hint-points="0 0.5"` (what each takes off in points), `hint-importance="normal key"` (how much each
 * matters), `explanation` (present when there is one) and `feedback="correct incorrect"` (the variants with a text, in
 * `FEEDBACK_VARIANTS` order). Only those with something to say are written; sources never carry them. The engine writes
 * them (compile), the player reads them.
 */
export const HELP_ATTRIBUTES: readonly string[] = [
  'hints',
  'hint-points',
  'hint-importance',
  'explanation',
  'feedback',
];

/**
 * The view attribute of a document or a page with advice by its score (score-bands.ts), so that a player gives the page
 * a Check and says which check completes the exercise (`CheckRequest.complete`). As the attributes of help: sources never
 * carry it, the engine writes it, the player reads it.
 */
export const SCORE_BANDS_ATTRIBUTE = 'score-bands';

/** A feedback text as a student gets it: the variant of the verdict and the author's text (HTML of format 1). */
export interface Feedback {
  /** The verdict's variant; its text is the `incorrect` one when a partial verdict has none of its own. */
  readonly variant: FeedbackVariant;
  readonly html: string;
}
