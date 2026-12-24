/**
 * The rubric of an open answer (content format 1, additive): what whoever grades it goes by, and what students compare
 * their own answer with. It stands in the question, an element of an ungraded type with one slot:
 *
 *     <astl-rubric points="3">
 *       <astl-criterion id="method" points="2">The area is base times height</astl-criterion>
 *       <astl-criterion id="unit">The unit in the result</astl-criterion>
 *       <astl-model-answer>P = 4 · 5 = 20 cm²</astl-model-answer>
 *       <astl-grader-note>A result without the working gets one point.</astl-grader-note>
 *     </astl-rubric>
 *
 * It gives the answer away, so like help (help.ts) it is key-side data: compile moves it into the answer key
 * (`AnswerKey.rubrics`), and the view keeps only what there is to compare with (`RUBRIC_ATTRIBUTE`). A
 * student gets it from whoever grades, when the policy says so (`AttemptPolicy.rubrics`), without the points and the
 * note.
 */

/** `points`: the most a person may give, the sum of the criteria's; that sum without it. At most one per question. */
export const RUBRIC_TAG = 'astl-rubric';
/** One thing the points are for: rich inline text, with an `id` unique in the question and its `points` (1 without). */
export const CRITERION_TAG = 'astl-criterion';
/**
 * An answer worth every point; at most one. It is an answer: text as the question's own slot keeps what a student
 * writes there (plain, `@astl/core/writing`, or the JSON of `@astl/core/drawing`), never HTML.
 */
export const MODEL_ANSWER_TAG = 'astl-model-answer';
/** Plain text for whoever grades (what to accept, what to look out for), which no student gets; at most one. */
export const GRADER_NOTE_TAG = 'astl-grader-note';
export const RUBRIC_TAGS: ReadonlySet<string> = new Set([
  RUBRIC_TAG,
  CRITERION_TAG,
  MODEL_ANSWER_TAG,
  GRADER_NOTE_TAG,
]);

/**
 * The view attribute of an open answer students can compare with something: what its rubric has for them, of
 * `RUBRIC_PARTS`, so that a player says what a check would bring. Sources never carry it: the engine writes it
 * (compile), the player reads it.
 */
export const RUBRIC_ATTRIBUTE = 'rubric';
/** What a rubric may have for a student, in the order `RUBRIC_ATTRIBUTE` names it. */
export const RUBRIC_PARTS = ['criteria', 'model-answer'] as const;
export type RubricPart = (typeof RUBRIC_PARTS)[number];

/** A criterion as a student gets it. */
export interface Criterion {
  /** Opaque, the same in every response. */
  readonly id: string;
  /** HTML of format 1. */
  readonly html: string;
}

/** What students compare an open answer with. */
export interface Rubric {
  /** An answer as the question's slot keeps it; null when the author gave none. */
  readonly modelAnswer: string | null;
  readonly criteria: readonly Criterion[];
}

/**
 * The text of a model answer or a grader's note as its author means it, however the source is laid out: its first line
 * without the space before it, the others without the margin they share, no blank lines at the ends.
 */
export function unindented(text: string): string {
  const [first = '', ...rest] = text.split('\n');
  const indent = (line: string): number => line.length - line.trimStart().length;
  const margin = rest.reduce(
    (least, line) => (line.trim() === '' ? least : Math.min(least, indent(line))),
    Number.POSITIVE_INFINITY,
  );
  const lines = [first.trimStart(), ...rest.map((line) => line.slice(margin))].map((line) => line.trimEnd());
  const written = (line: string): boolean => line !== '';
  return lines.slice(Math.max(lines.findIndex(written), 0), lines.findLastIndex(written) + 1).join('\n');
}
