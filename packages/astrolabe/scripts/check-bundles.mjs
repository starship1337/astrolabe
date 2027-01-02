// The script-tag bundles in dist/cdn/, checked through Vite's manifest over static and dynamic imports. Minifying
// renames functions, so the markers are module paths from the source maps and string literals that survive
// minification.
// - Nothing reachable from astrolabe-player.js (HTML + backend) is answer logic: no engine, parse5 or component
//   definition. astrolabe.js must reach every marker, otherwise the markers are stale and the check proves nothing.
// - Neither player bundle reaches the authors' editor (TipTap, an editor package). astrolabe-editor.js reaches all of
//   it, so the markers are not stale, and TipTap only through a dynamic import: it is fetched when an <astl-editor>
//   creates its own surface, never for one with another editor.
// - ProseMirror, the engine of that surface, is under one thing more: the editor of a student's formatted answer (the
//   long answer's writing.ts). It is in no first load and in no element's chunk: only these two dynamic imports bring
//   it, the second with the first formatted answer a student has to write.
// - No chunk imports an entry: a page that loads astrolabe.js?v=2 would get a second instance of it.
// - Elements are lazy: no entry loads an element.ts up front, each built-in has its own chunk.
// - Element chunks carry their type's student strings only (messages/ui/<locale>.json), never the authoring catalog
//   (messages/<locale>.json: issue codes, editor and template keys). astrolabe.js reaches the authoring catalogs
//   through the definitions, otherwise the marker is stale.
// - The insert menus' descriptions (messages/menu/<locale>.json) are in no first load: astrolabe-editor.js reaches
//   them through a dynamic import only.
// - The style allow-list (core's declarations.ts) is in the player's first load only behind a dynamic import: it comes
//   with the views that have styles or layouts. astrolabe-player.js must reach it, or the marker is stale.
// - The style form, the style rules, the help form (help for students in the inspector), the rubric form (the grading of
//   an open answer there) and the dialog an author draws a figure in, with its board, are outside the editor's first load
//   and in no player: a dynamic import brings them. astrolabe-editor.js must reach them, or the markers are stale.
// - The player's help for students (hints, checks of one interaction, feedback, explanations: player/help.ts) is in
//   its first load only behind a dynamic import: it comes with the views that offer help. astrolabe-player.js must
//   reach it, or the marker is stale.
// - The player's rubrics (what a student compares an open answer with: player/rubric.ts) are in its first load only
//   behind a dynamic import: they come with the views that have any. astrolabe-player.js must reach them, or the marker
//   is stale.
// - The points a teacher gives open answers (player/teacher-points.ts) are in the player's first load only behind a
//   dynamic import: they come with the policies that have them. astrolabe-player.js must reach them, or the marker is
//   stale.
// - The player's books (spreads of two pages and their turn: player/book.ts) are in its first load only behind a
//   dynamic import: they come with the views that are books. astrolabe-player.js must reach them, or the marker is
//   stale.
// - The player's table of contents (player/contents.ts) is in its first load only behind a dynamic import: it comes
//   with the players that show it. astrolabe-player.js must reach it, or the marker is stale.
// - The player's reference sheets (player/reference.ts) are in its first load only behind a dynamic import: they come
//   with the views that have any. astrolabe-player.js must reach them, or the marker is stale.
// - The player's hand-drawn marks (their look and their drawing: player/ink.ts) are in its first load only behind a
//   dynamic import: they come with the views that have marks. astrolabe-player.js must reach them, or the marker is
//   stale.
// - The player's diagrams and mind maps (their layout and drawing: player/diagram.ts) are in its first load only behind
//   a dynamic import: they come with the views that have them. astrolabe-player.js must reach them, or the marker is
//   stale.
// - The player's charts (their drawing: player/chart.ts, and the numbers and axis they read with core's numbers.ts and
//   chart-scale.ts) are in its first load only behind a dynamic import: they come with the views that have them.
//   astrolabe-player.js must reach them, or the marker is stale.
// - The figures an author drew (player/figure.ts, with the pictures of drawings) are in the player's first load only
//   behind a dynamic import: they come with the views that have any, without the board. astrolabe-player.js must reach
//   them, or the marker is stale.
// - The music an author wrote (player/music.ts, how it is drawn in player/src/music/ and the notation it is read from,
//   core's music.ts) is in the player's first load only behind a dynamic import: it comes with the views that have some.
//   astrolabe-player.js must reach it, or the markers are stale.
// - The player's steps (their list and how a row of them fits: player/steps.ts) are in its first load only behind a
//   dynamic import: they come with the views that have them. astrolabe-player.js must reach them, or the marker is
//   stale.
// - The player's speech bubbles (who speaks and their look: player/bubbles.ts) are in its first load only behind a
//   dynamic import: they come with the views that have them. astrolabe-player.js must reach them, or the marker is
//   stale.
// - The player's margin notes (their place, their arrows and their look: player/notes.ts) are in its first load only
//   behind a dynamic import: they come with the views that have them. astrolabe-player.js must reach them, or the marker
//   is stale.
// - The player's words around fields in running text (player/words.ts) are in its first load only behind a dynamic
//   import: they come with the views of components. astrolabe-player.js must reach them, or the marker is stale.
// - The player's words tied by a no-break space (player/ties.ts) are in its first load only behind a dynamic import:
//   they come with the views that have one. astrolabe-player.js must reach them, or the marker is stale.
// - The player's formulas (their cleaning and look: player/math.ts) are in its first load only behind a dynamic import:
//   they come with the views that hold formulas, and with help. astrolabe-player.js must reach them, or the marker is
//   stale. The LaTeX converter (Temml) is in no player: astrolabe.js and astrolabe-editor.js reach it only through a
//   dynamic import, with their first formula.
// - The player's scratchpad (player/scratchpad.ts) is in its first load only behind a dynamic import: it comes with the
//   players that have one. astrolabe-player.js must reach it, or the marker is stale.
// - The player's board (player/src/board/) is in no player's first load, nor in the scratchpad's module: it comes with
//   the drawing element, with an opened scratchpad and with the first drawing a student makes in a formatted answer.
//   astrolabe-player.js must reach it, or the marker is stale. An answer brings neither the board nor the pictures of
//   drawings up front.
// - The board's axes and graphs (player/src/board/graphs.ts, with core's graph.ts) load with the first axes on a board,
//   and its figures (player/src/board/figures.ts, with core's figure.ts) with the first figure, not with the board. The
//   board must reach both, or the marker is stale.
// - The player's clock (player/clock.ts) is in its first load only behind a dynamic import: it comes with the tests that
//   have a deadline. astrolabe-player.js must reach it, or the marker is stale.
// - What the player keeps in the browser (player/saved.ts) is in its first load only behind a dynamic import: it comes
//   with the players that have `persist`. astrolabe-player.js must reach it, or the marker is stale.
// - astrolabe.standalone.js (vite.standalone.config.ts) is one classic script for pages that load nothing else: it
//   parses as a script (no import or export) and names no chunk, no dynamic import and no source map.
// - Budgets: the first loads of astrolabe-player.js and astrolabe-editor.js (without TipTap), what each element adds to
//   the player's (the drawing element with its board has a budget of its own), what the first axes and the first figure
//   add to a board, what styles and layouts, the help, rubrics, a teacher's points, books, the table of contents,
//   reference sheets, the scratchpad (closed and opened), the clock, what `persist` keeps, the editor of a formatted
//   answer (and the first drawing in one), hand-drawn marks, diagrams, charts, drawn figures, music, steps, speech
//   bubbles, margin notes, the words around fields, tied words and formulas add to it, and astrolabe.standalone.js.
// Prints raw and gzip sizes. Exits 1 on a problem.
import { existsSync, readFileSync } from 'node:fs';
import { Script } from 'node:vm';
import { gzipSync } from 'node:zlib';

const dist = new URL('../dist/cdn/', import.meta.url);
const read = (file) => readFileSync(new URL(file, dist));
/** Chunk records by manifest key: `file`, `isEntry`, `imports` and `dynamicImports` (keys), `src`. */
const manifest = JSON.parse(read('.vite/manifest.json'));

