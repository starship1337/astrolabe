/**
 * Validation issues. Codes + params, never English sentences: hosts render them with message catalogs
 * (`<namespace>` of the reporting component, or `astl.engine` for document-level codes).
 */

export type Severity = 'error' | 'warning';

export type IssueParams = Readonly<Record<string, string | number>>;

export interface IssueLocation {
  /** Source id of the page or the reference sheet, or null for the implicit page / document level. */
  readonly page: string | null;
  /** Source id of the closest element that has one (the component), or null. */
  readonly element: string | null;
  /** Tag of the element the issue is about, or null for the document. */
  readonly tag: string | null;
  /**
   * Readable path from the root, e.g. `astl-doc > astl-page#p1 > p[2] > astl-gap#g1`. Empty for issues raised before
   * the document could be parsed (SOURCE_TOO_LARGE, DOC_ROOT_INVALID), whose `tag` is null.
   */
  readonly path: string;
}

export interface Issue {
  /** Stable UPPER_SNAKE code. Component codes start with the type, e.g. `CHOICE_CORRECT_MISSING`. */
  readonly code: string;
  /** Errors block compiling; warnings do not. */
  readonly severity: Severity;
  /** i18n namespace of the message (`astl.engine` or the manifest's `messages`). */
  readonly namespace: string;
  readonly params: IssueParams;
  readonly at: IssueLocation;
}

/** i18n namespace of document-level issues reported by the engine. */
export const ENGINE_NAMESPACE = 'astl.engine';

