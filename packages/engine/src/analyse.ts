/**
 * One pass over a source that sanitises it and validates it against the registered manifests. `validate` and
 * `compile` share it: compile only runs on an error-free analysis and works on the sanitised tree it returns.
 */
import {
  type AttributeSpec,
  allAttributes,
  BADGE_ATTRIBUTES,
  BADGE_FILLS,
  BADGE_SHAPES,
  BADGE_TAG,
  BLOCK_TAGS,
  BOX_ICONS,
  BOX_LABEL_TAG,
  BOX_TAG,
  BOX_TITLE_PLACES,
  BOX_TITLE_TAG,
  BOX_VARIANTS,
  BUBBLE_SIDES,
  BUBBLE_TAG,
  CAPTION_TAG,
  CHART_DATA_MODES,
  CHART_ICONS,
  CHART_ORIENTATIONS,
  CHART_TAG,
  CHART_TYPES,
  CHART_VALUE_MODES,
  CHART_VARIANTS,
  CHECK_ATTRIBUTES,
  CHECK_FOR_ATTRIBUTE,
  CHECK_TAG,
  type ChartType,
  type CheckTree,
  type ChildSpec,
  CLASS_ATTRIBUTE,
  COLUMN_TAG,
  COLUMNS_TAG,
  CONTENT_ATTRIBUTES,
  type ComponentDefinition,
  type ComponentManifest,
  CRITERION_TAG,
  checkFor,
  checkNodes,
  checkParts,
  DEFAULT_DOC_KIND,
  DIAGRAM_NODE_TAG,
  DIAGRAM_SHAPES,
  DIAGRAM_TAG,
  DIAGRAM_VARIANTS,
  type DiagramShape,
  type Direction,
  DOC_ATTRIBUTES,
  DOC_KINDS,
  DOC_TAG,
  type DocKind,
  DRAWN_FIGURE_TAG,
  directionOf,
  type ElementNode,
  ENGINE_NAMESPACE,
  EngineIssue,
  EXPLANATION_TAG,
  element,
  FEEDBACK_TAG,
  FEEDBACK_VARIANTS,
  type FeedbackVariant,
  FIGURE_TAG,
  fitsReference,
  GRADER_NOTE_TAG,
  type GroundColors,
  HELP_TAGS,
  HINT_IMPORTANCES,
  HINT_TAG,
  type HintImportance,
  INK_SHAPES,
  INK_TAG,
  INLINE_TAGS,
  INSTRUCTION_TAG,
  type Issue,
  type IssueParams,
  isElement,
  isGradedQuestion,
  isSourceId,
  isUngradedElement,
  LANGUAGE_TAG_PATTERN,
  LATEX_TAG,
  type LatexConverter,
  MATERIALS_TAG,
  MATH_DISPLAYS,
  MATH_TAG,
  MAX_ATTRIBUTES_PER_ELEMENT,
  MAX_BADGE_LENGTH,
  MAX_BADGE_PALETTE,
  MAX_CHART_SERIES,
  MAX_COLUMNS,
  MAX_DIAGRAM_DEPTH,
  MAX_DIAGRAM_NODES,
  MAX_DRAWING_LENGTH,
  MAX_MINDMAP_TEXT,
  MAX_NESTING_DEPTH,
  MAX_SOURCE_LENGTH,
  MAX_TABLE_COLUMNS,
  MAX_TABLE_ROWS,
  MAX_TASK_LABELS,
  MAX_TASK_LEVEL,
  MAX_WRITING_LENGTH,
  MIN_COLUMNS,
  MIN_DIAGRAM_NODES,
  MODEL_ANSWER_TAG,
  MUSIC_KINDS,
  MUSIC_TAG,
  type MusicKind,
  maxAnswerLength,
  NOTE_FOR_ATTRIBUTE,
  NOTE_KINDS,
  NOTE_TAG,
  type Node,
  type NormalisationProfile,
  OPEN_SLOT_KIND,
  PAGE_ATTRIBUTES,
  PAGE_CHECK_ATTRIBUTE,
  PAGE_TAG,
  PAPER_ATTRIBUTE,
  PAPERS,
  type Paper,
  PICTURE_TAGS,
  planChecks,
  REFERENCE_ATTRIBUTES,
  REFERENCE_TAG,
  REMOVED_WITH_CONTENT,
  ROUND_PICTURE_TAGS,
  RUBRIC_TAG,
  RUBRIC_TAGS,
  RULE_TAG,
  SCORE_BAND_TAG,
  SCORE_BANDS_SCOPES,
  SCORE_BANDS_TAG,
  SCORING_ATTRIBUTES,
  SCRATCHPAD_ATTRIBUTE,
  SCRATCHPAD_GRAPHS_ATTRIBUTE,
  SCRATCHPAD_SWITCH,
  type ScoreBand,
  type Severity,
  STEP_TAG,
  STEP_TITLE_TAG,
  STEPS_TAG,
  STEPS_VARIANTS,
  STYLE_TAG,
  STYLE_TEMPLATE_ATTRIBUTE,
  type StyleScope,
  type StyleTemplate,
  SUBTASK_LEVELS,
  SUBTASK_TAG,
  SUPPORTED_FORMATS,
  scoreBandFaults,
  TABLE_BODY_TAG,
  TABLE_CAPTION_TAG,
  TABLE_CELL_TAG,
  TABLE_HEAD_TAG,
  TABLE_HEADER_CELL_TAG,
  TABLE_ROW_TAG,
  TABLE_SCOPES,
  TABLE_TAG,
  TABLE_TAGS,
  TAG_ATTRIBUTES,
  TASK_LABEL_ICONS,
  TASK_LABEL_TAG,
  TASK_NUMBERING_ATTRIBUTE,
  TASK_NUMBERINGS,
  TASK_TAG,
  tokensOf,
  URL_ATTRIBUTES,
  type UrlPolicy,
  unindented,
  WRITING_SLOT_KIND,
} from '@astl/core';
import { type ChartScaleOptions, chartRangeValid } from '@astl/core/chart';
import {
  cleanStyle,
  isStyleName,
  MAX_INLINED_STYLES,
  MAX_STYLE_LENGTH,
  MAX_STYLE_RULES,
  mergeStyles,
  overStyleColor,
  parseStyleColor,
  type StyleColor,
  type StyleDeclaration,
  styleContrast,
  styleText,
} from '@astl/core/declarations';
import { type DrawingItem, readDrawing, writeDrawing } from '@astl/core/drawing';
import { isMathTag, MATH_EMPTY_TAGS, MATH_TOKEN_TAGS, mathAttribute } from '@astl/core/mathml';
import { MAX_MUSIC_LENGTH, type Music, readMusic } from '@astl/core/music';
import { parseNumber } from '@astl/core/numbers';
import { appendText, isHtmlWhitespace, parseSource } from './html.js';
import { isBooleanValue, parseDecimalValue, parseIntegerValue } from './kit/attributes.js';
import { label } from './kit/index.js';
import { mostAttributes } from './limits.js';
import { round6 } from './round.js';
import { isModelAnswer } from './storable.js';

/**
 * Where inline components may sit: text-holding blocks, captions, table cells, diagram nodes, speech bubbles and inline
 * formatting, never inside a link (and a rule, a line break or a picture holds nothing).
 */
const TEXT_PARENTS: ReadonlySet<string> = new Set([
  ...[...BLOCK_TAGS].filter((t) => t !== 'ul' && t !== 'ol' && t !== RULE_TAG),
  ...[...INLINE_TAGS].filter((t) => t !== 'a' && t !== 'br' && !PICTURE_TAGS.has(t)),
  CAPTION_TAG,
  TABLE_CAPTION_TAG,
  TABLE_HEADER_CELL_TAG,
  TABLE_CELL_TAG,
  DIAGRAM_NODE_TAG,
  BUBBLE_TAG,
]);

const DIRECTIONS: ReadonlySet<string> = new Set(['ltr', 'rtl', 'auto']);
/** Inline elements whose text is no words: out of place they go with it. */
const HELD_WHOLE: ReadonlySet<string> = new Set([MATH_TAG, LATEX_TAG, DRAWN_FIGURE_TAG, MUSIC_TAG]);

/** The most warnings about one music: with a wrong unit of length every bar of it has one. */
const MOST_MUSIC_PROBLEMS = 20;

/** How much is in a bar, `has` notes of its metre's unit, written as the metre is: 5/8 where two and a half fill it. */
function barLength(has: number, unit: number): string {
  let parts = 1;
  while (parts < 64 && Math.abs(has * parts - Math.round(has * parts)) > 1e-3) parts++;
  return `${Math.round(has * parts)}/${unit * parts}`;
}

/** The attributes of `<astl-style>`. */
const RULE_ATTRIBUTES: readonly string[] = ['name', 'label', 'for', 'style'];
/** The tags of the format a `for` rule can name, besides inline and block tags and what components declare. */
const RULE_TARGETS: ReadonlySet<string> = new Set([
  DOC_TAG,
  PAGE_TAG,
  REFERENCE_TAG,
  COLUMNS_TAG,
  COLUMN_TAG,
  FIGURE_TAG,
  CAPTION_TAG,
  BADGE_TAG,
  INK_TAG,
  BOX_TAG,
  BOX_TITLE_TAG,
  BOX_LABEL_TAG,
  TASK_TAG,
  INSTRUCTION_TAG,
  TASK_LABEL_TAG,
  SUBTASK_TAG,
  STEPS_TAG,
  MATERIALS_TAG,
  STEP_TAG,
  STEP_TITLE_TAG,
  BUBBLE_TAG,
  NOTE_TAG,
  // A formula's, MathML's and LaTeX's alike: both are `math` in the view.
  MATH_TAG,
  ...TABLE_TAGS,
  DIAGRAM_TAG,
  DIAGRAM_NODE_TAG,
  CHART_TAG,
]);
/** The contrast WCAG asks of normal text (AA); large text may have less, and then the warning is only stricter. */
const MIN_CONTRAST = 4.5;
/** What the points of a rubric and of its criteria may be: what a question's may. */
const POINTS = SCORING_ATTRIBUTES.find((spec) => spec.name === 'points') as AttributeSpec;

export interface ComponentRecord {
  readonly definition: ComponentDefinition;
  /** Sanitised element, as given to the definition. */
  readonly element: ElementNode;
  readonly sourceId: string;
  /** Index into DocRecord.pages; negative in a reference sheet (-1 in the first, -2 in the second), which is no page. */
  readonly page: number;
  readonly lang: string;
  readonly dir: Direction;
  /** Local ids (values of `id`-typed child attributes), in document order. */
  readonly localIds: readonly string[];
  /** Its help (`astl-hint`, `astl-explanation`, `astl-feedback` children), taken out of the element; null for none. */
  readonly help: HelpRecord | null;
  /** The rubric of an open answer (`astl-rubric`), taken out of the element; null for none. */
  readonly rubric: RubricRecord | null;
}

export interface HintRecord {
  readonly content: readonly Node[];
  readonly cost: number;
  readonly importance: HintImportance;
}

/** The help of an interaction or a page as the source has it: the sanitised content of each part. */
export interface HelpRecord {
  /** In source order; `cost` a fraction 0..1 of the points. */
  readonly hints: readonly HintRecord[];
  readonly explanation: readonly Node[] | null;
  readonly feedback: Readonly<Partial<Record<FeedbackVariant, readonly Node[]>>>;
}

/** The rubric of an open answer as the source has it. */
export interface RubricRecord {
  /** The sum of the criteria's; without criteria the rubric's own, 0 when it has none. */
  readonly points: number;
  /** In source order: a local id of the question, sanitised inline content, points. */
  readonly criteria: readonly {
    readonly id: string;
    readonly content: readonly Node[];
    readonly points: number;
  }[];
  readonly modelAnswer: string | null;
  readonly graderNote: string | null;
}

/** A band of `astl-score-bands` as the source has it: its percentages and its sanitised text. */
export interface ScoreBandRecord extends ScoreBand {
  readonly content: readonly Node[];
}

export interface PageRecord {
  /** null for the implicit page of a document without pages. */
  readonly sourceId: string | null;
  readonly label: string | null;
  /** The help placed directly on the page, taken out of it; null for none. */
  readonly help: HelpRecord | null;
  /** The advice by the page's score, taken out of it; empty for none. */
  readonly scoreBands: readonly ScoreBandRecord[];
}

/** A reference sheet (`astl-reference`), taken out of the tree: it is no page, nor part of one. */
export interface ReferenceRecord {
  readonly sourceId: string;
  readonly label: string;
  /** The sanitised sheet. */
  readonly node: ElementNode;
}

/** A Check element (`astl-check`) and the questions it checks, by source id: valid, on its page, in no earlier check. */
export interface CheckRecord {
  readonly sourceId: string;
  /** Index into DocRecord.pages. */
  readonly page: number;
  readonly targets: readonly string[];
  /** A task's own Check: the help placed directly in the task, taken out of it; null for none. */
  readonly help: HelpRecord | null;
}

export interface DocRecord {
  /** Sanitised `astl-doc`; with explicit pages, the page elements are its direct children. */
  readonly root: ElementNode;
  readonly lang: string;
  readonly dir: Direction;
  readonly kind: DocKind;
  /** The paper of every page without one of its own (`paper` on `astl-doc`); `plain` without it. */
  readonly paper: Paper;
  readonly explicitPages: boolean;
  readonly pages: readonly PageRecord[];
  /** The advice by the score of the whole document, taken out of the page it stands on; empty for none. */
  readonly scoreBands: readonly ScoreBandRecord[];
  /** In source order. */
  readonly references: readonly ReferenceRecord[];
  /** The `style` of the implicit page of a document without pages, which only the view has: its rule's, or null. */
  readonly pageStyle: string | null;
  /** Sanitised page elements by identity, to their index in `pages`. */
  readonly pageNodes: ReadonlyMap<ElementNode, number>;
  /** Components by sanitised node identity, in document order. */
  readonly components: ReadonlyMap<ElementNode, ComponentRecord>;
  /** Check elements with an id by sanitised node identity, in document order. */
  readonly checks: ReadonlyMap<ElementNode, CheckRecord>;
  /**
   * Hand-drawn marks, diagrams and charts with an id by sanitised node identity, to that id: the compile seeds their
   * wobble from it.
   */
  readonly seeded: ReadonlyMap<ElementNode, string>;
  /** Margin notes about an element of their page, by sanitised node identity, in document order. */
  readonly notes: ReadonlyMap<ElementNode, NoteRecord>;
}

/** What a margin note is about, all by sanitised node identity. */
export interface NoteRecord {
  /** The source id its `for` names. */
  readonly id: string;
  readonly target: ElementNode;
  /** The block the target is in, or is: the note comes right after it. */
  readonly block: ElementNode;
}

export interface Analysis {
  readonly ok: boolean;
  readonly issues: readonly Issue[];
  /** null when the analysis stopped before reading the document (size, root, format). */
  readonly doc: DocRecord | null;
  /**
   * A LaTeX formula met while the converter was still loading: it went unchecked, and stands in the tree as its LaTeX.
   */
  readonly latexPending: boolean;
}

export interface AnalyseOptions {
  readonly definitions: ReadonlyMap<string, ComponentDefinition>;
  readonly urlPolicy: UrlPolicy;
  readonly profile: NormalisationProfile;
  /** Registered style templates by name, for `style-template` values. Default: none. */
  readonly styleTemplates?: ReadonlyMap<string, StyleTemplate>;
  /** The colours of the page, for STYLE_LOW_CONTRAST. Default: only colours declared together are compared. */
  readonly groundColors?: GroundColors;
  /** Turns `<astl-latex>` into MathML. Default: none, and a LaTeX formula is LATEX_UNAVAILABLE. */
  readonly latex?: LatexConverter;
  /**
   * What a formula is while the converter is still loading: unchecked (`latexPending` says so), or, once it was waited
   * for and did not load, LATEX_UNAVAILABLE.
   */
  readonly latexLoading?: 'unchecked' | 'unavailable';
  /** What a figure without an `alt` shows, in words of `lang` (`drawingText`). */
  readonly drawingText: (items: readonly DrawingItem[], lang: string) => string;
  /** What music without an `alt` shows, in words of `lang` (`musicText`). */
  readonly musicText: (music: Music, kind: MusicKind, lang: string) => string;
}

export function analyse(source: string, options: AnalyseOptions): Analysis {
  return new Analyser(options).run(source);
}

interface Host {
  readonly manifest: ComponentManifest;
  readonly id: string | null;
  /** A graded element: of a graded type, not left ungraded by an attribute (an opinion takes no help). */
  readonly graded: boolean;
  /** The declared children read so far (in a rich block, its inline children), where they are, their local ids. */
  readonly children: ElementNode[];
  readonly places: Map<ElementNode, Where>;
  readonly localIds: Set<string>;
  readonly help: HelpParts;
  /** An open answer: of an ungraded type with something to answer, not a worked example. It takes a rubric. */
  readonly open: boolean;
  /** Its rubrics read so far: one is allowed. */
  readonly rubrics: RubricParts[];
  /** The errors in them, which are no errors of the element its definition reads. */
  rubricErrors: number;
}

/** A rubric as read, with its model answer where it was: what the question's slot can keep is known once it is read. */
interface RubricParts extends RubricRecord {
  /** `text` is null when it holds HTML. */
  readonly model: { readonly text: string | null; readonly at: Where } | null;
}

/** Help read so far for one owner; `where` says where each part was, for issues found once the owner is read. */
interface HelpParts {
  readonly hints: HintRecord[];
  explanation: readonly Node[] | null;
  readonly feedback: Partial<Record<FeedbackVariant, readonly Node[]>>;
  readonly where: { readonly tag: string; readonly at: Where }[];
}

/** An `astl-score-bands` as read: with nothing to grade where its points come from, nothing could ever show it. */
interface ScoreBandsParts {
  readonly bands: readonly ScoreBandRecord[];
  readonly at: Where;
}

const noHelp = (): HelpParts => ({ hints: [], explanation: null, feedback: {}, where: [] });

const helpRecord = (parts: HelpParts): HelpRecord | null =>
  parts.where.length === 0
    ? null
    : { hints: parts.hints, explanation: parts.explanation, feedback: parts.feedback };

interface Scope {
  /** Tag of the nearest kept ancestor (unwrapped elements do not count). */
  readonly parent: string;
  readonly inLink: boolean;
  /** In a hand-drawn mark: no link, picture, badge, component or other mark in it. */
  readonly inMark: boolean;
  /** `flow`: rich text; `inline` / `text`: content of a component child with that content model. */
  readonly mode: 'flow' | 'inline' | 'text';
  /** The component whose child content this is. */
  readonly host: Host | null;
  /** In a frame: where the frame stands (`column`: in a layout's column, however deep; `top`: elsewhere); null outside. */
  readonly box: 'top' | 'column' | null;
  /** In a layout's column, however deep: no layout in it (two layout levels at most). */
  readonly column: boolean;
  /** In a task: no task in it. */
  readonly task: boolean;
  /** In steps, their materials included: no steps in them. */
  readonly steps: boolean;
  /** Directly in a task (`parent` is the task): where the task's own help goes. */
  readonly taskHelp?: HelpParts;
  /** Inside help: its tag and the id of the interaction it belongs to (null for a page's). */
  readonly help: { readonly tag: string; readonly element: string | null } | null;
  /** The source id of the page or the reference sheet this content is on. */
  readonly page: string | null;
  /** As `ComponentRecord.page`. */
  readonly pageIndex: number;
  /** How messages name the page this content is on (`namePage`). */
  readonly pageName: IssueParams;
  /** In a reference sheet, where nothing is answered: how messages name it (`nameTitle`); null on a page. */
  readonly reference: IssueParams | null;
  readonly lang: string;
  readonly dir: Direction;
  /** The text colour here, null where it cannot be known (a palette token, or no page colours to start from). */
  readonly ink: StyleColor | null;
  /** The opaque colour text is seen on here; null as above. */
  readonly ground: StyleColor | null;
  /** In a table's data cell or a diagram's node: the block components it holds so far (at most one). */
  readonly cell?: { blocks: number };
}

interface Place {
  readonly path: string;
  /** Pre-order position in the source, used to sort issues into document order. */
  readonly order: number;
  /** 1-based index among same-tag siblings. */
  readonly index: number;
}

interface Where {
  readonly order: number;
  readonly page: string | null;
  readonly element: string | null;
  readonly tag: string | null;
  readonly path: string;
}

type Visitor = (el: ElementNode, place: Place) => Node[] | null;

/** A cell's `colspan` or `rowspan`: 1 when absent, 0 when it is no whole number from 1 to `max`. */
function tableSpan(value: string | undefined, max: number): number {
  if (value === undefined) return 1;
  const n = parseIntegerValue(value);
  return n !== null && n >= 1 && n <= max ? n : 0;
}

/**
 * The columns a table's rows cover, row by row as HTML lays them out: a cell takes the first column no span from a row
 * above holds, and as many as its `colspan`; its `rowspan` holds them in the rows below, within its part (a head, a
 * body, the rows standing directly in the table).
 */
class TableGrid {
  rows = 0;
  /** The table's columns: the most any row covers. */
  columns = 0;
  /** What the first row covered: every other row must cover as much. */
  #width: number | null = null;
  /** Per column, how many more rows a span from above holds it. */
  #held: number[] = [];

