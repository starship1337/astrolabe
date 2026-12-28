# @astl/tokens

## 0.38.0

No changes in this release.

## 0.37.0

### Minor Changes

- 4ed7025: Figures and graphs that an author draws: `<astl-figure>` holds a drawing, the JSON of a board, and stands wherever a
  picture does: in text, under a caption in a `<figure>`, in a prompt, an option, a card, a table's cell, a reference sheet
  and help.
  
  - The player draws it in the colours of its place and the reader's theme, as large as what is on it. In a narrower column
    it scales down while its letters and numbers stay large enough to read. `paper` puts squares, lines or dots under it.
  - Whoever cannot see it hears what it shows. Without an `alt` the engine describes the drawing in the language of its
    place: "Triangle ABC. Angle A: 45°, angle B: 61°, angle C: ?". English and Polish are in `engineMessages`; a catalog for
    the namespace `astl.figure` adds a language. `openBrief` has the same words.
  - In the editor, "Figure or graph" in "Elements" opens the board students draw on, over the whole window and with every
    tool. A double-click on a figure, or "Change the drawing" in its card, opens it there again. The caption, the place and
    the size are those of a picture.
  - For a host's own menu: `loadFigureDialog()`, `<astl-figure-dialog>` and `insertFigure(adapter, drawing)`;
    `authoring.figureText(drawing, lang)` gives the description. `EditorAdapter.insert` takes `{ inline }`, what goes in
    instead where no block does.
  - For components of your own: `PICTURES` in `@astl/core` selects pictures of both kinds, and `loadFigures(element)` of
    `@astl/player/figure` draws the ones in it.
  - New issue: `FIGURE_DRAWING_INVALID`, for a figure that holds no drawing that can be read.
  - Mended: with the cursor in a prompt or an option, a picture or a formula from the insert menu goes in there; it went
    after the question. An arrow key at the end of a table's cell goes on to the next cell; it could stop between the two,
    and what was typed there made a cell of its own.

## 0.36.0

No changes in this release.

## 0.35.0

No changes in this release.

## 0.34.0

No changes in this release.

## 0.33.0

### Minor Changes

- b0c356d: Steps of making something, of an experiment or of a worked example: `<astl-steps>`.
  
  - It holds `<astl-step>`s, each with an optional `<astl-step-title>` and what a page holds (text, pictures, tables,
    questions, Check elements), numbered by the player. `<astl-materials>`, first, lists what to get ready in a box of its
    own, "You will need:". Steps go on a page, in a column, a frame or a task, never in other steps.
  - `variant`: `list` (the default) puts the numbers down the side; `pictures` puts the steps in a row joined by arrows,
    each under a round picture; `strip` puts the titles in a row of arrow-shaped boxes over a card for each step, in the
    step's `palette` colour or one by its place. A row is there only where all of it fits: on a phone the steps run down
    the page.
  - For screen readers the steps are a list whose items open with their number in words.
  - In the editor: "Steps" in the toolbar's "Layout" menu, their titles and content written on the page, and a section of
    the style form for their look, their list of what to get ready, the colours of a strip, and adding, moving and removing
    steps. For a surface of your own: `EditorStyles.steps` and `editSteps`.
  
  Fixed in the text editor, for frames too:
  
  - A page's own hints, explanation and feedback stay on the page when the text around them moves into a frame; before, the
    frame was cut in two.
  - Enter with a title and the empty line under it selected empties the title and goes to that line; before, it failed.

## 0.32.0

### Minor Changes

