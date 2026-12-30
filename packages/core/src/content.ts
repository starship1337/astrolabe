/**
 * The rich-text allow-list of content format 1, shared by the engine (sanitiser, view guard) and the player
 * (defensive pass when mounting a view). One list, so both sides can never disagree.
 */
import type { UrlPolicy } from './engine.js';

/**
 * A horizontal rule: a block that holds nothing, read as a separator, wherever a paragraph may be. It is drawn as its
 * top border, so an author's border styles (colour, style, width), `width` and `margin` are its look.
 */
export const RULE_TAG = 'hr';

export const BLOCK_TAGS: ReadonlySet<string> = new Set([
  'p',
  'h2',
  'h3',
  'h4',
  'ul',
  'ol',
  'li',
  'blockquote',
  RULE_TAG,
]);

/**
 * A figure or a graph drawn by the author: a picture as `img` is, wherever one may stand (text, captions, cells, a
 * frame's or a task's head, help, the inline children of components such as prompts and options), never in a text-only
 * child, a badge or a hand-drawn mark (`PLACEMENT_INVALID`: it goes whole, as what it holds is nothing to read). A
 * source has the drawing (`@astl/core/drawing`) in it as text, a view in its attribute `drawing`; one that cannot be
 * read, or none, is `FIGURE_DRAWING_INVALID`, and the figure goes. Its `id` (required) is for editors: no view holds
 * it. `alt` describes it: without one, or with a blank one, the view has a description put together from what is drawn,
 * in the language of its place, so that a view always has one. `paper` puts it on lines, squares or dots (PAPERS).
 */
export const DRAWN_FIGURE_TAG = 'astl-figure';

/**
 * Music written by the author, which the player draws: a picture too, wherever a drawn figure may stand, and out of
 * place it goes whole. A source has the notation in it as text, ABC as `@astl/core/music` reads it (its `<` written
 * `&lt;`), a view in its attribute `music`, no more of it than is drawn. A sign that is not, a bar not as long as its
 * metre and words without a note are told with their line (`MUSIC_SIGN`, `MUSIC_BAR`, `MUSIC_WORDS`) and the rest is
 * drawn; without a note or a sign that can be, it is `MUSIC_INVALID` and goes. Its `id` (required) is for editors: no
 * view holds it. `alt` describes it as a drawn figure's does, put together from the notes where the author wrote none.
 */
export const MUSIC_TAG = 'astl-music';
/**
 * How music is drawn: on a staff, with its clef and key (the default); as a rhythm, notes and bar lines without a staff,
 * whatever their pitch; or as a rhythm in the line of text, as large as the letters around it: a metre, a single note.
 */
export const MUSIC_KINDS = ['staff', 'rhythm', 'inline'] as const;
export type MusicKind = (typeof MUSIC_KINDS)[number];
/** What music has in a view besides `lang`, `dir` and `style`: its `kind` only where it is not on a staff. */
export const MUSIC_ATTRIBUTES: readonly string[] = ['music', 'alt', 'kind'];

/** A picture (`img`, `astl-figure`, `astl-music`) is inline, so it can sit in text, prompts, options and cards. */
export const INLINE_TAGS: ReadonlySet<string> = new Set([
  'strong',
  'em',
  'b',
  'i',
  'u',
  's',
  'sub',
  'sup',
  'code',
  'mark',
  'span',
  'a',
  'br',
  'img',
  DRAWN_FIGURE_TAG,
  MUSIC_TAG,
]);

/** The pictures of rich text. What they show is said by their `alt`; they hold nothing. */
export const PICTURE_TAGS: ReadonlySet<string> = new Set(['img', DRAWN_FIGURE_TAG, MUSIC_TAG]);
/** Selects them in content. */
export const PICTURES: string = [...PICTURE_TAGS].join();
/**
 * The pictures drawn round where they open a block: the speaker's in a bubble, a step's in the look `pictures`. Music is
 * none of them: it is read as the words around it are, so it stays with them.
 */
export const ROUND_PICTURE_TAGS: ReadonlySet<string> = new Set(['img', DRAWN_FIGURE_TAG]);

/**
 * A picture with a caption: a block directly in a page (or the document), holding exactly one picture (PICTURE_TAGS)
 * and at most one `figcaption` (rich inline text), nothing else. A `figcaption` anywhere else is unwrapped.
 */
export const FIGURE_TAG = 'figure';
export const CAPTION_TAG = 'figcaption';