/** Source map entries that are answer logic. */
const ANSWER_SOURCES = [
  ['engine sources', /\/engine\/src\//],
  ['parse5', /\/parse5\//],
  ['a component definition', /\/definitions?\.ts$/],
];
/** Literals from the engine (HMAC ids, localChecker, createEngine), parse5 and the in-browser compiler. */
const ANSWER_TEXTS = [
  'HMAC',
  'localChecker: invalid answer key',
  'Engine secret must be',
  'eof-in-tag',
  'astrolabe-in-browser-key',
];
/** A component's element module: lazy, never in a first load. */
const ELEMENT = /\/components\/src\/([a-z][a-z0-9-]*)\/element\.ts$/;
/** A component's authoring catalog: the student strings are in messages/ui/ instead. */
const AUTHORING_CATALOG = /\/components\/src\/[a-z][a-z0-9-]*\/messages\/[^/]+\.json$/;
/** A type's insert menu descriptions: loaded when a menu opens, never in a first load. */
const MENU_CATALOG = /\/components\/src\/[a-z][a-z0-9-]*\/messages\/menu\/[^/]+\.json$/;
const KIB = 1024;
const BUDGETS = {
  // 90 / 30 until 2026-10-29: the group palette took the player to 29.9 KiB gzip, and pictures, the URL policy and
  // open answers belong in the first load too. 32 gzip until 2026-11-06: what every view needs to know of styles and
  // layouts (inertStyles, finding them, the import of their module, the walk through columns) came to 32.2 KiB, with
  // raw down to 94.6. 96 / 32.25 until 2026-11-13: what every view needs to know of help for students (the policy's
  // help fields and their defaults, the checker's hint request and its problems, the check of one interaction, finding
  // help in a view and the import of its module) came to 97.3 / 33.1. The module itself comes with the views that
  // offer help (`help` below). 98 / 33.25 until 2026-11-15: what every view needs to know of books (whether a view is
  // one, the pages a spread shows, its steps and counter, the import of their module) came to 98.5 / 33.6. The module
  // itself comes with books (`book` below). 99 / 33.75 until 2026-12-03: practice that checks each question on its own
  // (no Check at the foot without one for everything, the overall result the help module composes, a page's own check)
  // came to 99.1 / 33.8. 99.5 / 34 until 2026-12-03: checks for several questions (a Check element's check of its
  // questions, `player.check` of a check's id, the player's view keeping the check, the controller's check of several
  // elements) came to 101.9 / 34.6. 102 / 34.75 until 2026-12-03: a narrow player's padding (two steps from its own
  // width, which it measures with a ResizeObserver) came to 102.8 / 35.0. 103 / 35 until 2026-12-04: where a question's
  // hint goes (`hint-position`, the player's part of it) came to 103.0 / 35.0, 0.01 over each. 103.5 / 35.25 until
  // 2026-12-06: what every view needs to know of badges (keeping one in the cleaning, finding one to load the module of
  // styles, leaving it out of the elements) and the format's own constants for them came to 103.8 / 35.3. 104 / 35.5
  // until 2026-12-06: the table of contents (`page-nav`, the import of its module, its place in the chrome, the room it
  // takes from a spread) and the bar's pages with nothing to answer came to 105.1 / 35.7. The module itself comes
  // with the players that show it (`contents` below). 105.5 / 36 until 2026-12-06: frames (keeping one and its title
  // and tag in the cleaning, collecting what it holds, the rows of its questions in it, the core's rule for Check
  // elements in one) came to 106.0 / 36.1. 106.5 / 36.25 until 2026-12-06: tasks (keeping one, its instruction, tags
  // and sub-tasks in the cleaning, collecting what it holds, the rows of its questions in it, the row of a task's own
  // Check) came to 108.0 / 36.7. 108.5 / 37 until 2026-12-06: worked examples (an element's `example`, no slot and
  // nothing to count for one, the player numbering the questions without them) came to 108.8 / 37.0, a few bytes over.
  // 109.5 / 37.25 until 2026-12-06: tables (keeping one, its caption, head, bodies, rows and cells in the cleaning, the
  // view's tables asking for the module of styles, their name in en and pl) came to 110.1 / 37.4. 110.5 / 37.75 until
  // 2026-12-06: the reader's view of a book (`book-view`, `book-choice`, the switch's place in the header, the event's
  // name) came to 110.6 / 37.6. The rest of it comes with books (`book` below). 111 / 37.75 until 2026-12-07: the
  // token `note` in every theme and the frame's two new looks in the format came to 110.9 / 37.8. 111.5 / 38 until
  // 2026-12-07: a slow check's and hand-in's waiting look (the ring in place of the button's name, its words in en and
  // pl, the timer around the checker's call) and a turned page's top brought into view came to 112.5 / 38.2. 113 /
  // 38.5 until 2026-12-07: hand-drawn marks (keeping one in the cleaning, its shapes in the format, the import of
  // their module) came to 113.0 / 38.4, a few bytes over. The rest of them comes with their views (`ink` below).
  // 113.5 / 38.5 until 2026-12-07: two pages or one in every view of several pages (the book module's import for any
  // of them, its start by kind, the contents' fold) and the player's custom state `spread` came to 113.2 / 38.5, a few
  // bytes over. 113.5 / 38.75 until 2026-12-07: the arrow keys turning the pages (`page-keys`, the roles that keep them)
  // and a host's own switch (`book-switch`, the state `spread-fits`) came to 114.6 / 39.0. 115 / 39.25 until
  // 2026-12-08: the canvas measuring its room (`data-tight`, no longer a size container) came to 115.4 / 39.2.
  // 115.5 / 39.25 until 2026-12-08: the canvas as one column that its content never widens came to 115.4 / 39.3.
  // 115.5 / 39.5 until 2026-12-08: the import of the words around fields in running text, which a view of components
  // starts with its elements, came to 115.6 / 39.3. The rest of them comes with the views (`words` below).
  // 116 / 39.5 until 2026-12-09: elements an attribute leaves ungraded (core's rule, read by the hand-in's count of
  // empty answers, which skips an opinion) came to 116.2 / 39.6. 116.5 / 39.75 until 2026-12-09: formulas (the
  // cleaning's place for them, whose module comes with the views that hold them, and the import of that module) came
  // to 116.9 / 39.8. The rest of them comes with their views (`math` below). 117 / 40 until 2026-12-10: diagrams and
  // mind maps (keeping one and its boxes in the cleaning, their shapes and limits in the format, the import of their
  // module) came to 118.2 / 40.2. The rest of them comes with their views (`diagram` below). 118.5 / 40.5 until
  // 2026-12-10: charts (keeping one and its table in the cleaning, their types, modes and nine issue codes in the
  // format, their editor's attributes, the import of their module) came to 119.6 / 40.7. The rest of them comes with
  // their views (`chart` below). 120 / 41 until 2026-12-22: reference sheets (keeping one in the cleaning beside the
  // pages, collecting what it holds apart from the exercise, which components fit one, the import of their module and
  // its place in the chrome, the arrow keys and announcements under an open dialog) came to 121.1 / 41.3. The rest of
  // them comes with their views (`reference` below). 121.5 / 41.5 until 2026-12-23: drawings (their slot kind and its
  // limit, a list of words as an attribute, the three pens in every theme, the board's place among the lazy elements)
  // came to 122.1 / 41.6. The board itself comes with its element (`drawing` below). 122.5 / 41.75 until 2026-12-23:
  // the scratchpad (its attribute, what is on it kept in the snapshot, its place in the chrome, the room it takes from
  // the contents and a spread, the import of its module) and messages said in any open dialog, an element's too, came to
  // 123.7 / 42.1. The rest of it comes with the players that have one (`scratchpad` below). 124 / 42.25 until
  // 2026-12-23: "Start over" asking before written and drawn answers go, a restored attempt's order, the snapshot kept
  // as the page goes out of sight and the word that nothing is kept came to 125.5 / 42.7. What `persist` keeps comes
  // with the players that have it (`saved` below). 126 / 42.75 until 2026-12-23: formatted answers (their slot kind and
  // its limit) came to 125.6 / 42.8. 126 / 43 until 2026-12-24: slots that count together as items (their verdicts
  // passed on to the elements, and kept when another item changes) came to 126.1 / 42.9. 126.5 / 43 until 2026-12-24:
  // steps (keeping them, their parts and their titles in the cleaning, each step a run of its own in the check rule,
  // their looks and two issue codes in the format, the import of their module) came to 127.3 / 43.4. The rest of them
  // comes with their views (`steps` below). 127.5 / 43.5 until 2026-12-24: rubrics (their names and five issue codes in
  // the format, when the policy shows them, the place for a model answer in an element's context, a checker's rubrics
  // handed on, what a result says of comparing, the import of their module) came to 129.3 / 44.1. The rest of them comes
  // with their views (`rubric` below). 129.5 / 44.25 until 2026-12-27: a scratchpad for each numbered task (theirs in the
  // snapshot and in what is handed in, a task worked on one counted as answered, `getScratchpads`, the text of a view as
  // it came) came to 130.5 / 44.5. 130.75 / 44.75 until 2026-12-27: figures an author draws (their name in the format,
  // keeping one in the cleaning, the import of their module) came to 131.4 / 44.9. The rest of them comes with the views
  // that have any (`drawn` below). 131.5 raw until 2026-12-28: an author's say in the scratchpads (two names in the
  // format, which their module reads) came to 131.6. 131.75 / 45 until 2026-12-30: written calculations (one more type
  // among the lazy elements and in the notebook look, a snapshot for a state of an element's own) came to 131.8 / 45.0,
  // a few bytes over. The rest of them comes with their element. 132 / 45.25 until 2026-12-30: advice by score (its names
  // and five issue codes in the format, which band a score is in, keeping what says there is some in the cleaning, a
  // checker's advice handed on, its place in the result) came to 133.0 / 45.5. The rest of it comes with `help` below.
  // 133.25 raw until 2026-12-30: speech bubbles (their names and an issue code in the format, keeping one in the cleaning,
  // the import of their module) came to 133.5. The rest of them comes with the views that have any (`bubbles` below).
  // 133.75 / 45.75 until 2026-12-30: colouring (one more type among the lazy elements and in the notebook look, the nine
  // crayons in every theme) came to 134.3 / 46.0. The rest of it comes with its element. 134.5 / 46.25 until 2026-12-30:
  // margin notes (their names and an issue code in the format, keeping one in the cleaning, the import of their module,
  // whether the card has a margin now) came to 135.2 / 46.2. The rest of them comes with the views that have any
  // (`notes` below). 135.5 / 46.5 until 2026-12-30: files from students (one more type among the lazy elements and in the
  // notebook look, the host's place for them given to every element, asking before a hand-in while one is on its way, in
  // en and pl) came to 136.2 / 46.6. The rest of it comes with the element. 136.5 raw until 2026-12-30: recordings (one
  // more type among the lazy elements and in the notebook look, asking before a hand-in for one that was not kept) came to
  // 136.6. The rest of them comes with their element. 136.75 / 46.75 until 2026-12-30: music (its names and four issue
  // codes in the format, keeping one in the cleaning, the import of its module) came to 137.1 / 46.9. The rest of it
  // comes with the views that have any (`music` below). 137.25 / 47 until 2026-12-30: a teacher's points (a response the
  // host gives, on its own or with a view, in the place of the one there is; the import of their module) came to 138.5 /
  // 47.3. The rest of them comes with the policies that have them (`teacherPoints` below). 138.75 / 47.5 until
  // 2027-01-02: the time left of a test (its hours, its place with the contents and in the result, the import of its
  // module) came to 138.9 / 47.5, a few bytes over it. The rest of it comes with the policies that have a deadline
  // (`clock` below).
  firstLoad: { raw: 139 * KIB, gzip: 47.75 * KIB },
  // A type's own chunks (chunks/<type>-*: its element, its manifest with the student's ui.* messages). 36 / 11 for a
  // day (2026-10-30), while every element chunk carried its type's whole catalog. 32 / 10 until 2026-12-08: the
  // timeline's four ways of answering in one element (fields, markers, letters to read and cards to place, with their
  // keys, drags and taps, and its messages in en and pl) came to 35.2 / 11.1, after its styles shared their rules; the
  // next largest, the crossword, is 27.1 / 8.3.
  element: { raw: 35.5 * KIB, gzip: 11.25 * KIB },
  // Everything the first use of a type downloads after the first load, shared chunks included (PickAndPlace, the
  // picture view, Lit directives, block styles), each counted in full, as a page with only this type gets them. 40 / 14
  // until 2026-12-08: the timeline's (see `element`) came to 42.6 / 14.2. 43 / 14.5 until 2026-12-09: the text of an
  // item that reads its formulas by their line of text (text-of.ts, shared by the elements that say their items) came
  // to the timeline's 43.0 / 14.5, a few bytes over. 43.5 / 14.75 until 2026-12-16: the shadows of a box that scrolls,
  // each as wide as what is hidden at its side (scroll-shadow.ts, shared by the crossword, the word search and the
  // timeline), came to the timeline's 43.8 / 15.1. 44 / 15.25 until 2026-12-24: ordering's numbers typed beside the
  // items and its chain of boxes (their keys, drags, taps and notes, the words for them in en and pl, and the chips, the
  // keyed list and the watched width it now shares with other types) came to 49.1 / 18.1; it was 21.8 / 9.1.
  // 49.5 / 18.25 until 2026-12-30: the arrow keys over the parts of a drawing (roving-focus.ts, which colouring needs)
  // came to ordering's 49.3 / 18.3, a few bytes over.
  elementFirstUse: { raw: 49.5 * KIB, gzip: 18.5 * KIB },
  // The drawing element: its own chunks (its manifest too, and the format of a drawing, which the engine shares) and
  // everything its first use downloads: the board it is drawn on (its tools, its window, its icons, its look and its
  // words in en and pl) and the reader of formulas, which a drawing with one needs. The formula field comes with the
  // first formula a student writes on it (`formulaField` below). Measured 96.9 / 36.4 for the first use on 2026-12-23.
  // 97 / 36.5 until 2026-12-23: a board that fills its place, a scratchpad's, came to 98.2 / 37.1, and the board to a
  // chunk of its own, which the two share: 8.1 / 3.9 are left of the element's own. 98.25 / 37.25 until 2026-12-23: the
  // board's window, its formula dock and the words of its buttons in modules of their own, for other work in a frame,
  // and bars, a formula and a text that stay clear of a phone's screen keyboard came to 100.1 / 37.8. 100.25 / 38 until
  // 2026-12-23: the small modules it shares with the editor of a formatted answer in chunks of their own came to 100.6
  // / 38.7. 100.75 / 38.75 until 2026-12-24: a finger's moves kept for the sheet (`ownTouch`) came to 101.0 / 38.9.
  // 101.25 / 39 until 2026-12-24: a formula kept in sight as its dock grows came to 101.3 / 39.0. 101.5 / 39 until
  // 2026-12-24: a drawing shown as the model answer, the whole window opened by a host and the space before a unit in a
  // formula came to 101.9 / 39.2. 102 / 39.5 for the first use and 8.5 / 4.25 for its own until 2026-12-25: axes (their
  // place in the format of a drawing, the tool, moving and pulling them, their strings), with the line being typed kept
  // in sight, and the bars of absolute values (see `formulaField`) came to 111.1 / 42.6 and 10.6 / 4.9. How axes and
  // graphs are drawn, and their panel, load with the first of them (`graphs` below). 111.25 / 42.75 and 10.75 / 5 until
  // 2026-12-27: the look of a drawing in a module of its own, which its small picture shares (`scratchpad` below), what a
  // task says over a board that stands beside it, and a tablet's window with its tools in one row came to 112.5 / 43.3
  // and 11.1 / 5.1. 112.75 / 43.5 and 11.25 / 5.25 until 2026-12-27: a board that stands in a text (its bar and dock in
  // the frame of the text, an answer that has more in it) came to 114.4 / 43.8 and 11.3 / 5.2. 114.5 / 44 and 11.5 / 5.25
  // until 2026-12-27: figures, solids, fills, number lines and graphs through points (their place in the format of a
  // drawing), taking them from a palette, setting them in a panel, and corners moved with the keyboard came to 125.1 /
  // 47.5 and 15.3 / 6.7. How figures are drawn, the palette itself and their panel load with the first of them (`figures`
  // below). 125.25 / 47.75 and 15.5 / 6.75 until 2026-12-27: the room an item takes with its curves and arrowheads, which
  // a figure an author draws is measured by (`drawn` below), came to 125.6 / 47.6 and 15.6 / 6.9. 125.75 / 47.75 until
  // 2026-12-28: a note under the name in the bar of the whole window (whose a scratchpad is) came to 125.9 / 47.8.
  drawing: {
    own: { raw: 15.75 * KIB, gzip: 7 * KIB },
    firstUse: { raw: 126 * KIB, gzip: 48 * KIB },
  },
  // What the first axes on a board download: how they and the graphs of formulas are worked out and drawn (core's
  // graph.ts), their panel, its look and its words in en and pl. Measured 26.1 / 11.4 on 2026-12-25. 26.25 / 11.5 until
  // 2026-12-27: axes as an element in a module of their own, which a small picture shares, came to 26.8 / 12.1. 27 / 12.25
  // until 2026-12-27: graphs on a part of the axes and through points, the intervals of a number line, axes without
  // numbers, and the fields that set all these came to 44.7 / 18.5. 45 / 18.75 until 2026-12-27: the box of axes with
  // what is written on them (see `drawn`), and formulas read by a module of their own, came to 45.4 / 19.0.
  graphs: { raw: 45.5 * KIB, gzip: 19.25 * KIB },
  // What the first figure on a board downloads: how figures, solids and their labels are drawn (core's figure.ts), the
  // palette they are taken from, the panel of their labels, its look and their words in en and pl. Measured 27.9 / 11.7
  // on 2026-12-27. 11.75 gzip until the same day: the box of a figure with its labels (see `drawn`) came to 11.8.
  figures: { raw: 28 * KIB, gzip: 12 * KIB },
  // Everything a formatted answer (a long answer with tools) downloads after the first load. `read`: one handed in, or a
  // worked example: its look, the reader of its format and that of formulas. `written`: one to write: its editor, with
  // ProseMirror (203 / 62 of it), the bars, the window and the formula dock it shares with the board. Measured 36.9 /
  // 15.1 and 289.1 / 94.8 on 2026-12-23. 290 / 95.25 to write until 2026-12-24: a formula kept in sight as its dock
  // grows came to 290.0 / 95.1, 14 bytes over. 290.25 / 95.25 until 2026-12-24: the whole window opened by a host came
  // to 290.4 / 95.3. 37.5 / 15.25 to read and 290.5 / 95.5 to write until 2026-12-24: a formula wider than the box
  // scrolled to, with the shadow of the other boxes that scroll, and the space before a unit came to 39.0 / 16.0 and
  // 292.2 / 96.1. 39.25 / 16.25 to read and 292.5 / 96.5 to write until 2026-12-25: a dock that scrolls over the keyboard
  // of a phone on its side and the bars of absolute values (see `formulaField`) came to 40.2 / 16.6 and 293.8 / 96.8.
  // 40.25 / 16.75 to read and 294 / 97 to write until 2026-12-25: the reader of its format in a file of its own, which
  // the kit shares (`setRubric`), came to 40.4 / 16.8 and 294.0 / 97.0. 40.5 / 17 to read until 2026-12-25: a bar after a
  // script or a root (see `formulaField`) came to 40.5 / 16.8, a few bytes over. 294.25 / 97.25 to write until
  // 2026-12-27: the window it shares with the board (see `drawing`) came to 295.0 / 97.6. 40.75 / 17 to read and 295.25 /
  // 97.75 to write until 2026-12-27: drawings between the lines (their place in the format and in the document, picking
  // one, undoing it, the text around an open sheet, their words in en and pl) came to 43.0 / 17.8 and 305.7 / 101.1.
  // 306 / 101.25 to write until 2026-12-27: lines between a bar's groups that give way came to a few bytes over 306.
  // 306.25 / 101.25 until 2026-12-28: a line in the place of a whole list gone from beside a drawing, and a note under
  // the name in the bar of a window (see `drawing`), came to 306.9 / 101.4.
  // Then what the first drawing brings: `drawn`, its picture in an answer, with the format of drawings; `sheet`, the
  // board in the editor, with the first press of the pen. Measured 10.8 / 5.1 and 52.6 / 20.9 on 2026-12-27. 11 / 5.25
  // and 52.75 / 21 until 2026-12-27: figures (see `drawing`) came to 14.8 / 6.7 and 62.8 / 24.4. 15 / 6.75 and 63 / 24.5
  // until 2026-12-27: the picture of a drawing cut close around it (see `drawn`) came to 16.8 / 7.6 and 63.2 / 24.6.
  writing: {
    read: { raw: 43.25 * KIB, gzip: 18 * KIB },
    written: { raw: 307 * KIB, gzip: 101.5 * KIB },
    drawn: { raw: 17 * KIB, gzip: 7.75 * KIB },
    sheet: { raw: 63.25 * KIB, gzip: 24.75 * KIB },
  },
  // The editor loads every built-in type's definition, manifest, catalogs and descriptor (live issues, the preview),
  // about 8 KiB raw / 2.5 KiB gzip each, so its budget grows per type. The fixed part is the measured rest rounded up
  // to the next 10 KiB raw and 2 KiB gzip: 320 / 102 until pictures, open answers, named starters, the picture
  // dialog and the picture fields came to the engine, the player and the kit; 360 raw until the six built-ins got
  // their named starters (sample text in en and pl, 2026-10-30).
  // Per type: 10 KiB raw and 3.5 KiB gzip, the measured average of match, word bank, drop and word search (9.6 /
  // 3.25; word search alone 15.4 / 5.6 with its generator) with a little room; 3 gzip until 2026-10-30.
  // Raw per type 11 since the picture types and the crossword (18.8 KiB raw); 10 until 2026-10-30.
  // 2026-11-01: the inspector's header and issue banners, the host columns, the toolbar's parts and the page title
  // messages came to 605.7 KiB raw, 4.7 over; the build now drops the indentation of the `css` literals
  // (vite.config.ts, trimCss: about 7 KiB raw here, 1.7 KiB in the player), so the budget stays as it was.
  // 370 raw until 2026-11-05: the host's picture library (its buttons and flow in the picture dialog and the picture
  // fields, four messages in en and pl) and UploadRefused came to 601.9 KiB raw, 0.9 over (gzip 185.2, within).
  // 380 / 112 until 2026-11-06: the engine now holds the style allow-list, layouts, named styles and their issues in
  // en and pl, which came to 617.8 KiB raw, 6.8 over, and 191.1 KiB gzip, 5.6 over.
  // 390 / 118 until 2026-11-07: the toolbar's style controls (font, size, colours, alignment, spacing, clear, with their
  // icons and labels in en and pl), the insert menu's layouts and the option `fonts` came to 633.4 KiB raw, 12.4 over,
  // and 196.0 KiB gzip, 4.5 over. Their popups, the form, the rules and what those say load on first use.
  // 410 / 124 until 2026-11-13: the engine now compiles help for students (hints, explanations, feedback) into the key,
  // grades hints used, checks one interaction and serves hints in its local checker, with six issues in en and pl,
  // which came to 647.3 KiB raw, 6.3 over, and 200.8 KiB gzip, 3.3 over.
  // 128 gzip until 2026-11-13: the insert menu's "Hint", "Explanation" and "Feedback" (icons, lines in en and pl), the
  // inspector's hook for the help form and the surface's labels for help boxes came to 202.0 KiB gzip, 0.5 over (raw
  // 650.0, within). The help form, its messages and the surface's boxes load on first use.
  // 420 / 128.75 until 2026-11-15: the document's kind (the engine's check of it) and what the player needs to know of
  // books came to 652.2 KiB raw, 1.2 over, and 202.7 KiB gzip, 0.4 over. The book's module loads with books.
  // 129.25 gzip until 2026-11-16: the HTML view keeping the source it showed laid out, so that only looking changes
  // nothing, came to 202.8 KiB gzip, 9 bytes over (raw 652.3, within). The layout loads with the view's module.
  // 129.5 gzip until 2026-11-28: mark-words' prompt (the engine's check of a child that leads a rich block, the
  // surface's node for it, the starters' prompts in en and pl) came to 203.0 KiB gzip, a few bytes over (raw 653.4,
  // within).
  // 129.75 gzip until 2026-12-02: the toolbar's phone layout (the formats in a row that scrolls, the actions wrapping
  // under it) and what the view switch says of each view, in en and pl, came to 203.4 KiB gzip, about 0.1 over (raw
  // 654.8, within).
  // 130 gzip until 2026-12-03: the native selects' own chevron, inset from the end (tokens' select.ts, a chunk of its
  // own that the match element's chunk shares), came to 203.9 KiB gzip, 0.4 over (raw 655.8, within).
  // 130.5 gzip until 2026-12-03: help per question (the engine's page check, its warning in en and pl and hint points
  // in views; the player's checks of each question and of a page; the surface's free page hints, "Move to question"
  // and "Check this page" in en and pl; a page's check in the authoring API and the adapters; the select chevron's
  // custom properties) came to 205.1 KiB gzip, 1.1 over (raw 660.0, within).
  // 430 / 131.75 until 2026-12-03: the compact help for students (the frames' tags, an empty help box's line and its
  // cross in en and pl, the inspector's way to open the help at a part, `astl-help-open`) came to 661.4 KiB raw, 0.4
  // over, and 205.4 KiB gzip, 0.1 over. The card's disclosure and drafts load with the help form.
  // 431 / 132 until 2026-12-03: the compact authoring controls (the card's compact buttons in the inspector), "Add
  // option" in Select words (a new marked word, in en and pl) and the umbrella's help exports came to 662.1 KiB raw,
  // 0.1 over, and 205.6 KiB gzip, 0.1 over.
  // 132.25 gzip until 2026-12-03: controls recognisable at rest (the card's text buttons outlined, its add actions with
  // a plus in the accent, the editor's own focus ring) came to 205.9 KiB gzip, 0.1 over (raw 662.9, within).
  // 432 / 132.5 until 2026-12-03: checks for several questions (core's rule for which questions a check takes, the
  // engine's analysis of Check elements with five warnings in en and pl, their view and the check of several elements;
  // the outline's checks, the card's model of a check and "Checked by", the insert menu's "Check button", in en and
  // pl) came to 676.5 KiB raw, 13.5 over, and 209.8 KiB gzip, 3.8 over. The surface's node and its plugin load with
  // TipTap.
  // 446 / 136.5 until 2026-12-03: the popups and the picture dialog kept inside the viewport (sized from it and placed
  // through the page's zoom, again when it changes) came to 677.4 KiB raw, 0.4 over, and 210.2 KiB gzip, 0.2 over.
  // 447 / 136.75 until 2026-12-03: a narrow player's padding and the column's cards' (each measuring its own width
  // with a ResizeObserver) came to 679.7 KiB raw, 1.7 over, and 210.9 KiB gzip, 0.7 over.
  // 137.5 gzip until 2026-12-04: where a question's hint goes (`hint-position`) came to 211.0 KiB gzip, 0.01 over (raw
  // 679.8, within). 449 / 137.75 until 2026-12-04: the preview's `hint-position` and its player's help parts, passed
  // on through `<astl-preview>` and `<astl-editor>`, came to 680.5 KiB raw, 0.5 over, and 211.3 KiB gzip, 0.05 over.
  // 450 / 138 until 2026-12-04: a host's layout of the toolbar and the page heads (the toolbar's items, its layout by
  // kind, a part per button and their export, its slots, one Escape for all its popups; the editor's toolbar size and
  // page actions) came to 683.7 KiB raw, 2.7 over, and 212.4 KiB gzip, 0.9 over.
  // 453 / 139 until 2026-12-04: the toolbar's details (the view switch measured where it starts a row, again when the
  // toolbar's size changes or a font loads; the phone's shades inside the edges) came to 684.4 KiB raw, 0.4 over, and
  // 212.6 KiB gzip, 0.1 over.
  // 454 / 139.25 until 2026-12-05: the horizontal rule (its item in the Layout menu with its glyph and lines in en and
  // pl, its style target in the inspector, the rich-text allow-list's new block) came to 685.6 KiB raw and 212.9 KiB
  // gzip, over 685 / 212.75.
  // 455 / 139.5 until 2026-12-06: badges (the engine's check of one and its warning in en and pl, the kit's card for
  // it with a field and a change for its text, its item in Elements with its glyph, their lines in en and pl) came to
  // 690.2 KiB raw and 214.3 KiB gzip, over 686 / 213. 460 / 141 until 2026-12-06: the player's part of the table of
  // contents, and `page-nav` passed on through `<astl-preview>` and `<astl-editor>`, came to 691.7 KiB raw and 214.8 KiB gzip,
  // over 691 / 214.5. 461.5 / 141.5 until 2026-12-06: frames (the engine's check of one and BOX_NESTED in en and pl,
  // the outline and the scan through one, its item in the Layout menu with its glyph and its lines in en and pl) came
  // to 695.6 KiB raw and 216.0 KiB gzip, over 692.5 / 215. 465 / 143 until 2026-12-06: tasks (the engine's check of
  // one and TASK_NESTED in en and pl, core's rule for a task's Check, the kit's card for it and the document's
  // numbering, the outline and the scan through one, its item in the Layout menu with its glyph and its lines in en and
  // pl) came to 706.1 KiB raw and 218.9 KiB gzip, over 696 / 216.5. 476 / 146 until 2026-12-06: the boxes of gaps
  // (the engine's runs and GAP_BOXES_MISFIT in en and pl, the model of typing the definition shares with the element,
  // the kit's label of the variant in en and pl) came to 709.0 KiB raw and 220.2 KiB gzip, over 707 / 219.5.
  // 479 / 147 until 2026-12-06: worked examples (the engine leaving them out of slots and grading, their warnings and
  // errors in en and pl, the "Example" fields of gap, long answer and select with their help in en and pl, a field's
  // choices among the element's own children) came to 713.6 KiB raw and 221.6 KiB gzip, over 710 / 220.5.
  // 483 / 148.5 until 2026-12-06: tables (the engine's reading of one, TABLE_INVALID and TABLE_TOO_LARGE in en and pl,
  // the cleaning, the surface's nodes for its parts and its box, its look) came to 719.1 KiB raw and 223.2 KiB gzip,
  // over 714 / 222. 489 / 150 until 2026-12-06: tables in the editor (the Layout menu's "Table" with its picker, a grid
  // of squares and counters for a phone, `tableHtml`, their lines in en and pl, the table's style target) came to
  // 727.6 KiB raw and 225.6 KiB gzip, over 720 / 223.5. The table's commands load with TipTap, its card's section with
  // the style form. 497 / 152.25 until 2026-12-06: the reader's view of a book in the preview's player (`book-view`,
  // `book-choice`, the switch's place in the header, the event's name) came to 728.3 KiB raw and 226.0 KiB gzip, over
  // 728 / 225.75. 497.5 / 152.75 until 2026-12-06: paper (the engine's check of it on the document, a page and a
  // frame, the document's field in the kit, a page's paper in the authoring API, their lines in en and pl) came to
  // 729.7 KiB raw and 226.4 KiB gzip, over 728.5 / 226.25. The page heads' list loads with TipTap, the frame's with the
  // style form. 499 / 153 until 2026-12-07: the preview player's waiting look (the ring, its words in en and pl, the
  // timer) and a turned page's top brought into view came to 731.3 KiB raw and 226.9 KiB gzip, over 730 / 226.5.
  // 501 / 153.75 until 2026-12-07: hand-drawn marks (the engine's reading of them, the cleaning, the preview player's
  // import of their module, the toolbar's "Hand-drawn mark" and its menu, their lines in en and pl) came to 734.4 KiB
  // raw and 227.8 KiB gzip, over 732 / 227.25. Their drawing loads with the views that have marks, the surface's mark
  // and its command with TipTap. 504 / 154.5 until 2026-12-07: the preview player's arrow keys and its host's switch
  // (`page-keys`, `book-switch`, the state `spread-fits`) came to 736.1 KiB raw and 228.4 KiB gzip, over 735 / 228.
  // 505.5 / 155 until 2026-12-08: a crossword in rows and its keyword (the engine's placing of the rows, their keys and
  // the keyword's slots and group, seven issues, the kit's fields and starter, their lines in en and pl) came to
  // 745.4 KiB raw and 231.1 KiB gzip, over 736.5 / 228.5. 515 / 158 until 2026-12-08: the timeline (its definition
  // and exact axis, thirteen issues, its fields and two starters, the kit's table column of other children's ids and
  // the name of a row that says nothing, their lines in en and pl) came to 760.8 KiB raw and 236.2 KiB gzip, over
  // 757 / 235. 519 / 159.5 until 2026-12-08: the preview player's canvas measuring its room came to 761.3 KiB raw,
  // over 761. 519.5 / 159.5 until 2026-12-08: the timeline's markers, letters to read and cards to place (the
  // engine's fractions in typed numbers, the definition's three new ways of answering and eleven issues, the kit's
  // tables of the children present and three starters, their lines in en and pl) came to 775.9 KiB raw and 240.6 KiB
  // gzip, over 761.5 / 236.5. 534.5 / 163.75 until 2026-12-08: the fields' look (`field-look` passed on by the editor
  // and the preview, the `--astl-field-*` properties in the fields' shared styles) came to 776.8 KiB raw and 240.8 KiB
  // gzip, over 776.5 / 240.75. 535 / 164 until 2026-12-09: the test formats (a choice's opinion with core's rule for
  // elements an attribute leaves ungraded, in the outline, the surface and the card, which hides the fields an opinion
  // has no use for; a choice in a row or a grid, a true or false table, options in brackets; their four starters and
  // lines in en and pl) came to 785.4 KiB raw and 243.0 KiB gzip, over 777 / 241. 543.5 / 166.25 until 2026-12-09:
  // formulas (the MathML subset, the engine's reading of MathML and LaTeX with four issues in en and pl, the loader of
  // the LaTeX converter, which itself loads with the first formula, and the view guard's check of formulas) came to
  // 792.5 KiB raw and 245.6 KiB gzip, over 785.5 / 243.25. The surface's formula nodes load with TipTap.
  // 551 / 168.75 until 2026-12-09: formula answers (the reader of the notation students type, core's formula.ts with
  // maths and mhchem's chemistry, which the engine's fraction and math slots grade with and the gap checks an author's
  // answer with; the gap's fraction, formula and chemical formula types with five issues, two fields and a starter;
  // their lines in en and pl) came to 822.3 KiB raw and 255.9 KiB gzip, over 793 / 245.75. The formula field loads
  // with the first formula gap in the preview. 581 / 179 until 2026-12-09: functions typed by their names (sin x,
  // tg α, log_2 8) in the reader, drawn and written as TeX does them, came to 823.9 / 256.4. 583 / 179.75 until
  // 2026-12-10: formulas in the editor ("Formula" in the insert menu and as a featured insert, the loaders of the formula
  // dialog and the formula field, which load on first use with their own words, the inspector's formula fields,
  // `mathNotation`, the surface's hook to change a formula) came to 826.1 / 257.0. 587 / 180.25 until 2026-12-10:
  // diagrams and mind maps (the engine's reading of one, its placing of the boxes in reading order and its eight issues
  // in en and pl, the six shapes in the Layout menu with their glyphs, lines and starter words in en and pl, the kit's
  // starters) came to 837.4 / 260.5. Their surface's nodes and keys and the style form's section load on first use.
  // 597 / 183.75 until 2026-12-10: charts (the engine's reading of one, its numbers in the chart's language and its
  // axis, its nine issues in en and pl, the four types in the Layout menu with their glyphs, lines and starter words in
  // en and pl, the style form's "Chart" section with its words, the kit's starter) came to 848.8 / 264.5. Their
  // surface's node and drawing load on first use. 607.5 / 187.75 until 2026-12-11: help for a whole task (the engine's
  // reading of it, its key and the warning in en and pl, the surface keeping it in a task) and scratch fields (the
  // gap's attribute, its warning, its card's field with its words in en and pl, the chip's "Not graded") came to
  // 851.8 / 265.3. 610.5 / 188.75 until 2026-12-11: a selected formula changed in the inspector (its heading, the
  // loader of its form, which loads on first use, and the selected formula followed) came to 852.8 / 265.7.
  // 611 / 188.75 until 2026-12-11: a formula's brackets drawn the size of the line they hold (core's formula module,
  // which the engine reads formula answers with) came to 853.0 / 265.7, a few bytes over. 611.5 / 188.75 until
  // 2026-12-16: a match's rows and columns named by the alt text of a picture (its definition's reading of them, the
  // issues of a picture without one and the element's messages in en and pl) came to 854.1 / 266.0. 612.5 / 189.25
  // until 2026-12-22: reference sheets (the player's part of them, see `firstLoad`; the engine's check of one and its
  // issues in en and pl; the kit's scan and outline of one, the adapter's two commands, what the insert menu and the
  // toolbar offer in one, their lines in en and pl) came to 862.3 / 268.4. 621 / 191.75 until 2026-12-23: a sign that
  // starts a term drawn close to it (core's formula module) came to 863.2 / 268.7. 621.5 / 191.75 until 2026-12-23: a
  // setting that takes away what it rules out in the inspector came to 874.6 / 272.2. 622 / 192 until 2026-12-23: a
  // long answer with tools (its issues, its fields and a starter in en and pl) came to 878.5 / 273.5. 626 / 193.25
  // until 2026-12-23: the host's library at the inspector's fields for a picture's address (a second button, what it
  // says, the alt text it fills in, the focus given back) came to 880.1 / 273.9. 627.5 / 193.5 until 2026-12-24: a
  // match with several answers in a row (its definition's cells and rows, three issues, a field and a starter in en and
  // pl; the engine's items of several slots; the inspector's checkboxes for the choices of each child) came to
  // 885.7 / 275.6. 633 / 195.25 until 2026-12-24: ordering with numbers and as a chain (two layouts, two starters with
  // their sample texts, an issue and the student's words in en and pl) came to 891.4 / 277.2. 638.5 / 196.75 until
  // 2026-12-24: words marked in colours and letters inside words (the engine's kind of slot for them; the definition's
  // eight issues, two fields and two starters with their sample texts in en and pl; the inspector's list of colours,
  // each with its dot, the words handed over to the first one, and a letter named with its word) came to 903.9 / 280.6.
  // 651 / 200.25 until 2026-12-24: a picture's fields around it, joined to their places by lines (the side of each and
  // the choice of it in the inspector, a setting shown only with another, an issue and a starter in en and pl) came to
  // 907.0 / 281.3. 654.5 / 201 until 2026-12-24: steps (the engine's reading of them and their two issues in en and pl,
  // the kit's scan and outline of them, their place in the insert menu, the types of their commands) came to
  // 912.1 / 282.7. 659.5 / 202.5 until 2026-12-24: two overlapping sets to sort into (the engine's reading and grading
  // of them, three issues, two fields of the inspector and a starter in en and pl) came to 918.2 / 284.2. 665.5 / 204
  // until 2026-12-24: a word search in one line (its letters and their issue, the fields of each layout, a starter in en
  // and pl) came to 922.1 / 285.2. 669.5 / 205 until 2026-12-24: rubrics (the engine's reading of one, its check of the
  // model answer and its five issues in en and pl, their places in the key, the view and the local checker, the player's
  // part, see `firstLoad`, the preview's parts and the import of the rubric form) came to 938.1 / 291.5. The form itself
  // loads with the card of an open question. 685.5 / 211.25 until 2026-12-25: axes in the answers a rubric's model answer
  // is read as (core's drawing.ts), their tool and the setting beside it, and the bars of absolute values (see
  // `formulaField`) came to 942.5 / 293.4. 213 gzip until 2026-12-25: a bar after a script or a root (see `formulaField`)
  // came to 942.7 / 293.5, a few bytes over. 689.75 / 213.25 until 2026-12-27: the player's part of the scratchpads (see
  // `firstLoad`) and the local checker's came to 944.4 / 294.1. 691.75 / 213.75 until 2026-12-27: drawings in formatted
  // answers (the engine's check of those in a model answer, their limit, the tool in the inspector) came to 945.2 / 294.5.
  // 692.25 / 214.25 until 2026-12-27: figures in the drawings a model answer is read as (core's drawing.ts) came to
  // 949.2 / 296.0. 696.25 / 215.75 until 2026-12-27: figures an author draws (the engine's reading of one and its words
  // for what a drawing shows in en and pl, with core's reader of the formula of a graph, 16 / 6.5 of it; their entry in
  // the insert menu, their card and its fields, their place in the outline, their lines in en and pl) came to 972.3 /
  // 304.9. The dialog they are drawn in loads on first use, with the board. 719.5 / 224.5 until 2026-12-28: which
  // scratchpads there are and whether a formula draws its graph there (the engine's reading of it, the fields in the
  // document's card and in a task's with a line of help each in en and pl) came to 974.6 / 305.8. 721.75 / 225.5 until
  // 2026-12-30: advice by score (the engine's reading of it and its five issues in en and pl, its entry in the insert
  // menu, what its box on the surface says in en and pl) came to 991.8 / 311.6 with a type more. 728 / 227.75 until
  // 2026-12-30: speech bubbles (the engine's reading of one and its issue in en and pl, their entry in the insert menu,
  // what a new one says on the surface) came to 994.1 / 312.4. Their fields load with the style form. 730.25 / 228.5
  // until 2026-12-30: colouring (its definition's fifteen issues, a form for a picture and one for the two shapes with
  // a line of help for each field, nine colours by name and two starters in en and pl; the engine's kind of slot for the
  // parts of a shape; what shows a table or a picture of the inspector) came to 1015.6 / 318.9 with a type more.
  // 740.75 / 231.5 until 2026-12-30: margin notes (the engine's reading of what one points at, by an id that any element
  // may have for it, and its issue in en and pl, their entry in the insert menu, the names of what they point at in en
  // and pl) came to 1022.1 / 321.5. Their fields load with the style form. 747.25 / 234.25 until 2026-12-30: music (the
  // reader of its notation, the engine's words for what it shows and its four issues in en and pl, its card and its
  // entries in the insert menu) came to 1066.1 / 337.5. What draws it loads with the first one there is. 769.25 / 243.25
  // until 2026-12-30: a teacher's points (the engine's grading with them and of a kept hand-in once more, the player's
  // part, see `firstLoad`) came to 1069.8 / 338.8. 773 / 244.5 until 2027-01-02: the player's time left (see
  // `firstLoad`) came to 1070.3 / 339.0.
  editorFirstLoad: (types) => ({ raw: (773.5 + 11 * types) * KIB, gzip: (244.75 + 3.5 * types) * KIB }),
  // Everything a view with styles or layouts downloads after the first load: the allow-list and the stylesheet.
  // Measured 10.1 / 4.5 on 2026-11-06. 12 / 5 until 2026-12-06: badges, which load it too, and their look in every
  // shape and fill (tokens' badge.ts) came to 13.4 / 5.6. 14 / 6 until 2026-12-06: frames, which load it too, their
  // look in every title place, variant and colour with their icons (tokens' box.ts) and their marks as regions came
  // to 18.8 / 7.5. 19.5 / 7.75 until 2026-12-06: tasks, which load it too, their look (tokens' task.ts: the gutter
  // with the number and the stars, the head with its tags and their icons, the sub-tasks' letters and levels, a phone's
  // layout) and their marks as regions came to 24.7 / 9.0. 25.5 / 9.25 until 2026-12-06: tables, which load it too,
  // their look (tokens' table.ts: tints, lines, corners, the box that scrolls and its fading edges, hc) and the box
  // that follows the table's width came to 29.0 / 10.2. 29.75 / 10.5 until 2026-12-06: paper, which loads it too, its
  // look (tokens' paper.ts: lines, squares and dots, shared with the long answer), a page's paper to the card's edges,
  // the frames over it, text on lines and the snapping that keeps every block on a rule came to 33.9 / 11.6.
  // 34.5 / 11.75 until 2026-12-07: a frame's sticky note and sketch (tokens' box.ts: the note's tape and shadow, the
  // sketch's four strokes, hc and forced colours) and the note's tilt came to 36.6 / 12.2. 37 / 12.5 until
  // 2026-12-07: a table's caption over the part that scrolls (0.12.1) and a note's title in ink came to 37.0 / 12.3,
  // a few bytes over. 37.5 / 12.5 until 2026-12-16: a picture's width written as it is with its cap beside it, and a
  // narrow player's limit in each side padding an author wrote, came to 37.6 / 12.5. 38 / 12.75 until 2026-12-22:
  // paper, columns and layouts in a reference sheet came to 38.3 / 12.6. 38.5 / 12.75 until 2026-12-30: music where a
  // picture may stand (in a frame, in a row of pictures) came to a byte over it.
  styled: { raw: 38.75 * KIB, gzip: 13 * KIB },
  // Everything a view with help, or practice that checks each question on its own, downloads after the first load:
  // the help module, its messages in en and pl, its stylesheet. Measured 9.5 / 3.7 on 2026-11-13; 11 / 4.5 until
  // 2026-12-03: a row with its Check for every question, a page's own Check, the overall result composed from the
  // checks and hint costs in points came to 11.9 / 4.6. 12 / 4.75 until 2026-12-03: checks for several questions (the
  // row of a Check element, the automatic ones from core's rule over the view, the summary in en and pl) came to
  // 14.9 / 5.4. 15 / 5.5 until 2026-12-04: the row in its new order with a part on every control, and a question's hint
  // at its top (`hint-position="top"`: its box before the question, the round "?", their styles) came to 16.3 / 5.9.
  // 16.5 / 6 until 2026-12-04: that box's own name, apart from the row's (two messages in en and pl), and its "?"
  // kept round with larger text came to 16.8 / 6.0. 17 / 6 until 2026-12-06: the row of a task's own Check and its
  // name ("Check the task") in en and pl came to 17.0 / 6.0, a few bytes over. 17.5 / 6.25 until 2026-12-07: a slow
  // check's or hint's waiting state in the rows (the timer, the hidden words in en and pl) came to 17.6 / 6.2. 18 / 6.5
  // until 2026-12-08: a question's hint with it (`hint-position="top"`: a field's "?" in its line and its box under the
  // line, a block's "?" at the end of its first line with the room it keeps, the icon and the size a host picks, the
  // parts of a hint given, the room a field keeps for its "?") came to 20.7 / 7.2. 21 / 7.25 until 2026-12-08: a block's
  // "?" taking presses on a 44 px square around it came to 20.9 / 7.3, a few bytes over. 21 / 7.5 until 2026-12-08: a
  // field's "?" after the end of its word, and a field in a table's cell keeping its whole width with its "?", came to
  // 21.2 / 7.4. 21.5 / 7.5 until 2026-12-08: the "?" of two fields of one word kept side by side, and a word wider than
  // its line with them measured (their blocks observed) came to 22.3 / 7.7. 22.5 / 7.75 until 2026-12-08: a field's
  // explanation with it, the same button and note as a hint's (its "i" after the "?", the icons drawn from one table,
  // a room kept for each button, the shared parts) came to 24.1 / 8.3. 24.5 / 8.5 until 2026-12-08: the "?" and the
  // "i" opening and closing their notes (the next hint from a button in the open box), a "×" in an open note with its
  // names in en and pl, Escape closing it came to 26.6 / 9.0. 27 / 9.25 until 2026-12-09: every help control with the
  // question round (a block's "i" in its corner beside its "?" with the room kept for both, the next hint's round
  // button in the last hint's note, the focus going to each hint given) and a tooltip naming each round button (one
  // popover per player anchored to its button, its pointer, focus and Escape handling, its look, the new names in en and
  // pl), a page's row round too, came to 30.0 / 9.9. 30.5 / 10 until 2026-12-09: formulas in help texts (their
  // module: the MathML subset that cleans them, their line of text and their stylesheet, see `math`) came to
  // 35.1 / 12.5. 35.5 / 12.75 until 2026-12-11: a field in a table's cell keeping its column's width (its buttons
  // after a space a line may break at, in a box of their own that wraps; its box of hints and explanation under the
  // table) came to 35.7 / 12.7. 36 / 12.75 until 2026-12-11: a task's own help in its Check's row (the row with the
  // Check, how its questions came out and the task's hints, feedback and explanation, what a check of the task says,
  // its words in en and pl) came to 37.1 / 13.0. 37.5 / 13.25 until 2026-12-24: the rows under a question in a module
  // of their own, which rubrics share, came to 37.6 / 13.6. 37.75 / 13.75 until 2026-12-30: how much a hint matters
  // (read from the view, a part and a look of its own on the button, the note and the label, the star, the words in en
  // and pl) came to 39.2 / 14.1. 39.5 / 14.25 until 2026-12-30: advice by score (its box in a page's row and in the
  // result, its text cleaned and said, which check completes the others) came to 41.4 / 14.7. 41.5 / 14.75 until
  // 2026-12-30: the steps found in the list the player draws them in, so that the fields of one share a Check, came to
  // 41.5 / 14.7, a few bytes over. 14.75 gzip until 2026-12-30: where a row goes in a module of its own, which a teacher's
  // points and the margin notes share, came to 41.7 / 14.9.
  help: { raw: 41.75 * KIB, gzip: 15 * KIB },
  // Everything a view with rubrics downloads after the first load: its module (the button, the model answer and the
  // list to tick, their look and their words in en and pl) and the rows under a question it shares with the help.
  // Measured 17.3 / 7.6 on 2026-12-24. 17.5 / 7.75 until 2026-12-25: a place under each question for the host's own
  // element came to 17.6 / 7.7. 7.75 gzip until 2026-12-30: what it asks for where the answer is a file ("Add your work
  // first.") came to 17.7 / 7.8. 17.75 / 8 until 2026-12-30: where a row goes in a module of its own (see `help`) came to
  // 17.8 / 7.9.
  rubric: { raw: 18 * KIB, gzip: 8.25 * KIB },
  // Everything a policy with a teacher's points downloads after the first load: their module (what the result says of
  // them, the line under each answer, their look and their words in en and pl) and where such a line goes. Measured
  // 4.9 / 2.3 on 2026-12-30.
  teacherPoints: { raw: 5 * KIB, gzip: 2.5 * KIB },
  // Everything a book downloads after the first load: its module with the stylesheet of spreads. 2 / 1 until
  // 2026-12-06: spreads only where each page has room, measured from the player's own styles, the reader's switch
  // between two pages and one with its strings in en and pl, keeping the pick and its event came to 4.1 / 2.0.
  book: { raw: 4.5 * KIB, gzip: 2.25 * KIB },
  // Everything a player with a table of contents downloads after the first load: its module, its messages in en and pl,
  // its stylesheets. Measured 11.5 / 3.7 on 2026-12-06. 12 / 4 until 2026-12-07: folding the list into its drawer for
  // two pages side by side that need its room, and measuring the room it would take, came to 12.1 / 3.9. 12.5 / 4 until
  // 2026-12-22: its height in a page that zooms, and what the reference sheets take from it, came to 12.2 / 4.0, three
  // bytes over it. 12.5 / 4.25 until 2026-12-31: a list taller than the screen that scrolls to the current page's row came
  // to 12.9 / 4.3. 13 / 4.5 until 2026-12-31: that row on the screen also while the end of the list is under it (the part
  // on the screen, and room at the end for the last rows) came to 13.6 / 4.6.
  contents: { raw: 13.75 * KIB, gzip: 4.75 * KIB },
  // Everything a view with reference sheets downloads after the first load: their module, its messages in en and pl and
  // its stylesheets, with the table of contents they share a panel with. Measured 29.4 / 9.1 on 2026-12-22. 30 / 9.25
  // until 2026-12-23: the bar of buttons over the card in a module of its own, which the scratchpad shares, and the
  // place of its button came to 30.0 / 9.8. 30.5 / 10 until 2026-12-31: the contents that scroll to their row (see
  // `contents`) came to 30.9 / 10.2. 31 / 10.25 until the same day: their row on the screen came to 31.5 / 10.5. 31.75 /
  // 10.75 until 2027-01-02: the panel of the contents with what stands over and under them, which the scratchpad and the
  // clock share, in the module of the bar came to 33.0 / 11.0.
  reference: { raw: 33.25 * KIB, gzip: 11.25 * KIB },
  // Everything a player with a scratchpad downloads after the first load: its module, its messages in en and pl and its
  // stylesheets, with the table of contents and the bar over the card that hold its button. Then everything it needs to
  // open, the first time it does: the board (see `drawing`). Measured 25.1 / 9.1 and 94.7 / 35.6 on 2026-12-23. 94.75 /
  // 35.75 for the board until the same day: its parts in modules of their own, clear of a phone's screen keyboard, came
  // to 96.7 / 36.3; 96.75 / 36.5 until it shared small modules with the editor of a formatted answer: 97.2 / 37.2.
  // 97.25 / 37.25 for the board until 2026-12-24: a finger's moves kept for the sheet came to 97.5 / 37.4. 25.5 / 9.25
  // closed until 2026-12-24: the bar leaves what a pointer presses under it where it is, which came to 25.6 / 9.3.
  // 97.75 / 37.5 for the board until 2026-12-24: a formula kept in sight as its dock grows came to 97.8 / 37.4. 98 /
  // 37.5 until 2026-12-24: the whole window opened by a host and the space before a unit in a formula came to 98.2 / 37.6.
  // 98.25 / 37.75 for the board until 2026-12-25: axes and the bars of absolute values (see `drawing`) came to 107.2 /
  // 40.9. 107.25 / 41 until 2026-12-25: a bar after a script or a root (see `formulaField`) came to 107.4 / 40.9.
  // 25.75 / 9.5 closed and 107.5 / 41 for the board until 2026-12-27: one for each numbered task (its button in the row
  // of the task's Check, with its small picture; what the task says, read for the whole window; what was handed in,
  // under its task; their words in en and pl) came to 33.9 / 12.0 and 109.1 / 41.8. The picture comes with the first
  // scratchpad that has something on it, with the readers of a drawing and of its formulas, which the board has too:
  // 38.1 / 15.4. 109.25 / 42 for the board and 38.25 / 15.5 for the picture until 2026-12-27: a board that stands in a
  // text (see `drawing`) and a picture of a whole drawing there came to 110.9 / 42.2 and 38.5 / 15.6. 111 / 42.25 for the
  // board and 38.75 / 15.75 for the picture until 2026-12-27: figures (see `drawing`) came to 121.5 / 45.9 and 42.5 /
  // 17.2. 121.75 / 46 for the board and 42.75 / 17.25 for the picture until 2026-12-27: the picture of a drawing cut close
  // around it (see `drawn`) came to 121.9 / 46.1 and 44.6 / 18.0. 34.25 raw closed and 122 for the board until
  // 2026-12-28: the exercise's and those of its tasks side by side, each with a word on whose it is, came to 35.1 and
  // 122.3. 46.25 gzip for the board until 2026-12-30: other names of the chunks it imports came to eight bytes over it.
  // 35.25 / 12.25 closed until 2026-12-31: the contents that scroll to their row (see `contents`) came to 35.7 / 12.5.
  // 35.75 / 12.5 closed until the same day: their row on the screen came to 36.4 / 12.7. 36.5 / 12.75 closed until
  // 2027-01-02: the panel of the contents in the module of the bar (see `reference`) came to 36.6 / 13.0.
  scratchpad: {
    closed: { raw: 36.75 * KIB, gzip: 13.25 * KIB },
    opened: { raw: 122.5 * KIB, gzip: 46.5 * KIB },
    pictured: { raw: 44.75 * KIB, gzip: 18.25 * KIB },
  },
  // Everything a test with a deadline downloads after the first load: the clock's module, its message in en and pl and
  // its stylesheets, with the table of contents it stands over and the bar it stands in. Measured 21.1 / 7.8 on
  // 2027-01-02.
  clock: { raw: 21.25 * KIB, gzip: 8 * KIB },
  // Everything a player with `persist` downloads after the first load: the module that keeps its snapshots, the line
  // about what came back with its message in en and pl, and its stylesheet. Measured 2.9 / 1.5 on 2026-12-23.
  saved: { raw: 3.25 * KIB, gzip: 1.75 * KIB },
  // Everything a view with hand-drawn marks downloads after the first load: their module, which draws them, with their
  // stylesheet (tokens' ink.ts). Measured 5.4 / 2.5 on 2026-12-07. 6 / 2.75 until 2026-12-10: the pen it shares with
  // diagrams (player/pen.ts: the random numbers of a seed, the smooth line through points), a chunk of its own, came to
  // 6.1 / 2.8.
  ink: { raw: 6.5 * KIB, gzip: 3 * KIB },
  // Everything a view with diagrams or mind maps downloads after the first load: their module, which lays them out for
  // the room they have (a row, a ring, a tree, two columns, two sides of a centre, or a column and an outline when
  // narrow) and draws their lines, their words in en and pl for screen readers, the pen it shares with hand-drawn marks
  // and their stylesheet (tokens' diagram.ts). Measured 23.3 / 9.3 on 2026-12-10.
  diagram: { raw: 23.5 * KIB, gzip: 9.5 * KIB },
  // Everything a view with charts downloads after the first load: their module, which draws bars upright or across, a
  // line with its markers, a pie with its patterns and a pictogram's icons, a student's bar from a field, a legend, a
  // summary and the button that shows the table, in en and pl; the numbers it reads in the chart's language and the axis
  // it shares with the engine (core's numbers.ts and chart-scale.ts), the pen it shares with the other drawings and its
  // stylesheet (tokens' chart.ts). Measured 25.3 / 9.6 on 2026-12-10. 25.5 / 10 until 2026-12-10: a line's numbers
  // placed apart where its series run close, a wrapped pictogram row's number by its last icon, the caption as the
  // chart's title whatever the table's place, the face a surface's drawing takes from its chart, and the numbers' halo
  // came to 27.1 / 10.3. 27.5 / 10.5 until 2026-12-31: the drawing's classes with the library's prefix came to 28.2 / 10.5,
  // a few bytes over it.
  chart: { raw: 28.5 * KIB, gzip: 10.75 * KIB },
  // Everything a view with figures an author drew downloads after the first load: their element, the picture of a
  // drawing cut close around it, the reader of its format and that of the formulas on it (all but the element are those
  // of a scratchpad's small picture). What draws axes with their graphs, and what draws figures, loads with the first
  // drawing that has some: core's graph.ts and figure.ts, without the board's panels. Measured 46.9 / 19.2 on 2026-12-27.
  // 47 raw until 2026-12-30: a degree sign that follows nothing (the reader of formulas) came to a few bytes over it.
  drawn: { raw: 47.25 * KIB, gzip: 19.25 * KIB },
  // Everything a view with music downloads after the first load: its element, the reader of its notation, and what lays
  // it out and draws it, with the outlines of its signs. Measured 42.0 / 19.0 on 2026-12-30.
  music: { raw: 42.25 * KIB, gzip: 19.25 * KIB },
  // Everything a view with steps downloads after the first load: their module, which makes them a list for screen
  // readers and fits a row of them, or a strip with its titles, to the room they have, their words in en and pl, and
  // their stylesheet (tokens' steps.ts). Measured 13.4 / 4.8 on 2026-12-24. 13.75 / 5 until 2026-12-27: a figure as
  // the picture of a step, whole in its ring, came to 13.9 / 4.8. 14 / 5 until 2026-12-30: a paragraph for the words of a
  // step that stand in none came to 14.3 / 5.0.
  steps: { raw: 14.5 * KIB, gzip: 5.25 * KIB },
  // Everything a view with speech bubbles downloads after the first load: their module, which puts the speaker beside
  // the words, its one string in en and pl, and their stylesheet (tokens' bubble.ts). Measured 6.5 / 2.5 on 2026-12-30.
  bubbles: { raw: 6.75 * KIB, gzip: 2.75 * KIB },
  // Everything a view with margin notes downloads after the first load: their module, which finds the place of each note
  // and draws its arrow, its strings in en and pl, their stylesheet (tokens' note.ts) and the icons they share with
  // frames (tokens' box-icons.ts). Measured 11.0 / 5.0 on 2026-12-30. 11.25 / 5.25 until 2026-12-30: the rows under a
  // question, which are not what a note stands by, in a module of their own (see `help`) came to 11.9 / 5.4.
  notes: { raw: 12 * KIB, gzip: 5.75 * KIB },
  // Everything a view of components downloads after the first load to keep its fields in running text with the text
  // glued to them: the module of words with its stylesheet. Measured 3.7 / 1.7 on 2026-12-08. 4 / 2 until 2026-12-16:
  // a field at the edge of a box in the line (a word kept in the box, or a label taken whole into the word) came to
  // 4.4 / 2.0.
  words: { raw: 4.5 * KIB, gzip: 2.25 * KIB },
  // Everything a view with a no-break space in its text downloads after the first load: the module that lets it give way
  // before a word breaks. Measured 2.3 / 1.2 on 2026-12-16. 2.5 / 1.25 until 2026-12-16: a picture as one of the tied
  // words came to 2.4 / 1.3.
  ties: { raw: 2.5 * KIB, gzip: 1.5 * KIB },
  // Everything a view with formulas downloads after the first load: their module, which cleans them with the MathML
  // subset (core's mathml.ts) and names each by a line of text for screen readers, and their stylesheet (tokens'
  // math.ts). Measured 5.0 / 2.6 on 2026-12-09. The LaTeX converter never comes with a view: views hold MathML only.
  math: { raw: 5.5 * KIB, gzip: 2.75 * KIB },
  // Everything a formula gap downloads after its element: the formula field (the controller with its panel, preview,
  // palette and stylesheet) and the reader of the notation students type (core's formula.ts, maths and mhchem's
  // chemistry), with the Lit directives and the MathML subset it shares with other chunks, each counted in full. Text
  // gaps never load it, nor does a player's first load. Measured 34.8 / 13.4 on 2026-12-09. 35.5 / 13.75 until
  // 2026-12-09: functions typed by their names in the reader came to 36.4 / 14.0. 37 / 14.25 until 2026-12-09: the
  // palette in tabs (relations and sets, geometry, Greek letters, functions; chemistry's reactions and the periodic
  // table) and the field's own words in English and Polish, which moved here from the gap's catalogs (a text gap is
  // smaller by them), came to 45.0 / 16.9. 46 / 17.25 until 2026-12-10: what the editor's field needs of it (the
  // panel always open in a dialog, a host's tabs and preview, a text set as written, another notation) came to
  // 46.8 / 17.5; the field on its own and the author's tab are a module of their own the player never loads.
  // 47 / 17.75 until 2026-12-11: the periodic table tinted by element kind with its legend and the kinds' names in
  // English and Polish, a root of any degree, signs' scripts drawn as raised and lowered letters, the panel centred on
  // its field came to 51.7 / 18.9. 52.5 / 19.25 until 2026-12-25: absolute values inside one another (which side of one
  // each `|` is, told by what stands around all of them) came to 53.4 / 19.6. 53.5 / 19.75 until 2026-12-25: a bar after
  // a script or a root that is a function's name (`|x^ln|`) came to 53.5 / 19.7, 38 bytes over.
  formulaField: { raw: 53.75 * KIB, gzip: 19.75 * KIB },
  // astrolabe.standalone.js: astrolabe.js and astrolabe-editor.js with every chunk, TipTap included. Measured 1369.0 /
  // 398.0 KiB on 2026-12-02; it grows with each component, like the editor's first load. 1440 raw until 2026-12-05: a
  // host's suggested alt text in the picture dialog and the picture fields came to 1440.1 KiB raw, 0.1 over (417.7 KiB
  // gzip, within). 1445 / 420 until 2026-12-06: badges (the engine, the player, the kit, the surface and their look)
  // came to 1452.1 / 421.1. 1460 / 425 until 2026-12-06: the table of contents (its module, messages and stylesheets,
  // and the player's and the editor's part of it) came to 1464.8 / 424.2. 1470 / 426 until 2026-12-06: frames (the
  // engine, the player, the kit, the surface with its nodes and commands, the style form's section and their look)
  // came to 1487.1 / 429.7. 1495 / 432 until 2026-12-06: tasks (the engine, the player, the kit, the surface with its
  // nodes and their numbers, and their look) came to 1510.6 / 435.7. 1515 / 437 until 2026-12-06: the boxes of gaps
  // (the engine's runs, the element with its model of typing and its styles, their messages) came to 1522.4 / 439.2.
  // 1525 / 440 until 2026-12-06: paper for long answers (its attributes, their labels in en and pl, its look) and the
  // token `rule` came to 1525.1 / 440.0. 1530 / 442 until 2026-12-06: worked examples (the engine, the player, the
  // three elements' look of one, their fields and messages, the tokens `font-hand` and `example-ink`) came to
  // 1531.7 / 441.8. 1535 / 443 until 2026-12-06: tables (the engine, the player and its box, the surface's nodes,
  // their look) came to 1542.8 / 445.1. 1545 / 446 until 2026-12-06: tables in the editor (the surface's commands on
  // a table and Tab between its cells, the picker, the card's section, their messages) came to 1571.0 / 452.7.
  // 1575 / 453.5 until 2026-12-06: image-drop's fields on the picture wherever they fit (the room each keeps, its
  // badges) came to 1575.3 / 453.7. 1577 / 454 until 2026-12-06: books as wide as two pages of an exercise and the
  // reader's switch (the book module, its strings, the player's attributes and the event) came to 1578.8 / 454.8.
  // 1580 / 455.5 until 2026-12-06: paper (the engine, the player's look and snapping, the page heads' list, the kit's
  // fields, their messages) came to 1585.7 / 456.4. 1587 / 457 until 2026-12-07: a frame's sticky note and sketch (the
  // token, the look, the tilt, the form's labels) came to 1589.0 / 457.1. 1592 / 458 until 2026-12-07: the waiting
  // look, a turned page's top, a table's caption above its scrolling part, letter boxes shared between lines and
  // memory's short faces came to 1592.5 / 458.0. 1595 / 459 until 2026-12-07: hand-drawn marks (the engine, the
  // player's drawing, their look in the player and on the surface, the surface's mark and command, the toolbar's menu
  // with the shapes' drawings and the swatches, and its lines) came to 1607.8 / 462.6. 1610 / 464 until 2026-12-07: the
  // arrow keys turning the pages and a host's own switch came to 1610.3 / 463.4. 1612 / 464 until 2026-12-08: a
  // crossword in rows and its keyword (the engine, the element's lines, marked squares and keyword row, the kit's
  // fields and starter, their messages) came to 1628.0 / 468.1. 1630 / 469 until 2026-12-08: the timeline (the
  // engine, the element with its axis, labels, floors and names, the kit's fields, table column and starters, their
  // messages) came to 1658.8 / 476.8. 1660 / 478 until 2026-12-08: a question's hint with it (see `help`) came to
  // 1661.6 / 477.6. 1662.5 / 478.25 until 2026-12-08: a match's lines measuring their narrow board, with the hint's
  // target square, came to 1662.7 / 477.8. 1663 / 478.25 until 2026-12-08: that measure on a mark, a resize applied a
  // frame later (no ResizeObserver loop), came to 1663.2 / 478.0. 1663.5 / 478.25 until 2026-12-08: true or false, a
  // picture with labels and the player's canvas measuring their width (no size containers) came to 1664.6 / 478.4.
  // 1665 / 478.5 until 2026-12-08: the timeline's markers, letters to read and cards to place (the engine's fractions,
  // the definition, the element's three new ways of answering, the kit's tables and starters, their messages) came to
  // 1692.9 / 485.7. 1693.5 / 486 until 2026-12-08: a match's names measuring their words (hyphenation only where a word
  // does not fit) and the boxes keeping a "?"'s room came to 1694.6 / 486.3. 1695 / 486.5 until 2026-12-08: fields in
  // running text kept with the text glued to them (the words module, the fields drawing their verdict at the end of
  // their word, the "?" after it) came to 1699.1 / 488.1. 1699.5 / 488.5 until 2026-12-08: the "?" of two fields of
  // one word kept side by side, a word wider than its line with them measured, came to 1700.5 / 488.4. 1701 / 488.75
  // until 2026-12-08: a field's explanation as its hints (see `help`), punctuation after a field's word (letter boxes
  // measuring the "?" after it) and the fields' look (`field-look`, the `--astl-field-*` properties) came to
  // 1704.7 / 489.8. 1705 / 490 until 2026-12-08: the "?" and the "i" opening and closing their notes, with a "×"
  // (see `help`), came to 1707.4 / 490.5. 1707.5 / 490.75 until 2026-12-09: every help control with the question round
  // and the round buttons' tooltip (see `help`) came to 1710.8 / 491.5. 1711.5 / 491.75 until 2026-12-09: the test
  // formats (see `editorFirstLoad`: an opinion, a choice in a row or a grid, a true or false table, options in
  // brackets, their elements' looks, the solution kept on its option's or statement's own line) came to 1727.6 / 495.2.
  // 1728.5 / 495.5 until 2026-12-09: formulas (the engine's reading of them, the LaTeX converter, Temml with mhchem,
  // which a script that loads everything at once carries, the player's module, the surface's nodes, their look) came
  // to 1944.8 / 560.1. 1945.5 / 560.5 until 2026-12-09: formula answers (the reader of the students' notation, the
  // engine's fraction and math slots, the gap's fraction boxes and the formula field with its panel, palette and
  // messages; see `editorFirstLoad` and `formulaField`) came to 1992.1 / 574.9. 1993 / 575.5 until 2026-12-09:
  // functions typed by their names in the reader came to 1993.8 / 575.5. 1995 / 576 until 2026-12-09: the palette in
  // tabs with the periodic table (see `formulaField`) came to 2001.2 / 578.0. 2002 / 578.5 until 2026-12-10: formulas
  // in the editor (the formula dialog with its words, the field on its own with the author's tab, the inspector's
  // formula fields, the formula answers drawn on the surface; see `editorFirstLoad`) came to 2025.2 / 585.9.
  // 2026 / 586.5 until 2026-12-10: diagrams and mind maps (the engine, the player's layouts and drawing, their look in
  // the player and on the surface, the surface's nodes, keys and commands, the Layout menu's shapes, the style form's
  // section, their messages; see `editorFirstLoad` and `diagram`) came to 2072.2 / 600.4. 2073 / 601 until 2026-12-10:
  // the arrow keys at a diagram node's edge (`arrowFromNode` and its keys on the surface) came to 2073.3 / 600.8.
  // 2074 / 601 until 2026-12-10: charts (the engine, the player's drawing, their look in the player and on the
  // surface, the surface's node, the Layout menu's types, the style form's section, their messages; see
  // `editorFirstLoad` and `chart`) came to 2116.0 / 613.9. 2116.5 / 614 until 2026-12-10: the charts' numbers placed
  // apart, their title and the surface drawing's face (see `chart`) came to 2117.8 / 614.4. 2118 / 614.5 until
  // 2026-12-11: a field in a table's cell keeping its column's width (its verdict and buttons going on under it,
  // letter boxes kept together there, its box of hints under the table; see `help`) came to 2118.7 / 614.6.
  // 2119 / 614.75 until 2026-12-11: help for a whole task and scratch fields (see `editorFirstLoad` and `help`) came
  // to 2123.7 / 616.1. 2124.5 / 616.5 until 2026-12-11: the formula round (the periodic table tinted by element kind,
  // a root of any degree, a plus joining substances, `\overset` taken as `\stackrel`; see `formulaField`) came to
  // 2128.8 / 617.7. 2129.5 / 618.25 until 2026-12-11: the formula form (`<astl-formula-form>`, which shares the formula
  // dialog's field, kinds and source line, the inspector's formula view, the adapter's `formula` and `setFormula`; see
  // `editorFirstLoad`) came to 2132.6 / 618.6. 2133.5 / 619 until 2026-12-16: boxes around words kept whole on the
  // surface (a span's three marks, what is put in a box, a look on a part of it), with the shadows, the widths, the
  // fields at a box's edge and the rows and columns of a match above, came to 2141.6 / 622.4. 2142.5 / 623 until
  // 2026-12-16: the module of tied words (see `ties`) came to 2144.1 / 623.3. 2145 / 623.75 until 2026-12-22: the
  // list beside the card and the editor's columns as tall as the screen in a page that zooms came to 2145.1 / 623.7.
  // 2145.5 / 624 until 2026-12-22: reference sheets (their module in the player, their heads and commands on the
  // surface; see `reference` and `editorFirstLoad`) came to 2174.3 / 630.9. 2175 / 631.25 until 2026-12-23: a formula
  // too long to read came to a few bytes over 2175. 2176 / 631.5 until 2026-12-23: answers that are drawings (core's
  // reader of them, which the engine's `isStorable` asks) came to 2177.2 / 632.0. 2178 / 632.5 until 2026-12-23: the
  // drawing element with its board (see `drawing`), its fields and starter in the kit and a list of words as an
  // attribute came to 2245.7 / 655.0. 2246 / 655.25 until 2026-12-23: the scratchpad (see `firstLoad` and `scratchpad`)
  // came to 2260.0 / 658.4. 2260.25 / 658.75 until 2026-12-23: what `persist` keeps (see `firstLoad` and `saved`) came
  // to 2264.8 / 660.1. 2265 / 660.5 until 2026-12-23: the board's parts in modules of their own (see `drawing`) came to
  // 2267.1 / 661.1. 2267.25 / 661.25 until 2026-12-23: a setting that takes away what it rules out (see
  // `editorFirstLoad`) came to 2267.9 / 661.4. 2268 / 661.5 until 2026-12-23: the editor of formatted answers (see
  // `writing`; ProseMirror was here already) with its fields and starter in the kit came to 2304.2 / 675.8. 2304.5 /
  // 676 until 2026-12-23: the host's library at the inspector's fields for a picture's address (see `editorFirstLoad`)
  // came to 2305.6 / 676.2. 2306 / 676.5 until 2026-12-24: the listeners that keep a finger's moves for an element
  // (`ownTouch`) came to 2306.4 / 676.4. 2306.5 / 676.5 until 2026-12-24: the bar that moves nothing under a press (see
  // `scratchpad`) came to a few bytes over 2306.5. 2306.75 / 676.75 until 2026-12-24: the focus rings that a board and a
  // text draw inside, where the outside is cut off, came to a few bytes over 2306.75. 2307 / 676.75 until 2026-12-24: a
  // match with several answers in a row (its grid of checkboxes with its keys; see `editorFirstLoad`) came to
  // 2314.8 / 679.2. 2315 / 679.5 until 2026-12-24: ordering with numbers and as a chain (see `elementFirstUse` and
  // `editorFirstLoad`) came to 2338.6 / 684.9. 2339 / 685 until 2026-12-24: words marked in colours and letters inside
  // words (the passage's colours, its look without boxes and the room for a finger; see `editorFirstLoad`) came to
  // 2364.8 / 691.6. 2365.25 / 692 until 2026-12-24: a picture's fields around it (their order down each side, their
  // places and the lines to them; see `editorFirstLoad`) came to 2373.6 / 694.1. 2374 / 694.5 until 2026-12-24: steps
  // (the engine, the player's rows and strip, their look in the player and on the surface, the surface's nodes, keys and
  // commands, the style form's section, their messages; see `editorFirstLoad` and `steps`) came to 2407.3 / 703.0.
  // 2407.75 / 703.5 until 2026-12-24: two overlapping sets to sort into (their drawing and its places; see
  // `editorFirstLoad`) came to 2420.2 / 706.4. 2420.75 / 707 until 2026-12-24: a word search in one line (its ribbon of
  // letters and the loops on it; see `editorFirstLoad`) came to 2428.3 / 708.8. 2428.75 / 709.25 until 2026-12-24:
  // rubrics (the engine, the player's comparison, the card's form, their messages; see `editorFirstLoad` and `rubric`)
  // came to 2467.1 / 720.1. 2467.5 / 720.5 until 2026-12-25: axes and graphs (see `drawing` and `graphs`) and the bars of
  // absolute values (see `formulaField`) came to 2500.6 / 733.2. 2501 / 733.5 until 2026-12-25: a rubric that a host's
  // own tool writes (`setRubric`) came to 2501.6 / 733.6. 2502 / 734 until 2026-12-27: a scratchpad for each numbered
  // task (see `scratchpad`; the server's part, the brief's) came to 2514.5 / 737.6. 2515 / 738 until 2026-12-27: drawings
  // in formatted answers (see `writing`, `drawing` and `editorFirstLoad`; the brief's) came to 2528.2 / 741.8. 2528.5 /
  // 742 until 2026-12-27: figures and more of graphs (see `drawing`, `figures` and `graphs`) came to 2583.1 / 761.8.
  // 2583.25 / 762 until 2026-12-27: figures an author draws (the engine, the player's element, the dialog, the surface's
  // drawing and commands, their messages; see `editorFirstLoad` and `drawn`) came to 2614.4 / 772.9. 2614.5 / 773 until
  // 2026-12-28: an author's say in the scratchpads (see `editorFirstLoad` and `scratchpad`) and a line in the place of a
  // list (see `writing`) came to 2618.5 / 774.1. 2618.75 / 774.25 until 2026-12-30: written calculations (the engine's
  // rows and results, the element, its card and starters, their messages) came to 2640.8 / 780.3. 2641.25 / 780.75 until
  // 2026-12-30: how much a hint matters (see `help`; its field in the card and in a page's boxes) came to 2644.4 /
  // 781.1. 2644.75 / 781.5 until 2026-12-30: advice by score (see `help` and `editorFirstLoad`; its box on the surface,
  // with its bar, its fields and its commands) came to 2665.0 / 787.3. 2665.25 / 787.5 until 2026-12-30: speech bubbles
  // (see `editorFirstLoad` and `bubbles`; one on the surface with its keys and commands, its fields in the style form)
  // came to 2687.4 / 793.1. 2687.75 / 793.5 until 2026-12-30: colouring (see `editorFirstLoad`; its element, which draws
  // the shapes, the crayons' patterns and what is painted) came to 2727.1 / 804.9. 2727.5 / 805.25 until 2026-12-30:
  // margin notes (see `editorFirstLoad` and `notes`; one on the surface with its keys and commands, what it points at
  // with the id it gets, its fields in the style form) came to 2760.8 / 815.0. 2761.25 / 815.5 until 2026-12-30: files
  // from students (the element that sends one and shows it, its definition with its issues, its card, their strings in en
  // and pl) came to 2784.1 / 821.9. 2784.5 / 822.25 until 2026-12-30: recordings (the element with the browser's
  // recorder, what it plays and the drawing of a sound, its definition, its card, their strings in en and pl) came to
  // 2806.7 / 829.0. 2807.25 / 829.5 until 2026-12-30: music (see `editorFirstLoad` and `music`) came to 2867.2 / 853.0.
  // 2867.75 raw until 2026-12-30: the words of a step (see `steps`) came to 2868.0. 2868.25 / 853.25 until 2026-12-30: a
  // teacher's points (see `editorFirstLoad` and `teacherPoints`) came to 2875.7 / 855.8. 2876 raw until 2026-12-30: the
  // next button of a question with a file, scrolled into sight, came to 2876.2. 2876.5 raw until 2026-12-31: the icon
  // of a frame beside the words of its title came to 2876.6. 2876.75 / 856.25 until 2026-12-31: the contents that
  // scroll to their row (see `contents`) came to 2877.4 / 856.3. 2877.75 / 856.5 until 2026-12-31: a select's buttons
  // on several rows, whose tray measures them, came to 2878.9 / 856.8. 2879 / 857 until 2026-12-31: the arrow keys in a
  // table on the surface, by its grid, came to 2880.8 / 857.4. 2881 / 857.5 until 2026-12-31: the classes of a chart's
  // and a diagram's drawings with the library's prefix came to 2882 / 857.5, a few bytes over it. 2882.25 / 857.75 until
  // 2026-12-31: the contents' row on the screen (see `contents`) came to 2882.7 / 857.8. 2883 / 858 until 2027-01-02: the
  // time left of a test (see `firstLoad` and `clock`) came to 2886.4 / 858.6.
  standalone: { raw: 2886.5 * KIB, gzip: 858.75 * KIB },
};
/** What `<astl-editor>`'s own surface is made with: TipTap, on ProseMirror (which `@tiptap/pm` only hands on). */
const TIPTAP_SOURCES = [['TipTap', /\/@tiptap\/(?!pm\/)/]];
const PROSEMIRROR_SOURCES = [['ProseMirror', /\/prosemirror-/]];
/** The authors' editor: in no player. */
const EDITOR_SOURCES = [...TIPTAP_SOURCES, ['an editor package', /\/editor[^/]*\/src\//]];
/** The editor of a student's formatted answer: the one other thing that brings ProseMirror. */
const WRITING = '/components/src/long-answer/writing.ts';
const STYLE_SOURCES = [['the style allow-list', /\/core\/src\/declarations\.ts$/]];
const HELP_SOURCES = [['the help for students', /\/player\/src\/player\/help\.ts$/]];
const RUBRIC_SOURCES = [['the rubrics', /\/player\/src\/player\/rubric\.ts$/]];
/** The points a teacher gives open answers: loaded with a policy that has them, never up front. */
const TEACHER_POINTS_SOURCES = [["a teacher's points", /\/player\/src\/player\/teacher-points\.ts$/]];
const BOOK_SOURCES = [['the books', /\/player\/src\/player\/book\.ts$/]];
const CONTENTS_SOURCES = [['the table of contents', /\/player\/src\/player\/contents\.ts$/]];
/** Reference sheets in the player: loaded with a view that has any, never up front. */
const REFERENCE_SOURCES = [['the reference sheets', /\/player\/src\/player\/reference\.ts$/]];
const INK_SOURCES = [['the hand-drawn marks', /\/player\/src\/player\/ink\.ts$/]];
const DIAGRAM_SOURCES = [['the diagrams', /\/player\/src\/player\/diagram\.ts$/]];
const CHART_SOURCES = [['the charts', /\/player\/src\/player\/chart\.ts$/]];
/** The figures an author drew: loaded with a view that has any, never up front. */
const DRAWN_SOURCES = [['the drawn figures', /\/player\/src\/player\/figure\.ts$/]];
/** Music: loaded with a view that has some, never up front. */
const MUSIC_SOURCES = [
  ['the element of music', /\/player\/src\/player\/music\.ts$/],
  ['the drawing of music', /\/player\/src\/music\//],
  ['the notation of music', /\/core\/src\/music\.ts$/],
];
const STEPS_SOURCES = [['the steps', /\/player\/src\/player\/steps\.ts$/]];
const BUBBLE_SOURCES = [['the speech bubbles', /\/player\/src\/player\/bubbles\.ts$/]];
const NOTE_SOURCES = [['the margin notes', /\/player\/src\/player\/notes\.ts$/]];
const WORDS_SOURCES = [['the words around fields', /\/player\/src\/player\/words\.ts$/]];
const TIES_SOURCES = [['the tied words', /\/player\/src\/player\/ties\.ts$/]];
const MATH_SOURCES = [['formulas', /\/player\/src\/player\/math\.ts$/]];
/** The scratchpad in the player: loaded with the players that have one, never up front. */
const SCRATCHPAD_SOURCES = [['the scratchpad', /\/player\/src\/player\/scratchpad\.ts$/]];
/** What the player keeps in the browser: loaded with the players that have `persist`, never up front. */
const SAVED_SOURCES = [['what the browser keeps', /\/player\/src\/player\/saved\.ts$/]];
/** The time left of a test in the player: loaded with a policy that has a deadline, never up front. */
const CLOCK_SOURCES = [['the clock', /\/player\/src\/player\/clock\.ts$/]];
/** The board a drawing is made on: with the drawing element, an opened scratchpad or a sheet in a text, never up front. */
const BOARD_SOURCES = [['the board', /\/player\/src\/board\/board\.ts$/]];
/**
 * A drawing as a picture: with the first scratchpad or answer that has something to show, never with their modules, and
 * with the figures an author drew.
 */
const PICTURE_SOURCES = [['the pictures of drawings', /\/player\/src\/board\/picture\.ts$/]];
/** Axes and graphs on it, and figures: with the first of them, never with the board. */
const GRAPH_SOURCES = [
  ['the panel of axes', /\/player\/src\/board\/graphs\.ts$/],
  ['the graphs of formulas', /\/core\/src\/graph\.ts$/],
];
const FIGURE_SOURCES = [
  ['the palette of figures', /\/player\/src\/board\/figures\.ts$/],
  ['the drawing of figures', /\/core\/src\/figure\.ts$/],
];
/** The LaTeX converter: only where an engine is, and only behind a dynamic import (its first formula loads it). */
const LATEX_SOURCES = [['the LaTeX converter', /\/temml\//]];
const STYLE_FORM_SOURCES = [
  ['the style form', /\/editor\/src\/elements\/style-form\.ts$/],
  ['the style rules', /\/editor\/src\/elements\/style-rules\.ts$/],
  ['the help form', /\/editor\/src\/elements\/help-form\.ts$/],
  ['the rubric form', /\/editor\/src\/elements\/rubric-form\.ts$/],
  ['the figure dialog', /\/editor\/src\/elements\/figure-dialog\.ts$/],
];

/** Manifest keys reachable from `key` through static imports, and dynamic ones too when `dynamic`. */
function closure(key, dynamic) {
  const seen = new Set();
  const visit = (k) => {
    if (seen.has(k)) return;
    seen.add(k);
    const chunk = manifest[k];
    for (const next of [...(chunk.imports ?? []), ...(dynamic ? (chunk.dynamicImports ?? []) : [])])
      visit(next);
  };
  visit(key);
  return seen;
}

const files = (keys) => [...keys].map((k) => manifest[k].file);
/** The modules in a chunk. One that only hands on what another exports has none, and no source map either. */
const sourcesOf = (file) =>
  existsSync(new URL(`${file}.map`, dist)) ? JSON.parse(read(`${file}.map`)).sources : [];

/** The markers found in these chunks. */
function markers(keys, sources, texts = []) {
  const all = files(keys).flatMap(sourcesOf);
  const code = files(keys)
    .map((file) => read(file).toString('utf8'))
    .join('\n');
  return [
    ...sources.filter(([, re]) => all.some((s) => re.test(s))).map(([what]) => what),
    ...texts.filter((text) => code.includes(text)).map((text) => `"${text}"`),
  ];
}

const kib = (n) => `${(n / 1024).toFixed(1)} KiB`;
/** Raw and gzip bytes of these files (each file is fetched and compressed on its own). */
function size(list) {
  let raw = 0;
  let gzip = 0;
  for (const file of list) {
    const bytes = read(file);
    raw += bytes.length;
    gzip += gzipSync(bytes, { level: 9 }).length;
  }
  return { raw, gzip, text: `${kib(raw).padStart(10)} raw ${kib(gzip).padStart(10)} gzip` };
}

const problems = [];
const entries = new Map(
  Object.entries(manifest)
    .filter(([, chunk]) => chunk.isEntry)
    .map(([key, chunk]) => [chunk.file, key]),
);
const entry = (file) => {
  const key = entries.get(file);
  if (key === undefined) throw new Error(`no entry ${file} in the manifest`);
  return key;
};
const player = entry('astrolabe-player.js');
const full = entry('astrolabe.js');
const editor = entry('astrolabe-editor.js');

const leaked = markers(closure(player, true), ANSWER_SOURCES, ANSWER_TEXTS);
if (leaked.length > 0) problems.push(`astrolabe-player.js reaches answer logic: ${leaked.join(', ')}`);
const expected = ANSWER_SOURCES.length + ANSWER_TEXTS.length;
const found = markers(closure(full, true), ANSWER_SOURCES, ANSWER_TEXTS);
if (found.length !== expected) {
  problems.push(`astrolabe.js reaches ${found.length} of ${expected} answer-logic markers: update the check`);
}
for (const key of [player, full]) {
  const reached = markers(closure(key, true), EDITOR_SOURCES);
  if (reached.length > 0) problems.push(`${manifest[key].file} reaches editor code: ${reached.join(', ')}`);
}
const editing = markers(closure(editor, true), EDITOR_SOURCES);
if (editing.length !== EDITOR_SOURCES.length) {
  problems.push(
    `astrolabe-editor.js reaches ${editing.length} of ${EDITOR_SOURCES.length} editor markers: update the check`,
  );
}
const eagerTiptap = markers(closure(editor, false), TIPTAP_SOURCES);
if (eagerTiptap.length > 0) {
  problems.push(`astrolabe-editor.js loads ${eagerTiptap.join(', ')} up front, not behind a dynamic import`);
}
for (const key of [player, full, editor]) {
  const { file } = manifest[key];
  if (markers(closure(key, false), PROSEMIRROR_SOURCES).length > 0) {
    problems.push(`${file} loads ProseMirror up front, not behind a dynamic import`);
  }
  // The dynamic imports whose own load brings the engine: the editor of a formatted answer, and in astrolabe-editor.js
  // the surface.
  const bringing = [...closure(key, true)].filter(
    (k) => manifest[k].isDynamicEntry && markers(closure(k, false), PROSEMIRROR_SOURCES).length > 0,
  );
  const others = bringing.filter(
    (k) =>
      !`/${manifest[k].src}`.endsWith(WRITING) &&
      !(key === editor && markers(closure(k, false), TIPTAP_SOURCES).length > 0),
  );
  if (others.length > 0) {
    problems.push(`${file} loads ProseMirror with ${others.map((k) => manifest[k].file).join(', ')}`);
  }
  if (bringing.length === others.length) {
    problems.push(`${file} does not reach the editor of a formatted answer: update the check`);
  }
}
const eagerForm = markers(closure(editor, false), STYLE_FORM_SOURCES);
if (eagerForm.length > 0) problems.push(`astrolabe-editor.js loads ${eagerForm.join(', ')} up front`);
if (markers(closure(editor, true), STYLE_FORM_SOURCES).length !== STYLE_FORM_SOURCES.length) {
  problems.push(
    'astrolabe-editor.js does not reach the style form, the rules, the help form and the rubric form: update the check',
  );
}
for (const key of [player, full]) {
  const reached = markers(closure(key, true), STYLE_FORM_SOURCES);
  if (reached.length > 0) problems.push(`${manifest[key].file} reaches ${reached.join(', ')}`);
}
if (markers(closure(player, false), STYLE_SOURCES).length > 0) {
  problems.push('astrolabe-player.js loads the style allow-list up front, not behind a dynamic import');
}
if (markers(closure(player, true), STYLE_SOURCES).length !== STYLE_SOURCES.length) {
  problems.push('astrolabe-player.js does not reach the style allow-list: update the check');
}
if (markers(closure(player, false), HELP_SOURCES).length > 0) {
  problems.push('astrolabe-player.js loads the help for students up front, not behind a dynamic import');
}
if (markers(closure(player, true), HELP_SOURCES).length !== HELP_SOURCES.length) {
  problems.push('astrolabe-player.js does not reach the help for students: update the check');
}
if (markers(closure(player, false), RUBRIC_SOURCES).length > 0) {
  problems.push('astrolabe-player.js loads the rubrics up front, not behind a dynamic import');
}
if (markers(closure(player, true), RUBRIC_SOURCES).length !== RUBRIC_SOURCES.length) {
  problems.push('astrolabe-player.js does not reach the rubrics: update the check');
}
if (markers(closure(player, false), TEACHER_POINTS_SOURCES).length > 0) {
  problems.push("astrolabe-player.js loads a teacher's points up front, not behind a dynamic import");
}
if (markers(closure(player, true), TEACHER_POINTS_SOURCES).length !== TEACHER_POINTS_SOURCES.length) {
  problems.push("astrolabe-player.js does not reach a teacher's points: update the check");
}
if (markers(closure(player, false), BOOK_SOURCES).length > 0) {
  problems.push('astrolabe-player.js loads the books up front, not behind a dynamic import');
}
if (markers(closure(player, true), BOOK_SOURCES).length !== BOOK_SOURCES.length) {
  problems.push('astrolabe-player.js does not reach the books: update the check');
}
if (markers(closure(player, false), CONTENTS_SOURCES).length > 0) {
  problems.push('astrolabe-player.js loads the table of contents up front, not behind a dynamic import');
}
if (markers(closure(player, true), CONTENTS_SOURCES).length !== CONTENTS_SOURCES.length) {
  problems.push('astrolabe-player.js does not reach the table of contents: update the check');
}
if (markers(closure(player, false), REFERENCE_SOURCES).length > 0) {
  problems.push('astrolabe-player.js loads the reference sheets up front, not behind a dynamic import');
}
if (markers(closure(player, true), REFERENCE_SOURCES).length !== REFERENCE_SOURCES.length) {
  problems.push('astrolabe-player.js does not reach the reference sheets: update the check');
}
if (markers(closure(player, false), INK_SOURCES).length > 0) {
  problems.push('astrolabe-player.js loads the hand-drawn marks up front, not behind a dynamic import');
}
if (markers(closure(player, true), INK_SOURCES).length !== INK_SOURCES.length) {
  problems.push('astrolabe-player.js does not reach the hand-drawn marks: update the check');
}
if (markers(closure(player, false), DIAGRAM_SOURCES).length > 0) {
  problems.push('astrolabe-player.js loads the diagrams up front, not behind a dynamic import');
}
if (markers(closure(player, true), DIAGRAM_SOURCES).length !== DIAGRAM_SOURCES.length) {
  problems.push('astrolabe-player.js does not reach the diagrams: update the check');
}
if (markers(closure(player, false), CHART_SOURCES).length > 0) {
  problems.push('astrolabe-player.js loads the charts up front, not behind a dynamic import');
}
if (markers(closure(player, true), CHART_SOURCES).length !== CHART_SOURCES.length) {
  problems.push('astrolabe-player.js does not reach the charts: update the check');
}
if (markers(closure(player, false), DRAWN_SOURCES).length > 0) {
  problems.push('astrolabe-player.js loads the drawn figures up front, not behind a dynamic import');
}
if (markers(closure(player, true), DRAWN_SOURCES).length !== DRAWN_SOURCES.length) {
  problems.push('astrolabe-player.js does not reach the drawn figures: update the check');
}
if (markers(closure(player, false), MUSIC_SOURCES).length > 0) {
  problems.push('astrolabe-player.js loads music up front, not behind a dynamic import');
}
if (markers(closure(player, true), MUSIC_SOURCES).length !== MUSIC_SOURCES.length) {
  problems.push('astrolabe-player.js does not reach the music: update the check');
}
if (markers(closure(player, false), STEPS_SOURCES).length > 0) {
  problems.push('astrolabe-player.js loads the steps up front, not behind a dynamic import');
}
if (markers(closure(player, true), STEPS_SOURCES).length !== STEPS_SOURCES.length) {
  problems.push('astrolabe-player.js does not reach the steps: update the check');
}
if (markers(closure(player, false), BUBBLE_SOURCES).length > 0) {
  problems.push('astrolabe-player.js loads the speech bubbles up front, not behind a dynamic import');
}
if (markers(closure(player, true), BUBBLE_SOURCES).length !== BUBBLE_SOURCES.length) {
  problems.push('astrolabe-player.js does not reach the speech bubbles: update the check');
}
if (markers(closure(player, false), NOTE_SOURCES).length > 0) {
  problems.push('astrolabe-player.js loads the margin notes up front, not behind a dynamic import');
}
if (markers(closure(player, true), NOTE_SOURCES).length !== NOTE_SOURCES.length) {
  problems.push('astrolabe-player.js does not reach the margin notes: update the check');
}
if (markers(closure(player, false), WORDS_SOURCES).length > 0) {
  problems.push('astrolabe-player.js loads the words around fields up front, not behind a dynamic import');
}
if (markers(closure(player, true), WORDS_SOURCES).length !== WORDS_SOURCES.length) {
  problems.push('astrolabe-player.js does not reach the words around fields: update the check');
}
if (markers(closure(player, false), TIES_SOURCES).length > 0) {
  problems.push('astrolabe-player.js loads the tied words up front, not behind a dynamic import');
}
if (markers(closure(player, true), TIES_SOURCES).length !== TIES_SOURCES.length) {
  problems.push('astrolabe-player.js does not reach the tied words: update the check');
}
if (markers(closure(player, false), MATH_SOURCES).length > 0) {
  problems.push('astrolabe-player.js loads formulas up front, not behind a dynamic import');
}
if (markers(closure(player, true), MATH_SOURCES).length !== MATH_SOURCES.length) {
  problems.push('astrolabe-player.js does not reach formulas: update the check');
}
if (markers(closure(player, false), SCRATCHPAD_SOURCES).length > 0) {
  problems.push('astrolabe-player.js loads the scratchpad up front, not behind a dynamic import');
}
if (markers(closure(player, true), SCRATCHPAD_SOURCES).length !== SCRATCHPAD_SOURCES.length) {
  problems.push('astrolabe-player.js does not reach the scratchpad: update the check');
}
if (markers(closure(player, false), CLOCK_SOURCES).length > 0) {
  problems.push('astrolabe-player.js loads the clock up front, not behind a dynamic import');
}
if (markers(closure(player, true), CLOCK_SOURCES).length !== CLOCK_SOURCES.length) {
  problems.push('astrolabe-player.js does not reach the clock: update the check');
}
if (markers(closure(player, false), SAVED_SOURCES).length > 0) {
  problems.push('astrolabe-player.js loads what the browser keeps up front, not behind a dynamic import');
}
if (markers(closure(player, true), SAVED_SOURCES).length !== SAVED_SOURCES.length) {
  problems.push('astrolabe-player.js does not reach what the browser keeps: update the check');
}
if (markers(closure(player, false), BOARD_SOURCES).length > 0) {
  problems.push('astrolabe-player.js loads the board up front, not with the drawing element');
}
if (markers(closure(player, true), BOARD_SOURCES).length !== BOARD_SOURCES.length) {
  problems.push('astrolabe-player.js does not reach the board: update the check');
}
if (markers(closure(player, true), LATEX_SOURCES).length > 0) {
  problems.push('astrolabe-player.js reaches the LaTeX converter: views hold MathML only');
}
for (const key of [full, editor]) {
  if (markers(closure(key, false), LATEX_SOURCES).length > 0) {
    problems.push(`${manifest[key].file} loads the LaTeX converter up front, not behind a dynamic import`);
  }
  if (markers(closure(key, true), LATEX_SOURCES).length !== LATEX_SOURCES.length) {
    problems.push(`${manifest[key].file} does not reach the LaTeX converter: update the check`);
  }
}
for (const chunk of Object.values(manifest)) {
  for (const imported of [...(chunk.imports ?? []), ...(chunk.dynamicImports ?? [])]) {
    if (manifest[imported]?.isEntry)
      problems.push(`${chunk.file} imports the entry ${manifest[imported].file}`);
  }
}

for (const [file, key] of entries) {
  const eager = files(closure(key, false))
    .flatMap(sourcesOf)
    .filter((source) => ELEMENT.test(source));
  if (eager.length > 0) problems.push(`${file} loads elements up front: ${eager.join(', ')}`);
}
const elements = Object.entries(manifest).filter(
  ([, chunk]) => chunk.isDynamicEntry && ELEMENT.test(`/${chunk.src}`),
);
if (elements.length === 0) problems.push('no element chunks: the built-in elements are not lazy');
const authoringCatalogs = (keys) =>
  files(keys)
    .flatMap(sourcesOf)
    .filter((s) => AUTHORING_CATALOG.test(s));
for (const [key, chunk] of elements) {
  const reached = authoringCatalogs(closure(key, false));
  if (reached.length > 0) problems.push(`${chunk.file} carries authoring messages: ${reached.join(', ')}`);
}
if (authoringCatalogs(closure(full, true)).length === 0) {
  problems.push('astrolabe.js reaches no authoring catalog: update the check');
}
// The insert menus' descriptions load when a menu opens: in no first load, but reached by the editor.
const menuCatalogs = (keys) =>
  files(keys)
    .flatMap(sourcesOf)
    .filter((s) => MENU_CATALOG.test(s));
if (menuCatalogs(closure(editor, false)).length > 0) {
  problems.push("astrolabe-editor.js loads the insert menus' descriptions up front");
}
if (menuCatalogs(closure(editor, true)).length === 0) {
  problems.push('astrolabe-editor.js reaches no insert menu descriptions: update the check');
}

const over = (what, { raw, gzip }, budget) => {
  if (raw > budget.raw || gzip > budget.gzip) {
    problems.push(
      `${what}: ${kib(raw)} raw / ${kib(gzip)} gzip, over ${kib(budget.raw)} / ${kib(budget.gzip)}`,
    );
  }
};
/** The files a dynamic import adds once `first` is loaded: its chunk and the chunks it needs that `first` lacks. */
const added = (key, first) => {
  const loaded = new Set(files(closure(first, false)));
  return files(closure(key, false)).filter((file) => !loaded.has(file));
};
const adds = (key, first) => size(added(key, first));
const line = (what, text) => console.log(`${what.padEnd(24)}            ${text}`);
for (const [file, key] of entries) {
  const first = size(files(closure(key, false)));
  console.log(`${file.padEnd(24)} first load ${first.text}`);
  if (key === player) over(`${file} first load`, first, BUDGETS.firstLoad);
  if (key === editor) over(`${file} first load`, first, BUDGETS.editorFirstLoad(elements.length));
}
for (const [key, chunk] of elements) {
  const type = ELEMENT.exec(`/${chunk.src}`)?.[1];
  const needed = added(key, player);
  const firstUse = size(needed);
  const own = size(needed.filter((file) => file.startsWith(`chunks/${type}-`)));
  line(`  + ${type}`, `${firstUse.text}   own ${own.text.trim()}`);
  const budget =
    type === 'drawing' ? BUDGETS.drawing : { own: BUDGETS.element, firstUse: BUDGETS.elementFirstUse };
  over(`the ${type} element's own chunks`, own, budget.own);
  over(`the first use of ${type}`, firstUse, budget.firstUse);
}
const styled = [...closure(player, true)].filter((key) => manifest[key].src?.endsWith('/player/styled.ts'));
if (styled.length === 0) problems.push('astrolabe-player.js has no chunk of styles and layouts');
for (const key of styled) {
  const adding = adds(key, player);
  line('  + styles and layouts', adding.text);
  over('styles and layouts', adding, BUDGETS.styled);
}
const helping = [...closure(player, true)].filter((key) => manifest[key].src?.endsWith('/player/help.ts'));
if (helping.length === 0) problems.push('astrolabe-player.js has no chunk of help for students');
for (const key of helping) {
  const adding = adds(key, player);
  line('  + help for students', adding.text);
  over('help for students', adding, BUDGETS.help);
}
const rubrics = [...closure(player, true)].filter((key) => manifest[key].src?.endsWith('/player/rubric.ts'));
if (rubrics.length === 0) problems.push('astrolabe-player.js has no chunk of rubrics');
for (const key of rubrics) {
  const adding = adds(key, player);
  line('  + rubrics', adding.text);
  over('rubrics', adding, BUDGETS.rubric);
}
const marked = [...closure(player, true)].filter((key) =>
  manifest[key].src?.endsWith('/player/teacher-points.ts'),
);
if (marked.length === 0) problems.push("astrolabe-player.js has no chunk of a teacher's points");
for (const key of marked) {
  const adding = adds(key, player);
  line("  + a teacher's points", adding.text);
  over("a teacher's points", adding, BUDGETS.teacherPoints);
}
const books = [...closure(player, true)].filter((key) => manifest[key].src?.endsWith('/player/book.ts'));
if (books.length === 0) problems.push('astrolabe-player.js has no chunk of books');
for (const key of books) {
  const adding = adds(key, player);
  line('  + books', adding.text);
  over('books', adding, BUDGETS.book);
}
const contents = [...closure(player, true)].filter((key) =>
  manifest[key].src?.endsWith('/player/contents.ts'),
);
if (contents.length === 0) problems.push('astrolabe-player.js has no chunk of the table of contents');
for (const key of contents) {
  const adding = adds(key, player);
  line('  + table of contents', adding.text);
  over('the table of contents', adding, BUDGETS.contents);
}
const reference = [...closure(player, true)].filter((key) =>
  manifest[key].src?.endsWith('/player/reference.ts'),
);
if (reference.length === 0) problems.push('astrolabe-player.js has no chunk of the reference sheets');
for (const key of reference) {
  const adding = adds(key, player);
  line('  + reference sheets', adding.text);
  over('the reference sheets', adding, BUDGETS.reference);
}
// Their module in the player, then the board one loads when it opens and the picture of what is on one.
for (const [state, source] of [
  ['closed', '/player/scratchpad.ts'],
  ['opened', '/board/scratchpad.ts'],
  ['pictured', '/board/picture.ts'],
]) {
  const pads = [...closure(player, true)].filter((key) => manifest[key].src?.endsWith(source));
  if (pads.length === 0) problems.push(`astrolabe-player.js has no chunk of the scratchpad, ${state}`);
  for (const key of pads) {
    const adding = adds(key, player);
    line(`  + scratchpad, ${state}`, adding.text);
    over(`the scratchpad, ${state}`, adding, BUDGETS.scratchpad[state]);
    const early = markers(closure(key, false), [...BOARD_SOURCES, ...PICTURE_SOURCES]);
    if (state === 'closed' && early.length > 0) {
      problems.push(`the scratchpads load ${early.join(' and ')} up front, not once they need them`);
    }
    if (state === 'pictured' && markers(closure(key, false), BOARD_SOURCES).length > 0) {
      problems.push('the small picture of a scratchpad brings the board');
    }
  }
}
// What the first axes and the first figure add to the drawing element, which has the board already.
const [boarded] = elements.find(([, chunk]) => chunk.src?.endsWith('/drawing/element.ts')) ?? [];
for (const [what, source, sources, budget] of [
  ['axes and graphs', '/board/graphs.ts', GRAPH_SOURCES, BUDGETS.graphs],
  ['figures', '/board/figures.ts', FIGURE_SOURCES, BUDGETS.figures],
]) {
  const parts = [...closure(player, true)].filter((key) => manifest[key].src?.endsWith(source));
  if (boarded === undefined || parts.length === 0) {
    problems.push(`astrolabe-player.js has no chunk of ${what}`);
    continue;
  }
  if (markers(closure(boarded, false), sources).length > 0) {
    problems.push(`the board loads ${what} up front, not with the first of them`);
  }
  for (const key of parts) {
    const adding = adds(key, boarded);
    line(`  + ${what}`, adding.text);
    over(what, adding, budget);
  }
}
const clocks = [...closure(player, true)].filter((key) => manifest[key].src?.endsWith('/player/clock.ts'));
if (clocks.length === 0) problems.push('astrolabe-player.js has no chunk of the clock');
for (const key of clocks) {
  const adding = adds(key, player);
  line('  + clock', adding.text);
  over('the clock', adding, BUDGETS.clock);
}
const saving = [...closure(player, true)].filter((key) => manifest[key].src?.endsWith('/player/saved.ts'));
if (saving.length === 0) problems.push('astrolabe-player.js has no chunk of what the browser keeps');
for (const key of saving) {
  const adding = adds(key, player);
  line('  + kept in the browser', adding.text);
  over('what the browser keeps', adding, BUDGETS.saved);
}
// A formatted answer to read, then the editor of one to write, then what the first drawing in one adds to each.
const chunkOf = (source) => [...closure(player, true)].find((key) => manifest[key].src?.endsWith(source));
for (const [state, what, source, onto] of [
  ['read', 'a formatted answer', '/long-answer/written.ts'],
  ['written', 'its editor', WRITING],
  ['drawn', 'a drawing in one', '/board/picture.ts', '/long-answer/written.ts'],
  ['sheet', 'its sheet', '/long-answer/sheet.ts', WRITING],
]) {
  const [key, first] = [chunkOf(source), onto === undefined ? player : chunkOf(onto)];
  if (key === undefined || first === undefined) {
    problems.push(`astrolabe-player.js has no chunk of ${what}`);
    continue;
  }
  const adding = adds(key, first);
  line(`  + ${what}`, adding.text);
  over(what, adding, BUDGETS.writing[state]);
  const early = markers(closure(key, false), [...BOARD_SOURCES, ...PICTURE_SOURCES]);
  if (onto === undefined && early.length > 0) {
    problems.push(`${what} loads ${early.join(' and ')} up front, not with its first drawing`);
  }
}
const inks = [...closure(player, true)].filter((key) => manifest[key].src?.endsWith('/player/ink.ts'));
if (inks.length === 0) problems.push('astrolabe-player.js has no chunk of hand-drawn marks');
for (const key of inks) {
  const adding = adds(key, player);
  line('  + hand-drawn marks', adding.text);
  over('hand-drawn marks', adding, BUDGETS.ink);
}
const diagrams = [...closure(player, true)].filter((key) =>
  manifest[key].src?.endsWith('/player/diagram.ts'),
);
if (diagrams.length === 0) problems.push('astrolabe-player.js has no chunk of diagrams');
for (const key of diagrams) {
  const adding = adds(key, player);
  line('  + diagrams', adding.text);
  over('diagrams', adding, BUDGETS.diagram);
}
const charts = [...closure(player, true)].filter((key) => manifest[key].src?.endsWith('/player/chart.ts'));
if (charts.length === 0) problems.push('astrolabe-player.js has no chunk of charts');
for (const key of charts) {
  const adding = adds(key, player);
  line('  + charts', adding.text);
  over('charts', adding, BUDGETS.chart);
}
const drawn = [...closure(player, true)].filter((key) => manifest[key].src?.endsWith('/player/figure.ts'));
if (drawn.length === 0) problems.push('astrolabe-player.js has no chunk of drawn figures');
for (const key of drawn) {
  const adding = adds(key, player);
  line('  + drawn figures', adding.text);
  over('drawn figures', adding, BUDGETS.drawn);
  if (markers(closure(key, false), BOARD_SOURCES).length > 0) {
    problems.push('the figures an author drew bring the board');
  }
}
const music = [...closure(player, true)].filter((key) => manifest[key].src?.endsWith('/player/music.ts'));
if (music.length === 0) problems.push('astrolabe-player.js has no chunk of music');
for (const key of music) {
  const adding = adds(key, player);
  line('  + music', adding.text);
  over('music', adding, BUDGETS.music);
  if (markers(closure(key, false), BOARD_SOURCES).length > 0) problems.push('music brings the board');
}
const steps = [...closure(player, true)].filter((key) => manifest[key].src?.endsWith('/player/steps.ts'));
if (steps.length === 0) problems.push('astrolabe-player.js has no chunk of steps');
for (const key of steps) {
  const adding = adds(key, player);
  line('  + steps', adding.text);
  over('steps', adding, BUDGETS.steps);
}
const bubbles = [...closure(player, true)].filter((key) => manifest[key].src?.endsWith('/player/bubbles.ts'));
if (bubbles.length === 0) problems.push('astrolabe-player.js has no chunk of speech bubbles');
for (const key of bubbles) {
  const adding = adds(key, player);
  line('  + speech bubbles', adding.text);
  over('bubbles', adding, BUDGETS.bubbles);
}
const notes = [...closure(player, true)].filter((key) => manifest[key].src?.endsWith('/player/notes.ts'));
if (notes.length === 0) problems.push('astrolabe-player.js has no chunk of margin notes');
for (const key of notes) {
  const adding = adds(key, player);
  line('  + margin notes', adding.text);
  over('notes', adding, BUDGETS.notes);
}
const words = [...closure(player, true)].filter((key) => manifest[key].src?.endsWith('/player/words.ts'));
if (words.length === 0) problems.push('astrolabe-player.js has no chunk of words around fields');
for (const key of words) {
  const adding = adds(key, player);
  line('  + words around fields', adding.text);
  over('words around fields', adding, BUDGETS.words);
}
const tied = [...closure(player, true)].filter((key) => manifest[key].src?.endsWith('/player/ties.ts'));
if (tied.length === 0) problems.push('astrolabe-player.js has no chunk of tied words');
for (const key of tied) {
  const adding = adds(key, player);
  line('  + tied words', adding.text);
  over('tied words', adding, BUDGETS.ties);
}
const formulas = [...closure(player, true)].filter((key) => manifest[key].src?.endsWith('/player/math.ts'));
if (formulas.length === 0) problems.push('astrolabe-player.js has no chunk of formulas');
for (const key of formulas) {
  const adding = adds(key, player);
  line('  + formulas', adding.text);
  over('formulas', adding, BUDGETS.math);
}
// The field's module is a dynamic entry of the player, or (with the editor's formula input importing it too) a chunk
// of its own that both load: `_formula-field-<hash>.js`.
const isFormulaField = (key) =>
  manifest[key].src?.endsWith('/player/src/player/formula-field.ts') ||
  /^_formula-field-[\w-]+\.js$/.test(key);
const fields = [...closure(player, true)].filter(isFormulaField);
if (fields.length === 0) problems.push('astrolabe-player.js has no chunk of the formula field');
for (const key of fields) {
  const adding = adds(key, player);
  line('  + formula field', adding.text);
  over('the formula field', adding, BUDGETS.formulaField);
}
if (
  markers(closure(player, false), [['the formula field', /\/player\/src\/player\/formula-field\.ts$/]])
    .length > 0
) {
  problems.push('astrolabe-player.js loads the formula field up front, not behind a dynamic import');
}
// The LaTeX converter, for the editor and HTML with answers: loaded with their first formula.
for (const key of [...closure(editor, true)].filter((k) => manifest[k].src?.endsWith('/engine/src/latex.ts')))
  line('  + LaTeX converter', adds(key, editor).text);
// The editor's own surface: the dynamic imports of astrolabe-editor.js that bring TipTap.
const surfaces = [...closure(editor, true)].filter(
  (key) => manifest[key].isDynamicEntry && markers(closure(key, false), TIPTAP_SOURCES).length > 0,
);
if (surfaces.length === 0) problems.push('astrolabe-editor.js has no TipTap chunk');
for (const key of surfaces) line('  + TipTap surface', adds(key, editor).text);
console.log(`${'astrolabe.css'.padEnd(24)}            ${size(['astrolabe.css']).text}`);

// The one file: a module or a chunk it fetched would break a page that loads only this script.
const STANDALONE = 'astrolabe.standalone.js';
const standalone = read(STANDALONE).toString('utf8');
try {
  new Script(standalone, { filename: STANDALONE });
} catch (error) {
  problems.push(`${STANDALONE} is not a classic script: ${error.message}`);
}
for (const [what, pattern] of [
  ['a chunk', /chunks\//],
  ['a dynamic import', /\bimport\(/],
  ['a source map', /sourceMappingURL/],
]) {
  if (pattern.test(standalone)) problems.push(`${STANDALONE} names ${what}`);
}
const whole = size([STANDALONE]);
line(STANDALONE, whole.text);
over(STANDALONE, whole, BUDGETS.standalone);

if (problems.length > 0) {
  console.error(problems.join('\n'));
  process.exit(1);
}
console.log(
  'bundles ok: no answer logic in astrolabe-player.js, no authors’ editor in either player bundle, TipTap and ProseMirror behind dynamic imports, no chunk imports an entry, lazy elements, first loads within budget, astrolabe.standalone.js one classic script within budget',
);