- af98c24: `<astl-drawing>`: a question answered on a board. Under it lies a sheet of squared paper to draw, write and work out
  on, for the teacher: a pen, lines, arrows, rectangles, ellipses, texts, formulas and chemistry, an eraser, undo and redo,
  four colours, thick and dashed lines, larger and bold writing.
  
  - What is drawn keeps to the squares, with its length or sides shown while it is made; the sheet grows down as it fills.
  - "Full window" opens the board over the whole window with the question at hand, with zoom. Where the page has no room to
    draw in, as on a phone, it shows the drawing and a button that opens the window.
  - Every tool has a letter (`L` a line, `T` a text, `F` a formula), shown in its button's tooltip, in the language of the
    page. All of it works with the keyboard alone: the arrow keys move a cursor over the squares.
  - `paper` (`squares`, `lines`, `dots`, `plain`), `rows`, `tools` (`draw text formula`: what students get) and a picture
    under the drawing (`src`, `alt`, `width`, `height`). In the authoring kit: a component and the starter "Draw it and
    work it out".
  - The board is a module of its own that only views with a drawing load. A player's first load grows by 0.3 KiB gzip.
  - Three tokens for its pens, `--astl-pen-blue`, `--astl-pen-red` and `--astl-pen-green`. **A look of your own that sets
    the whole colour scheme sets them too**: `checkStyleTemplate` names the pairs below 4.5:1.

### Patch Changes

- 34caf7f: Words on a fill show under forced colours (Windows contrast themes): the tooltip of the help's round buttons, the title
  of a frame that stands on its edge as a pill or a tab, and the view the authors' toolbar is in were empty boxes there.

## 0.31.2

No changes in this release.

## 0.31.1

No changes in this release.

## 0.31.0

No changes in this release.

## 0.30.3

No changes in this release.

## 0.30.2

No changes in this release.

## 0.30.1

No changes in this release.

## 0.30.0

No changes in this release.

## 0.29.2

No changes in this release.

## 0.29.1

No changes in this release.

## 0.29.0

No changes in this release.

## 0.28.0

No changes in this release.

## 0.27.1

No changes in this release.

## 0.27.0

No changes in this release.

## 0.26.2

### Patch Changes

- e40286d: A table with fields in its cells keeps its width when a student checks or asks for help. With `hint-position="top"` a
  check gave each field in a cell its verdict and its "i" beside its "?", so a column of letter boxes grew from one box
  to the width of three buttons, a table that fitted its column started to scroll, and its last columns went out of
  sight. Now what follows a field in a cell (its verdict, its "?" and "i") goes on under it where the column has no room
  for it beside, the buttons together where they fit, so neither a check nor a hint makes a column wider than the field
  itself; a gap's boxes in a cell keep together at their smallest. A hint given or an explanation opened for a field in a
  cell shows under the table, where it no longer widens the field's column.

## 0.26.1

### Patch Changes

- cd32c55: Charts read better. Where a line's series run close at a category, a number goes below its point (or further) rather
  than on another number or on the other series' point; every number keeps a halo of the ground, so a grid line or the
  paper under it never crosses it; a pictogram's row that wraps on a narrow screen keeps its number right after its last
  icon. A chart's caption shows as its title above the drawing whatever `data` says (behind "Show data" or hidden, the
  chart kept no title before), hidden from assistive technology, which hears the caption with the table. On the editor's
  surface a chart's drawing takes the chart's face (a named style, its own style), as the player's does.

## 0.26.0

### Minor Changes