/**
 * A table: a block wherever a figure may be (a page, the document, a column, a frame, a task, a rich block, help). Its
 * `caption` (optional, first) holds rich inline text; then rows (`tr`) in a head (`thead`, optional, once, before the
 * bodies) and bodies (`tbody`), or directly in the table as HTML allows; a row holds cells, `th` (a header: `scope`)
 * and `td`, both with `colspan` and `rowspan`. Cells hold inline content: text, formatting, pictures and inline
 * components. Every row covers the same columns, spans included, and no span reaches past the rows of its part
 * (`TABLE_INVALID`); at most MAX_TABLE_COLUMNS columns and MAX_TABLE_ROWS rows (`TABLE_TOO_LARGE`).
 */
export const TABLE_TAG = 'table';
export const TABLE_CAPTION_TAG = 'caption';
export const TABLE_HEAD_TAG = 'thead';
export const TABLE_BODY_TAG = 'tbody';
export const TABLE_ROW_TAG = 'tr';
export const TABLE_HEADER_CELL_TAG = 'th';
export const TABLE_CELL_TAG = 'td';
/** Every tag of a table, the table's own included. */
export const TABLE_TAGS: ReadonlySet<string> = new Set([
  TABLE_TAG,
  TABLE_CAPTION_TAG,
  TABLE_HEAD_TAG,
  TABLE_BODY_TAG,
  TABLE_ROW_TAG,
  TABLE_HEADER_CELL_TAG,
  TABLE_CELL_TAG,
]);
/** Room for a periodic table: its 18 groups and a header cell for each period. */
export const MAX_TABLE_COLUMNS = 20;
export const MAX_TABLE_ROWS = 50;
/** What a header cell heads: `scope`. */
export const TABLE_SCOPES = ['row', 'col', 'rowgroup', 'colgroup'] as const;

/** Dropped together with their content: active content, embeds, media and form controls. */
export const REMOVED_WITH_CONTENT: ReadonlySet<string> = new Set([
  'script',
  'style',
  'template',
  'iframe',
  'object',
  'embed',
  'noscript',
  'svg',
  'video',
  'audio',
  'form',
  'input',
  'select',
  'textarea',
  'button',
]);

/**
 * Attributes allowed on every content element. `style` goes through the allow-list of `declarations.ts` at each side
 * that reads it. `class` is not here on purpose: it exists in sources only, and the engine inlines it.
 */
export const CONTENT_ATTRIBUTES: ReadonlySet<string> = new Set(['lang', 'dir', 'style']);

/** A source attribute naming named styles (`<astl-style name>`); no view ever holds it. */
export const CLASS_ATTRIBUTE = 'class';

/** What `inertStyles` renames `style` to. */
export const INERT_STYLE = 'data-astl-style';

