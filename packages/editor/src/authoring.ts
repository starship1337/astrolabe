/**
 * createAuthoring: the editor-independent logic of the authoring kit. Pure (no DOM), so hosts, agents and tests can
 * use it in any runtime; the web components and adapters are thin layers on top.
 */
import {
  type AttemptPolicy,
  BADGE_FILLS,
  BADGE_SHAPES,
  BADGE_TAG,
  BOX_LABEL_TAG,
  BOX_TAG,
  BOX_TITLE_TAG,
  CHART_TAG,
  CHECK_FOR_ATTRIBUTE,
  CHECK_LABEL_ATTRIBUTE,
  CHECK_TAG,
  type ChartType,
  type CheckTree,
  COLUMN_TAG,
  COLUMNS_TAG,
  type ComponentManifest,
  checkFor,
  checkNodes,
  checkParts,
  createI18n,
  DIAGRAM_NODE_TAG,
  DIAGRAM_TAG,
  type DiagramShape,
  DOC_TAG,
  DRAWN_FIGURE_TAG,
  type EditorAdapter,
  type EditorDescriptor,
  type EditorNoteTarget,
  type EditorTemplate,
  type ElementNode,
  ENGINE_NAMESPACE,
  type Engine,
  element,
  FIGURE_TAG,
  INSTRUCTION_TAG,
  type Issue,
  isCheckable,
  isElement,
  isGradedQuestion,
  isSafeUrl,
  isSourceId,
  isUngradedElement,
  MATERIALS_TAG,
  MAX_BADGE_LENGTH,
  MAX_BADGE_PALETTE,
  MAX_TASK_LABELS,
  MAX_TASK_LEVEL,
  type MessageCatalog,
  type MessageParams,
  type Metadata,
  MUSIC_KINDS,
  MUSIC_TAG,
  type MusicKind,
  NOTE_TAG,
  type Node,
  PAGE_CHECK_ATTRIBUTE,
  PAGE_TAG,
  PAPER_ATTRIBUTE,
  PAPERS,
  planChecks,
  REFERENCE_TAG,
  SCORE_BAND_TAG,
  SCORE_BANDS_TAG,
  SCORING_ATTRIBUTES,
  SCRATCHPAD_ATTRIBUTE,
  SCRATCHPAD_GRAPHS_ATTRIBUTE,
  SCRATCHPAD_SWITCH,
  STEP_TAG,
  STEP_TITLE_TAG,
  STEPS_TAG,
  STYLE_TAG,
  STYLE_TEMPLATE_ATTRIBUTE,
  type StyleScope,
  type StyleTemplate,
  SUBTASK_TAG,
  strictUrlPolicy,
  TASK_LABEL_ICONS,
  TASK_LABEL_TAG,
  TASK_NUMBERING_ATTRIBUTE,
  TASK_NUMBERINGS,
  TASK_TAG,
  textContent,
  type UrlPolicy,
  type ValidationReport,
} from '@astl/core';
import { cleanStyle, isStyleName } from '@astl/core/declarations';
import { readDrawing } from '@astl/core/drawing';
import { readMusic } from '@astl/core/music';
import {
  drawingText,
  engineMessages,
  FIGURE_NAMESPACE,
  type LocalChecker,
  localChecker,
  MUSIC_NAMESPACE,
  musicText as musicInWords,
  parseHtml,
} from '@astl/engine';
import type { ElementEntry } from '@astl/player';
import { type InspectorChange, updateElement } from './edit.js';
import {
  type CheckTargetModel,
  type InspectorFieldModel,
  type InspectorModel,
  type InspectorOption,
  inspectorModel,
  type SelectFieldModel,
  styleTemplateField,
} from './inspect.js';
import { EDITOR_NAMESPACE, editorMessages } from './messages.js';
import { setPageCheckSource } from './pages.js';
import {
  applyEdits,
  attributeValue,
  type Edit,
  type ElementRange,
  elementTree,
  escapeHtml,
  escapeText,
  freshId,
  scanElements,
  scanRanges,
  tokenize,
  usedIds,
} from './scan.js';
import { DEFAULT_FONTS, DEFAULT_STYLES, type EditorFont, type EditorStylePreset } from './style-model.js';

export interface AuthoringOptions {
  readonly engine: Engine;
  /** One per component type authors can insert and inspect. Each tag must be registered in the engine. */
  readonly descriptors: readonly EditorDescriptor[];
  /** Player elements for `<astl-preview>`, eager or lazy. */
  readonly elements?: readonly ElementEntry[];
  /** The author's UI locale: labels, issues, template texts. */
  readonly locale: string;
  /** More or overriding catalogs (any namespace), e.g. another UI locale. */
  readonly catalogs?: readonly MessageCatalog[];
  /**
   * Catalogs only insert menus show (the one-line descriptions), loaded when a menu first opens rather than with the
   * editor (`loadMenuMessages`): the built-ins' are the components package's `builtInMenuMessages`. The host's
   * `catalogs` override them.
   */
  readonly menuMessages?: () => Promise<readonly MessageCatalog[]>;
  /**
   * Style templates authors can pick (register the same ones with the engine and the player): the inspector offers
   * them per component and for the whole document, labelled from their catalogs; `<astl-preview>` renders them.
   */
  readonly styleTemplates?: readonly StyleTemplate[];
  /**
   * The engine's URL policy (`createEngine({ urlPolicy })`): the preview's player cleans with it and editors check
   * picture addresses with it before they show them. Default `isSafeUrl`.
   */
  readonly urlPolicy?: UrlPolicy;
  /**
   * The fonts the style controls offer, in order. Default `DEFAULT_FONTS`, stacks every system has and the handwriting
   * face. A stack the style allow-list refuses throws.
   */
  readonly fonts?: readonly EditorFont[];
  /**
   * The ready styles the style menu and the style form offer, in order; `[]`: none. Default `DEFAULT_STYLES`. A name
   * `isStyleName` refuses, a declaration the style allow-list refuses, or a name given twice throws.
   */
  readonly styles?: readonly EditorStylePreset[];
  /**
   * Stores a picture file and returns its address (and size): the host's upload, used by the picture dialog, by
   * pictures pasted or dropped into the editor and by picture fields; also by `url` fields with `accept` (a video,
   * its captions). The address must pass `urlPolicy`. Without it, files are added by address only (pictures also
   * from `pickPicture`). `signal` aborts when the author cancels or picks another file. The file's type is the
   * browser's guess: check type and size on the server, and serve SVG with `nosniff`. Reject with `UploadRefused` to
   * tell the author why.
   */
  readonly uploadAsset?: UploadAsset;
  /**
   * Opens the host's own picture library: the picture dialog, picture fields and `url` fields that take pictures (a
   * video's poster) offer it beside the upload. The address it gives must pass `urlPolicy`. The picture dialog closes
   * while the library is open, keeping what the author typed, so a modal of the host's own takes the pointer and the
   * keys; it opens again when the library settles. Reject with `UploadRefused` to tell the author why.
   */
  readonly pickPicture?: PickPicture;
  /**
   * The notation of formulas authors insert or change in the formula dialog: `latex` writes `<astl-latex>` and takes
   * no MathML; `mathml` writes `<math>` (what is typed, converted) and keeps MathML pasted into the field; `both`
   * writes what is typed as LaTeX and keeps pasted MathML as it is. Formulas already in the source stay as they are.
   * Default: `both`.
   */
  readonly mathNotation?: MathNotation;
}

/** The notation the formula dialog writes formulas in (`AuthoringOptions.mathNotation`). */
export type MathNotation = 'latex' | 'mathml' | 'both';

/** A host's font with its stack in the allow-list's normal form, what a style then holds, and its name in the menus. */
function normalFont(font: EditorFont, label: (name: string) => string): EditorFont {
  const stack = cleanStyle(`font-family: ${font.stack}`).declarations[0]?.[1];
  if (stack === undefined) throw new TypeError(`Font "${font.name}": the style allow-list refuses its stack`);
  return { name: label(font.name), stack };
}

/**
 * A host's ready styles with each style in the allow-list's normal form, what its rule then holds, and each label in
 * the authoring locale. A name `isStyleName` refuses, a declaration the allow-list refuses or a name given twice
 * throws: a style that could not be written as it was offered.
 */
function readyStyles(
  presets: readonly EditorStylePreset[],
  label: (name: string) => string,
): (EditorStylePreset & { readonly label: string })[] {
  const names = new Set<string>();
  return presets.map((preset) => {
    const { name } = preset;
    if (!isStyleName(name)) throw new TypeError(`Style "${name}": not a style name`);
    if (names.has(name)) throw new TypeError(`Style "${name}" is given twice`);
    names.add(name);
    const { style, removed } = cleanStyle(preset.style);
    if (removed.length > 0)
      throw new TypeError(`Style "${name}": the style allow-list refuses ${removed.join(', ')}`);
    return { ...preset, style, label: preset.label ?? label(name) };
  });
}

/**
 * A stored picture, as `uploadAsset` and `pickPicture` give it: its address, its size in pixels when known, and the
 * alt text the host suggests for it (its library's, say). The picture dialog and the inspector's fields for a picture
 * fill that alt text in where theirs is empty, and the author may change it there: it is the document's own copy from
 * then on.
 */
export interface UploadedAsset {
  readonly src: string;
  readonly width?: number;
  readonly height?: number;
  readonly alt?: string;
}

/** The alt text a host suggests with an uploaded or picked picture, trimmed; '' when it suggests none. */
export function suggestedAlt(asset: UploadedAsset | null | undefined): string {
  return typeof asset?.alt === 'string' ? asset.alt.trim() : '';
}

export type UploadAsset = (file: File, options: { readonly signal: AbortSignal }) => Promise<UploadedAsset>;

/**
 * Opens the host's own picture library and resolves with the chosen picture (its address, and its size when known),
 * or null when the author closes it without one. The address must pass `urlPolicy`. Settle once the library has
 * closed: the picture dialog and the inspector's fields then give the focus back themselves. `signal` aborts when the
 * editor no longer waits for it (the picture dialog was asked for another picture or left the page, a field started
 * another upload or pick): the host should then close its library.
 */