  /** A new part: spans never cross into it. */
  start(): void {
    this.#held = [];
  }

  /** The end of a part: whether a span reached past its last row. */
  end(): boolean {
    const past = this.#held.some((n) => n > 0);
    this.#held = [];
    return past;
  }

  /** One row of cells (`[colspan, rowspan]`, 0 for an invalid span, counted as 1): whether it fits the table. */
  row(cells: readonly (readonly [number, number])[]): boolean {
    this.rows++;
    const above = this.#held.map((n) => n > 0);
    const held = this.#held.map((n) => Math.max(0, n - 1));
    let fits = true;
    let at = 0;
    for (const [colspan, rowspan] of cells) {
      while (above[at]) at++;
      for (let column = at; column < at + Math.max(1, colspan); column++) {
        // A cell running into a column a span from above holds.
        if (above[column]) fits = false;
        held[column] = Math.max(held[column] ?? 0, Math.max(1, rowspan) - 1);
      }
      at += Math.max(1, colspan);
    }
    this.#held = Array.from({ length: Math.max(held.length, at) }, (_, i) => held[i] ?? 0);
    const width = Math.max(at, above.lastIndexOf(true) + 1);
    this.columns = Math.max(this.columns, width);
    this.#width ??= width;
    return fits && width === this.#width;
  }
}

function own(attrs: Readonly<Record<string, string>>, name: string): string | undefined {
  return Object.hasOwn(attrs, name) ? attrs[name] : undefined;
}

function segment(el: ElementNode, index: number): string {
  const id = own(el.attrs, 'id');
  return id ? `${el.tag}#${id}` : `${el.tag}[${index}]`;
}

function hasContent(nodes: readonly Node[]): boolean {
  return nodes.some((n) => n.type === 'element' || n.value.trim() !== '');
}

/** Nothing a student would see: whitespace, line breaks and paragraphs of those (an editor's empty line). */
function isBlank(nodes: readonly Node[]): boolean {
  return nodes.every((n) =>
    n.type === 'text'
      ? n.value.trim() === ''
      : n.tag === 'br' ||
        ((n.tag === 'p' ||
          n.tag === COLUMNS_TAG ||
          n.tag === COLUMN_TAG ||
          n.tag === BOX_TAG ||
          n.tag === TASK_TAG ||
          n.tag === SUBTASK_TAG ||
          n.tag === STEPS_TAG ||
          n.tag === MATERIALS_TAG ||
          n.tag === STEP_TAG ||
          n.tag === BUBBLE_TAG ||
          n.tag === NOTE_TAG) &&
          isBlank(n.children)),
  );
}

/** What margin notes stand in, beside the document without pages: their blocks are what they go after. */
const NOTE_PARENTS: ReadonlySet<string> = new Set([BOX_TAG, COLUMN_TAG, TASK_TAG, SUBTASK_TAG, STEP_TAG]);

/** Reads the ids the margin notes in a source name. */
function readTargets(nodes: readonly Node[], into: Set<string>): void {
  for (const node of nodes) {
    if (node.type !== 'element') continue;
    const target = node.tag === NOTE_TAG ? own(node.attrs, NOTE_FOR_ATTRIBUTE)?.trim() : undefined;
    if (target !== undefined) into.add(target);
    readTargets(node.children, into);
  }
}

/**
 * How a message names a page: by its number (from 1; 0 for the content of a document without pages) and its title when
 * it has one (`titled`: `yes` or `no`), never by its id, which authors do not see.
 */
function namePage(number: number, label: string | undefined): IssueParams {
  return { page: number, ...nameTitle(label) };
}

/** How a message names a reference sheet: by its title alone. */
function nameTitle(label: string | undefined): IssueParams {
  const title = label?.trim() ?? '';
  return { title, titled: title === '' ? 'no' : 'yes' };
}

function isSupportedFormat(value: string): boolean {
  return /^\d+$/.test(value) && SUPPORTED_FORMATS.includes(Number(value));
}

/**
 * Where a badge or a hand-drawn mark may stand: in text (a block's, a caption's, a cell's, a frame's title or tag, a
 * task's instruction or tag, a step's title), never in a link or a mark, nor in a component's child (its inline or text
 * content).
 */
function inlineInText(scope: Scope): boolean {
  const text =
    TEXT_PARENTS.has(scope.parent) ||
    scope.parent === BOX_TITLE_TAG ||
    scope.parent === BOX_LABEL_TAG ||
    scope.parent === INSTRUCTION_TAG ||
    scope.parent === TASK_LABEL_TAG ||
    scope.parent === STEP_TITLE_TAG;
  return (
    text &&
    !scope.inLink &&
    !scope.inMark &&
    scope.mode !== 'text' &&
    !(scope.host !== null && scope.mode !== 'flow')
  );
}

/** How many levels of elements `nodes` hold, themselves included. */
function depthOf(nodes: readonly Node[]): number {
  let most = 0;
  for (const node of nodes) if (node.type === 'element') most = Math.max(most, 1 + depthOf(node.children));
  return most;
}

function placementAllowed(display: 'inline' | 'block', scope: Scope): boolean {
  if (display === 'inline') return !scope.inLink && !scope.inMark && TEXT_PARENTS.has(scope.parent);
  return (
    scope.parent === PAGE_TAG ||
    scope.parent === DOC_TAG ||
    scope.parent === COLUMN_TAG ||
    scope.parent === BOX_TAG ||
    scope.parent === TASK_TAG ||
    scope.parent === SUBTASK_TAG ||
    scope.parent === STEP_TAG ||
    scope.parent === NOTE_TAG ||
    // One in a table's data cell or a diagram's node (visitComponent counts them).
    scope.parent === TABLE_CELL_TAG ||
    scope.parent === DIAGRAM_NODE_TAG
  );
}

/** Whether elements of a type hold an open answer, which may have a rubric: ungraded, with something to answer. */
const takesRubric = (manifest: ComponentManifest): boolean =>
  !manifest.graded && manifest.slotKinds.length > 0;

/** Directly in a rich block, where its help and its rubric go: beside its text, not in it. */
const directlyIn = (host: Host, scope: Scope): boolean =>
  host.manifest.content === 'flow' && scope.parent === host.manifest.tag;

function outOfRange(value: number, spec: AttributeSpec): boolean {
  return (spec.min !== undefined && value < spec.min) || (spec.max !== undefined && value > spec.max);
}

/** Content language and direction below an element with these (already validated) attributes. */
function languageOf(
  attrs: Readonly<Record<string, string>>,
  scope: Pick<Scope, 'lang' | 'dir'>,
): Pick<Scope, 'lang' | 'dir'> {
  const lang = own(attrs, 'lang');
  const dir = own(attrs, 'dir');
  return {
    lang: lang ?? scope.lang,
    dir: dir === 'ltr' || dir === 'rtl' ? dir : lang !== undefined ? directionOf(lang) : scope.dir,
  };
}

type Colours = Pick<Scope, 'ink' | 'ground'>;

const NO_COLOURS: Colours = { ink: null, ground: null };

/** The text colour and the ground of an element with these (already clean) attributes, inside `around`. */
function coloursOf(attrs: Readonly<Record<string, string>>, around: Colours): Colours {
  const style = own(attrs, 'style');
  if (style === undefined) return around;
  let { ink, ground } = around;
  for (const [name, value] of cleanStyle(style).declarations) {
    if (name === 'color') {
      // On `color`, `currentcolor` is the inherited colour.
      if (value !== 'currentcolor') ink = parseStyleColor(value);
    } else if (name === 'background-color' && value !== 'transparent') {
      const color = parseStyleColor(value);
      if (color === null) ground = null;
      else if (color[3] === 1) ground = color;
      else if (ground !== null) ground = overStyleColor(color, ground);
    }
  }
  return { ink, ground };
}

/** A diagram's node as read: its sanitised element, its own id and parent as written, where it stands, its text. */
interface DiagramNode {
  readonly node: ElementNode;
  readonly id: string | undefined;
  readonly parent: string | undefined;
  readonly where: Where;
  readonly text: string;
}

/** The text of sanitised content, components' content included; without what stands in `except`. */
function textIn(nodes: readonly Node[], except?: ReadonlySet<Node>): string {
  return nodes
    .map((node) =>
      node.type === 'text' ? node.value : except?.has(node) ? '' : textIn(node.children, except),
    )
    .join('');
}

/** A number as a chart's `min`, `max`, `step` and `per` are written: digits, a dot, a sign. */
const CHART_NUMBER = /^[+-]?(\d+(\.\d*)?|\.\d+)$/;

/** A chart's table as the source writes it: its rows in order (in a head, in bodies or directly in it), each its cells. */
function chartRows(table: ElementNode): ElementNode[][] {
  const rows: ElementNode[][] = [];
  const read = (parent: ElementNode): void => {
    for (const child of parent.children) {
      if (child.type !== 'element') continue;
      if (child.tag === TABLE_HEAD_TAG || child.tag === TABLE_BODY_TAG) read(child);
      else if (child.tag === TABLE_ROW_TAG) {
        rows.push(
          child.children.filter(
            (cell): cell is ElementNode =>
              cell.type === 'element' && (cell.tag === TABLE_HEADER_CELL_TAG || cell.tag === TABLE_CELL_TAG),
          ),
        );
      }
    }
  };
  read(table);
  return rows;
}

class Analyser {
  private readonly options: AnalyseOptions;
  private readonly found: { readonly order: number; readonly issue: Issue }[] = [];
  private readonly ids = new Set<string>();
  private readonly components = new Map<ElementNode, ComponentRecord>();
  /** Marks, diagrams and charts, to their ids: the compile seeds their wobble from them. */
  private readonly seeded = new Map<ElementNode, string>();
  /** Components by source id (the first of duplicates), for `ValidateContext.find`. */
  private readonly bySource = new Map<string, ComponentRecord>();
  /** Definition checks, run once the whole document is read so `find` sees components that come later. */
  private readonly checks: (() => void)[] = [];
  /** The Check elements met (`astl-check`), and the tasks with `check`, resolved once the whole document is read. */
  private readonly checkNodes: {
    readonly node: ElementNode;
    readonly page: number;
    readonly where: Where;
    /** A task's own help. */
    readonly help?: HelpParts;
  }[] = [];
  /** The ids the margin notes name, read first: what a note is about may stand before it. */
  private readonly pointedAt = new Set<string>();
  /** The elements with one of those ids, by sanitised node identity. */
  private readonly targets = new Map<ElementNode, string>();
  /** The margin notes with a `for`, resolved once the whole document is read; `sheet` is a page or a reference sheet. */
  private readonly notes: {
    readonly node: ElementNode;
    readonly target: string;
    readonly sheet: number;
    readonly where: Where;
  }[] = [];
  private order = 0;
  private errors = 0;
  /**
   * Components of any registered type on the pages, graded or not: a document of ungraded ones alone (nothing to answer,
   * or only answers for a teacher) is a practice-only exercise, not an empty one; one of reference sheets alone is.
   */
  private componentCount = 0;
  /** Pages (by index) with a graded component: a page's own help needs one. */
  private readonly gradedPages = new Set<number>();
  /** The help placed directly on each page, by page index. */
  private readonly pageHelp = new Map<number, HelpParts>();
  /** The advice by score: of each page, by page index, and of the document. */
  private readonly scoreBands = new Map<number | typeof DOC_TAG, ScoreBandsParts>();
  private explicitPages = false;
  /** How the tasks are numbered (`task-numbering`), and the number of the last one so far. */
  private taskNumbering: (typeof TASK_NUMBERINGS)[number] = 'page';
  private docPaper: Paper = 'plain';
  private taskNumber = 0;
  /** The tasks with a Check of their own, with their ids (their Check's). */
  private readonly checkedTasks = new Map<ElementNode, string>();
  /** While help content is read (`visitHelp`): it takes no style (see `inline`). */
  private inHelp = false;
  /** The components that declare each child tag, as listed in CHILD_OUTSIDE. */
  private readonly owners = new Map<string, string>();
  /** The rules of the document: named styles by name, the others by tag. */
  private readonly namedStyles = new Map<string, readonly StyleDeclaration[]>();
  private readonly tagStyles = new Map<string, readonly StyleDeclaration[]>();
  /** Characters of `style` written so far: rules are short, the elements they reach may be many. */
  private inlined = 0;
  /** The colour pairs already warned about: one rule on every paragraph is one thing to fix. */
  private readonly lowContrast = new Set<string>();
  /** The LaTeX formulas met while the converter was still loading, as they stand in the tree. */
  private readonly pendingFormulas = new Set<Node>();
  /** The colours of the page, or none; everything below is compared with them only if there are any. */
  private readonly page: Colours;
  private readonly tracksColours: boolean;

  constructor(options: AnalyseOptions) {
    this.options = options;
    const surface = options.groundColors && parseStyleColor(options.groundColors.surface);
    const ink = options.groundColors && parseStyleColor(options.groundColors.ink);
    this.tracksColours = surface != null && ink != null;
    this.page = this.tracksColours ? { ink: ink ?? null, ground: surface ?? null } : NO_COLOURS;
    for (const { manifest } of options.definitions.values()) {
      for (const { tag } of manifest.children) {
        const known = this.owners.get(tag);
        this.owners.set(tag, known === undefined ? manifest.tag : `${known}, ${manifest.tag}`);
      }
    }
    const open = [...options.definitions.values()].filter(({ manifest }) => takesRubric(manifest));
    if (open.length > 0) this.owners.set(RUBRIC_TAG, open.map(({ manifest }) => manifest.tag).join(', '));
    for (const tag of RUBRIC_TAGS) if (tag !== RUBRIC_TAG) this.owners.set(tag, RUBRIC_TAG);
    this.owners.set(SCORE_BAND_TAG, SCORE_BANDS_TAG);
  }

  run(source: string): Analysis {
    const outside: Where = { order: 0, page: null, element: null, tag: null, path: '' };
    if (source.length > MAX_SOURCE_LENGTH) {
      this.add(EngineIssue.SOURCE_TOO_LARGE, { max: MAX_SOURCE_LENGTH }, outside);
      return this.result(null);
    }
    if (mostAttributes(source, MAX_ATTRIBUTES_PER_ELEMENT) > MAX_ATTRIBUTES_PER_ELEMENT) {
      this.add(EngineIssue.SOURCE_TOO_COMPLEX, { max: MAX_ATTRIBUTES_PER_ELEMENT }, outside);
      return this.result(null);
    }
    const parsed = parseSource(source);
    if (parsed === null) {
      this.add(EngineIssue.SOURCE_TOO_DEEP, { max: MAX_NESTING_DEPTH }, outside);
      return this.result(null);
    }
    const roots = parsed.filter((n) => n.type === 'element' || !isHtmlWhitespace(n.value));
    const raw = roots[0];
    if (roots.length !== 1 || !isElement(raw, DOC_TAG)) {
      this.add(EngineIssue.DOC_ROOT_INVALID, {}, outside);
      return this.result(null);
    }
    const doc: Where = { order: this.order++, page: null, element: null, tag: null, path: DOC_TAG };
    const format = own(raw.attrs, 'format');
    if (format !== undefined && !isSupportedFormat(format)) {
      this.add(EngineIssue.DOC_FORMAT_UNSUPPORTED, { format }, doc);
      return this.result(null);
    }

    readTargets(raw.children, this.pointedAt);
    const content = this.readRules(raw);
    const attrs: Record<string, string> = {};
    const onRoot: Where = { ...doc, tag: DOC_TAG };
    for (const [name, value] of Object.entries(raw.attrs)) {
      if (name === 'style' || name === CLASS_ATTRIBUTE) continue;
      if (!DOC_ATTRIBUTES.includes(name)) {
        this.add(EngineIssue.ATTRIBUTE_REMOVED, { tag: DOC_TAG, attribute: name }, onRoot, 'warning');
      } else if (name === 'lang') {
        if (LANGUAGE_TAG_PATTERN.test(value)) attrs.lang = value;
        else this.add(EngineIssue.DOC_LANG_INVALID, { lang: value }, doc);
      } else if (name === 'dir') {
        if (value === 'ltr' || value === 'rtl') attrs.dir = value;
        else this.invalid(DOC_TAG, name, value, 'enum', ['ltr', 'rtl'], onRoot);
      } else if (name === 'kind') {
        if ((DOC_KINDS as readonly string[]).includes(value)) attrs.kind = value;
        else this.invalid(DOC_TAG, name, value, 'enum', DOC_KINDS, onRoot);
      } else if (name === TASK_NUMBERING_ATTRIBUTE) {
        // The engine numbers the tasks into the view: the player needs no more of it.
        if ((TASK_NUMBERINGS as readonly string[]).includes(value))
          this.taskNumbering = value as (typeof TASK_NUMBERINGS)[number];
        else this.invalid(DOC_TAG, name, value, 'enum', TASK_NUMBERINGS, onRoot);
      } else if (name === PAPER_ATTRIBUTE) {
        // The view gives each page its paper: the document's goes to the pages without one.
        if ((PAPERS as readonly string[]).includes(value)) this.docPaper = value as Paper;
        else this.invalid(DOC_TAG, name, value, 'enum', PAPERS, onRoot);
      } else if (name === SCRATCHPAD_ATTRIBUTE || name === SCRATCHPAD_GRAPHS_ATTRIBUTE) {
        // `on` is the default, which a view never writes: that of a document without it stays as it was.
        if (value === 'off') attrs[name] = value;
        else if (value !== 'on') this.invalid(DOC_TAG, name, value, 'enum', SCRATCHPAD_SWITCH, onRoot);
      } else {
        attrs[name] = value;
        if (name === STYLE_TEMPLATE_ATTRIBUTE) this.styleTemplate(value, DOC_TAG, 'document', onRoot);
      }
    }
    this.inline(attrs, raw.attrs, DOC_TAG, onRoot, this.page);
    if (own(raw.attrs, 'lang') === undefined) this.add(EngineIssue.DOC_LANG_MISSING, {}, doc);
    const lang = attrs.lang ?? 'und';
    const dir: Direction = attrs.dir === 'ltr' || attrs.dir === 'rtl' ? attrs.dir : directionOf(lang);
    const kind = (attrs.kind as DocKind | undefined) ?? DEFAULT_DOC_KIND;

    const explicit = content.some((c) => isElement(c, PAGE_TAG));
    const loose = content.some((c) =>
      c.type === 'element' ? c.tag !== PAGE_TAG && c.tag !== REFERENCE_TAG : !isHtmlWhitespace(c.value),
    );
    if (explicit && loose) this.add(EngineIssue.DOC_MIXED_PAGES, {}, doc);
    this.explicitPages = explicit;

    const base: Scope = {
      parent: DOC_TAG,
      inLink: false,
      inMark: false,
      mode: 'flow',
      host: null,
      box: null,
      column: false,
      task: false,
      steps: false,
      help: null,
      page: null,
      pageIndex: 0,
      pageName: namePage(0, undefined),
      reference: null,
      lang,
      dir,
      ...this.coloursBelow(attrs, this.page),
    };
    const body: ElementNode = { ...raw, children: content };
    const pages: PageRecord[] = [];
    const pageNodes = new Map<ElementNode, number>();
    const references: ReferenceRecord[] = [];
    /** Takes a reference sheet out of the document's children. */
    const sheet: Visitor = (el, place) => {
      if (el.tag !== REFERENCE_TAG) return null;
      references.push(this.visitReference(el, -1 - references.length, place, base));
      return [];
    };
    let children: Node[];
    // The implicit page exists only in the view: what styles it is its rule, and what is on it sees that.
    const implicit: Record<string, string> = {};
    let scope = base;
    if (!explicit) {
      this.inline(implicit, {}, PAGE_TAG, { ...onRoot, tag: PAGE_TAG }, base);
      scope = { ...base, ...this.coloursBelow(implicit, base) };
    }
    if (explicit) {
      children = this.visitNodes(body, base, DOC_TAG, (el, place) => {
        if (el.tag !== PAGE_TAG) return sheet(el, place);
        const index = pages.length;
        const page = this.visitPage(el, index, place, base);
        const help = this.pageHelpOf(index);
        const scoreBands = this.scoreBandsOf(index);
        if ((help !== null || scoreBands.length > 0) && own(el.attrs, PAGE_CHECK_ATTRIBUTE) === undefined) {
          const where: Where = {
            order: place.order,
            page: own(el.attrs, 'id') ?? null,
            element: null,
            tag: PAGE_TAG,
            path: place.path,
          };
          this.add(
            EngineIssue.PAGE_HELP_UNCHECKED,
            namePage(index + 1, own(el.attrs, 'label')),
            where,
            'warning',
          );
        }
        pages.push({
          sourceId: own(el.attrs, 'id') ?? null,
          label: own(el.attrs, 'label') ?? null,
          help,
          scoreBands,
        });
        pageNodes.set(page, index);
        return [page];
      });
    } else {
      children = this.visitNodes(body, scope, DOC_TAG, sheet);
      pages.push({ sourceId: null, label: null, help: this.pageHelpOf(0), scoreBands: [] });
    }
    const scoreBands = this.scoreBandsOf(DOC_TAG);

    if (!explicit && !hasContent(children)) this.add(EngineIssue.DOC_EMPTY, {}, doc);
    else if (this.componentCount === 0) this.add(EngineIssue.NO_COMPONENTS, {}, doc, 'warning');
    for (const check of this.checks) check();
    const checks = this.resolveChecks(pageNodes, children);
    const notes = this.resolveNotes(
      new Map([
        ...(explicit
          ? [...pageNodes].map(([page, index]) => [index, page.children] as const)
          : ([[0, children]] as const)),
        ...references.map(({ node }, i) => [-1 - i, node.children] as const),
      ]),
    );

    return this.result({
      root: element(DOC_TAG, attrs, children),
      lang,
      dir,
      kind,
      paper: this.docPaper,
      explicitPages: explicit,
      pages,
      scoreBands,
      references,
      pageStyle: own(implicit, 'style') ?? null,
      pageNodes,
      components: this.components,
      checks,
      seeded: this.seeded,
      notes,
    });
  }