/** Document-level issue codes. Component codes are listed in each manifest's `issues`. */
export const EngineIssue = {
  SOURCE_TOO_LARGE: 'SOURCE_TOO_LARGE',
  SOURCE_TOO_DEEP: 'SOURCE_TOO_DEEP',
  SOURCE_TOO_COMPLEX: 'SOURCE_TOO_COMPLEX',
  DOC_ROOT_INVALID: 'DOC_ROOT_INVALID',
  DOC_FORMAT_UNSUPPORTED: 'DOC_FORMAT_UNSUPPORTED',
  DOC_LANG_MISSING: 'DOC_LANG_MISSING',
  DOC_LANG_INVALID: 'DOC_LANG_INVALID',
  DOC_EMPTY: 'DOC_EMPTY',
  DOC_MIXED_PAGES: 'DOC_MIXED_PAGES',
  NO_COMPONENTS: 'NO_COMPONENTS',
  PAGE_EMPTY: 'PAGE_EMPTY',
  PAGE_NESTED: 'PAGE_NESTED',
  /** A reference sheet with nothing in it (warning). */
  REFERENCE_EMPTY: 'REFERENCE_EMPTY',
  /** A reference sheet inside other content. The content is still validated, where it stands. */
  REFERENCE_NESTED: 'REFERENCE_NESTED',
  /** Something to answer in a reference sheet, or what serves it: a question, a word bank, a task, a Check, help. */
  REFERENCE_QUESTION: 'REFERENCE_QUESTION',
  ID_MISSING: 'ID_MISSING',
  ID_INVALID: 'ID_INVALID',
  ID_DUPLICATE: 'ID_DUPLICATE',
  ELEMENT_UNKNOWN: 'ELEMENT_UNKNOWN',
  ELEMENT_REMOVED: 'ELEMENT_REMOVED',
  ATTRIBUTE_REMOVED: 'ATTRIBUTE_REMOVED',
  ATTRIBUTE_INVALID: 'ATTRIBUTE_INVALID',
  ATTRIBUTE_REQUIRED: 'ATTRIBUTE_REQUIRED',
  CHILD_UNEXPECTED: 'CHILD_UNEXPECTED',
  /** A child tag of a registered component outside that component (a word to select outside its passage). */
  CHILD_OUTSIDE: 'CHILD_OUTSIDE',
  CHILD_COUNT: 'CHILD_COUNT',
  PLACEMENT_INVALID: 'PLACEMENT_INVALID',
  COMPONENT_NESTED: 'COMPONENT_NESTED',
  URL_BLOCKED: 'URL_BLOCKED',
  IMG_ALT_MISSING: 'IMG_ALT_MISSING',
  FIGURE_INVALID: 'FIGURE_INVALID',
  /** A drawn figure (`astl-figure`) that holds no drawing, or one that cannot be read. It goes. */
  FIGURE_DRAWING_INVALID: 'FIGURE_DRAWING_INVALID',
  /** Music (`astl-music`) without a note or a sign that can be drawn, or with too much notation. It goes. */
  MUSIC_INVALID: 'MUSIC_INVALID',
  /** A sign of its notation that is none, or is not drawn here, with its line (warning): the rest is drawn. */
  MUSIC_SIGN: 'MUSIC_SIGN',
  /** A bar longer or shorter than its metre (warning): it is drawn as it is written. */
  MUSIC_BAR: 'MUSIC_BAR',
  /** More syllables under a line of notes than notes (warning): the rest of them does not show. */
  MUSIC_WORDS: 'MUSIC_WORDS',
  SCORING_MODE_INVALID: 'SCORING_MODE_INVALID',
  POINTS_INVALID: 'POINTS_INVALID',
  VERSION_UNSUPPORTED: 'VERSION_UNSUPPORTED',
  STYLE_TEMPLATE_UNKNOWN: 'STYLE_TEMPLATE_UNKNOWN',
  /** A declaration the `style` allow-list refuses (`declarations.ts`): it goes, the rest of the style stays. */
  STYLE_REMOVED: 'STYLE_REMOVED',
  /** A `style` over MAX_STYLE_LENGTH: it goes whole. */
  STYLE_TOO_LONG: 'STYLE_TOO_LONG',
  /** A class no `<astl-style>` defines. */
  STYLE_UNKNOWN: 'STYLE_UNKNOWN',
  /** An `<astl-style>` that defines nothing usable: a bad or reserved `name`, an unknown `for`, or both or neither. */
  STYLE_NAME_INVALID: 'STYLE_NAME_INVALID',
  /** More `<astl-style>` rules than MAX_STYLE_RULES. */
  STYLE_RULES_TOO_MANY: 'STYLE_RULES_TOO_MANY',
  /** Inlining the rules would write more than MAX_INLINED_STYLES into the view. */
  STYLE_TOO_LARGE: 'STYLE_TOO_LARGE',
  /** Text and background of an element too close to read: the author decides. */
  STYLE_LOW_CONTRAST: 'STYLE_LOW_CONTRAST',
  /** Help (`astl-hint`, `astl-explanation`, `astl-feedback`) with nothing graded around it or on its page: it goes. */
  HELP_UNGRADED: 'HELP_UNGRADED',
  /** Help without content: it goes. */
  HELP_EMPTY: 'HELP_EMPTY',
  /** Help on a page without `check`: the player gives the page its Check all the same (warning). */
  PAGE_HELP_UNCHECKED: 'PAGE_HELP_UNCHECKED',
  /** Help directly in a task without `check`: nothing could show it, so it goes (warning). */
  TASK_HELP_UNCHECKED: 'TASK_HELP_UNCHECKED',
  /** A hint `cost` that is not a number from 0 to 1. */
  HINT_COST_INVALID: 'HINT_COST_INVALID',
  /** A feedback `when` that is not one of `correct`, `incorrect`, `partial`, `omitted`. */
  FEEDBACK_WHEN_INVALID: 'FEEDBACK_WHEN_INVALID',
  /** Two feedback texts for one `when` in one interaction or page. */
  FEEDBACK_DUPLICATE: 'FEEDBACK_DUPLICATE',
  /** Two explanations in one interaction or page. */
  EXPLANATION_DUPLICATE: 'EXPLANATION_DUPLICATE',
  /** Advice by score (`astl-score-bands`) where there are no points to get, on its page or in the document: it goes. */
  SCORE_BANDS_UNGRADED: 'SCORE_BANDS_UNGRADED',
  /** Two `astl-score-bands` for one score, a page's or the document's. */
  SCORE_BANDS_DUPLICATE: 'SCORE_BANDS_DUPLICATE',
  /** A band whose `min` and `max` are no whole percentages from 0 to 100, or the wrong way round. */
  SCORE_BAND_RANGE_INVALID: 'SCORE_BAND_RANGE_INVALID',
  /** Percentages in more than one band: which text would show is anyone's guess. */
  SCORE_BANDS_OVERLAP: 'SCORE_BANDS_OVERLAP',
  /** Percentages in no band: a student with such a score gets no advice (warning). */
  SCORE_BANDS_GAP: 'SCORE_BANDS_GAP',
  /** A rubric (`astl-rubric`) in a question that takes no open answer, or shows a worked example: it goes (warning). */
  RUBRIC_NOT_OPEN: 'RUBRIC_NOT_OPEN',
  /** A rubric without criteria: students have a model answer at most, and nothing to go through (warning). */
  RUBRIC_NO_CRITERIA: 'RUBRIC_NO_CRITERIA',
  /** The points of a rubric's criteria do not add up to its own. */
  RUBRIC_POINTS: 'RUBRIC_POINTS',
  /** A criterion that says nothing: its points are for nothing anybody could see. */
  CRITERION_EMPTY: 'CRITERION_EMPTY',
  /** A model answer the question's slot could not keep: HTML, too long, or no drawing where one is asked for. */
  MODEL_ANSWER_INVALID: 'MODEL_ANSWER_INVALID',
  /** A layout of the wrong shape: `<astl-columns>` directly on a page, holding 2 to 4 `<astl-column>`, not nested. */
  COLUMNS_INVALID: 'COLUMNS_INVALID',
  /** A badge with more text than MAX_BADGE_LENGTH characters: it shows whole, but no longer reads as a badge (warning). */
  BADGE_TOO_LONG: 'BADGE_TOO_LONG',
  /** A frame (`astl-box`) inside another: frames do not nest. Its content is still validated, in the outer frame. */
  BOX_NESTED: 'BOX_NESTED',
  /** A task (`astl-task`) inside another: tasks do not nest. Its content is still validated, in the outer task. */
  TASK_NESTED: 'TASK_NESTED',
  /** Steps (`astl-steps`) inside other steps: they do not nest. Their content is still validated, in the outer step. */
  STEPS_NESTED: 'STEPS_NESTED',
  /**
   * Steps of the wrong shape: no step in them, text or an element other than a step (and one `astl-materials`, first)
   * between them, or a step outside steps. The content is still validated, where it stands.
   */
  STEPS_INVALID: 'STEPS_INVALID',
  /** A speech bubble with no `speaker` and no picture with an `alt` before its words: who speaks? (warning). */
  BUBBLE_SPEAKER_MISSING: 'BUBBLE_SPEAKER_MISSING',
  /**
   * A margin note's `for` names nothing on its page that a note can be about (any element but a formula, outside
   * components and notes): it stands beside the block before it (warning).
   */
  NOTE_TARGET_UNKNOWN: 'NOTE_TARGET_UNKNOWN',
  /**
   * A table of the wrong shape: a part out of its place (a cell outside a row, a row outside a table), text or another
   * element between rows and cells, rows that cover different columns, a span past its rows, no rows at all.
   */
  TABLE_INVALID: 'TABLE_INVALID',
  /** A table with more than MAX_TABLE_COLUMNS columns or MAX_TABLE_ROWS rows. */
  TABLE_TOO_LARGE: 'TABLE_TOO_LARGE',
  /**
   * A diagram of the wrong shape: text or an element other than a node in it, or a node outside a diagram. The content
   * is still validated, where it stands.
   */
  DIAGRAM_INVALID: 'DIAGRAM_INVALID',
  /** A diagram with fewer nodes than its shape takes (`min`, MIN_DIAGRAM_NODES). */
  DIAGRAM_TOO_FEW_NODES: 'DIAGRAM_TOO_FEW_NODES',
  /** A diagram with more than MAX_DIAGRAM_NODES nodes. */
  DIAGRAM_TOO_MANY_NODES: 'DIAGRAM_TOO_MANY_NODES',
  /** A node's `parent` names no other node of its diagram. */
  DIAGRAM_PARENT_UNKNOWN: 'DIAGRAM_PARENT_UNKNOWN',
  /** A node whose parents come round to it again; the root of a tree or a map has none. */
  DIAGRAM_PARENT_LOOP: 'DIAGRAM_PARENT_LOOP',
  /** A tree or a mind map with nodes more than MAX_DIAGRAM_DEPTH levels below its first node. */
  DIAGRAM_TOO_DEEP: 'DIAGRAM_TOO_DEEP',
  /** A T-chart without exactly two heads (nodes without `parent`), or with a node whose `parent` is no head. */
  DIAGRAM_TCHART_INVALID: 'DIAGRAM_TCHART_INVALID',
  /** A mind map's node with more than MAX_MINDMAP_TEXT characters of text: a map wants words (warning). */
  DIAGRAM_NODE_LONG: 'DIAGRAM_NODE_LONG',
  /**
   * A chart of the wrong shape: text, an element or a second table beside its table; a table whose first row is no row
   * of header cells, with spans, with rows of other lengths or with no row of data. The content is still validated.
   */
  CHART_INVALID: 'CHART_INVALID',
  /** A chart without a table: the table is its data. */
  CHART_TABLE_MISSING: 'CHART_TABLE_MISSING',
  /** A chart's value cell holding something other than a number, a number gap alone, or nothing. */
  CHART_VALUE_INVALID: 'CHART_VALUE_INVALID',
  /** A chart with more series than MAX_CHART_SERIES, or a pie or a pictogram with more than one (`max`). */
  CHART_TOO_MANY_SERIES: 'CHART_TOO_MANY_SERIES',
  /** A chart's `min` not below its `max`, or a `step` not above zero or that does not divide the range. */
  CHART_RANGE_INVALID: 'CHART_RANGE_INVALID',
  /** A chart's value outside the `min` and `max` written for its axis: its bar or point is cut there (warning). */
  CHART_VALUE_OUT_OF_RANGE: 'CHART_VALUE_OUT_OF_RANGE',
  /** A negative value in a pie or a pictogram. */
  CHART_VALUE_NEGATIVE: 'CHART_VALUE_NEGATIVE',
  /** A gap in a pie: its shares would give the answer away. */
  CHART_GAP_IN_PIE: 'CHART_GAP_IN_PIE',
  /** A chart with a gap whose table is behind a button or hidden (`data`): the student types in the table. */
  CHART_GAP_HIDDEN: 'CHART_GAP_HIDDEN',
  /** A Check element (`astl-check`) with no questions to check: it does not show (warning). */
  CHECK_EMPTY: 'CHECK_EMPTY',
  /** A check names an id that is no element of the document: it is left out (warning). */
  CHECK_TARGET_UNKNOWN: 'CHECK_TARGET_UNKNOWN',
  /** A check names an element that is not a graded question: it is left out (warning). */
  CHECK_TARGET_NOT_GRADED: 'CHECK_TARGET_NOT_GRADED',
  /** A check names a question on another page: it is left out (warning). */
  CHECK_TARGET_OTHER_PAGE: 'CHECK_TARGET_OTHER_PAGE',
  /** A check names a question an earlier check has: the earlier one keeps it (warning). */
  CHECK_TARGET_TWICE: 'CHECK_TARGET_TWICE',
  /** A LaTeX formula that does not parse: `at` is the character (from 1) where it stops making sense. It goes. */
  LATEX_INVALID: 'LATEX_INVALID',
  /** A LaTeX formula with a command the converter does not know or allow (`command`, such as `\href`). It goes. */
  LATEX_UNSUPPORTED: 'LATEX_UNSUPPORTED',
  /** A LaTeX formula that would nest deeper than a document may. It goes. */
  LATEX_TOO_COMPLEX: 'LATEX_TOO_COMPLEX',
  /** A LaTeX formula and no converter to read it (the engine option `latex`). It goes. */
  LATEX_UNAVAILABLE: 'LATEX_UNAVAILABLE',
} as const;

export type EngineIssueCode = (typeof EngineIssue)[keyof typeof EngineIssue];

export function hasErrors(issues: readonly Issue[]): boolean {
  return issues.some((i) => i.severity === 'error');
}