export type PickPicture = (options: { readonly signal: AbortSignal }) => Promise<UploadedAsset | null>;

// What `uploadAsset` and `pickPicture` reject with to tell the author why.
export { refusalOf, UploadRefused } from '@astl/core';

/** A picture as the picture dialog asks for it: `alt` is `''` for a decorative picture. */
export interface PictureFields {
  readonly src: string;
  readonly alt: string;
  readonly width?: number;
  readonly height?: number;
  /** A caption makes the picture a figure. */
  readonly caption?: string;
}

/**
 * A picture's width or height as the content format takes it: a positive whole number of pixels (a safe integer),
 * from a number or its written form; anything else is no size.
 */
export function pictureSize(value: unknown): number | undefined {
  const n =
    typeof value === 'number'
      ? value
      : typeof value === 'string' && /^[1-9]\d*$/.test(value)
        ? Number(value)
        : NaN;
  return Number.isSafeInteger(n) && n > 0 ? n : undefined;
}

/**
 * The source HTML of a picture: an `<img>` that sits in text, or with a caption a `<figure>` that stands on its own.
 * Every value is read once and escaped, and only the attributes of the content format are written.
 */
export function pictureHtml(picture: PictureFields): string {
  const size = (name: string, value: unknown) => {
    const n = pictureSize(value);
    return n === undefined ? '' : ` ${name}="${n}"`;
  };
  const img =
    `<img src="${escapeHtml(String(picture.src))}" alt="${escapeHtml(String(picture.alt))}"` +
    `${size('width', picture.width)}${size('height', picture.height)}>`;
  const caption = String(picture.caption ?? '').trim();
  return caption === '' ? img : `<figure>${img}<figcaption>${escapeHtml(caption)}</figcaption></figure>`;
}

/**
 * The heads of frames, tasks and steps: a frame's title and tag, a task's instruction and tags, a step's title. They hold
 * no block.
 */
const HEADS: ReadonlySet<string> = new Set([
  BOX_TITLE_TAG,
  BOX_LABEL_TAG,
  INSTRUCTION_TAG,
  TASK_LABEL_TAG,
  STEP_TITLE_TAG,
]);

/**
 * The elements of the format that carry an id (`page-1`): a page, a reference sheet, a Check element, a task, a figure,
 * music.
 */
const FORMAT_IDS: ReadonlySet<string> = new Set([
  PAGE_TAG,
  REFERENCE_TAG,
  CHECK_TAG,
  TASK_TAG,
  DRAWN_FIGURE_TAG,
  MUSIC_TAG,
]);

/**
 * What holds blocks the outline lists in reading order, being no block itself: a frame, a task, a sub-task, steps, what
 * to get ready for them and each step, a margin note.
 */
const CONTAINERS: ReadonlySet<string> = new Set([
  BOX_TAG,
  TASK_TAG,
  SUBTASK_TAG,
  STEPS_TAG,
  MATERIALS_TAG,
  STEP_TAG,
  NOTE_TAG,
]);

/** What such an element holds besides its head: its blocks. */
const containerContent = (node: ElementNode): readonly Node[] =>
  node.children.filter((child) => child.type !== 'element' || !HEADS.has(child.tag));

/** The source of a new task with this id (the insert menu's "Task"): an empty instruction, an empty line. */
export const taskHtml = (id: string): string =>
  `<${TASK_TAG} id="${escapeHtml(id)}"><${INSTRUCTION_TAG}></${INSTRUCTION_TAG}><p></p></${TASK_TAG}>`;

/**
 * Inserts a task (`astl-task`) at the cursor, as the insert menu's "Task" does, for a host's own menu (its label and
 * line: the kit's messages `insert.task` and `insert.task.description`): with a fresh id (`task-<n>`), an empty
 * instruction and an empty line under it, as `EditorStyles.insertLayout` puts a layout, the cursor in its instruction.
 * Returns its source HTML, or null with an editor that cannot (no `style`).
 */
export function insertTask(adapter: EditorAdapter): string | null {
  if (adapter.style === undefined) return null;
  const used = usedIds(adapter.getSource());
  let n = 1;
  while (used.has(`task-${n}`)) n++;
  const html = taskHtml(`task-${n}`);
  return adapter.style.insertLayout(html) ? html : null;
}

/** The numbers of a new chart's three rows, by type: a pie's shares, a pictogram's counts of two each. */
const CHART_STARTER_VALUES: Readonly<Record<ChartType, readonly number[]>> = {
  bar: [4, 7, 3],
  line: [4, 7, 3],
  pie: [5, 3, 2],
  pictogram: [6, 4, 8],
};

/**
 * The source of a new chart of `type` with this id (the insert menu's charts): a table of three categories and one
 * series, its words from `words` (the insert menu's come from the kit's message `insert.chart.words`, split at "|": the
 * title, the categories' header, the series' header, then the three categories), with numbers to change; a pictogram's
 * icon stands for two.
 */
export function chartHtml(type: ChartType, id: string, words: readonly string[]): string {
  const word = (i: number) => escapeHtml(words[i] ?? '');
  const values = CHART_STARTER_VALUES[type];
  const rows = values.map((value, i) => `<tr><th>${word(i + 3)}</th><td>${value}</td></tr>`).join('');
  const per = type === 'pictogram' ? ' per="2"' : '';
  return (
    `<${CHART_TAG} id="${escapeHtml(id)}" type="${type}"${per}><table><caption>${word(0)}</caption>` +
    `<tr><th>${word(1)}</th><th>${word(2)}</th></tr>${rows}</table></${CHART_TAG}>`
  );
}

/**
 * Inserts a chart (`astl-chart`) of `type` at the cursor, as the insert menu's charts do, for a host's own menu (their
 * labels and lines: the kit's messages `insert.chart.<type>` and `insert.chart.<type>.description`): with a fresh id
 * (`chart-<n>`) and its words (`words`, as `chartHtml` takes them), as `EditorStyles.insertLayout` puts a layout, the
 * cursor at the end of its title. Returns its source HTML, or null with an editor that cannot (no `style`).
 */
export function insertChart(
  adapter: EditorAdapter,
  type: ChartType,
  words: readonly string[],
): string | null {
  if (adapter.style === undefined) return null;
  const used = usedIds(adapter.getSource());
  let n = 1;
  while (used.has(`chart-${n}`)) n++;
  const html = chartHtml(type, `chart-${n}`, words);
  return adapter.style.insertLayout(html) ? html : null;
}

/**
 * The source of a new diagram of `shape` with this id (the insert menu's diagrams): its boxes with `words` (the insert
 * menu's come from the kit's message `insert.diagram.words.<shape>`, split at "|"), a T-chart's two heads named by ids
 * made from the diagram's, every other item under one of them; a mind map drawn as a sketch.
 */
export function diagramHtml(shape: DiagramShape, id: string, words: readonly string[]): string {
  const text = (i: number) => escapeHtml(words[i] ?? '');
  const node = (i: number, attributes = '') =>
    `<${DIAGRAM_NODE_TAG}${attributes}>${text(i)}</${DIAGRAM_NODE_TAG}>`;
  const nodes =
    shape === 'tchart'
      ? [
          node(0, ` id="${escapeHtml(id)}-a"`),
          node(1, ` id="${escapeHtml(id)}-b"`),
          ...words
            .slice(2)
            .map((_, i) => node(i + 2, ` parent="${escapeHtml(id)}-${i % 2 === 0 ? 'a' : 'b'}"`)),
        ]
      : words.map((_, i) => node(i));
  const variant = shape === 'mindmap' ? ' variant="sketch"' : '';
  return `<${DIAGRAM_TAG} id="${escapeHtml(id)}" shape="${shape}"${variant}>${nodes.join('')}</${DIAGRAM_TAG}>`;
}

/**
 * Inserts a diagram (`astl-diagram`) of `shape` at the cursor, as the insert menu's diagrams do, for a host's own menu
 * (their labels and lines: the kit's messages `insert.diagram.<shape>` and `insert.diagram.<shape>.description`): with a
 * fresh id (`diagram-<n>`) and its first words (`words`), as `EditorStyles.insertLayout` puts a layout, the cursor at
 * the end of its first node. Returns its source HTML, or null with an editor that cannot (no `style`).
 */
export function insertDiagram(
  adapter: EditorAdapter,
  shape: DiagramShape,
  words: readonly string[],
): string | null {
  if (adapter.style === undefined) return null;
  const used = usedIds(adapter.getSource());
  let n = 1;
  while (used.has(`diagram-${n}`) || used.has(`diagram-${n}-a`) || used.has(`diagram-${n}-b`)) n++;
  const html = diagramHtml(shape, `diagram-${n}`, words);
  return adapter.style.insertLayout(html) ? html : null;
}

/**
 * Inserts a badge (`astl-badge`) at the cursor, as the insert menu's "Badge" does, for a host's own menu (its label and
 * line: the kit's messages `insert.badge` and `insert.badge.description`): a pill holding "1", with a fresh id
 * (`badge-<n>`), where `EditorAdapter.insert` puts an inline element. The TipTap adapter selects it, so its card shows
 * its text and look. Returns its source HTML.
 */
export function insertBadge(adapter: EditorAdapter): string {
  const used = usedIds(adapter.getSource());
  let n = 1;
  while (used.has(`badge-${n}`)) n++;
  const html = `<${BADGE_TAG} id="badge-${n}">1</${BADGE_TAG}>`;
  adapter.insert(html);
  return html;
}

/**
 * Inserts a figure (`astl-figure`) of this `drawing` at the cursor, as the insert menu's "Figure or graph" does once its
 * board closes (`<astl-figure-dialog>` asks for the drawing), for a host's own menu (its label and line: the kit's
 * messages `insert.figure` and `insert.figure.description`): with a fresh id (`figure-<n>`), on a page as a block with
 * room for a caption, in the text of a prompt, an option or a table's cell. Returns its source HTML.
 */