  /**
   * The questions of each Check element, page by page (`planChecks`): those its `for` names that are graded questions of
   * its page, or without one the inline questions of the text block right above it; a question an earlier check has
   * stays with that one. What a check names that it cannot have is left out, with a warning; so is a check that has
   * nothing to check.
   */
  private resolveChecks(
    pageNodes: ReadonlyMap<ElementNode, number>,
    loose: readonly Node[],
  ): Map<ElementNode, CheckRecord> {
    const records = new Map<ElementNode, CheckRecord>();
    if (this.checkNodes.length === 0) return records;
    const met = new Map(this.checkNodes.map((c) => [c.node, c]));
    const named = new Map<ElementNode, string[] | null>();
    for (const { node, page, where } of this.checkNodes) {
      const id = this.checkedTasks.get(node) ?? own(node.attrs, 'id') ?? '';
      if (own(node.attrs, CHECK_FOR_ATTRIBUTE) === undefined) {
        named.set(node, null);
        continue;
      }
      const valid: string[] = [];
      for (const target of checkFor(own(node.attrs, CHECK_FOR_ATTRIBUTE))) {
        const record = this.bySource.get(target);
        const params = { check: id, id: target };
        if (record === undefined) {
          // An id something else has (a page, a child of a component), or none.
          if (this.ids.has(target)) this.add(EngineIssue.CHECK_TARGET_NOT_GRADED, params, where, 'warning');
          else this.add(EngineIssue.CHECK_TARGET_UNKNOWN, params, where, 'warning');
        } else if (!isGradedQuestion(record.definition.manifest, record.element.attrs)) {
          this.add(EngineIssue.CHECK_TARGET_NOT_GRADED, params, where, 'warning');
        } else if (record.page !== page) {
          this.add(EngineIssue.CHECK_TARGET_OTHER_PAGE, params, where, 'warning');
        } else valid.push(target);
      }
      named.set(node, valid);
    }
    const definitions = this.options.definitions;
    const tree: CheckTree<Node> = {
      tag: (node) => (node.type === 'element' ? node.tag : null),
      children: (node) => (node.type === 'element' ? node.children : []),
      component: (node) => {
        if (node.type !== 'element') return null;
        const definition = definitions.get(node.tag);
        if (definition === undefined) return null;
        const record = this.components.get(node);
        return {
          id: record?.sourceId ?? null,
          // An example is answered already, an opinion never graded: nothing for a Check.
          graded: isGradedQuestion(definition.manifest, node.attrs) && definition.example?.(node) !== true,
          block: definition.manifest.display === 'block',
        };
      },
      checkFor: (node) => (node.type === 'element' ? (named.get(node) ?? null) : null),
      taskCheck: (node) => node.type === 'element' && this.checkedTasks.has(node),
    };
    const pages = this.explicitPages ? [...pageNodes.keys()].map((page) => page.children) : [loose];
    pages.forEach((content, index) => {
      const parts = checkParts(content, tree);
      const plan = planChecks(parts);
      const nodes = checkNodes(content, tree) as ElementNode[];
      nodes.forEach((node, k) => {
        const check = met.get(node);
        if (check === undefined) return;
        const id = this.checkedTasks.get(node) ?? own(node.attrs, 'id') ?? '';
        for (const target of plan.twice[k] ?? []) {
          this.add(EngineIssue.CHECK_TARGET_TWICE, { check: id, id: target }, check.where, 'warning');
        }
        const targets = plan.targets[k] ?? [];
        if (targets.length === 0) this.add(EngineIssue.CHECK_EMPTY, { check: id }, check.where, 'warning');
        // A task's help shows with its Check: with nothing to check, nothing could show it.
        const parts = check.help ?? noHelp();
        if (targets.length === 0) {
          for (const { tag, at } of parts.where) this.add(EngineIssue.HELP_UNGRADED, { tag }, at, 'warning');
        }
        const help = targets.length === 0 ? null : helpRecord(parts);
        if (id !== '') records.set(node, { sourceId: id, page: index, targets, help });
      });
    });
    return records;
  }

  private result(doc: DocRecord | null): Analysis {
    // Array sort is stable, so issues of one node keep the order they were found in.
    const issues = [...this.found].sort((a, b) => a.order - b.order).map((f) => f.issue);
    return { ok: this.errors === 0, issues, doc, latexPending: this.pendingFormulas.size > 0 };
  }

  private add(
    code: string,
    params: IssueParams,
    where: Where,
    severity: Severity = 'error',
    namespace: string = ENGINE_NAMESPACE,
  ): void {
    if (severity === 'error') this.errors++;
    const at = { page: where.page, element: where.element, tag: where.tag, path: where.path };
    this.found.push({ order: where.order, issue: { code, severity, namespace, params, at } });
  }

  private where(scope: Scope, place: Place, tag: string): Where {
    const element = scope.host?.id ?? scope.help?.element ?? null;
    return { order: place.order, page: scope.page, element, tag, path: place.path };
  }

  /** Visits the children of `parent`; `special` may take over an element (returning null falls back). */
  private visitNodes(parent: ElementNode, scope: Scope, parentPath: string, special?: Visitor): Node[] {
    const out: Node[] = [];
    const counts = new Map<string, number>();
    for (const child of parent.children) {
      const order = this.order++;
      if (child.type === 'text') {
        appendText(out, child.value);
        continue;
      }
      const index = (counts.get(child.tag) ?? 0) + 1;
      counts.set(child.tag, index);
      const place: Place = { path: `${parentPath} > ${segment(child, index)}`, order, index };
      const nodes = special?.(child, place) ?? this.visitElement(child, scope, place);
      // Kept as itself, not taken apart: what a margin note may be about. A formula has no id.
      const id = own(child.attrs, 'id');
      if (
        id !== undefined &&
        this.pointedAt.has(id) &&
        isElement(nodes[0], child.tag) &&
        child.tag !== MATH_TAG
      )
        this.targets.set(nodes[0], id);
      for (const node of nodes) {
        if (node.type === 'text') appendText(out, node.value);
        else out.push(node);
      }
    }
    return out;
  }

  /**
   * The rules: the `<astl-style>`s that come first in the document. Returns what follows them; one anywhere else is
   * misplaced, and reported where it is met.
   */
  private readRules(raw: ElementNode): readonly Node[] {
    let rules = 0;
    let after = 0;
    for (const [at, child] of raw.children.entries()) {
      if (child.type === 'text') {
        if (isHtmlWhitespace(child.value)) continue;
        break;
      }
      if (child.tag !== STYLE_TAG) break;
      rules++;
      after = at + 1;
      const path = `${DOC_TAG} > ${STYLE_TAG}[${rules}]`;
      const where: Where = { order: this.order++, page: null, element: null, tag: STYLE_TAG, path };
      if (rules <= MAX_STYLE_RULES) this.readRule(child, where);
      else if (rules === MAX_STYLE_RULES + 1)
        this.add(EngineIssue.STYLE_RULES_TOO_MANY, { max: MAX_STYLE_RULES }, where);
    }
    return raw.children.slice(after);
  }

  /** One rule: `name` and `label`, or `for`. Holding anything is the trap of `<astl-style ... />`, which HTML leaves open. */
  private readRule(el: ElementNode, where: Where): void {
    for (const attribute of Object.keys(el.attrs)) {
      if (!RULE_ATTRIBUTES.includes(attribute)) {
        this.add(EngineIssue.ATTRIBUTE_REMOVED, { tag: STYLE_TAG, attribute }, where, 'warning');
      }
    }
    if (hasContent(el.children)) {
      const inside = el.children.find((n) => n.type === 'element');
      const child = inside === undefined ? 'text' : inside.tag;
      this.add(EngineIssue.CHILD_UNEXPECTED, { tag: STYLE_TAG, child }, where);
    }
    const declarations = this.cleaned(own(el.attrs, 'style') ?? '', STYLE_TAG, where);
    const name = own(el.attrs, 'name');
    const target = own(el.attrs, 'for');
    if (name !== undefined && target === undefined) {
      if (isStyleName(name) && !this.namedStyles.has(name)) this.namedStyles.set(name, declarations);
      else this.add(EngineIssue.STYLE_NAME_INVALID, { name }, where);
      if ((own(el.attrs, 'label') ?? '').trim() === '') {
        this.add(EngineIssue.ATTRIBUTE_REQUIRED, { tag: STYLE_TAG, attribute: 'label' }, where);
      }
    } else if (target !== undefined && name === undefined) {
      if (this.isRuleTarget(target) && !this.tagStyles.has(target)) this.tagStyles.set(target, declarations);
      else this.add(EngineIssue.STYLE_NAME_INVALID, { name: target }, where);
    } else {
      this.add(EngineIssue.STYLE_NAME_INVALID, { name: name ?? '' }, where);
    }
  }

  private isRuleTarget(tag: string): boolean {
    return (
      BLOCK_TAGS.has(tag) ||
      INLINE_TAGS.has(tag) ||
      RULE_TARGETS.has(tag) ||
      this.options.definitions.has(tag) ||
      // A rubric takes no style, as help does not (see `inline`).
      (this.owners.has(tag) && !RUBRIC_TAGS.has(tag))
    );
  }

  /** A `style` as written through the allow-list; what it refuses is reported. */
  private cleaned(value: string, tag: string, where: Where): readonly StyleDeclaration[] {
    const { declarations, removed } = cleanStyle(value);
    if (value.length > MAX_STYLE_LENGTH) {
      this.add(EngineIssue.STYLE_TOO_LONG, { tag, max: MAX_STYLE_LENGTH }, where, 'warning');
    } else {
      for (const property of removed)
        this.add(EngineIssue.STYLE_REMOVED, { tag, property }, where, 'warning');
    }
    return declarations;
  }

  /**
   * Writes an element's `style` into `attrs`, as everything after the analyser sees it: its tag's rule, then its
   * classes in order, then its own `style`, per property. `class` ends here: no view holds it.
   */
  private inline(
    attrs: Record<string, string>,
    raw: Readonly<Record<string, string>>,
    tag: string,
    where: Where,
    around: Colours,
  ): void {
    if (this.inHelp) {
      // Help shows in the player's own boxes, a feedback text on its verdict's colour: an author's colours, or a
      // document rule meant for the page, could make it unreadable there, and no contrast check sees that ground.
      for (const name of ['style', CLASS_ATTRIBUTE]) {
        if (own(raw, name) !== undefined) {
          this.add(EngineIssue.ATTRIBUTE_REMOVED, { tag, attribute: name }, where, 'warning');
        }
      }
      return;
    }
    const written = own(raw, 'style');
    const classes = own(raw, CLASS_ATTRIBUTE);
    const rule = this.tagStyles.get(tag);
    if (written === undefined && classes === undefined && rule === undefined) return;
    const lists: (readonly StyleDeclaration[])[] = rule === undefined ? [] : [rule];
    for (const name of classes?.split(/\s+/) ?? []) {
      if (name === '') continue;
      const named = this.namedStyles.get(name);
      if (named === undefined) this.add(EngineIssue.STYLE_UNKNOWN, { tag, class: name }, where, 'warning');
      else lists.push(named);
    }
    if (written !== undefined) lists.push(this.cleaned(written, tag, where));
    const declarations = mergeStyles(...lists);
    if (declarations.length === 0) return;
    const style = styleText(declarations);
    const before = this.inlined;
    this.inlined += style.length;
    if (this.inlined > MAX_INLINED_STYLES) {
      if (before <= MAX_INLINED_STYLES) {
        this.add(EngineIssue.STYLE_TOO_LARGE, { max: MAX_INLINED_STYLES }, where);
      }
      return;
    }
    attrs.style = style;
    this.checkContrast(declarations, attrs, tag, where, around);
  }

  /** STYLE_LOW_CONTRAST: on an element that declares a colour, as what it declares is seen, once per pair of colours. */
  private checkContrast(
    declarations: readonly StyleDeclaration[],
    attrs: Readonly<Record<string, string>>,
    tag: string,
    where: Where,
    around: Colours,
  ): void {
    if (PICTURE_TAGS.has(tag)) return;
    if (!declarations.some(([name]) => name === 'color' || name === 'background-color')) return;
    const { ink, ground } = coloursOf(attrs, around);
    if (ink === null || ground === null) return;
    const seen = overStyleColor(ink, ground);
    const ratio = styleContrast(seen, ground);
    if (ratio >= MIN_CONTRAST) return;
    const pair = `${seen.map(Math.round).join()}/${ground.map(Math.round).join()}`;
    if (this.lowContrast.has(pair)) return;
    this.lowContrast.add(pair);
    const params = { tag, ratio: Math.round(ratio * 100) / 100, min: MIN_CONTRAST };
    this.add(EngineIssue.STYLE_LOW_CONTRAST, params, where, 'warning');
  }

  /** The colours content inside an element is compared with; without the page's, each element stands alone. */
  private coloursBelow(attrs: Readonly<Record<string, string>>, around: Colours): Colours {
    return this.tracksColours ? coloursOf(attrs, around) : NO_COLOURS;
  }

  /** What content inside an element inherits from it. */
  private below(
    attrs: Readonly<Record<string, string>>,
    scope: Scope,
  ): Pick<Scope, 'lang' | 'dir' | 'ink' | 'ground'> {
    return { ...languageOf(attrs, scope), ...this.coloursBelow(attrs, scope) };
  }

  private visitElement(el: ElementNode, scope: Scope, place: Place): Node[] {
    const tag = el.tag;
    const where = this.where(scope, place, tag);
    if (tag === DOC_TAG) {
      this.add(EngineIssue.PLACEMENT_INVALID, { tag }, where);
      return [];
    }
    if (tag === PAGE_TAG) {
      // Keep the content so it is still validated, in the enclosing page.
      this.add(EngineIssue.PAGE_NESTED, scope.pageName, where);
      return this.visitNodes(el, scope, place.path);
    }
    if (tag === REFERENCE_TAG) {
      this.add(EngineIssue.REFERENCE_NESTED, {}, where);
      return this.visitNodes(el, scope, place.path);
    }
    if (tag === CHECK_TAG) return this.visitCheck(el, scope, where);
    if (HELP_TAGS.has(tag)) {
      const host = scope.host;
      const own = host !== null && directlyIn(host, scope);
      const task =
        host === null && scope.help === null && scope.parent === TASK_TAG ? scope.taskHelp : undefined;
      if (own) this.visitHelp(el, scope, place, where, host.help, host);
      else if (scope.reference !== null) this.refuse(tag, scope.reference, where);
      else if (this.onPage(scope))
        this.visitHelp(el, scope, place, where, this.pageHelpParts(scope.pageIndex), null);
      else if (task !== undefined) this.visitHelp(el, scope, place, where, task, null);
      // Misplaced help goes with its content: it may hold the answer, and must not reach the view.
      else this.add(EngineIssue.PLACEMENT_INVALID, { tag }, where);
      return [];
    }
    if (tag === SCORE_BANDS_TAG) {
      this.visitScoreBands(el, scope, place, where);
      return [];
    }
    if (tag === RUBRIC_TAG && scope.host !== null && directlyIn(scope.host, scope)) {
      this.visitRubric(el, scope, place, where, scope.host);
      return [];
    }
    const definition = this.options.definitions.get(tag);
    if (definition !== undefined) {
      const parent = scope.host?.manifest.tag ?? scope.help?.tag;
      if (parent !== undefined) {
        this.add(EngineIssue.COMPONENT_NESTED, { tag, parent }, where);
        return [];
      }
      return [this.visitComponent(el, definition, scope, place)];
    }
    if (REMOVED_WITH_CONTENT.has(tag)) {
      this.add(EngineIssue.ELEMENT_REMOVED, { tag }, where, 'warning');
      return [];
    }
    if (tag === MATH_TAG) return this.visitMath(el, scope, where);
    if (tag === LATEX_TAG) return this.visitLatex(el, scope, where);
    if (tag === DRAWN_FIGURE_TAG) return this.visitDrawnFigure(el, scope, where);
    if (tag === MUSIC_TAG) return this.visitMusic(el, scope, where);
    if (tag === BADGE_TAG) return this.visitBadge(el, scope, place, where);
    if (tag === INK_TAG) return this.visitInk(el, scope, place, where);
    // A mark holds text and formatting: a link or a picture in it goes, the link's text staying.
    if (scope.inMark && (tag === 'a' || tag === 'img')) {
      this.add(EngineIssue.PLACEMENT_INVALID, { tag }, where);
      return this.visitNodes(el, scope, place.path);
    }
    if (tag === BOX_TAG) return this.visitBox(el, scope, place, where);
    if (tag === TASK_TAG) return this.visitTask(el, scope, place, where);
    if (tag === STEPS_TAG) return this.visitSteps(el, scope, place, where);
    if (tag === BUBBLE_TAG) return this.visitBubble(el, scope, place, where);
    if (tag === NOTE_TAG) return this.visitNote(el, scope, place, where);
    // A step or its materials outside steps: their content stays, to be validated.
    if (tag === STEP_TAG || tag === MATERIALS_TAG) {
      this.add(EngineIssue.STEPS_INVALID, {}, where);
      return this.unwrapSteps(el, scope, place);
    }
    if (tag === DIAGRAM_TAG) return this.visitDiagram(el, scope, place, where);
    if (tag === CHART_TAG) return this.visitChart(el, scope, place, where);
    // A node outside a diagram: its content stays, to be validated.
    if (tag === DIAGRAM_NODE_TAG) {
      this.add(EngineIssue.DIAGRAM_INVALID, {}, where);
      return this.visitNodes(el, scope, place.path);
    }
    if (BLOCK_TAGS.has(tag) || INLINE_TAGS.has(tag)) {
      if (scope.mode === 'text' || (scope.mode === 'inline' && BLOCK_TAGS.has(tag))) {
        this.add(EngineIssue.ELEMENT_REMOVED, { tag }, where, 'warning');
        return this.visitNodes(el, scope, place.path);
      }
      return [this.visitRichText(el, scope, place, where)];
    }
    // A figure is a block: in a prompt or an option it is unwrapped like the other blocks, below.
    if (tag === FIGURE_TAG && scope.mode === 'flow') return [this.visitFigure(el, scope, place, where)];
    if (tag === TABLE_TAG) {
      return scope.mode === 'flow'
        ? [this.visitTable(el, scope, place, where)]
        : this.unwrapTable(el, scope, place, where);
    }
    // A part of a table out of its table (a cell outside a row): its content stays, to be validated.
    if (TABLE_TAGS.has(tag)) {
      this.add(EngineIssue.TABLE_INVALID, {}, where);
      return this.visitNodes(el, scope, place.path);
    }
    if (tag.includes('-')) {
      const host = scope.host;
      const spec = host?.manifest.children.find((c) => c.tag === tag);
      // A child that leads a rich block stands before its content (visitLeadChild), never inside it.
      if (host && spec?.place === 'lead' && host.manifest.content === 'flow') {
        this.add(EngineIssue.PLACEMENT_INVALID, { tag }, where);
        return [];
      }
      // The inline children of a rich block sit in its text, where an inline component may (not inside another).
      if (host && spec && host.manifest.content === 'flow' && scope.mode === 'flow') {
        if (scope.inLink || scope.inMark || !TEXT_PARENTS.has(scope.parent))
          this.add(EngineIssue.PLACEMENT_INVALID, { tag }, where);
        const node = this.visitDeclaredChild(el, spec, scope, place, where, host.localIds);
        host.places.set(node, where);
        host.children.push(node);
        return [node];
      }
      if (tag === STYLE_TAG) {
        this.add(EngineIssue.PLACEMENT_INVALID, { tag }, where);
        return [];
      }
      if (tag === COLUMNS_TAG) return [this.visitColumns(el, scope, place, where)];
      // A frame's title or tag, a task's instruction, tag or sub-task, a step's title out of its place (after the
      // content, twice, outside its frame, task or step): its content stays.
      if (
        tag === BOX_TITLE_TAG ||
        tag === BOX_LABEL_TAG ||
        tag === INSTRUCTION_TAG ||
        tag === TASK_LABEL_TAG ||
        tag === SUBTASK_TAG ||
        tag === STEP_TITLE_TAG
      ) {
        this.add(EngineIssue.PLACEMENT_INVALID, { tag }, where);
        return this.visitNodes(el, scope, place.path);
      }
      // A column without its layout (`astl-match` has columns of its own, which it reads itself). The content stays,
      // to be validated.
      if (tag === COLUMN_TAG && !(host && spec)) {
        this.add(EngineIssue.COLUMNS_INVALID, { tag }, where);
        return this.visitNodes(el, scope, place.path);
      }
      const owners = this.owners.get(tag);
      if (host && spec) this.add(EngineIssue.CHILD_UNEXPECTED, { tag: host.manifest.tag, child: tag }, where);
      else if (owners !== undefined)
        this.add(EngineIssue.CHILD_OUTSIDE, { child: tag, parents: owners }, where);
      else this.add(EngineIssue.ELEMENT_UNKNOWN, { tag }, where);
      return [];
    }
    this.add(EngineIssue.ELEMENT_REMOVED, { tag }, where, 'warning');
    return this.visitNodes(el, scope, place.path);
  }