- 36d9737: Charts drawn from a table: `<astl-chart type>` holds one table, its data and its text alternative at once: the caption
  is the title, the first row's header cells head the categories and the series, each further row is a category with a
  value per series, read in the document's language (`2,5` in Polish). `bar` (upright, or across where the names do not
  fit and with `orientation="horizontal"`), `line` (a marker shape per series, values below zero under a stronger zero
  line), `pie` (slices from the top, a pattern each, shares in the legend) and `pictogram` (`icon` standing for `per`
  units, the last one cut). The value axis comes from the data, 1, 2 or 5 times a power of ten (`chartScale`), or from
  `min`, `max` and `step`; `unit` shows with its title; `values="none"` hides the numbers; `data` puts the table under
  the chart, behind a "Show data" button or for assistive technology only; `variant="sketch"` draws it by hand and
  hatches its bars, the labels in the page's face. A number gap in a value cell is the student's bar, point or row: an
  outline with a question mark until they type, drawn from their number as they type, framed in its verdict after a
  check; the answer never shapes the axis. Series take the palette's slots and a pattern or a marker each, so none
  differs by colour alone. A screen reader hears a summary in the UI language and the table; the drawing is hidden from
  it. New issues: `CHART_INVALID`, `CHART_TABLE_MISSING`, `CHART_VALUE_INVALID`, `CHART_TOO_MANY_SERIES`,
  `CHART_RANGE_INVALID`, `CHART_VALUE_NEGATIVE`, `CHART_GAP_IN_PIE`, `CHART_GAP_HIDDEN` and the warning
  `CHART_VALUE_OUT_OF_RANGE`. The number reader and the axis are core's subpaths `@astl/core/numbers` and
  `@astl/core/chart`, shared by the engine and the player (the engine's `parseNumber`, `usesDecimalComma` and
  `formatNumber` are core's now). The editor's Layout menu inserts each type (`insertChart` for a host's own menu), the
  surface draws the chart above its table with the player's drawing, and the style form's "Chart" section
  (`EditorStyles.chart`, `editChart`) changes its type, axis, numbers, table and look, keeping its data.

## 0.25.1

No changes in this release.

## 0.25.0

### Minor Changes

- 4e089ba: Diagrams and mind maps: `<astl-diagram shape>` draws boxes (`<astl-node>`) joined by arrows or lines, laid out by the
  player from its shape, never from coordinates: `chain`, `cycle`, `tree`, `tchart` (two columns under two heads),
  `radial` and `mindmap` (a tree round a centre, tapering branches on both sides, the words on them). A node's `parent`
  hangs it on another in a tree, a T-chart and a map; a node holds what a table's data cell holds, so its gaps, selects,
  words from a bank and long answers grade as on the page. `palette` colours a node (a map's main branches take the next
  slots), `variant="sketch"` draws it all by hand with a wobble from the diagram's `id` (a keyed `seed` in the view),
  with no background of its own. Where a shape does not fit, it takes its narrow form: a column, an outline, columns one
  under the other; it is laid out again when its width, a node or the page's faces change. A screen reader hears a list
  named by its shape, each node with how it hangs on the others; the view holds the nodes in reading order with their
  `level`s, never an id or a parent. New issues: `DIAGRAM_INVALID`, `DIAGRAM_TOO_FEW_NODES`, `DIAGRAM_TOO_MANY_NODES`,
  `DIAGRAM_PARENT_UNKNOWN`, `DIAGRAM_PARENT_LOOP`, `DIAGRAM_TOO_DEEP`, `DIAGRAM_TCHART_INVALID` and the warning
  `DIAGRAM_NODE_LONG`. The editor draws diagrams on its surface with the player's own layout (`@astl/player/diagram`),
  the author writing in the nodes: Enter adds a node, Tab hangs it on the node before it and Shift+Tab lifts it, Backspace
  in an empty one takes it away; the Layout menu inserts each shape (`insertDiagram` for a host's own menu), and the
  style form's "Diagram" section (`EditorStyles.diagram`, `editDiagram`) changes its shape, look and a node's colour and
  adds, hangs, lifts and removes nodes.

## 0.24.0

No changes in this release.

## 0.23.0

No changes in this release.

## 0.22.0

### Minor Changes

- e29be12: Formulas, maths and chemistry. Content may hold `<math>`, a formula in MathML that browsers draw themselves, kept as
  the MathML Core subset of `@astl/core/mathml` (rows, fractions, roots, scripts and limits, prescripts, spaces, tables,
  `menclose` with `top`, `bottom` and `box`); anything else in it goes with a warning. `<astl-latex>` holds a formula in
  LaTeX, mhchem's `\ce{}` and `\pu{}` for chemistry included, and the engine turns it into a `math` element, so views
  hold MathML only. Both sit wherever inline formatting may, the inline children of components included (prompts,
  options, items, clues); text-only children, badges and hand-drawn marks refuse them (`PLACEMENT_INVALID`). The engine
  takes a LaTeX converter as the option `latex`: `latexConverter` of the new entry `@astl/engine/latex` (Temml) converts
  at once, `lazyLatexConverter()` of `@astl/engine` loads it with the first formula (the default of `@astl/astrolabe`'s
  `createEngine` and `defineEditor`; `compile` waits for it). New issues: `LATEX_INVALID` (with the character where the
  LaTeX stops making sense), `LATEX_UNSUPPORTED` (with the command), `LATEX_TOO_COMPLEX`, `LATEX_UNAVAILABLE`. The player
  loads a module of formulas with the views that hold them and with help: it cleans them with the subset and names each by
  a line of text for screen readers (`1/2 + 1/4`, `x² + 1`, `2H₂ + O₂ → 2H₂O`), which elements also use in their
  announcements. Formulas draw in the new token `font-math` (a host's own math face loads only with formulas), with
  fractions in running text at full size and indices never under the small text size. The editor's surface keeps
  formulas as written and draws them; inserting and editing them comes later.

## 0.21.0

No changes in this release.

## 0.20.0

No changes in this release.

## 0.19.6

No changes in this release.

## 0.19.5

No changes in this release.

## 0.19.4

No changes in this release.

## 0.19.3

No changes in this release.

## 0.19.2

No changes in this release.

## 0.19.1

No changes in this release.

## 0.19.0

No changes in this release.

## 0.18.1

### Patch Changes

- 7fec17b: A player whose view has styles or layouts (columns, a frame, a styled paragraph) takes the width it had in any layout
  a host puts it in: in a flex column, a flex row, a grid column sized auto or an inline-block it was 12 px wide, as its
  canvas was a size container. The canvas now measures its room (`data-tight` at 30rem or less, as the player measures
  its own width), and its floats, margins, paddings and tasks follow that. `taskCss` takes the selector of narrow content
  (`.canvas[data-tight]`) as well as a container query.

## 0.18.0

No changes in this release.

## 0.17.0

### Minor Changes

- 6c62454: A new graded type, the timeline (`<astl-timeline>`): an axis of years (`kind="year"`) or numbers from `min` to `max`
  by `step` (whole numbers, decimals or fractions such as `1/4`), labelled every `labels` ticks, with an arrow at its
  end. Fields above it (`<astl-timeline-slot at answer>`) stand anywhere on the axis, on a tick or between two, each a
  native select of the letters of the events listed under the axis (`<astl-timeline-event>`); each field is a `choice`
  slot, scored per field (default) or all at once. Stretches (`<astl-timeline-span from to palette>`) mark an era or an
  interval in a palette colour, hatched in high contrast, their names under the axis. Years before year 1 read as
  "800 BC" ("800 p.n.e."), the others as "AD 400" where the axis reaches back past year 1; a fraction step draws stacked
  fractions, and `unit` marks the stretch from 0 to 1. On a narrow screen fewer labels stand (both ends kept, then only
  the ends), fields that would meet stand a floor higher with longer pointers, and names of stretches stay inside the
  axis' box. The editor's card has the axis, a table of fields with the event of each picked from the events, and a
  table of stretches; the insert menu has the starters "Timeline" and "Number line"; the notebook look sets its prompt in the book face. In the authoring kit, a
  `child-table` column can be a select of other children's ids (`options`), and a row whose child says nothing can be
  named from its attributes (`item`, such as "Field at {at}").

## 0.16.0

### Minor Changes

- dfc39d5: A style template that sets `accent` but not `accent-soft` gets a tint of its accent as its soft accent: 8% of it over
  the surface in light, 10% in dark (`color-mix()` in sRGB), so soft frames, badges, a gap's chips and the current row of
  the contents follow a look's own colour instead of the default blue. `templateColors` and `checkStyleTemplate` measure
  the same tint (`ACCENT_SOFT_TINT`, `accentSoftCss`), and no accent that passed the check with the default soft accent
  fails it with its tint (checked on every colour). The pick colour (`selected`) stays the theme's own.

### Patch Changes

- 20d8e6c: On a phone (a task under 30rem wide) a sub-task's letter and level stand at the start of its first paragraph, whose
  text runs beside them and then under them, and a question, a table or a picture in a sub-task starts under them: its
  content gets the task's whole width, where a question had about 200 of a task's 258 px.

## 0.15.0

No changes in this release.

## 0.14.1

No changes in this release.

## 0.14.0

No changes in this release.

## 0.13.0

### Minor Changes

- 35372d6: Hand-drawn marks: `<astl-ink>` marks words in text as a pen does on paper, a circle around them (the default), a line
  under them (`underline`), two lines (`double`), a wavy line (`wavy`), a box, a line through them (`strike`) or a
  highlighter's stroke behind them (`highlight`), in the look's accent or a `palette` slot (a highlight in the note colour
  or the slot's tint). It sits where a badge may and holds text and formatting, never a link, a picture, a badge, a
  component or another mark (`PLACEMENT_INVALID`). Its `id` is required and seeds its wobble: the view holds a number
  made from it with the host secret, as an opaque id is (`seed`), never the id. The player draws the strokes in an SVG
  over the words, one per line of a mark that wraps and again when the text reflows, taking no room, hidden from screen
  readers; a highlight is a background on the words, a role `mark`, and a strike a role `deletion`. The module comes only
  with views that have marks. In high contrast the strokes take the text colour and a highlight is a thick underline. The
  editor's toolbar has "Hand-drawn mark" (Polish "Zaznaczenie odręczne", item `ink`): a shape and a colour on the
  selected words, one mark with its own id per stretch of text and linked text left out, or a change to the mark the
  cursor is in, its id kept; "No mark" and clear formatting take marks off. Adapters: `EditorStyles.setInk` and
  `state().ink`.

## 0.12.2

### Patch Changes

- 563dbca: A sticky note without a palette slot has its title in ink, and the contrast pairs no longer ask the accent to read on
  the note's paper: a look that sets only its accent, one that reads on the page, failed the check on `note` since
  0.12.0 (a purple at 4.1:1 on the dark note), so a host that checks its authors' looks refused looks it took before.

## 0.12.1

### Patch Changes

- 2a49f59: A table's caption shows above the part that scrolls sideways, so on a phone it no longer scrolls away with the
  columns, and the table's rounded corner no longer cuts its first letter: the player shows a copy of it there for the
  eyes, and the caption stays the table's name for screen readers, visually hidden. The fading edge that says a table
  goes on is darker and a little wider, so it shows on white rows as well as on the tinted head.

## 0.12.0

### Minor Changes

- 340b244: Two more looks for a frame (`astl-box`): `variant="note"`, a sticky note in the new colour token `--astl-note` (pale
  yellow; a `palette` slot gives its tint instead) with a soft shadow and a strip of tape across its top edge, which the
  player tilts by up to 1.5 degrees, by turns, but never with a component in it, in high contrast, in print or in the
  editor; and `variant="sketch"`, a border drawn as if by hand: four strokes in the frame's colour, each a little askew
  and past the corners, drawn by the frame's own styles, so it needs no script or picture and works under a strict
  Content Security Policy. On squares and dots a sketch lets the page's paper show through, as an outlined frame does;
  on lines it covers it, and so does an explicit `variant="outline"` now, as the default look does. In high contrast a
  note has a border and no tape or shadow, a sketch a plain border. The editor offers both in the frame form's "Look"
  ("Sticky note", "Sketch"; Polish "Karteczka", "Szkic"); a look that sets the whole colour scheme sets `note` too.

## 0.11.1

No changes in this release.

## 0.11.0

### Minor Changes

- 9ddd0b7: Paper on pages and frames: `paper` (`plain`, the default, `lines`, `squares` or `dots`) on `astl-doc` is the paper of
  every page without one of its own, on `astl-page` the page's own (`plain` takes the document's away) and on
  `astl-box` the frame's. Another value is `ATTRIBUTE_INVALID`. In the view each page says its paper. The player draws it
  in `--astl-rule`, a line apart (the new token `--astl-paper-step`, 1.75 times the text size, so it grows with larger
  text), with the sheet the long answer now shares (tokens' `paperCss`): a page's paper reaches the edges of its card
  (its half in a book's spread), squares and dots stand in a grid half a line apart, and show through a frame without
  paper (an outlined one, a soft one's tint; a card covers them), and on lines a frame covers the rules while the text
  sits on them, a blank line between blocks, whatever comes after a block of another height starting on the next rule. High contrast and forced colours show plain paper; print keeps it. The
  editor offers "Paper" in each page's head (a new `PageAction`, `paper`, in `PAGE_ACTIONS`; the adapter's
  `setPagePaper`), "Paper of the pages" in the document's card and "Paper" in the frame's form, in English and Polish.

## 0.10.0

No changes in this release.

## 0.9.0

No changes in this release.

## 0.8.0

### Minor Changes

- 33d162e: Questions in table cells: a data cell (`td`) may hold one block component, a choice, true or false or a long answer
  standing in the cell, with text before it, and rich blocks (paragraphs, lists) beside inline content. A second one in
  a cell, or one in a header cell or deeper in a cell, is `PLACEMENT_INVALID`; a header cell keeps inline content only.
  The player gives a question in a cell the width it works at (10em at least), its row as tall as it is, and a table
  that cannot fit even wrapped tight now gets at most a third more room than that tightest layout (a table of short
  cells still unwraps whole), so sentences stay readable beside their questions. The TipTap surface keeps a question in
  its cell (loose text before it goes in a paragraph), one at most.

## 0.7.0

### Minor Changes

- f6e720d: Long answers get paper: `lines` (1 to 20) is how many lines the box shows, its height, taking the place of `rows`;
  `paper` is `plain` (the default, as before), `lines` (ruled), `squares` (squared) or `dots` (dotted lines). The text
  sits on the lines, its line height their spacing; a longer answer grows the box by whole lines, the paper with it, and
  the rules print as drawn. The kit offers both, "Lines" and "Paper" ("Linie", "Kartka"). The rules take the new token
  `--astl-rule`, the colour of paper lines: light grey in the light themes, grey in high contrast (a black grid would
  cross every letter), the built-in looks with their own. The visual check gets a run in print media.
- 8ae6707: Tables in rich text: `table`, `caption`, `thead`, `tbody`, `tr`, `th` (`scope`, `colspan`, `rowspan`) and `td`
  (`colspan`, `rowspan`), a block wherever a figure may be. Cells and the caption hold inline content, inline components
  among it, which keep their ids and slots as anywhere. The source is read as a browser reads it; what stays broken is
  `TABLE_INVALID` (parts out of order or missing, rows that cover different columns, a span past its rows), more than
  12 columns or 50 rows `TABLE_TOO_LARGE`. The style allow-list adds `border-collapse` and `border-spacing`; tag rules
  and named styles reach every part.
  
  The player draws a table as wide as its column, its head tinted and its row headers lighter (lines only in high
  contrast), in a box of its own that scrolls sideways when the table is too wide, never the page: at its content
  width when it cannot fit wrapped tight, with fading edges where there is more to see, the box then a stop of the
  keyboard named by the caption ("Table" otherwise). Fields in cells (a gap, a select, a drop) keep their size and
  their words whole instead of being squeezed: inline components read `--astl-inline-line`, `--astl-inline-wrap`,
  `--astl-inline-hyphens` and `--astl-inline-min`, which a cell sets. The TipTap surface keeps tables, their cells
  written in place, a wide one scrolling in its box; tools to change a table's shape come with the table's editing.
- 0f89c80: Worked examples: a gap, a long answer or a select with `example` (public) is answered already, so students see what
  to do before they start. A gap and a long answer show its text, a select the option whose id it holds as chosen;
  written in by hand (the new tokens `--astl-font-hand`, a system cursive stack, and `--astl-example-ink`, in every
  theme and built-in look), read-only and never a stop of the keyboard. A gap with boxes shows a letter in each box, a
  long answer its box with its paper. Screen readers read "Example: ..." ("Przykład: ..."); the part is `example`.
  
  An example has no slot: it is not graded, adds nothing to the maximum score, is left out of the player's numbers and
  of what counts as unanswered, and needs no answer. A gap's `answer` is no longer required by its manifest: a gap
  without one reports `GAP_ANSWER_MISSING` instead of `ATTRIBUTE_REQUIRED`. New issues: `GAP_EXAMPLE_WITH_ANSWER` and
  `SELECT_EXAMPLE_WITH_CORRECT` (warnings, the example wins), `SELECT_EXAMPLE_UNKNOWN` (an error). The kit offers
  "Example" ("Przykład") for all three, a select's from its own options: an attribute field's `options` without `from`
  lists the element's own children.

## 0.6.0

### Minor Changes

- 839e146: Frames: `<astl-box>` groups text and components under a title (a "work with the text" box, a review card, a project sheet), a format element like a layout, so it holds block components, which `astl-callout` cannot. It goes on a page, in the document or in a column; a frame in a frame is the new error `BOX_NESTED`, its content still checked, and it holds a layout only where it is not in a column. `<astl-box-title>` (optional, first) and `<astl-box-tag>` (optional, after it, an outlined label) hold text with formatting, a badge or a picture; then come blocks, components, layouts and Check elements. Its questions grade as outside it, and the Check of a question in it stays in it. `title-place` is `inside`, `border`, `pill` or `tab`; `variant` is `outline`, `soft` or `card`; `icon` is `info`, `tip`, `warning`, `book`, `pencil`, `checklist` or `star`; `palette` 1 to 8. The player draws it with the module of styles, from `boxCss` and `BOX_ICON_PATHS` in `@astl/tokens`: a title that wraps on a phone grows down into the frame, text on a filled title at 4.5:1, and with a title it is a region named by the title's words. In the editor, "Frame" (pl "Ramka") in the Layout menu inserts one with the cursor in its title; its style form (the new style target `frame`, and `frame()` and `editFrame()` of `EditorStyles`) sets its title position, look, icon, colour and tag, removes it keeping its content or deletes it; blocks move into it and out of it, and a block inserted in it stays in it. Also: a component manifest can no longer take the tag `astl-badge`, nor the frame's tags, which are the format's own.
- 9f84f15: Tasks: `<astl-task>` is a numbered exercise of a page, a format element like a frame: its number, its instruction (`<astl-instruction>`), up to 3 tags (`<astl-tag>`, with an optional `icon`: `pair`, `group`, `notebook`), its lettered sub-tasks (`<astl-subtask>`, with `level` A to D) and what a page holds. It goes on a page, in the document, in a column or in a frame; a task in a task is the new error `TASK_NESTED`, its content still checked. Its `id` is required. The document's `task-numbering` (`page`, the default, `doc` or `none`) and a task's own `number`, after which the next ones count on, give its number, which the engine writes into the view. `level` 1 to 3 is a difficulty mark (stars, said in words to screen readers), `palette` 1 to 8 the colour of its number. With `check` it has one Check for every graded question in it, at its end ("Check the task"): core's rule for Check elements takes it (`CheckTree.taskCheck`), and the view holds it as a Check element at the end of the task. The player draws it with the module of styles, from `taskCss`, `TASK_ICON_PATHS` and `TASK_MARK_PATH` in `@astl/tokens`: the number and the stars in a gutter, the tags in the instruction's row, the sub-tasks lettered; on a phone the number beside the instruction. It is a region named "Task 3" in the player's language, its instruction its description. In the editor, "Task" (pl "Zadanie") in the Layout menu inserts one with a fresh id (`insertTask(adapter)` for a host's menu), the cursor in its instruction; its card (the inspector) sets its number, difficulty, Check, colour and tags with their icons, and the document's card how tasks are numbered. On the surface its number and stars are drawn as the player draws them; blocks move into a task and its sub-tasks and out of them. `scanElements` lists tasks, and the outline's checks say which is a task's own (`OutlineCheck.task`).

## 0.5.1

No changes in this release.

## 0.5.0

### Minor Changes

- a749b74: Badges: `<astl-badge>` is a number or a short text in a shape (a lesson number in a shield, a level pill, a tag), a format element of rich text like a layout, not a component. It sits in text where an inline component may (paragraphs, headings, list items, captions, help, a callout's text), never in a link or in a component's children (`PLACEMENT_INVALID`); it holds plain text, and more than 24 characters is `BADGE_TOO_LONG`, a warning. Its `id` is required and no view holds it. `shape` is `pill`, `circle`, `square`, `shield` or `tag`; `fill` is `solid`, `soft` or `outline`; `palette` 1 to 8 takes the author palette, else the accent. The player draws it with the module of styles (a view with badges loads it), from `badgeCss` in `@astl/tokens`: sized by the text around it, its text at 4.5:1 on its fill, no fill in high contrast. In the editor, "Badge" (pl "Znaczek") in Elements inserts one, selected, and its card edits its text (the new inspector field and change `text`), shape, fill and colour; `insertBadge(adapter)` does the same for a host's menu.

## 0.4.4

No changes in this release.

## 0.4.3

No changes in this release.

## 0.4.2

No changes in this release.

## 0.4.1

No changes in this release.

## 0.4.0

No changes in this release.

## 0.3.3

No changes in this release.

## 0.3.2

No changes in this release.

## 0.3.1

No changes in this release.

## 0.3.0

No changes in this release.

## 0.2.3

No changes in this release.

## 0.2.2

No changes in this release.

## 0.2.1

No changes in this release.

## 0.2.0

### Minor Changes

- d3b80e3: Help and checks per question. Practice checks each question on its own by default (`checkScope: 'interaction'`, as in `PRACTICE_POLICY`): every graded question has its own "Check" and verdict, with help or without, and the foot has no Check for everything; `checkScope: 'exercise'` keeps that one Check. Once every question has a result the foot shows the overall result, composed from those checks with no request of its own, and "Start over"; "x checks left" counts the attempt's checks once.
  
  A page can have a Check of its own: `<astl-page check>` ("Check this page") checks all its questions at once, and only a check of a page (or of everything) brings the page's feedback and explanation, never one question's check. A page with help and without `check`, as 0.1 sources have it, gets that Check all the same, and the warning `PAGE_HELP_UNCHECKED`. `AttemptController.check(page)` now comes as a `page-check` change and leaves `result`, `response` and `astl-result` to whole checks and hand-ins; `player.check(id)` takes a page id too.
  
  A hint says what it costs in points ("Hint 1 of 2", "Costs 0.5 points") from the new view attribute `hint-points` (`ElementHelp.hintPoints`), in percent for older views. The editor's card opens with the help for students, its hint cost a select of free, 10%, 25% or 50% of the question's points, shown in points; a page's hints are free (one with a cost from a 0.1 source keeps scoring, with "Make it free"), a hint or the explanation on a page moves into one of its questions with "Move to question...", and the page head has "Check this page".
  
  For hosts: `OutlinePage.check`, `Authoring.setPageCheck(source, check, page?)` and `EditorAdapter.setPageCheck?(check, page?)` (one undo step; a document without pages becomes one page with `check`). The chevron of `nativeSelectCss` takes `--astl-select-arrow-color`, `--astl-select-arrow-size`, `--astl-select-arrow-stroke` and `--astl-select-arrow-inset`.

## 0.1.4

### Patch Changes

- 8d3dc51: Selects keep their arrow off the border: the editor's selects (in the card and in a help box on the page) and the lists of the match fallback draw a chevron of their own, inset from the inline end with room for the text, mirrored in right-to-left text; under forced colours the platform's arrow stays. `nativeSelectCss(selector)` from `@astl/tokens` gives a host's own native selects the same chevron.

## 0.1.3

No changes in this release.

## 0.1.2

No changes in this release.

## 0.1.1

### Patch Changes

- 2f8247b: Shorter npm description for @astl/astrolabe and keywords for all packages.

## 0.1.0

### Minor Changes

- 6a4f220: The first release on npm, under the scope `@astl`: `@astl/astrolabe` with everything on by default, and the single packages it is built from, all at one version.
- 871b57a: `<astl-mark-words>` takes an optional `<astl-prompt>` before its passage, with inline formatting, shown above the hint as the prompt of every other block type. Passages without one are valid and look as before (the hint now sits in a legend, as everywhere). For type authors: a child of a rich block (`content: 'flow'`) declared with `place: 'lead'` comes first, before the content, and nowhere else (`PLACEMENT_INVALID`); the TipTap surface edits it as a node before the content. The notebook look sets it in the book face, as the other prompts.