export function insertFigure(adapter: EditorAdapter, drawing: string): string {
  const id = freshId('figure', usedIds(adapter.getSource()));
  const html = `<${DRAWN_FIGURE_TAG} id="${id}">${escapeText(drawing)}</${DRAWN_FIGURE_TAG}>`;
  adapter.insert(`<${FIGURE_TAG}>${html}</${FIGURE_TAG}>`, { inline: html });
  return html;
}

/** How music is drawn as its `kind` says; on a staff where that says nothing. */
const musicKindOf = (written: string | undefined): MusicKind =>
  MUSIC_KINDS.find((one) => one === written) ?? 'staff';

/** Lines with nothing in them that notation begins with. */
const BLANK_LINES = /^(?:[^\S\n]*\n)+/;

/** What new music is: a scale to write over, and in a line of text a metre. */
const NEW_MUSIC: Readonly<Record<MusicKind, string>> = {
  staff: 'M:4/4\nL:1/4\nK:C\nC D E F | G A B c |]',
  rhythm: 'M:4/4\nL:1/4\nB B B/B/ B | B2 z2 |]',
  inline: 'M:3/4',
};

/**
 * Inserts music (`astl-music`) at the cursor, as the insert menu's "Music" does (`kind` `staff`, the default) and its
 * "Notes in the text" (`inline`), for a host's own menu (their labels and lines: the kit's messages `insert.music`,
 * `insert.music.description`, `insert.music-inline` and `insert.music-inline.description`): a few notes to write over
 * in its card, with a fresh id (`music-<n>`), placed as a figure is (`insertFigure`), and `inline` in the text itself.
 * The TipTap adapter selects it, so its card shows the notation. Returns its source HTML.
 */
export function insertMusic(adapter: EditorAdapter, kind: MusicKind = 'staff'): string {
  const id = freshId('music', usedIds(adapter.getSource()));
  const look = kind === 'staff' ? '' : ` kind="${kind}"`;
  const html = `<${MUSIC_TAG} id="${id}"${look}>${escapeText(NEW_MUSIC[kind])}</${MUSIC_TAG}>`;
  if (kind === 'inline') adapter.insert(html);
  else adapter.insert(`<${FIGURE_TAG}>${html}</${FIGURE_TAG}>`, { inline: html });
  return html;
}

/**
 * Inserts advice by score (`astl-score-bands`) at the cursor, as the insert menu's "Advice by score" does, for a host's
 * own menu (its label and line: the kit's messages `insert.scoreBands` and `insert.scoreBands.description`): two empty
 * bands, for less than half of the points and for the rest. It goes by the points of the whole document, or by those of
 * the page it stands on where there is advice for the whole already. The TipTap adapter puts it on the page itself, the
 * cursor in its first band. Returns its source HTML.
 */
export function insertScoreBands(adapter: EditorAdapter): string {
  const written = (ranges: readonly ElementRange[]): boolean =>
    ranges.some(
      ({ name, startTag, children }) =>
        (name === SCORE_BANDS_TAG && attributeValue(startTag, 'score') !== 'page') || written(children),
    );
  const score = written(elementTree(adapter.getSource())) ? ' score="page"' : '';
  const band = (scores: string) => `<${SCORE_BAND_TAG} ${scores}><p></p></${SCORE_BAND_TAG}>`;
  const html = `<${SCORE_BANDS_TAG}${score}>${band('max="49"')}${band('min="50"')}</${SCORE_BANDS_TAG}>`;
  adapter.insert(html);
  return html;
}

/**
 * Inserts a Check element (`astl-check`) at the cursor, as the insert menu's "Check button" does, for a host's own menu
 * (its label and line: the kit's messages `insert.check` and `insert.check.description`). It goes where
 * `EditorAdapter.insert` puts a block, after the block the cursor is in, with a fresh id (`check-<n>`), and its `for`
 * names the questions it takes there: the graded inline questions of the run of text right above it
 * (`OutlineCheck.targets`), so moving text later does not change what it checks. The TipTap adapter selects it and
 * makes the insert one undo step. Returns its source HTML.
 */
export function insertCheck(authoring: Authoring, adapter: EditorAdapter): string {
  const used = usedIds(adapter.getSource());
  let n = 1;
  while (used.has(`check-${n}`)) n++;
  const id = `check-${n}`;
  let html = `<${CHECK_TAG} id="${id}"></${CHECK_TAG}>`;
  adapter.insert(html);
  const targets = authoring
    .outline(adapter.getSource())
    .pages.flatMap((page) => page.checks)
    .find((check) => check.id === id)?.targets;
  const current = adapter.getElement(id);
  if (current !== null && targets !== undefined && targets.length > 0) {
    html = authoring.update(current, {
      kind: 'attribute',
      name: CHECK_FOR_ATTRIBUTE,
      value: targets.join(' '),
    });
    adapter.replaceElement(id, html);
  }
  return html;
}

/** The longest text in the name of what a margin note points at, in characters. */
const MAX_TARGET_TEXT = 40;

/**
 * The name of what a margin note points at, or could (`EditorNoteState.targets`), in the authoring locale: what it is and
 * the start of what it says, as in "Picture: a map of the bay". The style form lists it so, and the TipTap surface says
 * it on the note; for a host's own form.
 */
export function noteTargetName(authoring: Authoring, { tag, text }: EditorNoteTarget): string {
  const descriptor = authoring.descriptor(tag);
  const label =
    descriptor === null
      ? authoring.t(EDITOR_NAMESPACE, 'note.target', { tag })
      : authoring.t(descriptor.manifest.messages, descriptor.label);
  if (text === '') return label;
  const start = text.length > MAX_TARGET_TEXT ? `${text.slice(0, MAX_TARGET_TEXT).trimEnd()}…` : text;
  return authoring.t(EDITOR_NAMESPACE, 'label.text', { label, text: start });
}

export interface OutlineComponent {
  readonly id: string | null;
  readonly tag: string;
  /** Translated type label (the tag when there is no descriptor). */
  readonly label: string;
  /** Its `points` (default 1) when it is graded (of a graded type, and not an opinion), else null. */
  readonly points: number | null;
  /**
   * The source id of the Check element that checks it (`OutlinePage.checks`), or null. Where practice checks one
   * question at a time, a question a Check element has gets no Check of its own.
   */
  readonly check: string | null;
  /** Issues located on this component or its children. */
  readonly errors: number;
  readonly warnings: number;
}

/**
 * One block of a page (`EditorBlockPlace`): a block component directly on the page, a Check element (`astl-check`), or
 * the content between two of them (paragraphs, headings, lists, quotes, pictures, with the inline components in their
 * text).
 */
export interface OutlineBlock {
  readonly kind: 'component' | 'text' | 'check';
  /** The component's or the Check element's source id (null when it has none), or null for a text block. */
  readonly id: string | null;
  /** The component's tag (`astl-check` for a Check element), or null for a text block. */
  readonly tag: string | null;
  /**
   * The block's type: the component's label, `block.check` ("Check button") for a Check element, else `block.gap`
   * ("Gap") for text that holds a graded component and `block.text` ("Text") for the rest.
   */
  readonly label: string;
  /** The sum of its components' points, or null when none of them is graded. */
  readonly points: number | null;
  /** Its component, or the components in its text, in document order; none for a Check element. */
  readonly components: readonly OutlineComponent[];
  /** Issues located on its components, or on the Check element. */
  readonly errors: number;
  readonly warnings: number;
}

/** A Check element of a page (`<astl-check>`): the questions it checks, as the engine and the player take them. */
export interface OutlineCheck {
  /** Its source id, or null when it has none. */
  readonly id: string | null;
  /** Its `label`, the text of its button, or null without one (the button says "Check"). */
  readonly label: string | null;
  /**
   * The source ids of the graded questions it checks, in order (`planChecks`): those its `for` names on its page, else
   * the graded inline questions of the run of text right above it; none that a Check element before it has.
   */
  readonly targets: readonly string[];
  /** Whether it is a task's own Check (`check` on an `astl-task`, whose id it has): every graded question in the task. */
  readonly task: boolean;
}

export interface OutlinePage {
  /** null for the implicit page of a document without pages. */
  readonly id: string | null;
  readonly label: string | null;
  /**
   * Whether the page has `check`: its own Check in practice ("Check this page"). False for the implicit page, which
   * cannot carry it (`setPageCheck` makes it a page that does).
   */
  readonly check: boolean;
  /** Issues located on the page, its content and its components. */
  readonly errors: number;
  readonly warnings: number;
  readonly components: readonly OutlineComponent[];
  /** Its content as blocks, in order. */
  readonly blocks: readonly OutlineBlock[];
  /** Its Check elements, in reading order (in its layouts' columns too). */
  readonly checks: readonly OutlineCheck[];
  /**
   * Its automatic Checks, where practice checks one question at a time: the source ids of the graded questions of each
   * run of text that no Check element has, when there are two or more, in order. The player puts one Check after the
   * last of them that checks them at once; a question alone keeps its own.
   */
  readonly automatic: readonly (readonly string[])[];
  /** The sum of its blocks' points, or null when nothing on it is graded. */
  readonly points: number | null;
}

/** A reference sheet (`<astl-reference>`): material students keep at hand beside the pages. Nothing in it is graded. */
export interface OutlineReference {
  /** Its source id, or null when it has none. */
  readonly id: string | null;
  /** Its title (`label`), or null without one. */
  readonly label: string | null;
  /** Issues located on the sheet, its content and its components. */
  readonly errors: number;
  readonly warnings: number;
  readonly components: readonly OutlineComponent[];
  /** Its content as blocks, in order, as a page's. */
  readonly blocks: readonly OutlineBlock[];
}

export interface Outline {
  readonly pages: readonly OutlinePage[];
  /** Its reference sheets, in order: no page, so in no page's content, count or number. */
  readonly references: readonly OutlineReference[];
  /** Every issue of the document. */
  readonly errors: number;
  readonly warnings: number;
  /** The sum of its pages' points, or null when nothing is graded. */
  readonly points: number | null;
}