  /** REFERENCE_QUESTION: something to answer, or what serves it, in the reference sheet named so. */
  private refuse(tag: string, reference: IssueParams, where: Where): void {
    this.add(EngineIssue.REFERENCE_QUESTION, { tag, ...reference }, where);
  }

  /**
   * A Check element: a block directly on a page or in a column, with an id; its `for` and `label` as written (the
   * questions it checks are resolved once the whole document is read). Its content, if any, goes.
   */
  private visitCheck(el: ElementNode, scope: Scope, where: Where): Node[] {
    const onPage =
      scope.host === null &&
      scope.help === null &&
      (scope.parent === PAGE_TAG ||
        scope.parent === COLUMN_TAG ||
        scope.parent === BOX_TAG ||
        scope.parent === TASK_TAG ||
        scope.parent === SUBTASK_TAG ||
        scope.parent === STEP_TAG ||
        scope.parent === NOTE_TAG ||
        (scope.parent === DOC_TAG && !this.explicitPages));
    const id = own(el.attrs, 'id');
    const at: Where = { ...where, element: id ?? null };
    if (scope.reference !== null) {
      this.refuse(CHECK_TAG, scope.reference, at);
      return [];
    }
    if (!onPage) {
      this.add(EngineIssue.PLACEMENT_INVALID, { tag: CHECK_TAG }, where);
      return [];
    }
    const attrs: Record<string, string> = {};
    for (const [name, value] of Object.entries(el.attrs)) {
      if (name === 'lang' || name === 'dir') {
        if (this.globalAttribute(name, value, CHECK_TAG, at)) attrs[name] = value;
      } else if (!CHECK_ATTRIBUTES.includes(name)) {
        this.add(EngineIssue.ATTRIBUTE_REMOVED, { tag: CHECK_TAG, attribute: name }, at, 'warning');
      } else {
        attrs[name] = value;
        if (name === 'id') this.sourceId(value, CHECK_TAG, at);
      }
    }
    if (id === undefined) this.add(EngineIssue.ID_MISSING, { tag: CHECK_TAG }, at);
    const node = element(CHECK_TAG, attrs, []);
    this.checkNodes.push({ node, page: scope.pageIndex, where: at });
    return [node];
  }

  /**
   * A badge: in text, where an inline component may sit (a page's, a column's, a caption's, help's, a rich block's),
   * never in a link or in a component's child (inline or text content inside a component, where a rich block's
   * captions count too); elsewhere it is an error and its text stays, as text. Plain text only: an element in it goes,
   * its text stays. Its id is checked as any element's and no view holds it; its look is checked against its values.
   */
  private visitBadge(el: ElementNode, scope: Scope, place: Place, where: Where): Node[] {
    const id = own(el.attrs, 'id');
    const at: Where = { ...where, element: id ?? null };
    if (!inlineInText(scope)) {
      this.add(EngineIssue.PLACEMENT_INVALID, { tag: BADGE_TAG }, at);
      return this.visitNodes(el, scope, place.path);
    }
    if (id === undefined) this.add(EngineIssue.ID_MISSING, { tag: BADGE_TAG }, at);
    else this.sourceId(id, BADGE_TAG, at);
    const attrs = this.richAttributes(
      element(BADGE_TAG, Object.fromEntries(Object.entries(el.attrs).filter(([name]) => name !== 'id')), []),
      at,
      scope,
    );
    const allowed: Readonly<Record<string, readonly string[]>> = { shape: BADGE_SHAPES, fill: BADGE_FILLS };
    for (const name of BADGE_ATTRIBUTES) {
      const value = own(attrs, name);
      if (value === undefined) continue;
      const values = allowed[name];
      const palette = parseIntegerValue(value);
      const valid =
        values === undefined
          ? palette !== null && palette >= 1 && palette <= MAX_BADGE_PALETTE
          : values.includes(value);
      if (valid) continue;
      this.invalid(BADGE_TAG, name, value, values === undefined ? 'integer' : 'enum', values ?? [], at);
      delete attrs[name];
    }
    let text = '';
    const read = (nodes: readonly Node[]): void => {
      for (const node of nodes) {
        if (node.type === 'text') text += node.value;
        else if (HELD_WHOLE.has(node.tag)) {
          // A formula's text alone would read wrong (38 for three eighths), a drawing's is JSON, music's its notation.
          this.add(EngineIssue.PLACEMENT_INVALID, { tag: node.tag }, at);
        } else {
          this.add(EngineIssue.ELEMENT_REMOVED, { tag: node.tag }, at, 'warning');
          read(node.children);
        }
      }
    };
    read(el.children);
    if ([...text.trim()].length > MAX_BADGE_LENGTH)
      this.add(EngineIssue.BADGE_TOO_LONG, { max: MAX_BADGE_LENGTH }, at, 'warning');
    const children: Node[] = [];
    appendText(children, text);
    return [element(BADGE_TAG, attrs, children)];
  }

  /**
   * A hand-drawn mark: where a badge may stand, and never in another mark; elsewhere it is an error and its content
   * stays where it is. Its id is checked as any element's and seeds its wobble: the view holds `seed`, a number made
   * from it, never the id. Its look is checked against its values. It holds text and formatting: a link or a picture
   * in it goes, the link's text staying, and a component, a badge or a mark in it is out of place.
   */
  private visitInk(el: ElementNode, scope: Scope, place: Place, where: Where): Node[] {
    const id = own(el.attrs, 'id');
    const at: Where = { ...where, element: id ?? null };
    if (!inlineInText(scope)) {
      this.add(EngineIssue.PLACEMENT_INVALID, { tag: INK_TAG }, at);
      return this.visitNodes(el, scope, place.path);
    }
    if (id === undefined) this.add(EngineIssue.ID_MISSING, { tag: INK_TAG }, at);
    else this.sourceId(id, INK_TAG, at);
    const written = Object.entries(el.attrs).filter(([name]) => name !== 'id' && name !== 'seed');
    const attrs = this.richAttributes(element(INK_TAG, Object.fromEntries(written), []), at, scope);
    const shape = own(attrs, 'shape');
    if (shape !== undefined && !(INK_SHAPES as readonly string[]).includes(shape)) {
      this.invalid(INK_TAG, 'shape', shape, 'enum', INK_SHAPES, at);
      delete attrs.shape;
    }
    this.checkPalette(attrs, INK_TAG, at);
    const inner: Scope = { ...scope, ...this.below(attrs, scope), parent: INK_TAG, inMark: true };
    const mark = element(INK_TAG, attrs, this.visitNodes(el, inner, place.path));
    if (id !== undefined) this.seeded.set(mark, id);
    return [mark];
  }

  /**
   * Where a formula may stand: wherever inline formatting may, a link included, never in text-only content (a select's
   * options, labels on a picture) or a hand-drawn mark. A badge reads its own text.
   */
  private formulaPlace(scope: Scope): boolean {
    return scope.mode !== 'text' && !scope.inMark;
  }

  /**
   * A formula in MathML, as `@astl/core/mathml` keeps it: what it holds outside the subset goes, with a warning. Out
   * of place it is PLACEMENT_INVALID and goes whole: its text alone would read wrong (38 for three eighths).
   */
  private visitMath(el: ElementNode, scope: Scope, where: Where): Node[] {
    if (!this.formulaPlace(scope)) {
      this.add(EngineIssue.PLACEMENT_INVALID, { tag: MATH_TAG }, where);
      return [];
    }
    return [this.cleanMath(el, where, scope, true)];
  }

  /**
   * One element of a formula and what it holds, in the subset: its attributes as the subset reads them (`lang`, `dir`,
   * `style` and `class` as on any element), text only in token elements, nothing in empty ones. `report`: an author's
   * MathML, whose removals are warnings; a converter's is taken as it is cleaned.
   */
  private cleanMath(el: ElementNode, where: Where, around: Colours, report: boolean): ElementNode {
    const attrs: Record<string, string> = {};
    for (const [name, value] of Object.entries(el.attrs)) {
      if (name === 'style' || name === CLASS_ATTRIBUTE) continue;
      if (name === 'lang' || name === 'dir') {
        if (this.globalAttribute(name, value, el.tag, where)) attrs[name] = value;
        continue;
      }
      const kept = mathAttribute(el.tag, name, value);
      if (kept !== null) attrs[name] = kept;
      else if (report)
        this.add(EngineIssue.ATTRIBUTE_REMOVED, { tag: el.tag, attribute: name }, where, 'warning');
    }
    this.inline(attrs, el.attrs, el.tag, where, around);
    const inside = this.coloursBelow(attrs, around);
    const token = MATH_TOKEN_TAGS.has(el.tag);
    const empty = MATH_EMPTY_TAGS.has(el.tag);
    const children: Node[] = [];
    for (const child of el.children) {
      if (child.type === 'text') {
        if (!empty) appendText(children, child.value);
      } else if (token || empty || child.tag === MATH_TAG || !isMathTag(child.tag)) {
        if (report) this.add(EngineIssue.ELEMENT_REMOVED, { tag: child.tag }, where, 'warning');
      } else children.push(this.cleanMath(child, where, inside, report));
    }
    return element(el.tag, attrs, children);
  }

  /**
   * A formula in LaTeX: where a `math` element may stand, holding text (an element in it goes, its text staying),
   * turned into a `math` element by the converter, so the view holds MathML only. What the converter refuses is its
   * issue, and the formula goes. While a lazy converter is loading the formula goes unchecked, unless it was waited
   * for: a `math` element with its LaTeX stands for it, so what holds only a formula is not taken for empty, nor two of
   * them for the same. No view is made from that (`latexPending`).
   */
  private visitLatex(el: ElementNode, scope: Scope, where: Where): Node[] {
    if (!this.formulaPlace(scope)) {
      this.add(EngineIssue.PLACEMENT_INVALID, { tag: LATEX_TAG }, where);
      return [];
    }
    const attrs: Record<string, string> = {};
    for (const [name, value] of Object.entries(el.attrs)) {
      if (name === 'style' || name === CLASS_ATTRIBUTE) continue;
      if (name === 'lang' || name === 'dir') {
        if (this.globalAttribute(name, value, LATEX_TAG, where)) attrs[name] = value;
      } else if (name !== 'display') {
        this.add(EngineIssue.ATTRIBUTE_REMOVED, { tag: LATEX_TAG, attribute: name }, where, 'warning');
      } else if ((MATH_DISPLAYS as readonly string[]).includes(value)) {
        attrs.display = value;
      } else this.invalid(LATEX_TAG, name, value, 'enum', MATH_DISPLAYS, where);
    }
    // A tag's rule for formulas (`for="math"`) reaches both kinds.
    this.inline(attrs, el.attrs, MATH_TAG, where, scope);
    let tex = '';
    const read = (nodes: readonly Node[]): void => {
      for (const node of nodes) {
        if (node.type === 'text') tex += node.value;
        else {
          this.add(EngineIssue.ELEMENT_REMOVED, { tag: node.tag }, where, 'warning');
          read(node.children);
        }
      }
    };
    read(el.children);
    const converter = this.options.latex;
    const result = converter === undefined ? undefined : converter.convert(tex, attrs.display === 'block');
    if (result === undefined || (result === null && this.options.latexLoading === 'unavailable')) {
      this.add(EngineIssue.LATEX_UNAVAILABLE, {}, where);
      return [];
    }
    if (result === null) {
      const formula = element(MATH_TAG, attrs, [{ type: 'text', value: tex }]);
      this.pendingFormulas.add(formula);
      return [formula];
    }
    if (!result.ok) {
      if (result.code === EngineIssue.LATEX_UNSUPPORTED)
        this.add(EngineIssue.LATEX_UNSUPPORTED, result.params, where);
      else if (result.code === EngineIssue.LATEX_TOO_COMPLEX)
        this.add(EngineIssue.LATEX_TOO_COMPLEX, {}, where);
      else this.add(EngineIssue.LATEX_INVALID, result.params, where);
      return [];
    }
    // The view is read again with the source's limits: the formula must fit under the depth where it stands.
    if (where.path.split(' > ').length + depthOf(result.nodes) > MAX_NESTING_DEPTH) {
      this.add(EngineIssue.LATEX_TOO_COMPLEX, {}, where);
      return [];
    }
    const inside = this.coloursBelow(attrs, scope);
    const children: Node[] = [];
    for (const node of result.nodes) {
      if (node.type === 'text') appendText(children, node.value);
      else if (node.tag !== MATH_TAG && isMathTag(node.tag))
        children.push(this.cleanMath(node, where, inside, false));
    }
    return [element(MATH_TAG, attrs, children)];
  }

  /**
   * A picture its author drew or wrote, a figure or music: where a formula may stand, and so wherever a picture does;
   * out of place it goes whole (null), its text being no words. Its id is checked as any element's and no view holds
   * it, nor does a source have the attribute that a view keeps it in.
   */
  private pictureOf(
    { tag, attrs: { id, ...given } }: ElementNode,
    keptIn: string,
    scope: Scope,
    where: Where,
  ): { readonly at: Where; readonly attrs: Record<string, string> } | null {
    const at: Where = { ...where, element: id ?? null };
    if (!this.formulaPlace(scope)) {
      this.add(EngineIssue.PLACEMENT_INVALID, { tag }, at);
      return null;
    }
    if (id === undefined) this.add(EngineIssue.ID_MISSING, { tag }, at);
    else this.sourceId(id, tag, at);
    const { [keptIn]: handwritten, ...written } = given;
    if (handwritten !== undefined)
      this.add(EngineIssue.ATTRIBUTE_REMOVED, { tag, attribute: keptIn }, at, 'warning');
    return { at, attrs: this.richAttributes(element(tag, written, []), at, scope) };
  }

  /**
   * A figure its author drew. The view holds the drawing read and written anew (`drawing`) and what it shows in words
   * (`alt`): the author's own, else as the drawing tells it in the language of the place. A drawing that cannot be read
   * is an error and goes.
   */
  private visitDrawnFigure(el: ElementNode, scope: Scope, where: Where): Node[] {
    const picture = this.pictureOf(el, 'drawing', scope, where);
    if (picture === null) return [];
    const { at, attrs } = picture;
    const paper = own(attrs, PAPER_ATTRIBUTE);
    if (paper !== undefined && !(PAPERS as readonly string[]).includes(paper))
      this.invalid(DRAWN_FIGURE_TAG, PAPER_ATTRIBUTE, paper, 'enum', PAPERS, at);
    // Plain is the default, which a view never writes, as on a page.
    if (paper === 'plain' || !(PAPERS as readonly string[]).includes(paper ?? ''))
      delete attrs[PAPER_ATTRIBUTE];
    let json = '';
    const read = (nodes: readonly Node[]): void => {
      for (const node of nodes) {
        if (node.type === 'text') json += node.value;
        else {
          this.add(EngineIssue.ELEMENT_REMOVED, { tag: node.tag }, at, 'warning');
          read(node.children);
        }
      }
    };
    read(el.children);
    const items = json.length > MAX_DRAWING_LENGTH ? null : readDrawing(json);
    if (items === null) {
      this.add(EngineIssue.FIGURE_DRAWING_INVALID, { max: MAX_DRAWING_LENGTH }, at);
      return [];
    }
    const alt = own(attrs, 'alt')?.trim() || this.options.drawingText(items, languageOf(attrs, scope).lang);
    return [element(DRAWN_FIGURE_TAG, { ...attrs, drawing: writeDrawing(items), alt }, [])];
  }

  /**
   * Music its author wrote. The view holds the notation as it is drawn (`music`) and what it shows in words (`alt`), as
   * a drawn figure does. What cannot be read of it is left out with a warning that says the line, and nothing else goes
   * with it; only notation without anything to draw is an error.
   */
  private visitMusic(el: ElementNode, scope: Scope, where: Where): Node[] {
    const picture = this.pictureOf(el, 'music', scope, where);
    if (picture === null) return [];
    const { at, attrs } = picture;
    const kind = MUSIC_KINDS.find((one) => one === (own(attrs, 'kind') ?? 'staff'));
    if (kind === undefined) this.invalid(MUSIC_TAG, 'kind', attrs.kind ?? '', 'enum', MUSIC_KINDS, at);
    // A staff is the default, which a view never writes.
    if (kind === undefined || kind === 'staff') delete attrs.kind;
    let text = '';
    const read = (nodes: readonly Node[]): void => {
      for (const node of nodes) {
        if (node.type === 'text') text += node.value;
        else {
          // `A<B c` is notation for a dotted pair, and in HTML the beginning of an element.
          const line = text.replace(/^(?:[^\S\n]*\n)+/, '').split('\n').length;
          this.add(EngineIssue.MUSIC_SIGN, { line, problem: 'markup', sign: `<${node.tag}` }, at, 'warning');
          read(node.children);
        }
      }
    };
    read(el.children);
    const { music, problems, abc } = readMusic(text);
    for (const { kind: problem, line, sign: written, bar } of problems.slice(0, MOST_MUSIC_PROBLEMS)) {
      // Without its second quotation mark a text is all the rest of its line.
      const sign = written.length > 40 ? `${written.slice(0, 40)}…` : written;
      if (bar !== undefined) {
        const { beats, unit } = bar.metre;
        const params = { line, bar: bar.number, has: barLength(bar.has, unit), metre: `${beats}/${unit}` };
        this.add(EngineIssue.MUSIC_BAR, params, at, 'warning');
      } else if (problem === 'words') this.add(EngineIssue.MUSIC_WORDS, { line, sign }, at, 'warning');
      else this.add(EngineIssue.MUSIC_SIGN, { line, problem, sign }, at, 'warning');
    }
    if (music === null) {
      this.add(EngineIssue.MUSIC_INVALID, { max: MAX_MUSIC_LENGTH }, at);
      return [];
    }
    const { lang } = languageOf(attrs, scope);
    const alt = own(attrs, 'alt')?.trim() || this.options.musicText(music, kind ?? 'staff', lang);
    return [element(MUSIC_TAG, { ...attrs, music: abc, alt }, [])];
  }

  private visitRichText(el: ElementNode, scope: Scope, place: Place, where: Where): ElementNode {
    const attrs = this.richAttributes(el, where, scope);
    const inner: Scope = {
      ...scope,
      ...this.below(attrs, scope),
      parent: el.tag,
      inLink: scope.inLink || el.tag === 'a',
    };
    return element(el.tag, attrs, this.visitNodes(el, inner, place.path));
  }

  /**
   * A frame: directly on a page, in the document without pages or in a column, outside components and help; in another
   * frame it is `BOX_NESTED`, elsewhere `PLACEMENT_INVALID`, and its content is validated where it stands. Its title and
   * its tag lead it, inline text without components (a badge, a picture); then content as a page holds it.
   */
  private visitBox(el: ElementNode, scope: Scope, place: Place, where: Where): Node[] {
    if (scope.box !== null) {
      this.add(EngineIssue.BOX_NESTED, { tag: BOX_TAG }, where);
      return this.visitNodes(el, scope, place.path);
    }
    const placed =
      scope.host === null &&
      scope.help === null &&
      scope.mode === 'flow' &&
      (scope.parent === PAGE_TAG ||
        scope.parent === COLUMN_TAG ||
        scope.parent === TASK_TAG ||
        scope.parent === SUBTASK_TAG ||
        (scope.parent === DOC_TAG && !this.explicitPages));
    if (!placed) {
      this.add(EngineIssue.PLACEMENT_INVALID, { tag: BOX_TAG }, where);
      return this.visitNodes(el, scope, place.path);
    }
    const attrs = this.richAttributes(el, where, scope);
    const allowed: Readonly<Record<string, readonly string[]>> = {
      'title-place': BOX_TITLE_PLACES,
      variant: BOX_VARIANTS,
      icon: BOX_ICONS,
      [PAPER_ATTRIBUTE]: PAPERS,
    };
    for (const [name, values] of [...Object.entries(allowed), ['palette', null] as const]) {
      const value = own(attrs, name);
      if (value === undefined) continue;
      const palette = parseIntegerValue(value);
      const valid =
        values === null
          ? palette !== null && palette >= 1 && palette <= MAX_BADGE_PALETTE
          : values.includes(value);
      if (valid) continue;
      this.invalid(BOX_TAG, name, value, values === null ? 'integer' : 'enum', values ?? [], where);
      delete attrs[name];
    }
    const inner: Scope = {
      ...scope,
      ...this.below(attrs, scope),
      parent: BOX_TAG,
      box: scope.column ? 'column' : 'top',
    };
    // The title, then the tag, may only lead: before the first content (text or any other element).
    const content = el.children.findIndex((n) =>
      n.type === 'text' ? !isHtmlWhitespace(n.value) : n.tag !== BOX_TITLE_TAG && n.tag !== BOX_LABEL_TAG,
    );
    let led = '';
    const children = this.visitNodes(el, inner, place.path, (child, childPlace) => {
      const head = child.tag === BOX_TITLE_TAG || child.tag === BOX_LABEL_TAG;
      const leads = content === -1 || el.children.indexOf(child) < content;
      const order = child.tag === BOX_TITLE_TAG ? led === '' : led !== BOX_LABEL_TAG;
      if (!head || !leads || !order) return this.visitElement(child, inner, childPlace);
      led = child.tag;
      const at = this.where(inner, childPlace, child.tag);
      const headAttrs = this.richAttributes(child, at, inner);
      const text: Scope = { ...inner, ...this.below(headAttrs, inner), parent: child.tag, mode: 'inline' };
      return [element(child.tag, headAttrs, this.visitNodes(child, text, childPlace.path))];
    });
    return [element(BOX_TAG, attrs, children)];
  }