const START_TAG = /<[a-z](?:[^<>"']|"[^"]*"|'[^']*')*>/gi;
const STYLE_IN_TAG = /"[^"]*"|'[^']*'|(\s)style\s*=/gi;

/**
 * The HTML with every `style` attribute under another name, for parsing. Under a strict CSP any HTML parser reports a
 * `style` attribute as a violation the moment it meets one, in a template or a DOMParser document too (seen in Chromium
 * on all of them), though nothing in those documents is ever drawn. Only start tags change, never text or values.
 */
export const inertStyles = (html: string): string =>
  html.replace(START_TAG, (tag) =>
    tag.replace(STYLE_IN_TAG, (found, space?: string) =>
      space === undefined ? found : `${space}${INERT_STYLE}=`,
    ),
  );

/**
 * A rule, first in `<astl-doc>`: `name` and `label` (a named style, applied with `class`) or `for` (every element of
 * that tag), with its declarations in `style`. Sources only: the engine inlines it.
 */
export const STYLE_TAG = 'astl-style';

/** A layout: 2 to 4 columns directly on a page or in the document, wrapping by themselves; no nesting. */
export const COLUMNS_TAG = 'astl-columns';
/** One column of a layout: blocks, figures and block components, as a page holds them. */
export const COLUMN_TAG = 'astl-column';
export const MIN_COLUMNS = 2;
export const MAX_COLUMNS = 4;

/**
 * A frame: a box that groups text and components under an optional title, directly on a page, in the document or in a
 * column, never in another frame (`BOX_NESTED`). `astl-box-title` (optional, first) holds inline text (formatting, a
 * badge, a picture, whose `alt` then names the frame); `astl-box-tag` (optional, right after the title or first) a
 * second, outlined part of it; then content as a page holds it: blocks, figures, block components, Check elements, and
 * a layout unless the frame stands in a column (two layout levels at most). Its questions grade as they would outside
 * it. Its look: `title-place`, `variant`, `icon` and `palette` 1 to 8.
 */
export const BOX_TAG = 'astl-box';
export const BOX_TITLE_TAG = 'astl-box-title';
export const BOX_LABEL_TAG = 'astl-box-tag';
/** Where the title stands: at the top inside (default), on the top border, in a pill across it, in a tab above it. */
export const BOX_TITLE_PLACES = ['inside', 'border', 'pill', 'tab'] as const;
/**
 * A border (default), a tint with no border, a card with a soft shadow (for tinted pages), a sticky note (a yellow or
 * the palette's tint, tape on top, tilted a little on the page) or a sketch (a border drawn as if by hand).
 */
export const BOX_VARIANTS = ['outline', 'soft', 'card', 'note', 'sketch'] as const;
export const BOX_ICONS = ['info', 'tip', 'warning', 'book', 'pencil', 'checklist', 'star'] as const;

/**
 * The paper behind a frame, a page, or every page of a document that has none of its own (`paper`): plain (the default),
 * ruled lines, squares or dots, drawn by the player. A frame without paper covers the paper of its page.
 */
export const PAPERS = ['plain', 'lines', 'squares', 'dots'] as const;
export type Paper = (typeof PAPERS)[number];
export const PAPER_ATTRIBUTE = 'paper';

/** What a drawn figure has in a view besides `lang`, `dir` and `style`; a source writes `id`, `alt` and `paper`. */
export const DRAWN_FIGURE_ATTRIBUTES: readonly string[] = ['drawing', 'alt', PAPER_ATTRIBUTE];

/** The look of a frame in a view; besides them it keeps `lang`, `dir` and `style`, as any element of rich text. */
export const BOX_ATTRIBUTES: readonly string[] = [
  'title-place',
  'variant',
  'icon',
  'palette',
  PAPER_ATTRIBUTE,
];

/**
 * A task: a numbered exercise of a page, directly on a page, in the document, in a column or in a frame, never in
 * another task (`TASK_NESTED`). `astl-instruction` (optional, first) holds inline text (formatting, a badge, a picture;
 * no component); up to MAX_TASK_LABELS `astl-tag`s after it, each a short label with an optional `icon`; then content
 * as a page holds it, `astl-subtask`s among it (each a lettered part, a page's content in it, `level` A to D). Its `id`
 * is required: its Check (`check`, one for all its graded questions) is addressed by it. Its number comes from the
 * document's `task-numbering` (`page`, the default, `doc` or `none`), or its own `number`; the view always says the
 * number it shows. `level` 1 to MAX_TASK_LEVEL is a difficulty mark; `palette` 1 to 8 colours the number. `scratchpad`
 * gives it a scratchpad of its own, in a player that has them.
 */
export const TASK_TAG = 'astl-task';
export const INSTRUCTION_TAG = 'astl-instruction';
export const TASK_LABEL_TAG = 'astl-tag';
export const SUBTASK_TAG = 'astl-subtask';
/**
 * Whether there is a scratchpad, in a player that has them (`<astl-player scratchpad>`), one of `SCRATCHPAD_SWITCH`. On
 * `astl-doc`, `on` by default: one for the whole document, at hand on every page and the student's alone. On
 * `astl-task`, `off` by default and written bare: one of its own at the task's foot, which goes with the answers of a
 * hand-in. The two may stand together.
 */
export const SCRATCHPAD_ATTRIBUTE = 'scratchpad';
/**
 * On `astl-doc`, one of `SCRATCHPAD_SWITCH`: whether a formula typed for the axes on a scratchpad draws its graph (`on`,
 * the default), or drawing it is left to the student, for a document in which that is their task.
 */
export const SCRATCHPAD_GRAPHS_ATTRIBUTE = 'scratchpad-graphs';
/** A view writes neither where it is the default. */
export const SCRATCHPAD_SWITCH = ['on', 'off'] as const;
export const TASK_ATTRIBUTES: readonly string[] = [
  'number',
  'level',
  'check',
  'palette',
  SCRATCHPAD_ATTRIBUTE,
];
export const TASK_LABEL_ICONS = ['pair', 'group', 'notebook'] as const;
export const SUBTASK_LEVELS = ['A', 'B', 'C', 'D'] as const;
export const MAX_TASK_LEVEL = 3;
export const MAX_TASK_LABELS = 3;
/** How the tasks of a document are numbered (`task-numbering` on `astl-doc`): on each page anew, through it, or not. */
export const TASK_NUMBERINGS = ['page', 'doc', 'none'] as const;
export const TASK_NUMBERING_ATTRIBUTE = 'task-numbering';

/**
 * Steps: the stages of making something, of an experiment or of a worked example, numbered from 1 in their order. A
 * block where a frame may stand (directly on a page, in the document, a column, a task or a sub-task) or in a frame,
 * never in other steps (`STEPS_NESTED`). It holds `astl-step`s, at least one, after an optional `astl-materials` (what to
 * get ready: text, lists and pictures, shown in a box beside the steps, or above them where there is no room), and nothing
 * else (`STEPS_INVALID`). A step leads with an optional `astl-step-title`, inline text (formatting, a badge, a picture; no
 * component), then holds text, figures, tables, block components, diagrams, charts and Check elements; its questions
 * grade as they would on the page. Its look:
 * - `list` (the default): the numbers in circles down the side;
 * - `pictures`: the steps in a row joined by arrows, each under the picture that opens it, drawn round;
 * - `strip`: the titles in a row of arrow-shaped boxes, then a card per step, in the step's `palette` colour, 1 to 8
 *   (without one, a colour by its place: 1, 3, 5, 6, 7, then 2, 4, 8 and from 1 again).
 * Where a row does not fit, `pictures` and `strip` run down the page.
 */
export const STEPS_TAG = 'astl-steps';
export const MATERIALS_TAG = 'astl-materials';
export const STEP_TAG = 'astl-step';
export const STEP_TITLE_TAG = 'astl-step-title';
export const STEPS_VARIANTS = ['list', 'pictures', 'strip'] as const;
export type StepsVariant = (typeof STEPS_VARIANTS)[number];
/** What steps carry in a view besides `lang`, `dir` and `style`, as in a source; a step carries its `palette`. */
export const STEPS_ATTRIBUTES: readonly string[] = ['variant'];
export const STEP_ATTRIBUTES: readonly string[] = ['palette'];

/**
 * A speech bubble: what one person or character says. A block where a frame may stand (directly on a page, in the
 * document, a column, a task or a sub-task), in a frame or in a step. It holds text as a paragraph does (formatting,
 * badges, marks, formulas, pictures and inline components, a line break between its lines), whose questions grade as
 * they would in a paragraph. `speaker` is the name shown with it; a picture the text opens with (ROUND_PICTURE_TAGS)
 * is the speaker's own, shown round beside the bubble, over the name. Who speaks is read out before the words, so a
 * bubble has a name or a picture with an `alt` (else `BUBBLE_SPEAKER_MISSING`, a warning). `side` says where the speaker
 * stands, `start` (the default) or `end`: two people talking stand on the two sides. `palette`, 1 to 8, colours the
 * bubble.
 */
export const BUBBLE_TAG = 'astl-bubble';
export const BUBBLE_SIDES = ['start', 'end'] as const;
export type BubbleSide = (typeof BUBBLE_SIDES)[number];
/** What a bubble carries in a view besides `lang`, `dir` and `style`, as in a source. */
export const BUBBLE_ATTRIBUTES: readonly string[] = ['speaker', 'side', 'palette'];

/**
 * A margin note: a short aside beside what it is about (a hint, a tip, what to get ready, a question on the side). A
 * block where a frame may stand (directly on a page, in the document, a column, a task or a sub-task), in a frame or in
 * a step, never in another note. It holds what a step holds after its title: rich content, components included, whose
 * questions grade as they would on the page, but no layout, frame, task or steps. On a wide player it stands in the
 * margin of its page, on a narrow one in the text.
 *
 * `for` is the id of what it is about, on the same page: any element but a formula, outside components and other notes,
 * which may then have an `id` although no other element of rich text may. In the view the note comes right after the
 * block that element is in or is, so it is read after it, and `for` and that `id` are opaque. Without `for`, or with one
 * that names nothing there (`NOTE_TARGET_UNKNOWN`, a warning), the note stays where it is written, beside the block
 * before it.
 * `kind` gives the note its label, icon and colour; `palette`, 1 to 8, another colour.
 */
export const NOTE_TAG = 'astl-note';
export const NOTE_FOR_ATTRIBUTE = 'for';
export const NOTE_KINDS = ['hint', 'tip', 'materials'] as const;
export type NoteKind = (typeof NOTE_KINDS)[number];
/** What a note carries besides `lang`, `dir` and `style`; in a view `for` is opaque. */
export const NOTE_ATTRIBUTES: readonly string[] = ['kind', NOTE_FOR_ATTRIBUTE, 'palette'];

/**
 * A badge: a number or a short text in a shape (a lesson number in a shield, a level pill, a tag). Inline, in text as
 * an inline component sits there, outside the children of components and never in a link or another badge; a rich
 * block's content (a callout's) may hold one. It holds plain text, at most MAX_BADGE_LENGTH characters
 * (`BADGE_TOO_LONG`, a warning). Its `id` (required) is for editors: no view holds it. Its look: `shape` (default
 * `pill`), `fill` (default `solid`) and `palette`, 1 to 8 (the author palette; without it the look's accent).
 */
export const BADGE_TAG = 'astl-badge';
export const BADGE_SHAPES = ['pill', 'circle', 'square', 'shield', 'tag'] as const;
export type BadgeShape = (typeof BADGE_SHAPES)[number];
export const BADGE_FILLS = ['solid', 'soft', 'outline'] as const;
export type BadgeFill = (typeof BADGE_FILLS)[number];
/** The look of a badge in a view; besides them it keeps `lang`, `dir` and `style`, as any element of rich text. */
export const BADGE_ATTRIBUTES: readonly string[] = ['shape', 'fill', 'palette'];
export const MAX_BADGE_PALETTE = 8;
export const MAX_BADGE_LENGTH = 24;

/**
 * A hand-drawn mark around words: a circle around them (the default), an underline, two underlines, a wavy underline, a
 * box, a stroke through them or a highlighter's stroke behind them. Inline, where a badge may stand (in text, outside the children of
 * components, in a rich block's content), never in a link, a badge or another mark (`PLACEMENT_INVALID`); it holds text
 * and formatting, never a component, a link, a badge or a mark. Its `id` (required) is for editors and seeds the
 * mark's wobble: a view holds a number made from it with the host secret, as an opaque id is (`seed`), never the id.
 * Its look: `shape` and `palette`, 1 to 8 (the author palette; without it the look's accent, and for a highlight the
 * note colour).
 */
export const INK_TAG = 'astl-ink';
export const INK_SHAPES = ['circle', 'underline', 'double', 'wavy', 'box', 'strike', 'highlight'] as const;
export type InkShape = (typeof INK_SHAPES)[number];
/** The look of a mark in a view, and the number that seeds its wobble; a source writes `shape` and `palette`. */
export const INK_ATTRIBUTES: readonly string[] = ['shape', 'palette', 'seed'];

/**
 * A diagram: boxes (`astl-node`) joined by arrows or lines, laid out by the player from its `shape`, never from
 * coordinates, so it fits any screen. A block where a frame may stand (directly on a page, in the document, a column, a
 * frame, a task or a sub-task), outside components and help (`PLACEMENT_INVALID`); it holds nodes and nothing else
 * (`DIAGRAM_INVALID`), at least its shape's MIN_DIAGRAM_NODES and at most MAX_DIAGRAM_NODES (`DIAGRAM_TOO_FEW_NODES`,
 * `DIAGRAM_TOO_MANY_NODES`). Its `id` (required) is for editors and seeds the sketch's wobble: a view holds a number made
 * from it with the host secret (`seed`), as a hand-drawn mark's, never the id. Its look: `variant`.
 *
 * A node holds what a table's data cell holds: rich text, inline components and at most one block component, whose
 * questions grade as they would on the page. Its `id` (optional) is what other nodes' `parent` names; its look:
 * `palette`, 1 to 8. The shapes:
 * - `chain`: the nodes in a row, each joined to the next by an arrow (a column, arrows down, where the row does not fit);
 * - `cycle`: the nodes round a circle from the top, clockwise, each joined to the next and the last to the first;
 * - `tree`: the first node is the root; a node without `parent` hangs on the root, a node with one on the node it names,
 *   at most MAX_DIAGRAM_DEPTH levels below the root (`DIAGRAM_TOO_DEEP`);
 * - `tchart`: two columns, each headed by a node without `parent`; every other node names its head in `parent`
 *   (`DIAGRAM_TCHART_INVALID`);
 * - `radial`: the first node in the middle, the others round it, each joined to it by a line;
 * - `mindmap`: a tree drawn round its first node, the centre, its branches on both sides; a node of more than
 *   MAX_MINDMAP_TEXT characters is a warning (`DIAGRAM_NODE_LONG`): a map wants words.
 * A `parent` that names no other node of the diagram is `DIAGRAM_PARENT_UNKNOWN`, parents that come round again (the
 * root's included) `DIAGRAM_PARENT_LOOP`. The shapes without branches leave `parent` aside, so a tree that becomes a chain
 * and a tree again keeps its branches. In a view the nodes stand in reading order (a tree's or a map's from its first
 * node, depth first, siblings in source order; a T-chart's column by column), each with its `level` below the first
 * where the shape has levels; no view holds a node's `id` or `parent`.
 */
export const DIAGRAM_TAG = 'astl-diagram';
export const DIAGRAM_NODE_TAG = 'astl-node';
export const DIAGRAM_SHAPES = ['chain', 'cycle', 'tree', 'tchart', 'radial', 'mindmap'] as const;
export type DiagramShape = (typeof DIAGRAM_SHAPES)[number];
/** Drawn plain (the default) or by hand, each stroke with a little wobble from the diagram's `seed`. */
export const DIAGRAM_VARIANTS = ['plain', 'sketch'] as const;
export type DiagramVariant = (typeof DIAGRAM_VARIANTS)[number];
/** The fewest nodes each shape takes. */
export const MIN_DIAGRAM_NODES: Readonly<Record<DiagramShape, number>> = {
  chain: 2,
  cycle: 3,
  tree: 2,
  tchart: 2,
  radial: 3,
  mindmap: 2,
};
export const MAX_DIAGRAM_NODES = 40;
/** The most levels a tree or a mind map has below its first node. */
export const MAX_DIAGRAM_DEPTH = 3;
/** The most characters of text in a mind map's node before a warning. */
export const MAX_MINDMAP_TEXT = 60;
/** What a diagram carries in a view besides `lang`, `dir` and `style`; a source writes `id`, `shape` and `variant`. */
export const DIAGRAM_ATTRIBUTES: readonly string[] = ['shape', 'variant', 'seed'];
/** What a node carries in a view besides `lang`, `dir` and `style`; a source writes `id`, `parent` and `palette`. */
export const DIAGRAM_NODE_ATTRIBUTES: readonly string[] = ['palette', 'level'];

/**
 * A chart drawn from a table: a block where a diagram may stand, holding exactly one table and nothing else
 * (`CHART_TABLE_MISSING` without one; text, another element or a second table in it, `CHART_INVALID`). The table is the
 * chart's data and its text alternative at once: its caption is the chart's title; its first row heads the columns with
 * header cells, the first naming the categories and each further one a series; each further row is a category, its
 * first cell the category's name and each further cell the series' value there. A value is a number as the document's
 * language writes it (`2,5` in Polish), or a number gap (`astl-gap type="number"`) alone, whose bar, point or row of
 * icons the student draws by typing, or nothing at all. A span, a row of another length, a first row that is no row of
 * headers or no row of data is `CHART_INVALID`; a value cell holding anything else `CHART_VALUE_INVALID`; more than
 * MAX_CHART_SERIES series `CHART_TOO_MANY_SERIES`, and a pie or a pictogram takes one. Its `id` (required) is for
 * editors and seeds the sketch's wobble: a view holds a number made from it with the host secret (`seed`), as a
 * diagram's, never the id. Its attributes:
 * - `type`: `bar` (the default; `orientation="horizontal"` lays the bars across, the names above them), `line`, `pie`,
 *   `pictogram` (each `icon`, a circle, a square or a star, standing for `per` units, the last one cut for a remainder);
 * - the value axis: `min` and `max` (from the data by default, rounded to the step), `step` (its ticks and grid lines),
 *   each a number written with a dot, and `unit`, shown with the axis's title; `min` not below `max`, or a step that is
 *   not above zero or does not divide the range, is `CHART_RANGE_INVALID`, and a value outside them a warning
 *   (`CHART_VALUE_OUT_OF_RANGE`);
 * - `values`: `shown` (the default: the numbers on the bars, points and rows of icons, a pie's shares) or `none`;
 * - `data`: where the table stands: under the chart (`shown`, the default), behind a button (`toggle`) or for assistive
 *   technology only (`hidden`); a chart with a gap shows its table (`CHART_GAP_HIDDEN`), where the student types;
 * - `variant`: `plain` or `sketch` (drawn by hand, hatched).
 * A pie's or a pictogram's value is never negative (`CHART_VALUE_NEGATIVE`), and a pie holds no gap (`CHART_GAP_IN_PIE`):
 * its shares would show the answer.
 */
export const CHART_TAG = 'astl-chart';
export const CHART_TYPES = ['bar', 'line', 'pie', 'pictogram'] as const;
export type ChartType = (typeof CHART_TYPES)[number];
export const CHART_ORIENTATIONS = ['vertical', 'horizontal'] as const;
export type ChartOrientation = (typeof CHART_ORIENTATIONS)[number];
export const CHART_VALUE_MODES = ['shown', 'none'] as const;
export const CHART_DATA_MODES = ['shown', 'toggle', 'hidden'] as const;
export type ChartDataMode = (typeof CHART_DATA_MODES)[number];
export const CHART_ICONS = ['circle', 'square', 'star'] as const;
export type ChartIcon = (typeof CHART_ICONS)[number];
/** Drawn plain (the default) or by hand, hatched, each stroke with a little wobble from the chart's `seed`. */
export const CHART_VARIANTS = ['plain', 'sketch'] as const;
export const MAX_CHART_SERIES = 8;
/** What a chart carries in a view besides `lang`, `dir` and `style`; a source writes all but `seed`, and `id`. */
export const CHART_ATTRIBUTES: readonly string[] = [
  'type',
  'orientation',
  'min',
  'max',
  'step',
  'unit',
  'values',
  'data',
  'icon',
  'per',
  'variant',
  'seed',
];

/**
 * A formula in MathML: inline, wherever inline formatting may stand (text, captions, cells, a frame's or a task's head,
 * help, the inline children of components such as prompts and options), never in a text-only child, a badge or a
 * hand-drawn mark (`PLACEMENT_INVALID`: it goes with its content, as its text alone would read wrong). It holds the
 * MathML Core subset of `@astl/core/mathml`; `display="block"` sets it on a line of its own.
 */
export const MATH_TAG = 'math';
export const MATH_DISPLAYS = ['inline', 'block'] as const;
export type MathDisplay = (typeof MATH_DISPLAYS)[number];

/**
 * A formula in LaTeX, `\ce{}` and `\pu{}` for chemistry included: where a `math` element may stand, holding the LaTeX
 * as text. The engine turns it into a `math` element (with the engine option `latex`), so a view holds MathML only.
 * `display="block"` sets it on a line of its own.
 */
export const LATEX_TAG = 'astl-latex';
/** What a LaTeX formula may carry besides `lang`, `dir`, `style` and `class`, as any element of rich text. */
export const LATEX_ATTRIBUTES: readonly string[] = ['display'];

/**
 * Extra attributes allowed on specific rich-text elements. A picture: `src` and `alt` (required; `alt=""` marks
 * decoration), `width` and `height` (positive integers, so the layout does not jump while it loads). A badge: its look.
 */
export const TAG_ATTRIBUTES: Readonly<Record<string, readonly string[]>> = {
  a: ['href'],
  ol: ['start'],
  img: ['src', 'alt', 'width', 'height'],
  [DRAWN_FIGURE_TAG]: DRAWN_FIGURE_ATTRIBUTES,
  [MUSIC_TAG]: MUSIC_ATTRIBUTES,
  [BADGE_TAG]: BADGE_ATTRIBUTES,
  [INK_TAG]: INK_ATTRIBUTES,
  [DIAGRAM_TAG]: DIAGRAM_ATTRIBUTES,
  [DIAGRAM_NODE_TAG]: DIAGRAM_NODE_ATTRIBUTES,
  [CHART_TAG]: CHART_ATTRIBUTES,
  [BOX_TAG]: BOX_ATTRIBUTES,
  [TASK_TAG]: TASK_ATTRIBUTES,
  [TASK_LABEL_TAG]: ['icon'],
  [SUBTASK_TAG]: ['level'],
  [STEPS_TAG]: STEPS_ATTRIBUTES,
  [STEP_TAG]: STEP_ATTRIBUTES,
  [BUBBLE_TAG]: BUBBLE_ATTRIBUTES,
  [NOTE_TAG]: NOTE_ATTRIBUTES,
  [TABLE_HEADER_CELL_TAG]: ['scope', 'colspan', 'rowspan'],
  [TABLE_CELL_TAG]: ['colspan', 'rowspan'],
};

/** The attribute of a rich-text element that holds a URL, checked by the URL policy. */
export const URL_ATTRIBUTES: Readonly<Record<string, string>> = { a: 'href', img: 'src' };

/**
 * Attributes the document element may carry in a source. Its `paper` and `task-numbering` reach the view through its
 * pages (each page's paper, the tasks' numbers).
 */
export const DOC_ATTRIBUTES: readonly string[] = [
  'format',
  'lang',
  'dir',
  'kind',
  'style',
  'style-template',
  'task-numbering',
  SCRATCHPAD_ATTRIBUTE,
  SCRATCHPAD_GRAPHS_ATTRIBUTE,
  PAPER_ATTRIBUTE,
];

/**
 * What a document is, its `kind`: the view a reader starts in, never how it grades. An `exercise` (the default when
 * absent) starts with one page at a time; a `book` with two pages side by side (1-2, 3-4, ...) where the player is wide
 * enough, turning them a spread at a time. In either the reader can switch between the two. Practice and test are not
 * kinds: they are policies over any kind (policy.ts).
 */
export const DOC_KINDS = ['exercise', 'book'] as const;
export type DocKind = (typeof DOC_KINDS)[number];
export const DEFAULT_DOC_KIND: DocKind = 'exercise';
/**
 * `check` (boolean): in practice the page has a Check of its own ("Check this page"), which checks all its questions at
 * once and then shows the page's help (its hints stay on offer from the start). A page with help and without it gets
 * that Check all the same, and a warning (`PAGE_HELP_UNCHECKED`).
 */
export const PAGE_CHECK_ATTRIBUTE = 'check';
/** Attributes a page may carry; in a view, `paper` is the page's own or its document's, absent when plain. */
export const PAGE_ATTRIBUTES: readonly string[] = [
  'id',
  'label',
  'lang',
  'dir',
  'style',
  PAGE_CHECK_ATTRIBUTE,
  PAPER_ATTRIBUTE,
];

/**
 * Attributes a reference sheet (`astl-reference`) may carry, each as on a page; `label`, its name in the list of sheets
 * and its heading, is required, as its `id` is.
 *
 * A sheet stands directly in the document, beside its pages or its content, any number of them; elsewhere it is
 * `REFERENCE_NESTED`. It holds what a page holds except anything to answer (`fitsReference`): a question, a word bank, a
 * task, a Check and help are `REFERENCE_QUESTION`. A view holds the sheets after the pages, open to students from the
 * start, so a sheet never holds an answer. They are no pages: only `metadata.references` counts them.
 */
export const REFERENCE_ATTRIBUTES: readonly string[] = [
  'id',
  'label',
  'lang',
  'dir',
  'style',
  PAPER_ATTRIBUTE,
];

/** Most attributes one element may carry in a source (beyond it: SOURCE_TOO_COMPLEX, checked before parsing). */
export const MAX_ATTRIBUTES_PER_ELEMENT = 256;

/** Deepest element nesting a source may have (beyond it: SOURCE_TOO_DEEP). */
export const MAX_NESTING_DEPTH = 100;

const SAFE_SCHEMES: ReadonlySet<string> = new Set(['http', 'https', 'mailto']);

/** The default URL policy: absolute `http:`, `https:` and `mailto:` URLs (tabs and newlines ignored, as browsers do). */
export function isSafeUrl(url: string): boolean {
  const scheme = /^([a-z][a-z0-9+.-]*):/i.exec(url.replace(/[\t\n\r]/g, '').trim());
  return scheme !== null && SAFE_SCHEMES.has((scheme[1] ?? '').toLowerCase());
}

/**
 * A host's URL policy as engines, players and the authoring kit use it: a URL passes only when the policy returns
 * `true`. A policy that throws, or returns anything else (the Promise of an async function, say), blocks the URL.
 */
export function strictUrlPolicy(policy: UrlPolicy): UrlPolicy {
  if (policy === isSafeUrl) return isSafeUrl;
  return (url, context) => {
    try {
      return policy(url, context) === true;
    } catch {
      return false;
    }
  };
}