/** How `Authoring.preview` grades. */
export interface PreviewOptions {
  /**
   * The policy of the local grading, the one the host plays the result under: a host whose students get less help than
   * practice offers (no hints, no check of one interaction) previews with that. Default `PRACTICE_POLICY`.
   */
  readonly policy?: AttemptPolicy;
}

/** A playable preview, or the issues that block compiling. */
export type PreviewResult =
  | {
      readonly ok: true;
      readonly view: string;
      /** What is in this view, by its ids: which answers are open (`open`) and what theirs are worth, for one. */
      readonly metadata: Metadata;
      /** Local grading for this preview, under its policy (`PreviewOptions.policy`, practice by default). */
      readonly checker: LocalChecker;
      /** Warnings. */
      readonly issues: readonly Issue[];
    }
  | { readonly ok: false; readonly issues: readonly Issue[] };

/** How `Authoring.describe` names a component. */
export interface DescribeOptions {
  /**
   * Whether the name says the component's page when the document has pages, or its reference sheet: "Question 2 on page
   * 1" (default true), or "Question 2" (false) for a host that shows the page apart.
   */
  readonly page?: boolean;
}

export interface Authoring {
  readonly engine: Engine;
  readonly locale: string;
  readonly descriptors: readonly EditorDescriptor[];
  readonly elements: readonly ElementEntry[];
  readonly styleTemplates: readonly StyleTemplate[];
  readonly urlPolicy: UrlPolicy;
  /** The fonts the style controls offer, each stack in the allow-list's normal form. */
  readonly fonts: readonly EditorFont[];
  /**
   * The ready styles the style menu and the style form offer, each style in the allow-list's normal form and each with
   * its label: the host's, else the kit's message `style.preset.<name>` in the authoring locale, else the name.
   */
  readonly styles: readonly (EditorStylePreset & { readonly label: string })[];
  /** The host's upload, or null: files are added by address only. */
  readonly uploadAsset: UploadAsset | null;
  /** The host's picture library, or null. */
  readonly pickPicture: PickPicture | null;
  /** The notation the formula dialog writes formulas in (`AuthoringOptions.mathNotation`). */
  readonly mathNotation: MathNotation;
  /** The descriptor of a component tag, or null. */
  descriptor(tag: string): EditorDescriptor | null;
  /** The named starters of a component tag (`EditorDescriptor.templates`); none without a descriptor. */
  templates(tag: string): readonly EditorTemplate[];
  /** A message in the authoring locale: kit (`astl.editor`), descriptor, engine and extra catalogs. */
  t(namespace: string, key: string, params?: MessageParams): string;
  /**
   * What a drawing shows, in words, in the language `lang` (of the content, which students read): what they hear of a
   * figure (`astl-figure`) without an alt text of its own. `''` for a drawing that cannot be read.
   */
  figureText(drawing: string, lang: string): string;
  /**
   * What music shows, in words, as `figureText` says a drawing: what students hear of an `astl-music` without an alt text
   * of its own. `kind` is how it is drawn. `''` for a notation with nothing in it that can be.
   */
  musicText(notation: string, kind: MusicKind, lang: string): string;
  /**
   * Loads the `menuMessages` option's catalogs (what only insert menus show) once; `t` has them when it resolves. A
   * failed load resolves too, and the next call tries again.
   */
  loadMenuMessages(): Promise<void>;
  /**
   * Adds the catalogs of a part of the kit that loads later, under the host's `catalogs`, which may override them; `t`
   * has them at once. Adding the same ones again does nothing.
   */
  addMessages(catalogs: readonly MessageCatalog[]): void;
  /**
   * The descriptor's template, or its named starter `templateId`, ready to insert into `source`: `{{id}}` becomes
   * `<idPrefix>-<n>` with the smallest n whose id `source` does not use, `{{selection}}` the escaped `selection` (the
   * text the author selected, `EditorAdapter.selectedText`; default `''`), `{{t:key}}` an escaped message of the
   * manifest namespace, and other components written without an id get fresh ones too. An element of a type with a
   * `companion` and an empty attribute names the first such element of the template, else of `source`, else the one
   * `withCompanion` adds. Throws for a tag without a descriptor or an unknown starter.
   */
  instantiate(tag: string, source: string, templateId?: string, selection?: string): string;
  /**
   * `source` (with an inserted `tag` element) where that element, the one with the id `id` (default: the first whose
   * companion attribute names none on its page), names a companion element of its own page, as pages play one at a
   * time: the first one there, else the descriptor's `companion` template, added at the end of that page (of the
   * document, without pages). Null when nothing changes: the type has no companion, or the element names one of its
   * page already.
   */
  withCompanion(tag: string, source: string, id?: string): string | null;
  /**
   * The inspector model of one component element (source HTML), of a Check element (`astl-check`: its button's text
   * and a `check-targets` field), a badge, a task, a figure or music, or null for elements it does not know. With the whole
   * document (`source`), fields offer what other elements hold (the words of the bank a drop takes its words from, the
   * questions of a check's page), a figure is described in the language of its place and a question a Check element
   * checks says which (`checkedBy`); without it they show the attribute's own control.
   */
  inspect(elementHtml: string, source?: string): InspectorModel | null;
  /**
   * The document's own settings (its style template, the paper of its pages, how its tasks are numbered, its
   * scratchpads) as an inspector model for `<astl-doc>`, or null when the source has no `<astl-doc>` root. Apply its
   * changes with `update(source, change)`: the first element of the source is the document, so only its start tag
   * changes.
   */
  inspectDocument(source: string): InspectorModel | null;
  /** The element HTML with one inspector change applied; everything else stays byte-identical. */
  update(elementHtml: string, change: InspectorChange): string;
  validate(source: string): ValidationReport;
  /**
   * An issue as a sentence in the authoring locale. With the document it is about (`source`), a component's issue
   * names the component as the author sees it, never by its id (the id stays in `issue.at` for "Show"): a block
   * component by the number of its block on its page, as its card's head shows it ("Question 2 on page 1" for block 2),
   * a component in text by its number among the components of its type on its page ("Gap 3 on page 1"); one in a
   * reference sheet by its sheet ("Gap 1 in reference sheet 2"); with `page: false`, without its page or sheet ("Question 2").
   */
  describe(issue: Issue, source?: string, options?: DescribeOptions): string;
  /** `source` with fresh ids on pages, components, Check elements, figures and music that lack one (or have an empty one). */
  assignIds(source: string): string;
  /** Pages, their blocks and components, points and issue counts. */
  outline(source: string): Outline;
  /**
   * `source` with `check` set (`check: true`) or cleared on the page `page`, or on every page when it is left out: a
   * page's own Check in practice. A document without pages becomes one page with a fresh id (`page-<n>`) and `check`;
   * clearing keeps the pages as they are (a document that became one page stays one). Byte-identical when nothing
   * changes. In an editor, `EditorAdapter.setPageCheck` does the same as one undo step.
   */
  setPageCheck(source: string, check: boolean, page?: string): string;
  /**
   * Compiles with a random per-session salt and grades locally, under `options.policy` (default `PRACTICE_POLICY`). The
   * source is not stored anywhere.
   */
  preview(source: string, options?: PreviewOptions): Promise<PreviewResult>;
}

/** 128 random bits as hex: mixed into every preview, so preview ids never match published views. */
function sessionSalt(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return `preview-${Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')}`;
}

const TEMPLATE_ID = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/;

/**
 * The content of a document without its named styles: they are not on any page. What one holds stays: all that follows
 * a self-closed one, as HTML reads it.
 */
const withoutRules = (nodes: readonly Node[]): readonly Node[] =>
  nodes.flatMap((node): readonly Node[] =>
    isElement(node, STYLE_TAG) ? withoutRules(node.children) : [node],
  );

function firstElement(nodes: readonly Node[]): ElementNode | null {
  return nodes.find((n): n is ElementNode => n.type === 'element') ?? null;
}

interface Counts {
  errors: number;
  warnings: number;
}

/** A graded component's points when its `points` is absent or not a number (`SCORING_ATTRIBUTES`). */
const DEFAULT_POINTS = Number(SCORING_ATTRIBUTES.find((a) => a.name === 'points')?.default ?? 1);

/** The sum of the numbers (to the hundredth, as points are written), or null when there are none. */
function sum(values: readonly (number | null)[]): number | null {
  const numbers = values.filter((v): v is number => v !== null);
  if (numbers.length === 0) return null;
  return Math.round(numbers.reduce((a, b) => a + b, 0) * 100) / 100;
}

function count(issues: readonly Issue[], where: (issue: Issue) => boolean): Counts {
  const out = { errors: 0, warnings: 0 };
  for (const issue of issues) {
    if (!where(issue)) continue;
    if (issue.severity === 'error') out.errors++;
    else out.warnings++;
  }
  return out;
}