  /**
   * A task: directly on a page, in the document without pages, in a column or in a frame, outside components and help;
   * in another task it is `TASK_NESTED`, elsewhere `PLACEMENT_INVALID`, and its content is validated where it stands.
   * Its id is required: its Check is addressed by it. Its instruction, then its tags (up to MAX_TASK_LABELS), may only
   * lead it; out of place, each is `PLACEMENT_INVALID` and its text stays. Then a page's content, its sub-tasks among
   * it. The view has its number: its own `number`, after which the next ones count on, else the next of its page or of
   * the document (`task-numbering`), none with `none`. A task with `check` has a Check of its own for all its graded
   * questions, which the view holds as a Check element at its end; help placed directly in it is that Check's (the
   * task's), and without `check` nothing could show it: `TASK_HELP_UNCHECKED`, and it goes.
   */
  private visitTask(el: ElementNode, scope: Scope, place: Place, where: Where): Node[] {
    const id = own(el.attrs, 'id');
    const at: Where = { ...where, element: id ?? null };
    if (scope.task || scope.reference !== null) {
      // One error for the task: its head's content and its sub-tasks stay, as the outer task's or the sheet's.
      if (scope.reference !== null) this.refuse(TASK_TAG, scope.reference, at);
      else this.add(EngineIssue.TASK_NESTED, { tag: TASK_TAG }, at);
      return this.visitNodes(el, scope, place.path, (child, childPlace) =>
        child.tag === SUBTASK_TAG
          ? [this.visitSubtask(child, scope, childPlace)]
          : child.tag === INSTRUCTION_TAG || child.tag === TASK_LABEL_TAG
            ? this.visitNodes(child, scope, childPlace.path)
            : null,
      );
    }
    const placed =
      scope.host === null &&
      scope.help === null &&
      scope.mode === 'flow' &&
      (scope.parent === PAGE_TAG ||
        scope.parent === COLUMN_TAG ||
        scope.parent === BOX_TAG ||
        (scope.parent === DOC_TAG && !this.explicitPages));
    if (!placed) {
      this.add(EngineIssue.PLACEMENT_INVALID, { tag: TASK_TAG }, at);
      return this.visitNodes(el, scope, place.path);
    }
    if (id === undefined) this.add(EngineIssue.ID_MISSING, { tag: TASK_TAG }, at);
    else this.sourceId(id, TASK_TAG, at);
    const attrs = this.richAttributes(
      element(TASK_TAG, Object.fromEntries(Object.entries(el.attrs).filter(([name]) => name !== 'id')), []),
      at,
      scope,
    );
    const bounded = (name: string, max: number): number | null => {
      const value = own(attrs, name);
      if (value === undefined) return null;
      const n = parseIntegerValue(value);
      if (n !== null && n >= 1 && n <= max) return n;
      this.invalid(TASK_TAG, name, value, 'integer', [], at);
      delete attrs[name];
      return null;
    };
    bounded('level', MAX_TASK_LEVEL);
    bounded('palette', MAX_BADGE_PALETTE);
    const written = bounded('number', Number.MAX_SAFE_INTEGER);
    // A boolean: present or not, whatever its value. The view holds the Check itself, at the end of the task.
    const check = Object.hasOwn(attrs, 'check');
    delete attrs.check;
    // Bare, it is on; but the values it has on the document count here too, so that `off` never gives a task one.
    const scratchpad = own(attrs, SCRATCHPAD_ATTRIBUTE) ?? 'off';
    delete attrs[SCRATCHPAD_ATTRIBUTE];
    if (scratchpad === '' || scratchpad === 'on') attrs[SCRATCHPAD_ATTRIBUTE] = '';
    else if (scratchpad !== 'off')
      this.invalid(TASK_TAG, SCRATCHPAD_ATTRIBUTE, scratchpad, 'enum', SCRATCHPAD_SWITCH, at);
    if (written !== null) this.taskNumber = written;
    else if (this.taskNumbering !== 'none') this.taskNumber += 1;
    if (written !== null || this.taskNumbering !== 'none') attrs.number = String(this.taskNumber);
    const help = noHelp();
    const inner: Scope = {
      ...scope,
      ...this.below(attrs, scope),
      parent: TASK_TAG,
      task: true,
      taskHelp: help,
    };
    // The instruction, then the tags, may only lead: before the first content (text or any other element).
    const content = el.children.findIndex((n) =>
      n.type === 'text' ? !isHtmlWhitespace(n.value) : n.tag !== INSTRUCTION_TAG && n.tag !== TASK_LABEL_TAG,
    );
    let led = false;
    let labels = 0;
    const children = this.visitNodes(el, inner, place.path, (child, childPlace) => {
      if (child.tag === SUBTASK_TAG) return [this.visitSubtask(child, inner, childPlace)];
      const head = child.tag === INSTRUCTION_TAG || child.tag === TASK_LABEL_TAG;
      const leads = content === -1 || el.children.indexOf(child) < content;
      const order = child.tag === INSTRUCTION_TAG ? !led : labels < MAX_TASK_LABELS;
      if (!head || !leads || !order) return this.visitElement(child, inner, childPlace);
      led = true;
      const where = this.where(inner, childPlace, child.tag);
      const headAttrs = this.richAttributes(child, where, inner);
      if (child.tag === TASK_LABEL_TAG) {
        labels++;
        const icon = own(headAttrs, 'icon');
        if (icon !== undefined && !(TASK_LABEL_ICONS as readonly string[]).includes(icon)) {
          this.invalid(TASK_LABEL_TAG, 'icon', icon, 'enum', TASK_LABEL_ICONS, where);
          delete headAttrs.icon;
        }
      }
      const text: Scope = { ...inner, ...this.below(headAttrs, inner), parent: child.tag, mode: 'inline' };
      return [element(child.tag, headAttrs, this.visitNodes(child, text, childPlace.path))];
    });
    const node = element(TASK_TAG, attrs, children);
    if (check) {
      this.checkNodes.push({ node, page: scope.pageIndex, where: at, help });
      this.checkedTasks.set(node, id ?? '');
    } else if (help.where.length > 0) {
      this.add(EngineIssue.TASK_HELP_UNCHECKED, { id: id ?? '' }, at, 'warning');
    }
    return [node];
  }

  /** A sub-task: a lettered part of a task, a page's content in it; its `level`, A to D, shows beside its letter. */
  private visitSubtask(el: ElementNode, scope: Scope, place: Place): ElementNode {
    const where = this.where(scope, place, SUBTASK_TAG);
    const attrs = this.richAttributes(el, where, scope);
    const level = own(attrs, 'level');
    if (level !== undefined && !(SUBTASK_LEVELS as readonly string[]).includes(level)) {
      this.invalid(SUBTASK_TAG, 'level', level, 'enum', SUBTASK_LEVELS, where);
      delete attrs.level;
    }
    const inner: Scope = { ...scope, ...this.below(attrs, scope), parent: SUBTASK_TAG };
    return element(SUBTASK_TAG, attrs, this.visitNodes(el, inner, place.path));
  }

  /**
   * Steps: where a frame may stand (a page, the document without pages, a column, a task, a sub-task) or in a frame,
   * outside components and help; in other steps they are `STEPS_NESTED`, elsewhere `PLACEMENT_INVALID`, one error for
   * them all, and their content is validated where it stands. Their materials, once, may only lead them; then steps, at
   * least one; anything else in them is `STEPS_INVALID`, once, and validated where they stand.
   */
  private visitSteps(el: ElementNode, scope: Scope, place: Place, where: Where): Node[] {
    const placed =
      scope.host === null &&
      scope.help === null &&
      scope.mode === 'flow' &&
      (scope.parent === PAGE_TAG ||
        scope.parent === COLUMN_TAG ||
        scope.parent === BOX_TAG ||
        scope.parent === TASK_TAG ||
        scope.parent === SUBTASK_TAG ||
        (scope.parent === DOC_TAG && !this.explicitPages));
    if (scope.steps || !placed) {
      if (scope.steps) this.add(EngineIssue.STEPS_NESTED, { tag: STEPS_TAG }, where);
      else this.add(EngineIssue.PLACEMENT_INVALID, { tag: STEPS_TAG }, where);
      return this.visitNodes(el, scope, place.path, (child, childPlace) =>
        child.tag === STEP_TAG || child.tag === MATERIALS_TAG
          ? this.unwrapSteps(child, scope, childPlace)
          : null,
      );
    }
    const attrs = this.richAttributes(el, where, scope);
    const variant = own(attrs, 'variant');
    if (variant !== undefined && !(STEPS_VARIANTS as readonly string[]).includes(variant)) {
      this.invalid(STEPS_TAG, 'variant', variant, 'enum', STEPS_VARIANTS, where);
      delete attrs.variant;
    }
    const inner: Scope = { ...scope, ...this.below(attrs, scope), parent: STEPS_TAG, steps: true };
    let steps = 0;
    let materials = false;
    let stray = false;
    const children = this.visitNodes(el, inner, place.path, (child, childPlace) => {
      if (child.tag === STEP_TAG) {
        steps++;
        return [this.visitStep(child, inner, childPlace)];
      }
      if (child.tag === MATERIALS_TAG && !materials && steps === 0) {
        materials = true;
        const list = this.richAttributes(child, this.where(inner, childPlace, MATERIALS_TAG), inner);
        const content: Scope = { ...inner, ...this.below(list, inner), parent: MATERIALS_TAG };
        return [element(MATERIALS_TAG, list, this.visitNodes(child, content, childPlace.path))];
      }
      stray = true;
      if (child.tag === MATERIALS_TAG) this.unwrapSteps(child, { ...scope, steps: true }, childPlace);
      else this.visitElement(child, { ...scope, steps: true }, childPlace);
      return [];
    });
    if (children.some((n) => n.type === 'text' && !isHtmlWhitespace(n.value))) stray = true;
    if (stray || steps === 0) this.add(EngineIssue.STEPS_INVALID, {}, where);
    return [
      element(
        STEPS_TAG,
        attrs,
        children.filter((n) => n.type === 'element'),
      ),
    ];
  }

  /** A slot of the author palette, 1 to 8, on an element that takes one: anything else is reported and goes. */
  private checkPalette(attrs: Record<string, string>, tag: string, where: Where): void {
    const palette = own(attrs, 'palette');
    if (palette === undefined) return;
    const slot = parseIntegerValue(palette);
    if (slot !== null && slot >= 1 && slot <= MAX_BADGE_PALETTE) return;
    this.invalid(tag, 'palette', palette, 'integer', [], where);
    delete attrs.palette;
  }

  /** A step: its title may only lead it, inline text without components; then a frame's content but no frame in it. */
  private visitStep(el: ElementNode, scope: Scope, place: Place): ElementNode {
    const where = this.where(scope, place, STEP_TAG);
    const attrs = this.richAttributes(el, where, scope);
    this.checkPalette(attrs, STEP_TAG, where);
    const inner: Scope = { ...scope, ...this.below(attrs, scope), parent: STEP_TAG };
    const first = el.children.find((n) => n.type === 'element' || !isHtmlWhitespace(n.value));
    const children = this.visitNodes(el, inner, place.path, (child, childPlace) => {
      if (child.tag !== STEP_TITLE_TAG || child !== first) return null;
      const title = this.richAttributes(child, this.where(inner, childPlace, STEP_TITLE_TAG), inner);
      const text: Scope = {
        ...inner,
        ...this.below(title, inner),
        parent: STEP_TITLE_TAG,
        mode: 'inline',
      };
      return [element(STEP_TITLE_TAG, title, this.visitNodes(child, text, childPlace.path))];
    });
    return element(STEP_TAG, attrs, children);
  }

  /** The content of a step or materials that make no steps, validated where they stand, its title's text too. */
  private unwrapSteps(el: ElementNode, scope: Scope, place: Place): Node[] {
    return this.visitNodes(el, scope, place.path, (child, childPlace) =>
      child.tag === STEP_TITLE_TAG ? this.visitNodes(child, scope, childPlace.path) : null,
    );
  }

  /**
   * A layout: 2 to 4 columns, directly on a page or in the document, outside components. Whatever its shape, its
   * content is still validated, each piece as what it is.
   */
  private visitColumns(el: ElementNode, scope: Scope, place: Place, where: Where): ElementNode {
    const attrs = this.richAttributes(el, where, scope);
    const inner: Scope = { ...scope, ...this.below(attrs, scope), parent: COLUMNS_TAG };
    let columns = 0;
    let stray = false;
    const children = this.visitNodes(el, inner, place.path, (child, childPlace) => {
      if (child.tag !== COLUMN_TAG) {
        stray = true;
        return this.visitElement(child, scope, childPlace);
      }
      columns++;
      const column = this.richAttributes(child, this.where(inner, childPlace, COLUMN_TAG), inner);
      const content: Scope = { ...inner, ...this.below(column, inner), parent: COLUMN_TAG, column: true };
      return [element(COLUMN_TAG, column, this.visitNodes(child, content, childPlace.path))];
    });
    if (children.some((n) => n.type === 'text' && !isHtmlWhitespace(n.value))) stray = true;
    // In a frame or a task too, never in a column, however deep: two layout levels at most.
    const placed =
      scope.host === null &&
      !scope.column &&
      (scope.parent === PAGE_TAG ||
        scope.parent === DOC_TAG ||
        scope.parent === BOX_TAG ||
        scope.parent === TASK_TAG ||
        scope.parent === SUBTASK_TAG);
    if (!placed || stray || columns < MIN_COLUMNS || columns > MAX_COLUMNS) {
      this.add(EngineIssue.COLUMNS_INVALID, { tag: COLUMNS_TAG }, where);
    }
    return element(
      COLUMNS_TAG,
      attrs,
      children.filter((n) => n.type === 'element'),
    );
  }

  /**
   * A speech bubble (`layoutPlace`); elsewhere PLACEMENT_INVALID, and its content is validated where it stands. It holds
   * what a paragraph does, questions included. Somebody speaks in it: a name, or a picture that says who it shows before
   * the words, else BUBBLE_SPEAKER_MISSING.
   */
  private visitBubble(el: ElementNode, scope: Scope, place: Place, where: Where): Node[] {
    if (!this.layoutPlace(scope)) {
      this.add(EngineIssue.PLACEMENT_INVALID, { tag: BUBBLE_TAG }, where);
      return this.visitNodes(el, scope, place.path);
    }
    const attrs = this.richAttributes(el, where, scope);
    const side = own(attrs, 'side');
    if (side !== undefined && !(BUBBLE_SIDES as readonly string[]).includes(side)) {
      this.invalid(BUBBLE_TAG, 'side', side, 'enum', BUBBLE_SIDES, where);
      delete attrs.side;
    }
    this.checkPalette(attrs, BUBBLE_TAG, where);
    const speaker = own(attrs, 'speaker')?.trim() ?? '';
    if (speaker === '') delete attrs.speaker;
    const words: Scope = { ...scope, ...this.below(attrs, scope), parent: BUBBLE_TAG, mode: 'inline' };
    const children = this.visitNodes(el, words, place.path);
    const first = children.find((n) => n.type === 'element' || !isHtmlWhitespace(n.value));
    const face =
      first?.type === 'element' && ROUND_PICTURE_TAGS.has(first.tag) ? own(first.attrs, 'alt') : undefined;
    if (speaker === '' && (face ?? '').trim() === '')
      this.add(EngineIssue.BUBBLE_SPEAKER_MISSING, {}, where, 'warning');
    return [element(BUBBLE_TAG, attrs, children)];
  }

  /**
   * A margin note: where a frame may stand, in a frame or in a step (`layoutPlace`), never in another note; elsewhere
   * PLACEMENT_INVALID, and its content is validated where it stands. It holds what a step does. What it is about is
   * found once the whole document is read (`resolveNotes`).
   */
  private visitNote(el: ElementNode, scope: Scope, place: Place, where: Where): Node[] {
    if (!this.layoutPlace(scope) || scope.parent === NOTE_TAG) {
      this.add(EngineIssue.PLACEMENT_INVALID, { tag: NOTE_TAG }, where);
      return this.visitNodes(el, scope, place.path);
    }
    const attrs = this.richAttributes(el, where, scope);
    const kind = own(attrs, 'kind');
    if (kind !== undefined && !(NOTE_KINDS as readonly string[]).includes(kind)) {
      this.invalid(NOTE_TAG, 'kind', kind, 'enum', NOTE_KINDS, where);
      delete attrs.kind;
    }
    this.checkPalette(attrs, NOTE_TAG, where);
    const target = own(attrs, NOTE_FOR_ATTRIBUTE)?.trim() ?? '';
    delete attrs[NOTE_FOR_ATTRIBUTE];
    const inner: Scope = { ...scope, ...this.below(attrs, scope), parent: NOTE_TAG };
    const node = element(NOTE_TAG, attrs, this.visitNodes(el, inner, place.path));
    if (target !== '') this.notes.push({ node, target, sheet: scope.pageIndex, where });
    return [node];
  }

  /**
   * What each margin note with a `for` is about, and the block that element is in or is: the nearest one that stands
   * where a note may. It is looked for on the note's own page or reference sheet, outside components and notes; not
   * found, NOTE_TARGET_UNKNOWN, and the note has no record.
   */
  private resolveNotes(sheets: ReadonlyMap<number, readonly Node[]>): Map<ElementNode, NoteRecord> {
    const records = new Map<ElementNode, NoteRecord>();
    if (this.notes.length === 0) return records;
    const found = new Map<number, Map<string, NoteRecord>>();
    for (const [index, content] of sheets) {
      const targets = new Map<string, NoteRecord>();
      const walk = (nodes: readonly Node[], inBlock: ElementNode | null): void => {
        for (const node of nodes) {
          if (node.type !== 'element' || node.tag === NOTE_TAG || node.tag === CHECK_TAG) continue;
          const block = inBlock ?? node;
          const id = this.targets.get(node);
          if (id !== undefined) targets.set(id, { id, target: node, block });
          if (!this.components.has(node)) walk(node.children, NOTE_PARENTS.has(node.tag) ? null : block);
        }
      };
      walk(content, null);
      found.set(index, targets);
    }
    for (const { node, target, sheet, where } of this.notes) {
      const record = found.get(sheet)?.get(target);
      if (record !== undefined) records.set(node, record);
      else this.add(EngineIssue.NOTE_TARGET_UNKNOWN, { id: target }, where, 'warning');
    }
    return records;
  }