export function createAuthoring(options: AuthoringOptions): Authoring {
  const { engine, locale } = options;
  const registered = new Map(engine.manifests.map((m) => [m.tag, m]));
  const byTag = new Map<string, EditorDescriptor>();
  for (const descriptor of options.descriptors) {
    const tag = descriptor.manifest.tag;
    if (byTag.has(tag)) throw new TypeError(`Editor descriptor for <${tag}> is given twice`);
    if (!registered.has(tag))
      throw new TypeError(`Editor descriptor <${tag}> has no component in the engine`);
    if (!isSourceId(`${descriptor.idPrefix}-1`)) {
      throw new TypeError(
        `Editor descriptor <${tag}>: idPrefix "${descriptor.idPrefix}" does not make valid ids`,
      );
    }
    const ids = (descriptor.templates ?? []).map((template) => template.id);
    if (ids.some((id, i) => !TEMPLATE_ID.test(id) || ids.indexOf(id) !== i)) {
      throw new TypeError(`Editor descriptor <${tag}>: template ids must be distinct kebab-case names`);
    }
    byTag.set(tag, descriptor);
  }
  const styleTemplates = options.styleTemplates ?? [];
  // Catalogs that load later go before the host's, which may override them.
  const i18nWith = (later: readonly MessageCatalog[]) =>
    createI18n({
      catalogs: [
        ...editorMessages,
        ...engineMessages,
        ...options.descriptors.flatMap((d) => d.messages ?? []),
        ...later,
        ...styleTemplates.flatMap((template) => template.catalogs ?? []),
        ...(options.catalogs ?? []),
      ],
    });
  let i18n = i18nWith([]);
  let later: readonly MessageCatalog[] = [];
  const addMessages = (catalogs: readonly MessageCatalog[]): void => {
    const added = catalogs.filter((catalog) => !later.includes(catalog));
    if (added.length === 0) return;
    later = [...later, ...added];
    i18n = i18nWith(later);
  };
  let menus: Promise<void> | null = null;
  const t = (namespace: string, key: string, params?: MessageParams): string =>
    i18n.t(locale, namespace, key, params);
  /** A name the kit labels where its catalogs have the message `<prefix><name>`: a ready style, a font. */
  const kitLabel =
    (prefix: string) =>
    (name: string): string => {
      const label = t(EDITOR_NAMESPACE, `${prefix}${name}`);
      return label === `${prefix}${name}` ? name : label;
    };
  const manifestOf = (tag: string): ComponentManifest | null =>
    byTag.get(tag)?.manifest ?? registered.get(tag) ?? null;
  const salt = sessionSalt();

  const figureText = (drawing: string, lang: string): string => {
    const items = readDrawing(drawing);
    return items === null ? '' : drawingText(items, lang, i18n.translator(lang, FIGURE_NAMESPACE));
  };
  const musicText = (notation: string, kind: MusicKind, lang: string): string => {
    const { music } = readMusic(notation);
    return music === null ? '' : musicInWords(music, kind, lang, i18n.translator(lang, MUSIC_NAMESPACE));
  };

  /**
   * The language around the element `id` of a document: what the elements it is in say last; the author's without a
   * document, or where none says it.
   */
  const languageAround = (source: string | undefined, id: string | null): string => {
    let found = '';
    const walk = (ranges: readonly ElementRange[], around: string): void => {
      for (const { startTag, children } of ranges) {
        if (id !== null && attributeValue(startTag, 'id') === id) found ||= around;
        walk(children, attributeValue(startTag, 'lang') || around);
      }
    };
    if (source !== undefined) walk(elementTree(source), '');
    return found || locale;
  };

  const textsFor = (manifest: ComponentManifest, lang: () => string) => ({
    message: (key: string, fallback: string, params?: MessageParams) => {
      const message = t(manifest.messages, key, params);
      return message === key ? fallback : message;
    },
    unset: t(EDITOR_NAMESPACE, 'inspector.unset'),
    untitled: (n: number) => t(EDITOR_NAMESPACE, 'inspector.untitled', { n }),
    region: (n: number) => t(EDITOR_NAMESPACE, 'field.region', { n }),
    point: (n: number) => t(EDITOR_NAMESPACE, 'field.point', { n }),
    variant: t(EDITOR_NAMESPACE, 'inspector.variant'),
    styleTemplate: t(EDITOR_NAMESPACE, 'inspector.styleTemplate'),
    sameAsDocument: t(EDITOR_NAMESPACE, 'inspector.styleTemplate.inherit'),
    picture: (el: ElementNode) => {
      const { tag, attrs } = el;
      if (tag === 'img') return attrs.alt ?? '';
      const place = attrs.lang || lang();
      const made = () =>
        tag === MUSIC_TAG
          ? musicText(textContent(el), musicKindOf(attrs.kind), place)
          : figureText(textContent(el), place);
      return attrs.alt?.trim() || made();
    },
  });

  /** Templates usable at `scope` (and for `tag` at the component scope), labelled in the authoring locale. */
  const templateOptions = (scope: StyleScope, tag?: string): InspectorOption[] =>
    styleTemplates
      .filter(
        (template) =>
          template.scopes.includes(scope) &&
          (tag === undefined || template.components === undefined || template.components.includes(tag)),
      )
      .map((template) => {
        const label = t(template.messages, 'label');
        return { value: template.name, label: label === 'label' ? template.name : label };
      });

  const labelOf = (tag: string): string => {
    const descriptor = byTag.get(tag);
    if (descriptor === undefined) return tag;
    const label = t(descriptor.manifest.messages, descriptor.label);
    return label === descriptor.label ? tag : label;
  };

  const pointsOf = (node: ElementNode): number | null => {
    const manifest = registered.get(node.tag);
    if (manifest?.graded !== true || isUngradedElement(manifest, node.attrs)) return null;
    const n = Object.hasOwn(node.attrs, 'points') ? Number(node.attrs.points) : Number.NaN;
    return Number.isFinite(n) && n > 0 ? n : DEFAULT_POINTS;
  };

  /** An element's own id, or null without one (or with an empty one). */
  const ownId = (node: ElementNode): string | null =>
    Object.hasOwn(node.attrs, 'id') && node.attrs.id !== '' ? (node.attrs.id ?? null) : null;

  /**
   * The Check elements of a page's content (or a document's without pages), each with its questions, as the engine
   * resolves them (`planChecks`): a `for` keeps the graded questions of the page it names. And the automatic ones: the
   * questions of each run of text that none has, two or more.
   */
  const checksOf = (
    content: readonly Node[],
  ): { readonly checks: OutlineCheck[]; readonly automatic: (readonly string[])[] } => {
    const questions = new Set<string>();
    const collect = (nodes: readonly Node[]): void => {
      for (const node of nodes) {
        if (node.type !== 'element') continue;
        const manifest = registered.get(node.tag);
        const id = ownId(node);
        if (manifest === undefined) collect(node.children);
        else if (isGradedQuestion(manifest, node.attrs) && id !== null) questions.add(id);
      }
    };
    collect(content);
    const tree: CheckTree<Node> = {
      tag: (node) => (node.type === 'element' ? node.tag : null),
      children: (node) => (node.type === 'element' ? node.children : []),
      component: (node) => {
        const manifest = node.type === 'element' ? registered.get(node.tag) : undefined;
        if (manifest === undefined || node.type !== 'element') return null;
        const graded = isGradedQuestion(manifest, node.attrs);
        return { id: ownId(node), graded, block: manifest.display === 'block' };
      },
      checkFor: (node) =>
        node.type === 'element' && Object.hasOwn(node.attrs, CHECK_FOR_ATTRIBUTE)
          ? checkFor(node.attrs[CHECK_FOR_ATTRIBUTE]).filter((id) => questions.has(id))
          : null,
      taskCheck: (node) => isElement(node, TASK_TAG) && Object.hasOwn(node.attrs, 'check'),
    };
    const { targets, uncovered } = planChecks(checkParts(content, tree));
    const checks = checkNodes(content, tree).map((node, k) => {
      const attrs = node.type === 'element' ? node.attrs : {};
      return {
        id: node.type === 'element' ? ownId(node) : null,
        label: Object.hasOwn(attrs, CHECK_LABEL_ATTRIBUTE) ? (attrs[CHECK_LABEL_ATTRIBUTE] ?? null) : null,
        targets: targets[k] ?? [],
        task: isElement(node, TASK_TAG),
      };
    });
    return { checks, automatic: uncovered.filter((run) => run.length > 1) };
  };

  /**
   * The last outline: an inspector asks for it on every render, for the same source. One made while formulas were still
   * unchecked is not kept: its counts change once the converter is there.
   */
  let outlined: { readonly source: string; readonly outline: Outline } | null = null;
  const outline = (source: string): Outline => {
    if (outlined?.source === source) return outlined.outline;
    const { issues, pending } = engine.validate(source);
    const idOf = (node: ElementNode) => (Object.hasOwn(node.attrs, 'id') ? (node.attrs.id ?? null) : null);
    /** The Check element of the page that checks a question, by the question's id. */
    type CheckOf = ReadonlyMap<string, string>;
    const entry = (node: ElementNode, checkOf: CheckOf): OutlineComponent => {
      const id = idOf(node);
      const counts = count(issues, (i) => id !== null && i.at.element === id);
      const check = (id === null ? undefined : checkOf.get(id)) ?? null;
      return { id, tag: node.tag, label: labelOf(node.tag), points: pointsOf(node), check, ...counts };
    };
    const components = (
      nodes: readonly Node[],
      checkOf: CheckOf,
      out: OutlineComponent[] = [],
    ): OutlineComponent[] => {
      for (const node of nodes) {
        if (node.type !== 'element') continue;
        if (registered.has(node.tag)) out.push(entry(node, checkOf));
        else components(node.children, checkOf, out);
      }
      return out;
    };
    const block = (
      kind: OutlineBlock['kind'],
      node: ElementNode | null,
      parts: readonly OutlineComponent[],
    ): OutlineBlock => {
      const ids = new Set(parts.flatMap((part) => (part.id === null ? [] : [part.id])));
      const points = sum(parts.map((part) => part.points));
      const label =
        node !== null ? labelOf(node.tag) : t(EDITOR_NAMESPACE, points === null ? 'block.text' : 'block.gap');
      return {
        kind,
        id: node === null ? null : idOf(node),
        tag: node?.tag ?? null,
        label,
        points,
        components: parts,
        ...count(issues, (i) => i.at.element !== null && ids.has(i.at.element)),
      };
    };
    const blocks = (content: readonly Node[], checkOf: CheckOf): OutlineBlock[] => {
      const out: OutlineBlock[] = [];
      let run: Node[] = [];
      const flush = () => {
        if (run.some((n) => n.type === 'element' || n.value.trim() !== ''))
          out.push(block('text', null, components(run, checkOf)));
        run = [];
      };
      for (const node of content) {
        if (node.type === 'element' && node.tag === COLUMNS_TAG) {
          // In reading order, as the surface numbers them: a layout is no block, what is in its columns is.
          flush();
          for (const column of node.children) {
            if (isElement(column, COLUMN_TAG)) out.push(...blocks(column.children, checkOf));
          }
        } else if (node.type === 'element' && CONTAINERS.has(node.tag)) {
          // Nor is a frame, a task, a sub-task or a step: what it holds is, its head aside.
          flush();
          out.push(...blocks(containerContent(node), checkOf));
        } else if (node.type === 'element' && node.tag === CHECK_TAG) {
          flush();
          const id = idOf(node);
          out.push({
            kind: 'check',
            id,
            tag: CHECK_TAG,
            label: t(EDITOR_NAMESPACE, 'block.check'),
            points: null,
            components: [],
            ...count(issues, (i) => id !== null && i.at.element === id),
          });
        } else if (node.type === 'element' && registered.get(node.tag)?.display === 'block') {
          flush();
          out.push(block('component', node, [entry(node, checkOf)]));
        } else {
          run.push(node);
        }
      }
      flush();
      return out;
    };
    /** The issues of the page or the reference sheet with this id. */
    const issuesOn = (id: string) => count(issues, (i) => i.at.page === id);
    const page = (
      id: string | null,
      label: string | null,
      content: readonly Node[],
      check = false,
    ): OutlinePage => {
      const { checks, automatic } = checksOf(content);
      const checkOf = new Map<string, string>();
      for (const one of checks) {
        if (one.id !== null) for (const target of one.targets) checkOf.set(target, one.id);
      }
      const list = blocks(content, checkOf);
      return {
        id,
        label,
        check,
        ...(id === null
          ? count(issues, (i) => i.at.page === null && i.at.tag !== null && i.at.tag !== DOC_TAG)
          : issuesOn(id)),
        components: components(content, checkOf),
        blocks: list,
        checks,
        automatic,
        points: sum(list.map((b) => b.points)),
      };
    };
    const attribute = (node: ElementNode, name: string) =>
      Object.hasOwn(node.attrs, name) ? (node.attrs[name] ?? null) : null;
    const nodes = parseHtml(source);
    const doc = nodes.find((n): n is ElementNode => isElement(n, DOC_TAG));
    const all = withoutRules(doc?.children ?? nodes);
    const content = all.filter((n): boolean => !isElement(n, REFERENCE_TAG));
    const references = all
      .filter((n): n is ElementNode => isElement(n, REFERENCE_TAG))
      .map((sheet): OutlineReference => {
        const id = attribute(sheet, 'id');
        return {
          id,
          label: attribute(sheet, 'label'),
          ...(id === null ? { errors: 0, warnings: 0 } : issuesOn(id)),
          components: components(sheet.children, new Map()),
          blocks: blocks(sheet.children, new Map()),
        };
      });
    const pages: OutlinePage[] = [];
    if (content.some((n) => isElement(n, PAGE_TAG))) {
      // Loose content between pages (an error) is listed as an implicit page where it has components.
      let loose: Node[] = [];
      const flush = () => {
        const entry = page(null, null, loose);
        if (entry.components.length > 0) pages.push(entry);
        loose = [];
      };
      for (const node of content) {
        if (!isElement(node, PAGE_TAG)) {
          loose.push(node);
          continue;
        }
        flush();
        const check = Object.hasOwn(node.attrs, PAGE_CHECK_ATTRIBUTE);
        pages.push(page(attribute(node, 'id'), attribute(node, 'label'), node.children, check));
      }
      flush();
    } else {
      pages.push(page(null, null, content));
    }
    const points = sum(pages.map((p) => p.points));
    const result = { pages, references, ...count(issues, () => true), points };
    if (pending !== true) outlined = { source, outline: result };
    return result;
  };

  /**
   * How authors know each component with an id, with its page's number when the document has pages, or its reference
   * sheet's number among the sheets: a block component directly on its page or sheet by the number of its block there
   * (the blocks of `outline`, which its card's head shows), any other by its number among the components of its type on
   * it (document order); `on` is null in a document without pages. The last source's names are kept.
   */
  type Name = {
    readonly n: number;
    readonly on: { readonly page: number } | { readonly sheet: number } | null;
  };
  let named: { readonly source: string; readonly names: Map<string, Name> } | null = null;
  const namesIn = (source: string): Map<string, Name> => {
    if (named?.source === source) return named.names;
    const names = new Map<string, Name>();
    const nodes = parseHtml(source);
    const all = withoutRules(nodes.find((n): n is ElementNode => isElement(n, DOC_TAG))?.children ?? nodes);
    const elements = (tag: string) => all.filter((n): n is ElementNode => isElement(n, tag));
    const pages = elements(PAGE_TAG);
    const set = (node: ElementNode, n: number, on: Name['on']) => {
      const id = Object.hasOwn(node.attrs, 'id') ? node.attrs.id : undefined;
      if (id === undefined || id === '' || names.has(id)) return;
      names.set(id, { n, on });
    };
    const inText = (nodes: readonly Node[], on: Name['on'], seen: Map<string, number>) => {
      for (const node of nodes) {
        if (node.type !== 'element') continue;
        if (!registered.has(node.tag)) {
          inText(node.children, on, seen);
          continue;
        }
        const n = (seen.get(node.tag) ?? 0) + 1;
        seen.set(node.tag, n);
        set(node, n, on);
      }
    };
    const blocks = (nodes: readonly Node[], on: Name['on']) => {
      const seen = new Map<string, number>();
      let block = 0;
      let text = false;
      const walk = (nodes: readonly Node[]) => {
        for (const node of nodes) {
          if (node.type === 'element' && node.tag === COLUMNS_TAG) {
            for (const column of node.children) {
              text = false;
              if (isElement(column, COLUMN_TAG)) walk(column.children);
            }
            text = false;
            continue;
          }
          if (node.type === 'element' && CONTAINERS.has(node.tag)) {
            text = false;
            walk(containerContent(node));
            text = false;
            continue;
          }
          // A Check element is a block of its own, as in `outline`.
          if (
            node.type === 'element' &&
            (node.tag === CHECK_TAG || registered.get(node.tag)?.display === 'block')
          ) {
            block++;
            text = false;
            set(node, block, on);
            continue;
          }
          // A text block starts with its first element or words, as in `outline`.
          if (!text && (node.type === 'element' || node.value.trim() !== '')) {
            block++;
            text = true;
          }
          inText([node], on, seen);
        }
      };
      walk(nodes);
    };
    if (pages.length === 0) {
      blocks(
        all.filter((n): boolean => !isElement(n, REFERENCE_TAG)),
        null,
      );
    }
    pages.forEach((page, i) => {
      blocks(page.children, { page: i + 1 });
    });
    elements(REFERENCE_TAG).forEach((sheet, i) => {
      blocks(sheet.children, { sheet: i + 1 });
    });
    named = { source, names };
    return names;
  };

  /**
   * `source` with fresh ids, none of them in `used` (which takes them), on pages, reference sheets and components without
   * one.
   */
  function withIds(source: string, used: Set<string>): string {
    const edits: Edit[] = [];
    for (const { tag, id, range } of scanRanges(source)) {
      if (id !== null && id.trim() !== '') continue;
      if (!FORMAT_IDS.has(tag) && !registered.has(tag)) continue;
      const prefix = byTag.get(tag)?.idPrefix ?? tag.replace(/^astl-/, '');
      const fresh = freshId(isSourceId(`${prefix}-1`) ? prefix : 'item', used);
      used.add(fresh);
      const written = range.startTag.attributes.find((a) => a.name === 'id');
      const at = range.startTag.start + 1 + tag.length;
      edits.push(
        written === undefined
          ? { start: at, end: at, text: ` id="${fresh}"` }
          : { start: written.start, end: written.end, text: `id="${fresh}"` },
      );
    }
    return applyEdits(source, edits);
  }

  /**
   * `html` (to insert into `source`) where each element of a type with a `companion` whose attribute is empty names
   * one: the first of `html` (a starter brings its own), else of `source`, else the one `withCompanion` adds.
   */
  function linkCompanions(html: string, source: string, used: ReadonlySet<string>): string {
    const edits: Edit[] = [];
    for (const { tag, range } of scanRanges(html)) {
      const companion = byTag.get(tag)?.companion;
      const other = companion === undefined ? undefined : byTag.get(companion.tag);
      if (companion === undefined || other === undefined) continue;
      if (attributeValue(range.startTag, companion.attribute)) continue;
      const first = (within: string) => scanElements(within).find((e) => e.tag === companion.tag && e.id)?.id;
      const value = first(html) ?? first(source) ?? freshId(other.idPrefix, used);
      const own = html.slice(range.start, range.end);
      const text = updateElement(own, { kind: 'attribute', name: companion.attribute, value });
      edits.push({ start: range.start, end: range.end, text });
    }
    return applyEdits(html, edits);
  }

  function instantiate(tag: string, source: string, templateId?: string, selection = ''): string {
    const descriptor = byTag.get(tag);
    if (descriptor === undefined) throw new TypeError(`No editor descriptor for <${tag}>`);
    const named = templateId === undefined ? null : descriptor.templates?.find((x) => x.id === templateId);
    if (named === undefined)
      throw new TypeError(`Editor descriptor <${tag}> has no template "${templateId}"`);
    const used = usedIds(source);
    const id = freshId(descriptor.idPrefix, used);
    const namespace = descriptor.manifest.messages;
    const html = (named?.template ?? descriptor.template)
      .replace(/\{\{t:([^}]+)\}\}/g, (_, key: string) => escapeHtml(t(namespace, key.trim())))
      .replace(/\{\{id\}\}/g, id)
      // Last: the author's text is never read for placeholders.
      .replace(/\{\{selection\}\}/g, () => escapeHtml(selection));
    for (const written of usedIds(html)) used.add(written);
    // A starter can hold more components (gaps and their word bank): those it writes without an id get fresh ones.
    return linkCompanions(withIds(html, used), source, used);
  }

  /** How a Check element of a page is named: its label in quotes, else by its number among the page's ("Check button 2"). */
  const checkName = (checks: readonly OutlineCheck[], id: string): string => {
    const index = checks.findIndex((check) => check.id === id);
    if (checks[index]?.task === true) return t(EDITOR_NAMESPACE, 'check.task');
    const label = checks[index]?.label?.trim() ?? '';
    return label === ''
      ? t(EDITOR_NAMESPACE, 'check.name', { n: index + 1 })
      : t(EDITOR_NAMESPACE, 'check.named', { label });
  };

  /**
   * The inspector model of a Check element: its button's text, and which questions of its page it checks, each by its
   * number among the questions of its type on the page, in page order ("Gap 2", "Closed question 1"); a question
   * another Check element has says which. Without the document, the questions its `for` names, by id.
   */
  const inspectCheck = (el: ElementNode, source: string | undefined): InspectorModel => {
    const id = ownId(el);
    const text = (key: string, params?: MessageParams) => t(EDITOR_NAMESPACE, key, params);
    const page =
      source === undefined || id === null
        ? undefined
        : outline(source).pages.find((p) => p.checks.some((check) => check.id === id));
    const own =
      page?.checks.find((check) => check.id === id)?.targets ?? checkFor(el.attrs[CHECK_FOR_ATTRIBUTE]);
    const seen = new Map<string, number>();
    const targets =
      page === undefined
        ? own.map((target): CheckTargetModel => ({ id: target, label: target, checked: true, other: null }))
        : page.components.flatMap((component): CheckTargetModel[] => {
            const manifest = manifestOf(component.tag);
            // An element with no points is not graded (an opinion): no check takes it.
            if (manifest === null || !isCheckable(manifest) || component.points === null) return [];
            const n = (seen.get(component.tag) ?? 0) + 1;
            seen.set(component.tag, n);
            if (component.id === null) return [];
            const by = component.check;
            return [
              {
                id: component.id,
                label: text('check.target', { type: component.label, n }),
                checked: own.includes(component.id),
                other: by !== null && by !== id ? checkName(page.checks, by) : null,
              },
            ];
          });
    return {
      tag: CHECK_TAG,
      id,
      label: text('block.check'),
      icon: 'check',
      fields: [
        {
          kind: 'attribute',
          control: 'text',
          name: CHECK_LABEL_ATTRIBUTE,
          label: text('check.labelField'),
          help: text('check.labelHelp'),
          value: Object.hasOwn(el.attrs, CHECK_LABEL_ATTRIBUTE)
            ? (el.attrs[CHECK_LABEL_ATTRIBUTE] ?? '')
            : '',
          required: false,
          accept: null,
        },
        {
          kind: 'check-targets',
          name: CHECK_FOR_ATTRIBUTE,
          label: text('check.targets'),
          help: text('check.targetsHelp'),
          targets,
        },
      ],
    };
  };

  /**
   * A badge's card: its text (a change replaces it whole), then its look: shape, fill and colour, the written value of
   * each or its default (the accent for the colour, which names no palette slot).
   */
  const inspectBadge = (el: ElementNode): InspectorModel => {
    const text = (key: string, params?: MessageParams) => t(EDITOR_NAMESPACE, key, params);
    const written = (name: string) => (Object.hasOwn(el.attrs, name) ? (el.attrs[name] ?? '') : '');
    const select = (
      name: string,
      options: readonly InspectorOption[],
      fallback: string,
    ): SelectFieldModel => {
      const value = written(name);
      return {
        kind: 'attribute',
        control: 'select',
        name,
        label: text(`badge.${name}`),
        help: null,
        value: options.some((option) => option.value === value) ? value : fallback,
        options,
      };
    };
    const named = (name: string, values: readonly string[]) =>
      values.map((value) => ({ value, label: text(`badge.${name}.${value}`) }));
    const palette = [
      { value: '', label: text('badge.palette.accent') },
      ...Array.from({ length: MAX_BADGE_PALETTE }, (_, i) => ({
        value: String(i + 1),
        label: text('style.color.swatch', { n: i + 1 }),
      })),
    ];
    return {
      tag: BADGE_TAG,
      id: ownId(el),
      label: text('block.badge'),
      icon: 'badge',
      fields: [
        {
          kind: 'text',
          name: 'text',
          label: text('badge.text'),
          help: text('badge.textHelp', { max: MAX_BADGE_LENGTH }),
          value: textContent(el),
        },
        select('shape', named('shape', BADGE_SHAPES), 'pill'),
        select('fill', named('fill', BADGE_FILLS), 'solid'),
        select('palette', palette, ''),
      ],
    };
  };

  /**
   * A figure's card: its drawing, its alt text (empty: the description made from the drawing, which the field shows then)
   * and the paper it stands on. Its caption is written on the page.
   */
  const inspectFigure = (el: ElementNode, source: string | undefined): InspectorModel => {
    const text = (key: string) => t(EDITOR_NAMESPACE, key);
    const id = ownId(el);
    const { alt = '', paper = '', lang } = el.attrs;
    const drawing = textContent(el);
    const place = lang || languageAround(source, id);
    return {
      tag: DRAWN_FIGURE_TAG,
      id,
      label: text('block.figure'),
      icon: 'figure',
      fields: [
        {
          kind: 'drawing',
          name: 'drawing',
          label: text('figure.change'),
          help: text('figure.changeHelp'),
          value: drawing,
          lang: place,
        },
        {
          kind: 'attribute',
          control: 'text',
          name: 'alt',
          label: text('picture.alt'),
          help: text('figure.altHelp'),
          value: alt,
          required: false,
          accept: null,
          multiline: true,
          placeholder: figureText(drawing, place),
        },
        paperField(text('paper.label'), paper),
      ],
    };
  };

  /**
   * Music's card: how it is drawn, its notation, and its alt text (empty: the description made from the notes, which the
   * field shows then). Its caption is written on the page.
   */
  const inspectMusic = (el: ElementNode, source: string | undefined): InspectorModel => {
    const text = (key: string) => t(EDITOR_NAMESPACE, key);
    const id = ownId(el);
    const { alt = '', lang } = el.attrs;
    const [notation, look] = [textContent(el), musicKindOf(el.attrs.kind)];
    const said = musicText(notation, look, lang || languageAround(source, id));
    return {
      tag: MUSIC_TAG,
      id,
      label: text('block.music'),
      icon: 'music',
      fields: [
        {
          kind: 'attribute',
          control: 'select',
          name: 'kind',
          label: text('music.kind'),
          help: null,
          value: look === 'staff' ? '' : look,
          options: MUSIC_KINDS.map((one) => ({
            value: one === 'staff' ? '' : one,
            label: text(`music.kind.${one}`),
          })),
        },
        {
          kind: 'music',
          name: 'music',
          label: text('music.notation'),
          help: text('music.notationHelp'),
          // Issues count its lines from the first one with something in it.
          value: notation.replace(BLANK_LINES, ''),
          look,
          alt: said === '' ? '' : alt.trim() || said,
        },
        {
          kind: 'attribute',
          control: 'text',
          name: 'alt',
          label: text('picture.alt'),
          help: text('music.altHelp'),
          value: alt,
          required: false,
          accept: null,
          multiline: true,
          placeholder: said,
        },
      ],
    };
  };

  /** What a figure or a page stands on; plain, the first, writes none. */
  const paperField = (label: string, written: string): SelectFieldModel => ({
    kind: 'attribute',
    control: 'select',
    name: PAPER_ATTRIBUTE,
    label,
    help: null,
    value: written !== 'plain' && (PAPERS as readonly string[]).includes(written) ? written : '',
    options: PAPERS.map((value, i) => ({
      value: i === 0 ? '' : value,
      label: t(EDITOR_NAMESPACE, `paper.${value}`),
    })),
  });

  /**
   * A task's card: its own number (empty: the next one), its difficulty, its own Check, its colour, its tags (a list of
   * texts, at most MAX_TASK_LABELS) and each tag's icon. Its instruction is written on the page.
   */
  const inspectTask = (el: ElementNode): InspectorModel => {
    const text = (key: string, params?: MessageParams) => t(EDITOR_NAMESPACE, key, params);
    const written = (name: string) => (Object.hasOwn(el.attrs, name) ? (el.attrs[name] ?? '') : '');
    const select = (name: string, options: readonly InspectorOption[]): SelectFieldModel => {
      const value = written(name);
      return {
        kind: 'attribute',
        control: 'select',
        name,
        label: text(`task.${name}`),
        help: null,
        value: options.some((option) => option.value === value) ? value : '',
        options,
      };
    };
    const tags = el.children.filter((child): child is ElementNode => isElement(child, TASK_LABEL_TAG));
    const icons = [
      { value: '', label: text('task.icon.none') },
      ...TASK_LABEL_ICONS.map((icon) => ({ value: icon, label: text(`task.icon.${icon}`) })),
    ];
    return {
      tag: TASK_TAG,
      id: ownId(el),
      label: text('block.task'),
      icon: 'task',
      fields: [
        {
          kind: 'attribute',
          control: 'number',
          name: 'number',
          label: text('task.number'),
          help: text('task.numberHelp'),
          value: written('number'),
          min: 1,
          max: null,
          step: '1',
          required: false,
        },
        select('level', [
          { value: '', label: text('task.level.none') },
          ...Array.from({ length: MAX_TASK_LEVEL }, (_, i) => ({
            value: String(i + 1),
            label: text(`task.level.${i + 1}`),
          })),
        ]),
        {
          kind: 'attribute',
          control: 'checkbox',
          name: 'check',
          label: text('task.check'),
          help: text('task.checkHelp'),
          checked: Object.hasOwn(el.attrs, 'check'),
        },
        {
          kind: 'attribute',
          control: 'checkbox',
          name: SCRATCHPAD_ATTRIBUTE,
          label: text('task.scratchpad'),
          help: text('task.scratchpadHelp'),
          checked: Object.hasOwn(el.attrs, SCRATCHPAD_ATTRIBUTE) && written(SCRATCHPAD_ATTRIBUTE) !== 'off',
        },
        select('palette', [
          { value: '', label: text('badge.palette.accent') },
          ...Array.from({ length: MAX_BADGE_PALETTE }, (_, i) => ({
            value: String(i + 1),
            label: text('style.color.swatch', { n: i + 1 }),
          })),
        ]),
        {
          kind: 'text-list',
          tag: TASK_LABEL_TAG,
          label: text('task.tags'),
          help: text('task.tagsHelp', { max: MAX_TASK_LABELS }),
          values: tags.map((tag) => textContent(tag)),
          max: MAX_TASK_LABELS,
          multiline: false,
        },
        ...(tags.length === 0
          ? []
          : [
              {
                kind: 'child-choice' as const,
                tag: TASK_LABEL_TAG,
                attribute: 'icon',
                control: 'select' as const,
                label: text('task.tagIcons'),
                help: null,
                children: tags.map((tag, index) => {
                  const value = Object.hasOwn(tag.attrs, 'icon') ? (tag.attrs.icon ?? '') : '';
                  return {
                    index,
                    id: null,
                    label: textContent(tag).trim() || text('task.tagEmpty'),
                    value: icons.some((icon) => icon.value === value) ? value : '',
                    options: icons,
                  };
                }),
              },
            ]),
      ],
    };
  };

  /** The Check element that checks the question `id` in `source`, with its name, or null. */
  const checkedBy = (source: string, id: string): { readonly id: string; readonly name: string } | null => {
    for (const page of outline(source).pages) {
      const by = page.components.find((component) => component.id === id)?.check ?? null;
      if (by !== null) return { id: by, name: checkName(page.checks, by) };
    }
    return null;
  };

  return {
    engine,
    locale,
    descriptors: [...byTag.values()],
    elements: options.elements ?? [],
    styleTemplates,
    urlPolicy: strictUrlPolicy(options.urlPolicy ?? isSafeUrl),
    fonts: (options.fonts ?? DEFAULT_FONTS).map((font) => normalFont(font, kitLabel('style.font.'))),
    styles: readyStyles(options.styles ?? DEFAULT_STYLES, kitLabel('style.preset.')),
    uploadAsset: options.uploadAsset ?? null,
    pickPicture: options.pickPicture ?? null,
    mathNotation: options.mathNotation ?? 'both',
    descriptor: (tag) => byTag.get(tag) ?? null,
    templates: (tag) => byTag.get(tag)?.templates ?? [],
    t,
    figureText,
    musicText,
    loadMenuMessages: () =>
      (menus ??= Promise.resolve(options.menuMessages?.() ?? []).then(addMessages, (error: unknown) => {
        menus = null;
        console.error(error);
      })),
    addMessages,
    instantiate,
    withCompanion(tag, source, id) {
      const companion = byTag.get(tag)?.companion;
      if (companion === undefined || !byTag.has(companion.tag)) return null;
      const doc = elementTree(source).find((range) => range.name === DOC_TAG);
      if (doc === undefined) return null;
      const pages = doc.children.filter((range) => range.name === PAGE_TAG);
      const sheet = doc.children.find((range) => range.name === REFERENCE_TAG);
      const elements = scanRanges(source);
      // The page an element plays on: the document without pages (or for an element on none).
      const pageOf = (range: ElementRange) =>
        pages.find((page) => page.start <= range.start && range.end <= page.end) ?? doc;
      const companionsOf = (page: ElementRange) =>
        elements.flatMap((e) =>
          e.tag === companion.tag && e.id && page.start <= e.start && e.end <= page.end ? [e.id] : [],
        );
      const named = (range: ElementRange) => attributeValue(range.startTag, companion.attribute) ?? '';
      const target = elements.find(
        (e) =>
          e.tag === tag &&
          (id === undefined ? !companionsOf(pageOf(e.range)).includes(named(e.range)) : e.id === id),
      );
      if (target === undefined) return null;
      const page = pageOf(target.range);
      const own = companionsOf(page);
      if (own.includes(named(target.range))) return null;
      const [first] = own;
      const added = first === undefined ? instantiate(companion.tag, source) : '';
      const value = first ?? scanElements(added).find((e) => e.tag === companion.tag)?.id ?? '';
      const html = source.slice(target.start, target.end);
      // At the end of the page, or of the content before the reference sheets.
      const at = (page === doc ? sheet?.start : undefined) ?? page.endTag?.start ?? page.end;
      return applyEdits(source, [
        {
          start: target.start,
          end: target.end,
          text: updateElement(html, { kind: 'attribute', name: companion.attribute, value }),
        },
        { start: at, end: at, text: added },
      ]);
    },
    inspect(elementHtml, source) {
      const el = firstElement(parseHtml(elementHtml));
      if (el === null) return null;
      if (el.tag === CHECK_TAG) return inspectCheck(el, source);
      if (el.tag === BADGE_TAG) return inspectBadge(el);
      if (el.tag === TASK_TAG) return inspectTask(el);
      if (el.tag === DRAWN_FIGURE_TAG) return inspectFigure(el, source);
      if (el.tag === MUSIC_TAG) return inspectMusic(el, source);
      const manifest = manifestOf(el.tag);
      if (manifest === null) return null;
      const templates = templateOptions('component', el.tag);
      // Another component of the document, scanned and parsed only when a field asks for it.
      const find = (id: string): ElementNode | null => {
        if (source === undefined || id === '') return null;
        const at = scanElements(source).find((e) => e.id === id);
        return at === undefined ? null : firstElement(parseHtml(source.slice(at.start, at.end)));
      };
      const model = inspectorModel(
        el,
        manifest,
        byTag.get(el.tag) ?? null,
        textsFor(manifest, () => el.attrs.lang || languageAround(source, ownId(el))),
        templates,
        find,
      );
      const id = ownId(el);
      const by =
        source === undefined || id === null || !isGradedQuestion(manifest, el.attrs)
          ? null
          : checkedBy(source, id);
      return by === null ? model : { ...model, checkedBy: by };
    },
    inspectDocument(source) {
      // The scanner, as `update` uses it: the document is the first start tag (and no full parse per keystroke).
      const tokens = tokenize(source);
      const start = tokens.find((tag) => tag.type === 'start');
      if (start?.name !== DOC_TAG) return null;
      const written = attributeValue(start, STYLE_TEMPLATE_ATTRIBUTE);
      const paper = attributeValue(start, PAPER_ATTRIBUTE);
      const templates = templateOptions('document');
      const tasks = tokens.filter((tag) => tag.type === 'start' && tag.name === TASK_TAG);
      const fields: InspectorFieldModel[] = [];
      /** One of `values`, of which the first is the default: it writes none. */
      const select = (name: string, values: readonly string[], key: string, help: string | null): void => {
        const value = attributeValue(start, name) ?? '';
        fields.push({
          kind: 'attribute',
          control: 'select',
          name,
          label: t(EDITOR_NAMESPACE, key),
          help: help === null ? null : t(EDITOR_NAMESPACE, help),
          value: values.indexOf(value) > 0 ? value : '',
          options: values.map((one, i) => ({
            value: i === 0 ? '' : one,
            label: t(EDITOR_NAMESPACE, `${key}.${one}`),
          })),
        });
      };
      if (templates.length > 0 || written !== null) {
        const root = element(DOC_TAG, written === null ? {} : { [STYLE_TEMPLATE_ATTRIBUTE]: written });
        const label = t(EDITOR_NAMESPACE, 'inspector.documentStyle');
        const unset = t(EDITOR_NAMESPACE, 'inspector.styleTemplate.default');
        fields.push(styleTemplateField(root, label, unset, templates));
      }
      // The paper of every page without one of its own.
      fields.push(paperField(t(EDITOR_NAMESPACE, 'paper.pages'), paper ?? ''));
      // How tasks are numbered, once there is a task to number (or the document says it).
      if (tasks.length > 0 || attributeValue(start, TASK_NUMBERING_ATTRIBUTE) !== null)
        select(TASK_NUMBERING_ATTRIBUTE, TASK_NUMBERINGS, 'task.numbering', null);
      select(SCRATCHPAD_ATTRIBUTE, SCRATCHPAD_SWITCH, 'scratchpad', 'scratchpad.help');
      // What a formula does on the scratchpads, while there is one: the document's, or a task's own.
      if (
        attributeValue(start, SCRATCHPAD_ATTRIBUTE) !== 'off' ||
        attributeValue(start, SCRATCHPAD_GRAPHS_ATTRIBUTE) !== null ||
        tasks.some((task) => (attributeValue(task, SCRATCHPAD_ATTRIBUTE) ?? 'off') !== 'off')
      )
        select(SCRATCHPAD_GRAPHS_ATTRIBUTE, SCRATCHPAD_SWITCH, 'scratchpadGraphs', 'scratchpadGraphs.help');
      return { tag: DOC_TAG, id: null, label: t(EDITOR_NAMESPACE, 'inspector.document'), icon: null, fields };
    },
    update: (html, change) =>
      updateElement(html, change, (tag) =>
        (manifestOf(tag)?.children ?? []).flatMap((child) => (child.place === 'lead' ? [child.tag] : [])),
      ),
    validate: (source) => engine.validate(source),
    describe(issue, source, options) {
      const { id } = issue.params;
      const at =
        source !== undefined &&
        issue.namespace !== ENGINE_NAMESPACE &&
        id === issue.at.element &&
        typeof id === 'string'
          ? namesIn(source).get(id)
          : undefined;
      const name =
        at === undefined
          ? undefined
          : at.on === null || options?.page === false
            ? String(at.n)
            : 'page' in at.on
              ? t(EDITOR_NAMESPACE, 'issue.onPage', { n: at.n, page: at.on.page })
              : t(EDITOR_NAMESPACE, 'issue.inReference', { n: at.n, sheet: at.on.sheet });
      const named = name === undefined ? issue : { ...issue, params: { ...issue.params, id: name } };
      const own = t(named.namespace, named.code, named.params);
      return own === named.code ? engine.describe(named, locale) : own;
    },
    assignIds: (source) => withIds(source, usedIds(source)),
    setPageCheck: (source, check, page) => setPageCheckSource(source, check, 0, page)?.source ?? source,
    outline,
    async preview(source, options) {
      const result = await engine.compile(source, { salt });
      if (!result.ok) return { ok: false, issues: result.issues };
      return {
        ok: true,
        view: result.view,
        metadata: result.metadata,
        checker: localChecker(engine, result.key, options?.policy),
        issues: result.issues,
      };
    },
  };
}