  /**
   * A diagram: where a frame may stand (a page, the document without pages, a column, a task, a sub-task), in a frame or
   * a step, outside components and help; elsewhere PLACEMENT_INVALID, and its content is validated where it stands. Its id is
   * required, checked as any element's, and seeds its wobble: the view holds `seed`, a number made from it, never the
   * id. `shape` is required and `variant` checked against their values. It holds nodes: anything else in it is
   * DIAGRAM_INVALID, validated and left out. Then the nodes are counted for the shape and, where the shape has branches,
   * their parents checked (`branches`); the view holds them in reading order with their levels, never an id or a parent.
   */
  private visitDiagram(el: ElementNode, scope: Scope, place: Place, where: Where): Node[] {
    const id = own(el.attrs, 'id');
    const at: Where = { ...where, element: id ?? where.element };
    if (!this.layoutPlace(scope)) {
      this.add(EngineIssue.PLACEMENT_INVALID, { tag: DIAGRAM_TAG }, at);
      return this.visitNodes(el, scope, place.path);
    }
    if (id === undefined) this.add(EngineIssue.ID_MISSING, { tag: DIAGRAM_TAG }, at);
    else this.sourceId(id, DIAGRAM_TAG, at);
    const written = Object.entries(el.attrs).filter(([name]) => name !== 'id' && name !== 'seed');
    const attrs = this.richAttributes(element(DIAGRAM_TAG, Object.fromEntries(written), []), at, scope);
    const writtenShape = own(attrs, 'shape');
    let shape: DiagramShape | null = null;
    if (writtenShape === undefined) {
      this.add(EngineIssue.ATTRIBUTE_REQUIRED, { tag: DIAGRAM_TAG, attribute: 'shape' }, at);
    } else if ((DIAGRAM_SHAPES as readonly string[]).includes(writtenShape)) {
      shape = writtenShape as DiagramShape;
    } else {
      this.invalid(DIAGRAM_TAG, 'shape', writtenShape, 'enum', DIAGRAM_SHAPES, at);
      delete attrs.shape;
    }
    const variant = own(attrs, 'variant');
    if (variant !== undefined && !(DIAGRAM_VARIANTS as readonly string[]).includes(variant)) {
      this.invalid(DIAGRAM_TAG, 'variant', variant, 'enum', DIAGRAM_VARIANTS, at);
      delete attrs.variant;
    }
    const inner: Scope = { ...scope, ...this.below(attrs, scope), parent: DIAGRAM_TAG };
    const nodes: DiagramNode[] = [];
    let stray = false;
    const rest = this.visitNodes(el, inner, place.path, (child, childPlace) => {
      if (child.tag === DIAGRAM_NODE_TAG)
        nodes.push(this.visitDiagramNode(child, inner, childPlace, at.element));
      else {
        // Validated where the diagram stands, and left out: a diagram draws nodes only.
        stray = true;
        this.visitElement(child, scope, childPlace);
      }
      return [];
    });
    if (stray || rest.some((n) => n.type === 'text' && !isHtmlWhitespace(n.value))) {
      this.add(EngineIssue.DIAGRAM_INVALID, {}, at);
    }
    if (shape !== null && nodes.length < MIN_DIAGRAM_NODES[shape]) {
      this.add(
        EngineIssue.DIAGRAM_TOO_FEW_NODES,
        { shape, min: MIN_DIAGRAM_NODES[shape], count: nodes.length },
        at,
      );
    }
    if (nodes.length > MAX_DIAGRAM_NODES) {
      this.add(EngineIssue.DIAGRAM_TOO_MANY_NODES, { max: MAX_DIAGRAM_NODES, count: nodes.length }, at);
    }
    if (shape === 'mindmap') {
      for (const node of nodes) {
        if ([...node.text].length > MAX_MINDMAP_TEXT)
          this.add(EngineIssue.DIAGRAM_NODE_LONG, { max: MAX_MINDMAP_TEXT }, node.where, 'warning');
      }
    }
    const ordered =
      shape === 'tree' || shape === 'mindmap' || shape === 'tchart'
        ? this.branches(shape, nodes, at)
        : nodes.map((node) => node.node);
    const diagram = element(DIAGRAM_TAG, attrs, ordered);
    if (id !== undefined) this.seeded.set(diagram, id);
    return [diagram];
  }

  /**
   * A chart: where a diagram may stand, outside components and help; elsewhere PLACEMENT_INVALID, and its content is
   * validated where it stands. Its id is required and seeds its sketch: the view holds `seed`, never the id. Its
   * attributes are checked against their values, its numbers written with a dot (`per` above zero), and its range
   * (CHART_RANGE_INVALID). It holds one table, validated as any table and then read as the chart reads it
   * (`chartData`); anything else in it is CHART_INVALID, validated where the chart stands and left out, and without a
   * table it is CHART_TABLE_MISSING.
   */
  private visitChart(el: ElementNode, scope: Scope, place: Place, where: Where): Node[] {
    const id = own(el.attrs, 'id');
    const at: Where = { ...where, element: id ?? where.element };
    if (!this.layoutPlace(scope)) {
      this.add(EngineIssue.PLACEMENT_INVALID, { tag: CHART_TAG }, at);
      return this.visitNodes(el, scope, place.path);
    }
    if (id === undefined) this.add(EngineIssue.ID_MISSING, { tag: CHART_TAG }, at);
    else this.sourceId(id, CHART_TAG, at);
    const written = Object.entries(el.attrs).filter(([name]) => name !== 'id' && name !== 'seed');
    const attrs = this.richAttributes(element(CHART_TAG, Object.fromEntries(written), []), at, scope);
    const enums: readonly (readonly [string, readonly string[]])[] = [
      ['type', CHART_TYPES],
      ['orientation', CHART_ORIENTATIONS],
      ['values', CHART_VALUE_MODES],
      ['data', CHART_DATA_MODES],
      ['icon', CHART_ICONS],
      ['variant', CHART_VARIANTS],
    ];
    for (const [name, values] of enums) {
      const value = own(attrs, name);
      if (value !== undefined && !values.includes(value)) {
        this.invalid(CHART_TAG, name, value, 'enum', values, at);
        delete attrs[name];
      }
    }
    const range: { min?: number; max?: number; step?: number } = {};
    for (const name of ['min', 'max', 'step', 'per'] as const) {
      const value = own(attrs, name);
      if (value === undefined) continue;
      const number = CHART_NUMBER.test(value.trim()) ? Number(value) : Number.NaN;
      if (!Number.isFinite(number) || (name === 'per' && number <= 0)) {
        this.invalid(CHART_TAG, name, value, 'number', [], at);
        delete attrs[name];
      } else if (name !== 'per') range[name] = number;
    }
    if (!chartRangeValid(range)) this.add(EngineIssue.CHART_RANGE_INVALID, {}, at);
    const type = (own(attrs, 'type') ?? 'bar') as ChartType;
    const inner: Scope = { ...scope, ...this.below(attrs, scope), parent: CHART_TAG };
    const found: { table: ElementNode | null; source: ElementNode | null; stray: boolean } = {
      table: null,
      source: null,
      stray: false,
    };
    const rest = this.visitNodes(el, inner, place.path, (child, childPlace) => {
      if (child.tag === TABLE_TAG && found.table === null) {
        found.source = child;
        found.table = this.visitTable(child, inner, childPlace, this.where(inner, childPlace, child.tag));
      } else {
        // Validated where the chart stands, and left out: a chart draws its table only.
        found.stray = true;
        this.visitElement(child, scope, childPlace);
      }
      return [];
    });
    if (found.stray || rest.some((n) => n.type === 'text' && !isHtmlWhitespace(n.value))) {
      this.add(EngineIssue.CHART_INVALID, {}, at);
    }
    if (found.table === null || found.source === null) {
      this.add(EngineIssue.CHART_TABLE_MISSING, {}, at);
      return [];
    }
    const axis = chartRangeValid(range) ? range : {};
    this.chartData(found.source, type, own(attrs, 'data') ?? 'shown', axis, inner.lang, at);
    const chart = element(CHART_TAG, attrs, [found.table]);
    if (id !== undefined) this.seeded.set(chart, id);
    return [chart];
  }

  /**
   * A chart's table as the chart reads it, from the source: its first row of header cells heads the categories and the
   * series, each further row is a category with a value for each series. A table that is not such a grid (no row of
   * data, a span, a row of another length) is CHART_INVALID; a value cell that is not a number in the chart's language,
   * a field alone or empty is CHART_VALUE_INVALID; more series than the type takes CHART_TOO_MANY_SERIES. A pie's or a
   * pictogram's negative value is CHART_VALUE_NEGATIVE, a field in a pie CHART_GAP_IN_PIE, a field in a chart whose
   * table is not shown CHART_GAP_HIDDEN, and a value outside the written range CHART_VALUE_OUT_OF_RANGE (a warning):
   * each of these once.
   */
  private chartData(
    table: ElementNode,
    type: ChartType,
    data: string,
    range: ChartScaleOptions,
    lang: string,
    at: Where,
  ): void {
    const rows = chartRows(table);
    const [head, ...body] = rows;
    const spanned = rows.some((row) =>
      row.some((cell) => tableSpan(cell.attrs.colspan, 1) !== 1 || tableSpan(cell.attrs.rowspan, 1) !== 1),
    );
    if (
      head === undefined ||
      head.length < 2 ||
      body.length === 0 ||
      spanned ||
      head.some((cell) => cell.tag !== TABLE_HEADER_CELL_TAG) ||
      rows.some((row) => row.length !== head.length)
    ) {
      this.add(EngineIssue.CHART_INVALID, {}, at);
    }
    if (head === undefined) return;
    const series = head.length - 1;
    const max = type === 'pie' || type === 'pictogram' ? 1 : MAX_CHART_SERIES;
    if (series > max) this.add(EngineIssue.CHART_TOO_MANY_SERIES, { type, max, count: series }, at);
    let fields = 0;
    let negative: string | null = null;
    let outside: string | null = null;
    for (const row of body) {
      for (const cell of row.slice(1)) {
        const value = this.chartValue(cell, lang);
        const text = textIn(cell.children).trim();
        if (value === 'invalid') this.add(EngineIssue.CHART_VALUE_INVALID, { value: text }, at);
        else if (value === 'field') fields++;
        else if (value !== 'empty') {
          if (value < 0 && (type === 'pie' || type === 'pictogram')) negative ??= text;
          if (
            (range.min !== undefined && value < range.min) ||
            (range.max !== undefined && value > range.max)
          )
            outside ??= text;
        }
      }
    }
    if (negative !== null) this.add(EngineIssue.CHART_VALUE_NEGATIVE, { type, value: negative }, at);
    if (outside !== null) this.add(EngineIssue.CHART_VALUE_OUT_OF_RANGE, { value: outside }, at, 'warning');
    if (fields > 0 && type === 'pie') this.add(EngineIssue.CHART_GAP_IN_PIE, {}, at);
    if (fields > 0 && data !== 'shown') this.add(EngineIssue.CHART_GAP_HIDDEN, { data }, at);
  }

  /**
   * A value cell of a chart, as the source writes it: empty (no value), a field alone (an inline graded component: the
   * student's value, what they type read as a number), a number in the chart's language, in any formatting; anything
   * else (words, a picture, a formula, a block, a field with text) is invalid.
   */
  private chartValue(cell: ElementNode, lang: string): number | 'empty' | 'field' | 'invalid' {
    const elements = cell.children.filter((n): n is ElementNode => n.type === 'element');
    const loose = cell.children.map((n) => (n.type === 'text' ? n.value : '')).join('');
    const only = elements.length === 1 ? (elements[0] as ElementNode) : null;
    const definition = only === null ? undefined : this.options.definitions.get(only.tag);
    if (definition !== undefined) {
      const manifest = definition.manifest;
      return manifest.display === 'inline' && manifest.graded && isHtmlWhitespace(loose)
        ? 'field'
        : 'invalid';
    }
    const opaque = (nodes: readonly Node[]): boolean =>
      nodes.some(
        (n) =>
          n.type === 'element' &&
          (n.tag.includes('-') ||
            n.tag === 'img' ||
            n.tag === MATH_TAG ||
            BLOCK_TAGS.has(n.tag) ||
            opaque(n.children)),
      );
    if (opaque(elements)) return 'invalid';
    const text = textIn(cell.children).trim();
    if (text === '') return 'empty';
    return parseNumber(text, lang) ?? 'invalid';
  }

  /**
   * A diagram's node: its id checked as any element's (other nodes' `parent` names it), its `palette` 1 to 8, and its
   * content as a table's data cell holds it (rich text, inline components, one block component). A `level` in a
   * source goes: the view's levels come from the parents.
   */
  private visitDiagramNode(el: ElementNode, scope: Scope, place: Place, diagram: string | null): DiagramNode {
    const id = own(el.attrs, 'id');
    const parent = own(el.attrs, 'parent');
    const at: Where = { ...this.where(scope, place, DIAGRAM_NODE_TAG), element: id ?? diagram };
    if (id !== undefined) this.sourceId(id, DIAGRAM_NODE_TAG, at);
    const written = Object.entries(el.attrs).filter(
      ([name]) => name !== 'id' && name !== 'parent' && name !== 'level',
    );
    const attrs = this.richAttributes(element(DIAGRAM_NODE_TAG, Object.fromEntries(written), []), at, scope);
    this.checkPalette(attrs, DIAGRAM_NODE_TAG, at);
    const content: Scope = {
      ...scope,
      ...this.below(attrs, scope),
      parent: DIAGRAM_NODE_TAG,
      mode: 'flow',
      cell: { blocks: 0 },
    };
    const children = this.visitNodes(el, content, place.path);
    return {
      node: element(DIAGRAM_NODE_TAG, attrs, children),
      id,
      parent,
      where: at,
      // A formula still to be converted is longer in LaTeX than it will be.
      text: textIn(children, this.pendingFormulas).trim(),
    };
  }

  /**
   * The nodes of a tree, a mind map or a T-chart in reading order, each with its `level`: a tree's and a map's from the
   * first node, depth first, siblings in source order, a node without `parent` hanging on the first; a T-chart's two
   * heads (the nodes without `parent`), each followed by the nodes that name it. A parent that names no other node is
   * DIAGRAM_PARENT_UNKNOWN; parents that come round again DIAGRAM_PARENT_LOOP, once a loop; a tree or a map deeper
   * than MAX_DIAGRAM_DEPTH is DIAGRAM_TOO_DEEP; a T-chart of other than two heads, or with a node hanging on a node
   * that is no head, DIAGRAM_TCHART_INVALID. With such an error the nodes keep their source order: the view is never
   * made.
   */
  private branches(
    shape: 'tree' | 'mindmap' | 'tchart',
    nodes: readonly DiagramNode[],
    at: Where,
  ): ElementNode[] {
    const plain = nodes.map((node) => node.node);
    const byId = new Map<string, number>();
    nodes.forEach((node, i) => {
      if (node.id !== undefined && !byId.has(node.id)) byId.set(node.id, i);
    });
    // Each node's parent by index: -1 for none, null for one that names no other node.
    const named = nodes.map((node, i) => {
      if (node.parent === undefined) return -1;
      const found = byId.get(node.parent);
      if (found !== undefined && found !== i) return found;
      this.add(EngineIssue.DIAGRAM_PARENT_UNKNOWN, { parent: node.parent }, node.where);
      return null;
    });
    if (named.includes(null)) return plain;
    const up = named as number[];
    const levelled = (i: number, level: number): ElementNode => {
      const node = nodes[i] as DiagramNode;
      return element(DIAGRAM_NODE_TAG, { ...node.node.attrs, level: String(level) }, node.node.children);
    };
    if (shape === 'tchart') {
      const heads = up.flatMap((p, i) => (p === -1 ? [i] : []));
      const valid = heads.length === 2 && up.every((p) => p === -1 || heads.includes(p));
      if (!valid) {
        this.add(EngineIssue.DIAGRAM_TCHART_INVALID, {}, at);
        return plain;
      }
      return heads.flatMap((head) => [
        levelled(head, 0),
        ...up.flatMap((p, i) => (p === head ? [levelled(i, 1)] : [])),
      ]);
    }
    // A tree or a map: a node without a parent hangs on the first, which has none (a parent of its own makes a loop).
    const parentOf = up.map((p, i) => (i === 0 || p !== -1 ? p : 0));
    const looped = new Set<number>();
    for (let i = 0; i < nodes.length; i++) {
      if (looped.has(i)) continue;
      const path: number[] = [];
      let step = i;
      while (step !== -1 && !path.includes(step) && !looped.has(step)) {
        path.push(step);
        step = parentOf[step] as number;
      }
      if (step === -1 || looped.has(step)) continue;
      // The walk met itself: the nodes from there on form a loop, reported once at its first node in source order.
      const loop = path.slice(path.indexOf(step));
      for (const member of loop) looped.add(member);
      this.add(EngineIssue.DIAGRAM_PARENT_LOOP, {}, (nodes[Math.min(...loop)] as DiagramNode).where);
    }
    if (looped.size > 0) return plain;
    const children = nodes.map((): number[] => []);
    parentOf.forEach((p, i) => {
      if (i > 0) children[p]?.push(i);
    });
    const out: ElementNode[] = [];
    let deepest = 0;
    const walk = (i: number, level: number): void => {
      deepest = Math.max(deepest, level);
      out.push(levelled(i, level));
      for (const child of children[i] ?? []) walk(child, level + 1);
    };
    if (nodes.length > 0) walk(0, 0);
    if (deepest > MAX_DIAGRAM_DEPTH)
      this.add(EngineIssue.DIAGRAM_TOO_DEEP, { shape, max: MAX_DIAGRAM_DEPTH }, at);
    return out;
  }

  /**
   * The attributes a rich-text element keeps: `lang`, `dir` and its `style` after the rules, plus its own
   * (TAG_ATTRIBUTES). One a margin note is about may have an `id`, checked here. A picture also needs a `src` the URL
   * policy accepts (else an error: a picture without one cannot be shown) and an `alt`.
   */
  private richAttributes(el: ElementNode, where: Where, around: Colours): Record<string, string> {
    const attrs: Record<string, string> = {};
    const extra = Object.hasOwn(TAG_ATTRIBUTES, el.tag) ? (TAG_ATTRIBUTES[el.tag] ?? []) : [];
    const picture = el.tag === 'img';
    for (const [name, value] of Object.entries(el.attrs)) {
      if (name === 'style' || name === CLASS_ATTRIBUTE) continue;
      if (CONTENT_ATTRIBUTES.has(name)) {
        if (this.globalAttribute(name, value, el.tag, where)) attrs[name] = value;
      } else if (name === 'id' && this.pointedAt.has(value)) {
        // What a margin note is about: which element that is, `visitNodes` keeps.
        this.sourceId(value, el.tag, where);
      } else if (!extra.includes(name)) {
        this.add(EngineIssue.ATTRIBUTE_REMOVED, { tag: el.tag, attribute: name }, where, 'warning');
      } else if (name === URL_ATTRIBUTES[el.tag]) {
        // A blank picture address is a missing one (reported below).
        if (picture && value.trim() === '') continue;
        if (this.allowsUrl(value, el.tag, name, where, picture)) attrs[name] = value;
      } else if (name === 'start' && parseIntegerValue(value) === null) {
        this.invalid(el.tag, name, value, 'integer', [], where);
      } else if ((name === 'width' || name === 'height') && !((parseIntegerValue(value) ?? 0) > 0)) {
        this.invalid(el.tag, name, value, 'integer', [], where);
      } else if (
        (name === 'colspan' || name === 'rowspan') &&
        tableSpan(value, name === 'colspan' ? MAX_TABLE_COLUMNS : MAX_TABLE_ROWS) === 0
      ) {
        this.invalid(el.tag, name, value, 'integer', [], where);
      } else if (name === 'scope' && !(TABLE_SCOPES as readonly string[]).includes(value)) {
        this.invalid(el.tag, name, value, 'enum', TABLE_SCOPES, where);
      } else {
        attrs[name] = value;
      }
    }
    this.inline(attrs, el.attrs, el.tag, where, around);
    if (picture) {
      if ((own(el.attrs, 'src') ?? '').trim() === '') {
        this.add(EngineIssue.ATTRIBUTE_REQUIRED, { tag: el.tag, attribute: 'src' }, where);
      }
      if (own(el.attrs, 'alt') === undefined) this.add(EngineIssue.IMG_ALT_MISSING, {}, where);
    }
    return attrs;
  }

  /**
   * A figure: directly in a page, a column, a frame or the document (a block), or in a rich block, with exactly one picture
   * and at most one caption. A caption holds rich inline text, which may hold inline components like any text.
   */
  private visitFigure(el: ElementNode, scope: Scope, place: Place, where: Where): ElementNode {
    if (!this.blockPlace(scope)) this.add(EngineIssue.PLACEMENT_INVALID, { tag: el.tag }, where);
    const attrs = this.richAttributes(el, where, scope);
    const inner: Scope = { ...scope, ...this.below(attrs, scope), parent: FIGURE_TAG };
    let pictures = 0;
    let captions = 0;
    let other = false;
    const children = this.visitNodes(el, inner, place.path, (child, childPlace) => {
      if (PICTURE_TAGS.has(child.tag)) pictures++;
      else if (child.tag === CAPTION_TAG) {
        captions++;
        const caption = this.richAttributes(child, this.where(inner, childPlace, child.tag), inner);
        const text: Scope = { ...inner, ...this.below(caption, inner), parent: CAPTION_TAG, mode: 'inline' };
        return [element(CAPTION_TAG, caption, this.visitNodes(child, text, childPlace.path))];
      } else other = true;
      return null;
    });
    if (children.some((n) => n.type === 'text' && !isHtmlWhitespace(n.value))) other = true;
    if (pictures !== 1 || captions > 1 || other) this.add(EngineIssue.FIGURE_INVALID, {}, where);
    return element(FIGURE_TAG, attrs, children);
  }

  /**
   * Where a diagram, a chart or a speech bubble may stand: where a frame may (a page, the document without pages, a
   * column, a task, a sub-task), in a frame, in a step or in a margin note, outside components and help.
   */
  private layoutPlace(scope: Scope): boolean {
    return (
      scope.host === null &&
      scope.help === null &&
      scope.mode === 'flow' &&
      (scope.parent === PAGE_TAG ||
        scope.parent === COLUMN_TAG ||
        scope.parent === BOX_TAG ||
        scope.parent === TASK_TAG ||
        scope.parent === SUBTASK_TAG ||
        scope.parent === STEP_TAG ||
        scope.parent === NOTE_TAG ||
        (scope.parent === DOC_TAG && !this.explicitPages))
    );
  }

  /**
   * Where a figure or a table may stand: directly in a page, the document, a column, a frame, a task, a step or the
   * materials of steps, a margin note, a rich block or help.
   */
  private blockPlace(scope: Scope): boolean {
    return (
      scope.parent === PAGE_TAG ||
      scope.parent === DOC_TAG ||
      scope.parent === COLUMN_TAG ||
      scope.parent === BOX_TAG ||
      scope.parent === TASK_TAG ||
      scope.parent === SUBTASK_TAG ||
      scope.parent === STEP_TAG ||
      scope.parent === MATERIALS_TAG ||
      scope.parent === NOTE_TAG ||
      scope.parent === CHART_TAG ||
      scope.parent === scope.host?.manifest.tag ||
      HELP_TAGS.has(scope.parent)
    );
  }

  /**
   * A table, where a figure may stand. Its caption (first, once) holds rich inline text; then a head (once, before the
   * bodies) and bodies of rows, or rows directly in it (one body until the next part); a row holds header and data
   * cells, whose content is rich inline text with inline components in it. A part out of its place, text between
   * rows or cells, rows that cover different columns, a span past the rows of its part or no rows at all are
   * TABLE_INVALID, reported at the part; more than MAX_TABLE_COLUMNS columns or MAX_TABLE_ROWS rows TABLE_TOO_LARGE.
   */
  private visitTable(el: ElementNode, scope: Scope, place: Place, where: Where): ElementNode {
    if (!this.blockPlace(scope)) this.add(EngineIssue.PLACEMENT_INVALID, { tag: el.tag }, where);
    const attrs = this.richAttributes(el, where, scope);
    const inner: Scope = { ...scope, ...this.below(attrs, scope), parent: TABLE_TAG };
    const grid = new TableGrid();
    // What came last: the order is caption, head, bodies (and rows of their own).
    const seen: { last: 'start' | 'caption' | 'head' | 'body' | 'rows' } = { last: 'start' };
    const children = this.visitNodes(el, inner, place.path, (child, childPlace) => {
      const at = this.where(inner, childPlace, child.tag);
      if (child.tag === TABLE_CAPTION_TAG && seen.last === 'start') {
        seen.last = 'caption';
        const caption = this.richAttributes(child, at, inner);
        const text: Scope = {
          ...inner,
          ...this.below(caption, inner),
          parent: TABLE_CAPTION_TAG,
          mode: 'inline',
        };
        return [element(TABLE_CAPTION_TAG, caption, this.visitNodes(child, text, childPlace.path))];
      }
      if (child.tag === TABLE_HEAD_TAG && (seen.last === 'start' || seen.last === 'caption')) {
        seen.last = 'head';
        return [this.visitTableSection(child, inner, childPlace, at, grid)];
      }
      if (child.tag === TABLE_BODY_TAG) {
        if (seen.last === 'rows') this.endTableSection(grid, where);
        seen.last = 'body';
        return [this.visitTableSection(child, inner, childPlace, at, grid)];
      }
      if (child.tag === TABLE_ROW_TAG) {
        if (seen.last !== 'rows') grid.start();
        seen.last = 'rows';
        return [this.visitTableRow(child, inner, childPlace, at, grid)];
      }
      this.add(EngineIssue.TABLE_INVALID, {}, at);
      return [];
    });
    if (seen.last === 'rows') this.endTableSection(grid, where);
    if (children.some((n) => n.type === 'text' && !isHtmlWhitespace(n.value)) || grid.rows === 0) {
      this.add(EngineIssue.TABLE_INVALID, {}, where);
    }
    if (grid.columns > MAX_TABLE_COLUMNS || grid.rows > MAX_TABLE_ROWS) {
      const params = {
        columns: grid.columns,
        rows: grid.rows,
        maxColumns: MAX_TABLE_COLUMNS,
        maxRows: MAX_TABLE_ROWS,
      };
      this.add(EngineIssue.TABLE_TOO_LARGE, params, where);
    }
    return element(TABLE_TAG, attrs, children);
  }

  /** A head or a body: rows only, its spans ending with it. */
  private visitTableSection(
    el: ElementNode,
    scope: Scope,
    place: Place,
    where: Where,
    grid: TableGrid,
  ): ElementNode {
    const attrs = this.richAttributes(el, where, scope);
    const inner: Scope = { ...scope, ...this.below(attrs, scope), parent: el.tag };
    grid.start();
    const children = this.visitNodes(el, inner, place.path, (child, childPlace) => {
      const at = this.where(inner, childPlace, child.tag);
      if (child.tag === TABLE_ROW_TAG) return [this.visitTableRow(child, inner, childPlace, at, grid)];
      this.add(EngineIssue.TABLE_INVALID, {}, at);
      return [];
    });
    if (children.some((n) => n.type === 'text' && !isHtmlWhitespace(n.value))) {
      this.add(EngineIssue.TABLE_INVALID, {}, where);
    }
    this.endTableSection(grid, where);
    return element(el.tag, attrs, children);
  }

  /** A span that reaches past the last row of its part. */
  private endTableSection(grid: TableGrid, where: Where): void {
    if (grid.end()) this.add(EngineIssue.TABLE_INVALID, {}, where);
  }

  /** A row: cells only, covering the columns of the rows before it. */
  private visitTableRow(
    el: ElementNode,
    scope: Scope,
    place: Place,
    where: Where,
    grid: TableGrid,
  ): ElementNode {
    const attrs = this.richAttributes(el, where, scope);
    const inner: Scope = { ...scope, ...this.below(attrs, scope), parent: TABLE_ROW_TAG };
    const spans: (readonly [columns: number, rows: number])[] = [];
    const children = this.visitNodes(el, inner, place.path, (child, childPlace) => {
      const at = this.where(inner, childPlace, child.tag);
      if (child.tag !== TABLE_HEADER_CELL_TAG && child.tag !== TABLE_CELL_TAG) {
        this.add(EngineIssue.TABLE_INVALID, {}, at);
        return [];
      }
      const cell = this.richAttributes(child, at, inner);
      spans.push([tableSpan(cell.colspan, MAX_TABLE_COLUMNS), tableSpan(cell.rowspan, MAX_TABLE_ROWS)]);
      // A header cell holds inline content; a data cell rich blocks too, and one block component.
      const content: Scope =
        child.tag === TABLE_CELL_TAG
          ? { ...inner, ...this.below(cell, inner), parent: child.tag, mode: 'flow', cell: { blocks: 0 } }
          : { ...inner, ...this.below(cell, inner), parent: child.tag, mode: 'inline' };
      return [element(child.tag, cell, this.visitNodes(child, content, childPlace.path))];
    });
    if (children.some((n) => n.type === 'text' && !isHtmlWhitespace(n.value)) || !grid.row(spans)) {
      this.add(EngineIssue.TABLE_INVALID, {}, where);
    }
    return element(TABLE_ROW_TAG, attrs, children);
  }

  /**
   * A table in a prompt, an option or a card, where blocks are unwrapped: its parts go, the text of its caption and
   * cells stays, a space between them.
   */
  private unwrapTable(el: ElementNode, scope: Scope, place: Place, where: Where): Node[] {
    this.add(EngineIssue.ELEMENT_REMOVED, { tag: el.tag }, where, 'warning');
    const unwrap: Visitor = (child, childPlace) =>
      TABLE_TAGS.has(child.tag)
        ? [{ type: 'text', value: ' ' }, ...this.visitNodes(child, scope, childPlace.path, unwrap)]
        : null;
    return this.visitNodes(el, scope, place.path, unwrap);
  }

  private visitPage(el: ElementNode, index: number, place: Place, base: Scope): ElementNode {
    const id = own(el.attrs, 'id');
    const where: Where = {
      order: place.order,
      page: id ?? null,
      element: null,
      tag: PAGE_TAG,
      path: place.path,
    };
    const attrs = this.pageAttributes(el, PAGE_ATTRIBUTES, where, base);
    const scope: Scope = {
      ...base,
      ...this.below(attrs, base),
      parent: PAGE_TAG,
      page: id ?? null,
      pageIndex: index,
      pageName: namePage(index + 1, own(el.attrs, 'label')),
    };
    if (this.taskNumbering === 'page') this.taskNumber = 0;
    const children = this.visitNodes(el, scope, place.path);
    if (isBlank(children)) this.add(EngineIssue.PAGE_EMPTY, scope.pageName, where, 'warning');
    return element(PAGE_TAG, attrs, children);
  }

  /** The attributes of a page or a reference sheet, those in `allowed`, with its style; its id is required. */
  private pageAttributes(
    el: ElementNode,
    allowed: readonly string[],
    where: Where,
    around: Colours,
  ): Record<string, string> {
    const tag = el.tag;
    const attrs: Record<string, string> = {};
    for (const [name, value] of Object.entries(el.attrs)) {
      if (name === 'style' || name === CLASS_ATTRIBUTE) continue;
      if (!allowed.includes(name)) {
        this.add(EngineIssue.ATTRIBUTE_REMOVED, { tag, attribute: name }, where, 'warning');
      } else if (CONTENT_ATTRIBUTES.has(name)) {
        if (this.globalAttribute(name, value, tag, where)) attrs[name] = value;
      } else if (name === PAPER_ATTRIBUTE) {
        // Not written, the page has its document's paper; a value it cannot have is as if not written.
        if ((PAPERS as readonly string[]).includes(value)) attrs[name] = value;
        else this.invalid(tag, name, value, 'enum', PAPERS, where);
      } else {
        // A boolean: present or not, whatever its value.
        attrs[name] = name === PAGE_CHECK_ATTRIBUTE ? '' : value;
        if (name === 'id') this.sourceId(value, tag, where);
      }
    }
    this.inline(attrs, el.attrs, tag, where, around);
    if (own(el.attrs, 'id') === undefined) this.add(EngineIssue.ID_MISSING, { tag }, where);
    return attrs;
  }

  /**
   * A reference sheet: its attributes are a page's, its label required, and what may stand on a page may stand in it,
   * except anything to answer (`refuse`).
   */
  private visitReference(el: ElementNode, index: number, place: Place, base: Scope): ReferenceRecord {
    const id = own(el.attrs, 'id');
    const label = own(el.attrs, 'label');
    const where: Where = {
      order: place.order,
      page: id ?? null,
      element: null,
      tag: REFERENCE_TAG,
      path: place.path,
    };
    const attrs = this.pageAttributes(el, REFERENCE_ATTRIBUTES, where, base);
    const name = nameTitle(label);
    if (name.title === '') {
      this.add(EngineIssue.ATTRIBUTE_REQUIRED, { tag: REFERENCE_TAG, attribute: 'label' }, where);
    }
    const scope: Scope = {
      ...base,
      ...this.below(attrs, base),
      // Its content is placed as a page's.
      parent: PAGE_TAG,
      page: id ?? null,
      pageIndex: index,
      reference: name,
    };
    const children = this.visitNodes(el, scope, place.path);
    if (isBlank(children)) this.add(EngineIssue.REFERENCE_EMPTY, name, where, 'warning');
    return { sourceId: id ?? '', label: label ?? '', node: element(REFERENCE_TAG, attrs, children) };
  }

  private visitComponent(
    raw: ElementNode,
    definition: ComponentDefinition,
    scope: Scope,
    place: Place,
  ): ElementNode {
    const manifest = definition.manifest;
    const tag = manifest.tag;
    const errorsBefore = this.errors;
    const id = own(raw.attrs, 'id');
    const where: Where = { order: place.order, page: scope.page, element: id ?? null, tag, path: place.path };
    if (scope.reference === null) this.componentCount++;
    const graded = manifest.graded && !isUngradedElement(manifest, raw.attrs);
    if (graded && definition.example?.(raw) !== true) this.gradedPages.add(scope.pageIndex);
    if (scope.reference !== null && !fitsReference(manifest)) this.refuse(tag, scope.reference, where);
    else if (!placementAllowed(manifest.display, scope)) {
      this.add(EngineIssue.PLACEMENT_INVALID, { tag }, where);
    } else if (
      manifest.display === 'block' &&
      (scope.parent === TABLE_CELL_TAG || scope.parent === DIAGRAM_NODE_TAG) &&
      scope.cell !== undefined
    ) {
      // A second block component in one cell or node.
      scope.cell.blocks++;
      if (scope.cell.blocks > 1) this.add(EngineIssue.PLACEMENT_INVALID, { tag }, where);
    }

    const el = this.upgrade(raw, definition, where);
    const specs = allAttributes(manifest);
    const attrs: Record<string, string> = {};
    for (const [name, value] of Object.entries(el.attrs)) {
      if (name === 'style' || name === CLASS_ATTRIBUTE) continue;
      if (CONTENT_ATTRIBUTES.has(name)) {
        if (this.globalAttribute(name, value, tag, where)) attrs[name] = value;
        continue;
      }
      const spec = specs.find((s) => s.name === name);
      if (spec === undefined || spec.visibility === 'derived') {
        this.add(EngineIssue.ATTRIBUTE_REMOVED, { tag, attribute: name }, where, 'warning');
        continue;
      }
      if (spec.type === 'url') {
        if (this.allowsUrl(value, tag, name, where)) attrs[name] = value;
        continue;
      }
      attrs[name] = value;
      if (name === 'id') {
        this.sourceId(value, tag, where);
      } else if (name === 'scoring' && manifest.scoring !== null) {
        const modes = manifest.scoring.modes;
        if (!Object.hasOwn(modes, value)) {
          const list = Object.keys(modes).join(', ');
          this.add(EngineIssue.SCORING_MODE_INVALID, { tag, mode: value, modes: list }, where);
        }
      } else if (name === 'points' && manifest.scoring !== null) {
        const points = parseDecimalValue(value);
        if (points === null || outOfRange(points, spec))
          this.add(EngineIssue.POINTS_INVALID, { value }, where);
      } else if (name === STYLE_TEMPLATE_ATTRIBUTE) {
        this.styleTemplate(value, tag, 'component', where);
      } else {
        this.checkValue(spec, value, tag, where);
      }
    }
    this.inline(attrs, el.attrs, tag, where, scope);
    this.checkRequired(specs, attrs, tag, where);

    const language = languageOf(attrs, scope);
    const childPlaces = new Map<ElementNode, Where>();
    // A Set, so a source with thousands of children cannot make the duplicate check quadratic.
    const localIds = new Set<string>();
    const host: Host = {
      manifest,
      id: id ?? null,
      graded,
      children: [],
      places: childPlaces,
      localIds,
      help: noHelp(),
      open: takesRubric(manifest) && definition.example?.(raw) !== true,
      rubrics: [],
      rubricErrors: 0,
    };
    const inner: Scope = { ...scope, ...this.below(attrs, scope), parent: tag, host };
    // A rich block's content is rich text (its inline children are collected on the way); others hold children only.
    let children: Node[];
    if (manifest.content === 'flow') {
      children = this.visitNodes(el, { ...inner, mode: 'flow' }, place.path, (child, childPlace) =>
        this.visitLeadChild(el, child, manifest, inner, childPlace),
      );
    } else {
      const own = this.visitComponentChildren(el, manifest, inner, place, where, childPlaces, localIds);
      host.children.push(...own);
      children = own;
    }
    for (const spec of manifest.children) {
      const count = host.children.filter((c) => c.tag === spec.tag).length;
      if (count < spec.min || (spec.max !== null && count > spec.max)) {
        const params = { tag, child: spec.tag, min: spec.min, max: spec.max ?? -1, count };
        this.add(EngineIssue.CHILD_COUNT, params, where);
      }
    }
    const [rubric = null] = host.rubrics;
    if (host.rubrics.length > 1) {
      const params = { tag, child: RUBRIC_TAG, min: 0, max: 1, count: host.rubrics.length };
      this.add(EngineIssue.CHILD_COUNT, params, where);
    }

    const node = element(tag, attrs, children);
    if (this.errors === errorsBefore + host.rubricErrors) {
      const page = scope.pageIndex;
      this.checks.push(() => {
        const before = this.errors;
        this.runDefinition(definition, node, language.lang, where, childPlaces, page);
        if (this.errors === before) this.checkModelAnswer(definition, node, language, rubric);
      });
    }
    if (id !== undefined) {
      const record: ComponentRecord = {
        definition,
        element: node,
        sourceId: id,
        page: scope.pageIndex,
        ...language,
        localIds: [...localIds],
        help: helpRecord(host.help),
        rubric,
      };
      this.components.set(node, record);
      if (!this.bySource.has(id)) this.bySource.set(id, record);
    }
    return node;
  }

  /** Applies `v` handling: newer than the manifest is an error, older runs the definition's migrations. */
  private upgrade(raw: ElementNode, definition: ComponentDefinition, where: Where): ElementNode {
    const manifest = definition.manifest;
    const written = own(raw.attrs, 'v');
    const version = written === undefined ? null : parseIntegerValue(written);
    // Invalid values are reported by the attribute checks.
    if (version === null || version < 1 || version === manifest.version) return raw;
    if (version > manifest.version) {
      this.add(EngineIssue.VERSION_UNSUPPORTED, { tag: manifest.tag, version }, where);
      return raw;
    }
    let el = raw;
    for (let from = version; from < manifest.version; from++) {
      const step = definition.migrations?.[from];
      if (step === undefined) {
        this.add(EngineIssue.VERSION_UNSUPPORTED, { tag: manifest.tag, version }, where);
        return raw;
      }
      el = step(el);
    }
    return { ...el, attrs: { ...el.attrs, v: String(manifest.version) } };
  }

  /**
   * A rich block's own children that lead it (`place: 'lead'`, a prompt): visited as declared children when they come
   * before any content (white space aside), in the manifest's order; one after content, or after one the manifest
   * lists later, is misplaced. Other children fall back (null).
   */
  private visitLeadChild(
    block: ElementNode,
    child: ElementNode,
    manifest: ComponentManifest,
    scope: Scope,
    place: Place,
  ): Node[] | null {
    const spec = manifest.children.find((c) => c.tag === child.tag);
    const host = scope.host;
    if (spec?.place !== 'lead' || host === null) return null;
    const where = this.where(scope, place, child.tag);
    const leading = manifest.children.filter((c) => c.place === 'lead').map((c) => c.tag);
    const rank = leading.indexOf(child.tag);
    const leads = block.children.slice(0, block.children.indexOf(child)).every((n) => {
      if (n.type === 'text') return isHtmlWhitespace(n.value);
      const before = leading.indexOf(n.tag);
      return before >= 0 && before <= rank;
    });
    if (!leads) {
      this.add(EngineIssue.PLACEMENT_INVALID, { tag: child.tag }, where);
      return [];
    }
    const node = this.visitDeclaredChild(child, spec, scope, place, where, host.localIds);
    host.places.set(node, where);
    host.children.push(node);
    return [node];
  }

  private visitComponentChildren(
    el: ElementNode,
    manifest: ComponentManifest,
    scope: Scope,
    place: Place,
    host: Where,
    childPlaces: Map<ElementNode, Where>,
    localIds: Set<string>,
  ): ElementNode[] {
    const tag = manifest.tag;
    const out: ElementNode[] = [];
    const counts = new Map<string, number>();
    for (const child of el.children) {
      const order = this.order++;
      if (child.type === 'text') {
        if (!isHtmlWhitespace(child.value)) {
          this.add(EngineIssue.CHILD_UNEXPECTED, { tag, child: 'text' }, { ...host, order });
        }
        continue;
      }
      const index = (counts.get(child.tag) ?? 0) + 1;
      counts.set(child.tag, index);
      const childPlace: Place = { path: `${place.path} > ${segment(child, index)}`, order, index };
      const where = this.where(scope, childPlace, child.tag);
      const spec = manifest.children.find((c) => c.tag === child.tag);
      if (spec !== undefined) {
        const node = this.visitDeclaredChild(child, spec, scope, childPlace, where, localIds);
        childPlaces.set(node, where);
        out.push(node);
      } else if (HELP_TAGS.has(child.tag) && scope.host !== null) {
        this.visitHelp(child, scope, childPlace, where, scope.host.help, scope.host);
      } else if (child.tag === RUBRIC_TAG && scope.host !== null) {
        this.visitRubric(child, scope, childPlace, where, scope.host);
      } else if (REMOVED_WITH_CONTENT.has(child.tag)) {
        this.add(EngineIssue.ELEMENT_REMOVED, { tag: child.tag }, where, 'warning');
      } else if (this.options.definitions.has(child.tag)) {
        this.add(EngineIssue.COMPONENT_NESTED, { tag: child.tag, parent: tag }, where);
      } else if (child.tag === COLUMNS_TAG || child.tag === COLUMN_TAG) {
        this.add(EngineIssue.COLUMNS_INVALID, { tag: child.tag }, where);
      } else if (
        child.tag === STYLE_TAG ||
        child.tag === BOX_TAG ||
        child.tag === TASK_TAG ||
        child.tag === STEPS_TAG ||
        child.tag === BUBBLE_TAG ||
        child.tag === NOTE_TAG
      ) {
        this.add(EngineIssue.PLACEMENT_INVALID, { tag: child.tag }, where);
      } else if (
        child.tag.includes('-') &&
        child.tag !== DOC_TAG &&
        child.tag !== PAGE_TAG &&
        child.tag !== REFERENCE_TAG
      ) {
        // A child another type declares is known, just not accepted here.
        if (this.owners.has(child.tag))
          this.add(EngineIssue.CHILD_UNEXPECTED, { tag, child: child.tag }, where);
        else this.add(EngineIssue.ELEMENT_UNKNOWN, { tag: child.tag }, where);
      } else {
        this.add(EngineIssue.CHILD_UNEXPECTED, { tag, child: child.tag }, where);
      }
    }
    return out;
  }

  private visitDeclaredChild(
    child: ElementNode,
    spec: ChildSpec,
    scope: Scope,
    place: Place,
    where: Where,
    localIds: Set<string>,
  ): ElementNode {
    const attrs: Record<string, string> = {};
    for (const [name, value] of Object.entries(child.attrs)) {
      if (name === 'style' || name === CLASS_ATTRIBUTE) continue;
      if (CONTENT_ATTRIBUTES.has(name)) {
        if (this.globalAttribute(name, value, child.tag, where)) attrs[name] = value;
        continue;
      }
      const attr = spec.attributes.find((a) => a.name === name);
      if (attr === undefined || attr.visibility === 'derived') {
        this.add(EngineIssue.ATTRIBUTE_REMOVED, { tag: child.tag, attribute: name }, where, 'warning');
        continue;
      }
      if (attr.type === 'url') {
        if (this.allowsUrl(value, child.tag, name, where)) attrs[name] = value;
        continue;
      }
      attrs[name] = value;
      if (attr.type === 'id') this.localId(value, child.tag, localIds, where);
      else this.checkValue(attr, value, child.tag, where);
    }
    this.inline(attrs, child.attrs, child.tag, where, scope);
    this.checkRequired(spec.attributes, attrs, child.tag, where);
    const inner: Scope = { ...scope, ...this.below(attrs, scope), parent: child.tag, mode: spec.content };
    return element(child.tag, attrs, this.visitNodes(child, inner, place.path));
  }

  /** Directly on a page, or in a document without pages: where a page's own help and advice by score stand. */
  private onPage(scope: Scope): boolean {
    return (
      scope.host === null &&
      scope.help === null &&
      (scope.parent === PAGE_TAG || (scope.parent === DOC_TAG && !this.explicitPages))
    );
  }

  private pageHelpParts(index: number): HelpParts {
    const known = this.pageHelp.get(index);
    if (known !== undefined) return known;
    const parts = noHelp();
    this.pageHelp.set(index, parts);
    return parts;
  }

  /** A page's help once the page is read: with no graded component on the page, nothing could ever show it. */
  private pageHelpOf(index: number): HelpRecord | null {
    const parts = this.pageHelp.get(index);
    if (parts === undefined) return null;
    if (this.gradedPages.has(index)) return helpRecord(parts);
    for (const { tag, at } of parts.where) this.add(EngineIssue.HELP_UNGRADED, { tag }, at, 'warning');
    return null;
  }

  /**
   * One part of the help of `host` (a component) or of a page, into `parts`, never into the tree (compile puts it into
   * the key): a hint's `cost` and `importance` (`normal` where it is unknown), a feedback text's `when`, no other
   * attribute, and content as a page holds it (inline for an inline component), without components.
   */
  private visitHelp(
    el: ElementNode,
    scope: Scope,
    place: Place,
    where: Where,
    parts: HelpParts,
    host: Host | null,
  ): void {
    const tag = el.tag;
    let cost = 0;
    let importance: HintImportance = 'normal';
    let when: FeedbackVariant | null = null;
    let valid = true;
    for (const [name, value] of Object.entries(el.attrs)) {
      if (tag === HINT_TAG && name === 'cost') {
        const n = parseDecimalValue(value);
        if (n !== null && n >= 0 && n <= 1) cost = round6(n);
        else {
          this.add(EngineIssue.HINT_COST_INVALID, { value }, where);
          valid = false;
        }
      } else if (tag === HINT_TAG && name === 'importance') {
        const level = HINT_IMPORTANCES.find((l) => l === value);
        if (level !== undefined) importance = level;
        else this.invalid(tag, name, value, 'enum', HINT_IMPORTANCES, where, 'warning');
      } else if (tag === FEEDBACK_TAG && name === 'when') {
        const variant = FEEDBACK_VARIANTS.find((v) => v === value);
        if (variant !== undefined) when = variant;
        else {
          this.add(EngineIssue.FEEDBACK_WHEN_INVALID, { value }, where);
          valid = false;
        }
      } else {
        this.add(EngineIssue.ATTRIBUTE_REMOVED, { tag, attribute: name }, where, 'warning');
      }
    }
    if (tag === FEEDBACK_TAG && own(el.attrs, 'when') === undefined) {
      this.add(EngineIssue.ATTRIBUTE_REQUIRED, { tag, attribute: 'when' }, where);
      valid = false;
    }
    const mode = host?.manifest.display === 'inline' ? 'inline' : 'flow';
    const content = this.visitKeySide(el, scope, place, mode, host);
    if (host !== null && !host.graded) {
      this.add(EngineIssue.HELP_UNGRADED, { tag }, where, 'warning');
      return;
    }
    if (isBlank(content)) {
      this.add(EngineIssue.HELP_EMPTY, { tag }, where, 'warning');
      return;
    }
    if (!valid) return;
    if (tag === EXPLANATION_TAG) {
      if (parts.explanation !== null) {
        this.add(EngineIssue.EXPLANATION_DUPLICATE, {}, where);
        return;
      }
      parts.explanation = content;
    } else if (tag === FEEDBACK_TAG && when !== null) {
      if (Object.hasOwn(parts.feedback, when)) {
        this.add(EngineIssue.FEEDBACK_DUPLICATE, { when }, where);
        return;
      }
      parts.feedback[when] = content;
    } else parts.hints.push({ content, cost, importance });
    parts.where.push({ tag, at: where });
  }

  /**
   * Advice by score, where a page's help stands and never into the tree (compile puts it into the key): bands of whole
   * percentages, each with a text as help has one. What is wrong with their ranges is told once every one is read, an
   * empty band's included: that its text is missing is said of it already.
   */
  private visitScoreBands(el: ElementNode, scope: Scope, place: Place, where: Where): void {
    const tag = el.tag;
    if (scope.reference !== null) {
      this.refuse(tag, scope.reference, where);
      return;
    }
    if (!this.onPage(scope)) {
      this.add(EngineIssue.PLACEMENT_INVALID, { tag }, where);
      return;
    }
    this.onlyAttributes(el, ['score'], where);
    const written = own(el.attrs, 'score') ?? SCORE_BANDS_SCOPES[0];
    const score = SCORE_BANDS_SCOPES.find((name) => name === written);
    if (score === undefined) this.invalid(tag, 'score', written, 'enum', SCORE_BANDS_SCOPES, where);
    const errorsBefore = this.errors;
    const ranges: ScoreBand[] = [];
    const bands: ScoreBandRecord[] = [];
    const children = this.visitNodes(el, scope, place.path, (child, childPlace) => {
      const at = this.where(scope, childPlace, child.tag);
      if (child.tag !== SCORE_BAND_TAG) {
        this.add(EngineIssue.CHILD_UNEXPECTED, { tag, child: child.tag }, at);
        return [];
      }
      this.onlyAttributes(child, ['min', 'max'], at);
      const range = { min: own(child.attrs, 'min') ?? '0', max: own(child.attrs, 'max') ?? '100' };
      const [min, max] = [parseIntegerValue(range.min), parseIntegerValue(range.max)];
      const content = this.visitKeySide(child, scope, childPlace, 'flow', null);
      if (min === null || max === null || min < 0 || max > 100 || min > max)
        this.add(EngineIssue.SCORE_BAND_RANGE_INVALID, range, at);
      else ranges.push({ min, max });
      if (isBlank(content)) this.add(EngineIssue.HELP_EMPTY, { tag: child.tag }, at, 'warning');
      else if (min !== null && max !== null) bands.push({ min, max, content });
      return [];
    });
    if (children.some((n) => n.type === 'text' && !isHtmlWhitespace(n.value)))
      this.add(EngineIssue.CHILD_UNEXPECTED, { tag, child: 'text' }, where);
    if (this.errors === errorsBefore && ranges.length > 0) {
      const { overlaps, gaps } = scoreBandFaults(ranges);
      const told = (range: ScoreBand): IssueParams => ({
        ...range,
        one: range.min === range.max ? 'yes' : 'no',
      });
      for (const range of overlaps) this.add(EngineIssue.SCORE_BANDS_OVERLAP, told(range), where);
      for (const range of gaps) this.add(EngineIssue.SCORE_BANDS_GAP, told(range), where, 'warning');
    }
    if (ranges.length === 0 && this.errors === errorsBefore)
      this.add(EngineIssue.HELP_EMPTY, { tag }, where, 'warning');
    if (score === undefined) return;
    // A document without pages is its own page: whose score it is makes no difference there.
    const of = score === 'page' && this.explicitPages ? scope.pageIndex : DOC_TAG;
    if (this.scoreBands.has(of))
      this.add(EngineIssue.SCORE_BANDS_DUPLICATE, { score: of === DOC_TAG ? 'document' : 'page' }, where);
    else this.scoreBands.set(of, { bands, at: where });
  }

  /** The advice by the score of a page or the document, once that is read: with no points there, none could show. */
  private scoreBandsOf(of: number | typeof DOC_TAG): readonly ScoreBandRecord[] {
    const parts = this.scoreBands.get(of);
    if (parts === undefined) return [];
    if (of === DOC_TAG ? this.gradedPages.size > 0 : this.gradedPages.has(of)) return parts.bands;
    const params = { score: of === DOC_TAG ? 'document' : 'page' };
    this.add(EngineIssue.SCORE_BANDS_UNGRADED, params, parts.at, 'warning');
    return [];
  }

  /** Content that goes into the key, of `host` or of a page: without components, and without styles (`inline`). */
  private visitKeySide(
    el: ElementNode,
    scope: Scope,
    place: Place,
    mode: Scope['mode'],
    host: Host | null,
  ): Node[] {
    const help = { tag: el.tag, element: host?.id ?? null };
    const inner: Scope = { ...scope, parent: el.tag, inLink: false, inMark: false, mode, host: null, help };
    this.inHelp = true;
    try {
      return this.visitNodes(el, inner, place.path);
    } finally {
      this.inHelp = false;
    }
  }

  /**
   * The rubric of an open answer (`host`), never into the tree (compile puts it into the key): criteria, whose ids are
   * the question's own local ids and whose points add up to the rubric's, at most one model answer (`checkModelAnswer`)
   * and one grader's note. In a question that takes none it is left out unread, with a warning.
   */
  private visitRubric(el: ElementNode, scope: Scope, place: Place, where: Where, host: Host): void {
    const tag = el.tag;
    const id = host.id ?? '';
    if (!host.open) {
      this.add(EngineIssue.RUBRIC_NOT_OPEN, { tag: host.manifest.tag }, where, 'warning');
      return;
    }
    const errorsBefore = this.errors;
    this.onlyAttributes(el, ['points'], where);
    const points = this.pointsOf(el, where);
    const criteria: RubricRecord['criteria'][number][] = [];
    let model: RubricParts['model'] = null;
    let note: string | null = null;
    const counts = new Map<string, number>();
    for (const child of el.children) {
      const order = this.order++;
      if (child.type === 'text') {
        if (!isHtmlWhitespace(child.value))
          this.add(EngineIssue.CHILD_UNEXPECTED, { tag, child: 'text' }, { ...where, order });
        continue;
      }
      const index = (counts.get(child.tag) ?? 0) + 1;
      counts.set(child.tag, index);
      const childPlace: Place = { path: `${place.path} > ${segment(child, index)}`, order, index };
      const at = this.where(scope, childPlace, child.tag);
      if (child.tag === CRITERION_TAG) {
        this.onlyAttributes(child, ['id', 'points'], at);
        const criterion = own(child.attrs, 'id');
        if (criterion === undefined) this.add(EngineIssue.ID_MISSING, { tag: child.tag }, at);
        else this.localId(criterion, child.tag, host.localIds, at);
        const content = this.visitKeySide(child, scope, childPlace, 'inline', host);
        if (label({ ...child, children: content }) === '') this.add(EngineIssue.CRITERION_EMPTY, { id }, at);
        criteria.push({ id: criterion ?? '', content, points: this.pointsOf(child, at) ?? 1 });
      } else if (child.tag === MODEL_ANSWER_TAG || child.tag === GRADER_NOTE_TAG) {
        this.onlyAttributes(child, [], at);
        const answer = child.tag === MODEL_ANSWER_TAG;
        // An answer is text as the student's own box keeps it: HTML in it was meant some other way.
        const html = answer && child.children.some((n) => n.type === 'element');
        const nodes = answer ? child.children : this.visitKeySide(child, scope, childPlace, 'text', host);
        const text = unindented(textIn(nodes));
        if (index > 1) {
          const params = { tag, child: child.tag, min: 0, max: 1, count: index };
          this.add(EngineIssue.CHILD_COUNT, params, where);
        } else if (text === '' && !html) this.add(EngineIssue.HELP_EMPTY, { tag: child.tag }, at, 'warning');
        else if (answer) model = { text: html ? null : text, at };
        else note = text;
      } else this.add(EngineIssue.CHILD_UNEXPECTED, { tag, child: child.tag }, at);
    }
    const sum = round6(criteria.reduce((all, criterion) => all + criterion.points, 0));
    if (criteria.length === 0 && model === null && note === null)
      this.add(EngineIssue.HELP_EMPTY, { tag }, where, 'warning');
    else {
      if (criteria.length === 0) this.add(EngineIssue.RUBRIC_NO_CRITERIA, { id }, where, 'warning');
      else if (points !== null && points !== sum && this.errors === errorsBefore)
        this.add(EngineIssue.RUBRIC_POINTS, { id, points, sum }, where);
      host.rubrics.push({
        points: criteria.length === 0 ? (points ?? 0) : sum,
        criteria,
        modelAnswer: model?.text ?? null,
        graderNote: note,
        model,
      });
    }
    host.rubricErrors += this.errors - errorsBefore;
  }

  /** ATTRIBUTE_REMOVED for every attribute but these. */
  private onlyAttributes(el: ElementNode, names: readonly string[], where: Where): void {
    for (const attribute of Object.keys(el.attrs)) {
      if (!names.includes(attribute))
        this.add(EngineIssue.ATTRIBUTE_REMOVED, { tag: el.tag, attribute }, where, 'warning');
    }
  }

  /** The `points` of a rubric or a criterion; null without them, or when they are none (POINTS_INVALID). */
  private pointsOf(el: ElementNode, where: Where): number | null {
    const value = own(el.attrs, 'points');
    const points = value === undefined ? null : parseDecimalValue(value);
    if (points !== null && !outOfRange(points, POINTS)) return points;
    if (value !== undefined) this.add(EngineIssue.POINTS_INVALID, { value }, where);
    return null;
  }

  /**
   * MODEL_ANSWER_INVALID: a model answer the question's own slot could not keep, by the kind its definition gives that
   * slot, or a drawing in one that cannot be read. The ids the slot gets here are made up: only the kind is read.
   */
  private checkModelAnswer(
    definition: ComponentDefinition,
    node: ElementNode,
    language: Pick<Scope, 'lang' | 'dir'>,
    rubric: RubricParts | null,
  ): void {
    const model = rubric?.model ?? null;
    if (model === null) return;
    const id = `k${'a'.repeat(16)}`;
    const [slot] = definition.slots(node, {
      ...language,
      profile: this.options.profile,
      opaque: () => id,
      opaqueOf: () => id,
      permute: (items) => [...items],
    });
    const kind = slot?.kind ?? OPEN_SLOT_KIND;
    if (model.text !== null && isModelAnswer(model.text, kind)) return;
    // Of a formatted answer the text alone: its drawings have a limit of their own.
    const max = kind === WRITING_SLOT_KIND ? MAX_WRITING_LENGTH : maxAnswerLength(kind);
    const params = { id: model.at.element ?? '', kind, max };
    this.add(EngineIssue.MODEL_ANSWER_INVALID, params, model.at);
  }

  private runDefinition(
    definition: ComponentDefinition,
    node: ElementNode,
    lang: string,
    where: Where,
    childPlaces: ReadonlyMap<ElementNode, Where>,
    page: number,
  ): void {
    const manifest = definition.manifest;
    definition.validate(node, {
      lang,
      profile: this.options.profile,
      find: (id) => {
        const record = this.bySource.get(id);
        return record?.page === page ? record.element : undefined;
      },
      report: (code, params = {}, options = {}) => {
        if (!manifest.issues.includes(code)) {
          throw new Error(
            `Component definition ${manifest.tag}: issue ${code} is not listed in its manifest`,
          );
        }
        const child = options.child;
        const at = child === undefined ? where : (childPlaces.get(child) ?? { ...where, tag: child.tag });
        this.add(code, params, at, options.severity ?? 'error', manifest.messages);
      },
    });
  }

  /** The id of a component's child: unique in the component. */
  private localId(value: string, tag: string, taken: Set<string>, where: Where): void {
    if (!isSourceId(value)) this.add(EngineIssue.ID_INVALID, { id: value, tag }, where);
    else if (taken.has(value)) this.add(EngineIssue.ID_DUPLICATE, { id: value }, where);
    else taken.add(value);
  }

  /** A page or component id: one namespace for the whole document. */
  private sourceId(value: string, tag: string, where: Where): void {
    if (!isSourceId(value)) this.add(EngineIssue.ID_INVALID, { id: value, tag }, where);
    else if (this.ids.has(value)) this.add(EngineIssue.ID_DUPLICATE, { id: value }, where);
    else this.ids.add(value);
  }

  /**
   * A URL attribute through the URL policy: a blocked URL is reported and the attribute dropped. A `required` one (a
   * picture's address: without it nothing can be shown) is an error; a link without its address is still text.
   */
  private allowsUrl(value: string, tag: string, attribute: string, where: Where, required = false): boolean {
    if (this.options.urlPolicy(value, { tag, attribute })) return true;
    const params = { url: value, tag };
    if (required) this.add(EngineIssue.URL_BLOCKED, params, where);
    else this.add(EngineIssue.URL_BLOCKED, params, where, 'warning');
    return false;
  }

  /** `lang` and `dir`, allowed on every element (`style` is `inline`'s). Returns whether the value is kept. */
  private globalAttribute(name: string, value: string, tag: string, where: Where): boolean {
    const valid = name === 'lang' ? LANGUAGE_TAG_PATTERN.test(value) : DIRECTIONS.has(value);
    if (!valid && name === 'lang') this.invalid(tag, name, value, 'string', [], where);
    else if (!valid) this.invalid(tag, name, value, 'enum', [...DIRECTIONS], where);
    return valid;
  }

  /** ATTRIBUTE_INVALID; for enums and lists of tokens the message lists the allowed values. */
  private invalid(
    tag: string,
    attribute: string,
    value: string,
    type: AttributeSpec['type'],
    values: readonly string[],
    where: Where,
    severity: Severity = 'error',
  ): void {
    const params = { tag, attribute, value, type, values: values.join(', ') };
    this.add(EngineIssue.ATTRIBUTE_INVALID, params, where, severity);
  }

  /**
   * A `style-template` value: a registered template allowed at this scope and, on a component, for its tag.
   * Otherwise a warning; the attribute stays (the players that show the view may know more templates).
   */
  private styleTemplate(name: string, tag: string, scope: StyleScope, where: Where): void {
    const template = this.options.styleTemplates?.get(name);
    const allowed =
      template?.scopes.includes(scope) === true &&
      (scope === 'document' || template.components === undefined || template.components.includes(tag));
    if (!allowed) this.add(EngineIssue.STYLE_TEMPLATE_UNKNOWN, { name, tag }, where, 'warning');
  }

  private checkValue(spec: AttributeSpec, value: string, tag: string, where: Where): void {
    const values = spec.values ?? [];
    let valid: boolean;
    switch (spec.type) {
      case 'string':
        valid = true;
        break;
      case 'boolean':
        valid = isBooleanValue(spec.name, value);
        break;
      case 'integer':
      case 'number': {
        const n = spec.type === 'integer' ? parseIntegerValue(value) : parseDecimalValue(value);
        valid = n !== null && !outOfRange(n, spec);
        break;
      }
      case 'enum':
        valid = values.includes(value);
        break;
      case 'tokens': {
        const tokens = tokensOf(value);
        valid = tokens.length > 0 && tokens.every((token) => values.includes(token));
        break;
      }
      case 'id':
        if (!isSourceId(value)) this.add(EngineIssue.ID_INVALID, { id: value, tag }, where);
        return;
      case 'url':
        // Checked by the URL policy before any value check (a blocked URL is removed, not kept as invalid).
        return;
    }
    if (!valid) this.invalid(tag, spec.name, value, spec.type, values, where);
  }

  private checkRequired(
    specs: readonly AttributeSpec[],
    attrs: Readonly<Record<string, string>>,
    tag: string,
    where: Where,
  ): void {
    for (const spec of specs) {
      if (!spec.required || spec.visibility === 'derived' || Object.hasOwn(attrs, spec.name)) continue;
      if (spec.name === 'id') this.add(EngineIssue.ID_MISSING, { tag }, where);
      else this.add(EngineIssue.ATTRIBUTE_REQUIRED, { tag, attribute: spec.name }, where);
    }
  }
}
