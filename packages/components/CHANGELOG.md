# @astl/components

## 0.40.0

### Patch Changes

- Updated dependencies [9004f6d]
  - @astl/player@0.40.0
  - @astl/core@0.40.0
  - @astl/engine@0.40.0
  - @astl/tokens@0.40.0

## 0.39.1

### Patch Changes

- 5104b17: A crossword in rows (`layout="rows"`) fits its lines to a new width without the browser's "ResizeObserver loop" error,
  which came when its page was turned to and could show in a host's error monitoring. Students saw nothing of it.
- fb40155: A word of a crossword is wrong only with every square of it filled. After a check, one with a square still empty says "No
  answer" at its clue and counts so in the result, whatever letters the words that cross it left there: a student who had
  written three words across saw the words down, which nobody had started, marked as mistakes. The points are as they were.
  The same holds for the parts of a component of your own (`groups()` in its definition).
- 3513d1a: A select with buttons (`variant="buttons"`) in a sentence on a narrow screen: when its buttons take several rows, its box
  is as wide as the widest row, and what follows it (a full stop, its verdict, its "?") stands right after the last row.
  The box used to span the whole line, with the full stop alone at the far edge, beside the first row.
- Updated dependencies [4d77db2]
- Updated dependencies [fb40155]
- Updated dependencies [0d5e94a]
- Updated dependencies [f66a545]
- Updated dependencies [3513d1a]
  - @astl/player@0.39.1
  - @astl/engine@0.39.1
  - @astl/tokens@0.39.1
  - @astl/core@0.39.1

## 0.39.0

### Minor Changes

- 386decc: Colouring (`<astl-color>`): the student picks a colour, then what to paint in it. The same colour again clears it.
  
  - `shape="circle"` or `"rect"` with `parts`: a circle or a rectangle in equal parts, drawn by the player. The author says
    how many parts each colour takes (`count`), and any parts are right: "colour three eighths".
  - With a picture (`src`, `alt`) and areas drawn on it (`<astl-color-region>`): each area has its right colour (`answer`),
    or none, and is marked by itself. A colour can have a label in place of its name ("triangles"), so a picture is coloured
    by a key.
  - Up to six colours of nine, called what they are: red, orange, yellow, green, blue, purple, pink, brown and gray. Each
    has a pattern too, drawn on what is painted, which stands alone in high contrast.
  - `scoring="all"` (default) or `per-region`: points for each area, or for each colour of a shape.
  - In the authoring kit: a component, and the starters "Fractions in two colours" and "Colour by a key".
  
  The grader needs this version before the views do: a new slot kind, `count`, holds the numbers of the parts painted in a
  colour, and an older grader refuses a key with it.
  
  For hosts and component authors:
  
  - Tokens `--astl-crayon-red` to `--astl-crayon-gray` in every theme, and `--astl-crayon-ground`. A look of your own that
    sets a whole colour scheme sets them too.
  - Inspector fields: `when` on a `child-table` and on `picture-regions` and `picture-points`, for a type that takes a
    picture or draws a shape of its own. An insert asks for a picture only where its template shows one. A new row of a
    table starts with a value no other row has.
  - The editing surface shows a child without text by its name in the card ("Field at 3"), not as "[?]".
  - `RovingFocus` takes SVG elements, and `within`: the element whose writing direction the arrow keys follow.
- e3fe0de: A photo or a file as an answer (`<astl-upload accept max>`): the student attaches a photo of work done on paper, or a PDF,
  for the teacher to mark.
  
  - Files go where the page puts them. The host gives the player a store, `AstlPlayer.fileStore`, whose `upload` keeps a
    file and says its address; that address is the answer. Without a store, which is the default, files are off: the
    question says that nothing can be attached, takes no answer and is not counted as left empty.
  - A button for a file, one for the camera where the device has it, and dropping a file on the question. The student sees
    the picture or the file's name, how much is sent, and can stop, replace it or take it out until the work is handed in.
  - `accept` (`image`, `pdf`, both by default) and `max` in MB (1 to 100, 10 by default), with the store's own `kinds` and
    `maxBytes`. A file of another type, or one too large, is refused in words, and nothing is sent.
  - A store refuses a file in its own words with `UploadRefused`, now in `@astl/core` (`@astl/editor` still exports it). Any
    other failure, or a minute with no news, ends in "try again".
  - Handing in, or starting over, while a file is still on its way asks first. A rubric stands under such a question as
    under any open one, where files are off too.
  - In the authoring kit: a component and the starter "A photo of your work". The preview says that files are off until
    `<astl-editor>` gets a `fileStore` of its own.
  - New in the docs: "Files from students", with a store, a server and what to mind when children send photos.
  
  Upgrade the server with the player, or before it: a new slot kind, `file`, holds the address (at most 2000 characters,
  never graded), and an older server drops an address longer than 500. An older player does not know the element.
  
  For component authors: `PlayerContext.fileStore` in an element's context is the page's place for files, or null. An element
  whose answer is still on its way says so with `pending`.
- b16f6e7: Music an author writes: `<astl-music>` holds notes in ABC notation, as text, and stands wherever a picture does: in text,
  under a caption in a `<figure>`, in a prompt, an option, a card, a table's cell, a reference sheet and help.
  
  - `kind="staff"`, the default, is a song on a staff, with its clef, key, metre and tempo, the names of chords over the
    notes and verses under them. `rhythm` is notes, rests and bar lines without a staff. `inline` is a metre or a note in a
    line of text, as large as the letters around it, on a line that grows no higher.
  - The words under the notes are as large as the text around the music. In a narrower column it breaks at its bar lines;
    only a bar wider than the column is drawn smaller. A table scrolls instead of breaking one in a cell. Music takes the
    colours of its place in every theme, and makes no sound.
  - It is never the round picture of a bubble or of a step: there it stays with the words, large enough to read.
  - Whoever cannot see it hears what it shows. Without an `alt` the engine describes the notes in the language of its place:
    "Rhythm, 4/4 time. Bar 1: 2 quarter notes, 2 eighth notes, quarter note". English and Polish are in `engineMessages`; a
    catalog for the namespace `astl.music` adds a language. `openBrief` has the same words.
  - What cannot be read is told with its line, and the rest is drawn: `MUSIC_SIGN`, `MUSIC_BAR` and `MUSIC_WORDS` are
    warnings. `MUSIC_INVALID` is an error, for music with nothing to draw.
  - In the editor, "Music" and "Notes in the text" in "Elements" put in a few notes to write over. The card has the
    notation, with the music under it as students see it.
  - For a host's own menu: `insertMusic(adapter, kind)`; `authoring.musicText(notation, kind, lang)` gives the description.
  - For components of your own: `PICTURES` in `@astl/core` selects music too, and `loadMusic(element)` of
    `@astl/player/music` draws the music in it. `readMusic` of `@astl/core/music` reads the notation.
  - Mended: the bar over a picture showed "Edit" where the host has nothing to edit a picture with.
- c4df787: A recording of the student's voice as an answer (`<astl-recording max>`): a song, a rhythm, a text read aloud, for the
  teacher to mark.
  
  - The student records, sees how loud it is and how much time is left, listens to it, records again as often as they like
    and then keeps one. Nothing leaves the page before that. A recording made elsewhere can be chosen or dropped on the
    question.
  - Recordings go to the same store as photos and files (`AstlPlayer.fileStore`), and only to one whose `kinds` name
    `'audio'`. They are off everywhere else, whatever the store takes besides: a voice asks for a consent of its own. The
    question then says that the student does it for the teacher in person.
  - `max` is the longest recording in seconds (5 to 600, 60 by default); recording stops by itself there. A store's
    `maxBytes` can make it shorter.
  - A microphone that is missing, broken or not allowed is explained, and a file can be chosen instead. A recording in which
    nothing can be heard is pointed out before the student keeps it.
  - The player asks before a hand-in, or starting over, with a recording that was not kept.
  - In the authoring kit: a component and the starter "Reading aloud".
  - In the docs: "Recordings" in the guide "Files from students", with what a page needs for the microphone.
  
  For component authors: `pending` of an element says what is not an answer yet, `'sending'` or `'unkept'`, or is null.
- 023e949: A written calculation (`<astl-arithmetic op a b>`): an addition, a subtraction or a multiplication in columns on squared
  paper, which the student works out digit by digit, from right to left.
  
  - The author gives the two numbers alone, up to 9,999,999 each. The engine works out the result and lays out the boxes: one
    row for a sum or a difference, a row for each partial product and one for the result of a multiplication by a number of
    several digits.
  - A typed digit fills its box and moves to the one on its left, after the last digit of a row to the ones of the next row.
    The arrow keys move over the sheet, Enter goes to the next row, Backspace clears a box or the one before.
  - `carries` adds small boxes above the first number for what is carried or borrowed. They are the student's own: never
    graded, never sent.
  - `scoring="per-digit"` (default) gives points for each digit and marks each, `whole` for the calculation at once.
  - In the authoring kit: a component, and the starters "Written subtraction" and "Written multiplication".
  
  For component authors:
  
  - An element that keeps a state of its own (`getUiState`) tells the player to save it with an `astl-change` event whose
    `answers` are empty.
  - `EditorDescriptor.summary` is the message key of a line that says what an element's attributes set. `<astl-editor>` draws
    it under the element's text, so the numbers of a calculation can be read on the page too.

### Patch Changes

- d1cb190: A gap in a speech bubble, a label or any other box as wide as its words has its own size, in Safari too. It was squeezed
  into the room the words left: a field for a whole sentence was four letters wide, on a line of its own.
- Updated dependencies [a5741cc]
- Updated dependencies [386decc]
- Updated dependencies [2131ea8]
- Updated dependencies [e3fe0de]
- Updated dependencies [dbabc35]
- Updated dependencies [222e2fb]
- Updated dependencies [b16f6e7]
- Updated dependencies [c4df787]
- Updated dependencies [97b232a]
- Updated dependencies [10d2d52]
- Updated dependencies [b4f4300]
- Updated dependencies [b5704e1]
- Updated dependencies [3266291]
- Updated dependencies [5262df9]
- Updated dependencies [023e949]
  - @astl/engine@0.39.0
  - @astl/core@0.39.0
  - @astl/player@0.39.0
  - @astl/tokens@0.39.0

## 0.38.0

### Patch Changes

- dce9266: `<astl-long-answer>`: a drawing in the text stays where a whole list goes from beside it. Enter with all of the list
  selected did nothing and threw an error in the page. Backspace, Delete and a cut left the drawing picked, so the next
  Backspace took it away, a paste replaced it, and what was typed went on the other side of it. An empty line takes the
  place of the list now, with the caret on it.
- Updated dependencies [384338f]
  - @astl/core@0.38.0
  - @astl/engine@0.38.0
  - @astl/player@0.38.0
  - @astl/tokens@0.38.0

## 0.37.0

### Minor Changes

- 31f0dc8: Drawings between the lines of a formatted answer: `<astl-long-answer tools="format formula draw">`, as in an exercise
  book, where a sketch stands in the middle of a solution. `draw` is off unless the question has it.
  
  - A pen beside the formulas puts a sheet of squared paper into the text at the caret, with the tools of `<astl-drawing>`
    in the place of the text's own. "Done" leaves a picture of what is on it, and the text goes on under it. The picture
    can be selected with the mouse or the arrow keys, drawn on again, removed, undone, copied and pasted. An answer
    narrower than 35rem has a window of its own for the sheet.
  - In the answer a drawing is a line that holds its JSON and nothing else. Every other string reads as it did, and every
    string stays an answer. `readWriting` gives such a line a `drawing`, and `writingDrawings(answer)` gives all of them.
  - The text of an answer still has 20,000 characters. Its drawings have 100,000 besides, all of them together, so
    `maxAnswerLength('writing')` is 120,000 now: make sure that what stores answers takes as much.
  - `writingHtml(answer, { lang })` shows them as SVG in their place, `drawingSvg` takes `cropped`, and `openBrief` puts a
    number in the text for each, with what is on them as `drawings` (and `modelDrawings`).
  - A model answer may hold drawings too, and `MODEL_ANSWER_INVALID` says when one cannot be read.
  - Mended: in the window an editor opens for a model answer, a formula typed for axes draws its graph, as the reference
    says. It did so only where students got that as well.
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
- 97e37bc: Figures on drawing boards: a tool with triangles, polygons, angles, a sector, a number line and solids, wherever `draw`
  is among the tools: `<astl-drawing>`, a sheet in a formatted answer, a scratchpad and the board of a model answer.
  
  - A press draws one of a usual size, a drag one as large as wanted. A figure is one thing to select, move and copy, with a
    grip on each corner; from the keyboard Space takes a corner and the arrow keys move it.
  - A panel has a field for the name of each corner, for each angle, each side and the measures of a solid. Every label
    finds its own place and moves with the figure. `90°` draws the mark of a right angle: an arc with a dot in Polish, a
    square in other languages.
  - "Fill" tints figures, rectangles and ellipses in their colour.
  - A graph may be drawn on a part of the axes, with a full circle, an empty one or none at each end, or go through points
    joined with straight lines or a curve. Its formula need not stand beside it, and axes need not have numbers.
  - A number line has intervals, up to four, whether the question has `graphs` or not.
  - The answer is `drawing/3` once one of these is on the sheet; any other stays `drawing/1` or `drawing/2`, byte for byte.
    A host that reads drawings with an older version should be upgraded first: to it a `drawing/3` is no drawing.
  - `@astl/core/figure` draws a figure and says what a point meets of one; `drawingSvg` and `openBrief` take all of them.
  - Mended: a tool that is off for now, "Undo" with nothing to undo, looks it in forced colours too.

### Patch Changes

- Updated dependencies [31f0dc8]
- Updated dependencies [4ed7025]
- Updated dependencies [97e37bc]
- Updated dependencies [b95ee39]
  - @astl/core@0.37.0
  - @astl/engine@0.37.0
  - @astl/player@0.37.0
  - @astl/tokens@0.37.0

## 0.36.0

### Patch Changes

- Updated dependencies [2b978eb]
- Updated dependencies [f86e279]
- Updated dependencies [2b543ed]
  - @astl/core@0.36.0
  - @astl/engine@0.36.0
  - @astl/player@0.36.0
  - @astl/tokens@0.36.0

## 0.35.0

### Minor Changes

- 8a39ba4: Axes and graphs on a board, in `<astl-drawing>` and on the scratchpad:
  
  - "Axes" (`G`) puts a coordinate system on the sheet to draw on. Each axis has a scale of its own: a square is worth 1,
    2 or 5 times a power of ten, or a part of π. Students set from where to where it runs by pulling its ends or in a
    panel, and one that starts far from 0 begins with a zigzag, as on paper.
  - With the new attribute `graphs` a formula typed for the axes draws its graph, up to four on the same axes, which fit
    themselves to where the graphs cross and turn, with a square to spare. It is off unless the question has it: often
    drawing the graph is the task. A model answer drawn in the editor has it either way; the scratchpad never does.
  - `tools` takes `axes`, and has it by default: **a board whose question names no `tools` gets the new tool**. Name the
    others (`tools="draw text formula"`) where it should not be there.
  - An answer with axes is `drawing/2`, one without them stays `drawing/1`. **A grader older than this release** takes a
    drawing with axes for no answer: upgrade it together with the player, or before it.
  - `drawingSvg` draws axes too, their decimals in the language you give it as `lang`.
  - What draws axes and graphs is a module of its own, 11 KiB gzip, that loads with the first axes on a board. Formulas
    are read, never run as code, so a strict Content Security Policy allows them.
  
  Fixed on the board:
  
  - A press on the sheet right after a text or a formula drew the focus ring around the whole sheet, as if it came from
    the keyboard.
  - The field a formula is typed in had two focus rings, one inside the other. It has one.
  - Lines typed low on the sheet went on behind the colours and "Full window", which stand over its lower corners. The
    line being typed stays above them.
  - Where a high sheet goes on below the window, the field a formula is typed in covered the colours and "Full window".
    They stand above it.
  - The picture `drawingSvg` makes had smaller fractions than the board the student drew on. They are as large as there.
  - On a phone on its side the field a formula is typed in was hidden behind the bar once the keyboard came up, on a board
    and in a written answer. It is in sight, and the whole window has a phone's tools there: one row at its bottom.
  
  For components and editors of your own: `InspectorField.when` reads lists too (a field shown while `tools` has `axes`).
  `@astl/core/graph` reads a formula as a function of x and draws its line on axes. `drawItem` of `@astl/core/drawing`
  draws every item but axes: these are for `drawAxes` of that module.

### Patch Changes

- Updated dependencies [8a39ba4]
- Updated dependencies [a98c94a]
  - @astl/core@0.35.0
  - @astl/engine@0.35.0
  - @astl/player@0.35.0
  - @astl/tokens@0.35.0

## 0.34.0

### Minor Changes

- f509a84: A model answer and what the points are for, in a question students answer in their own words or with a drawing
  (`<astl-long-answer>`, `<astl-drawing>`):
  
  - `<astl-rubric points>` in the question holds the criteria (`<astl-criterion id points>`), a model answer
    (`<astl-model-answer>`), written as the question keeps a student's answer, and a note for whoever grades
    (`<astl-grader-note>`). It stays in the answer key; validation says when the criteria do not add up.
  - Students go through their own answer with it: in practice with "Show the model answer" under the question, in
    a test right after a hand-in that shows it. The model answer comes under theirs and looks as an answer does, then the
    criteria as checkboxes and what is still missing. Nothing is graded by it, and the ticks stay in the browser.
  - `AttemptPolicy.rubrics` says when students get the two: with a check (practice), at the hand-in (a test that reveals
    its answers, or one that asks for rubrics alone), or never. The points and the note for the grader never leave the key.
    `Metadata.openPoints` has the points a person may give, apart from `maxScore`.
  - In the authoring kit: "Grading" in the card of such a question. The author draws or writes the model answer over the
    whole window with the student's own board or text editor, and lists the criteria with their points, which it adds up.
  
  Fixed in the player: an Escape pressed in the whole window of a board, a formatted answer or the scratchpad closes that
  window alone. A dialog of the host's around the player heard it too and closed with it.
  
  Fixed in the long answer: in a formatted answer with nothing to write (handed in, in review, a worked example) a formula
  wider than the box was cut off at its edge. The text scrolls to its end now, with a shadow where there is more to see.
  
  Fixed in the formulas students type, on a board and in formatted answers: a unit keeps the space before it, written in
  its text (`26\text{ m}`) or set before it (`26\,\text{m}`). They were drawn as 26m. Grading takes no notice of it, as
  before.
  
  Fixed in the text editor:
  
  - An arrow key at the end of a question's text goes on past the question at the first press. It stopped at the handle of
    the question's frame, and what was typed there was lost.
  - Delete and Backspace beside a picture's zones or pins, which the text does not show, no longer take them away.
  
  For a grader of your own: `AnswerKey.rubrics` and `ResultHelp.rubrics`, and `mayCheck(key, policy, ids)` of
  `@astl/engine`, which takes the place of `isGradedElement` and `areGradedElements`: a check may name an open question
  whose rubric it brings. **A grader older than this release** sends no rubrics and refuses such a check: upgrade it before
  the exercises.
  
  For components of your own: an ungraded type with a slot takes a rubric. Its element shows a model answer where its
  context has a `model`, and with `openWindow()` an editor opens it over the whole window. For a card of your own there are
  `<astl-rubric-form>` and `loadRubricForm()`.

### Patch Changes

- Updated dependencies [f509a84]
  - @astl/core@0.34.0
  - @astl/engine@0.34.0
  - @astl/player@0.34.0
  - @astl/tokens@0.34.0

## 0.33.0

### Minor Changes

- 85de573: Labels around a picture, in `<astl-image-label>`:
  
  - `place="outside"` puts the fields on the left and the right of the picture, each joined to its place by a line, so
    nothing covers the picture. A field stands at the height of its pin, or as near as the others let it, and no two lines
    cross. A field goes to the side its pin is nearer to; `side="left"` or `side="right"` on an `<astl-image-label-pin>`
    says otherwise. The Tab key goes down the left side, then down the right. Where there is no room for that (a phone),
    the fields are a numbered list under the picture. Grading, the answers and the keys are as before.
  - In the authoring kit: "Where the fields are", the side of each field, and the starter "Labels with lines".
  
  For descriptors of your own: `none` of a `child-choice` works with an enum too (a select in place of the radios), and
  `when: { attribute, values }` shows the choice only while the element's attribute has one of those values.
- 1f03752: Marking words in colours, and letters inside words, in `<astl-mark-words>`:
  
  - `<astl-mark-category id palette>`: two to four kinds of word ("nouns", "verbs") after the prompt, each with its own
    colour and its own style of line. The student picks a colour, then marks words; another colour changes a mark, the
    same one takes it off. `category` on an `<astl-mark-word>` (private) says where the word belongs; a word without one
    should stay unmarked. A word counts as right in its own colour only, `per-word` or all or nothing as before.
  - A letter or a part of a word can be marked without breaking the word: no boxes, one thin line under all that can be
    chosen, room for a finger, and the word around it said by a screen reader. The hint follows what is marked ("Select
    the right letters in the words").
  - In the authoring kit: the table "Colours", the colour of each word, "Mark word" on a letter or a part of a word, and
    the starters "Mark words in colours" and "Mark letters in words".
  
  Fixed in the text editor, for every component with a prompt or options:
  
  - "> " typed at the start of an option or a prompt stays text (it put the option in a quote, in a question of its own).
  - A passage selected and deleted with the keyboard leaves its prompt as a paragraph (it left an empty question).
  - A word marked in the paragraph right before a passage with a prompt gets a passage of its own (it failed), and no word
    is marked inside a prompt.
  - Enter at the start of an option puts the new one before it, so the option keeps its `correct` and its id. Headings and
    lists, from the toolbar or the keyboard, leave a prompt as it is.
  
  For components of your own: the slot kind `mark` (one of several categories, or none), `SlotKind.selects` (which answers
  select a selection slot), several `place: 'lead'` children in the manifest's order, and in a descriptor `none` of a
  `child-choice` and `unless` with the tag of a child. **A grader older than this release** refuses keys with `mark` slots:
  upgrade it before the exercises.
- 0f5a133: Two more layouts for a task on order, graded as the list and the row are (per item, or all or nothing):
  
  - `<astl-order variant="numbers">`: the items stay where they are and the student types a number in the box beside each.
    For the paragraphs of a story and longer sentences; pictures alone stand side by side, each over its box. A number
    typed twice counts for neither item, and a note says which; so does a number that is no position.
  - `<astl-order variant="chain">`: a row of boxes joined by arrows, filled from the items under it with a drag, with two
    taps or with the keyboard. For a food chain, the letters of a word or the days of a week. Where the boxes do not fit
    in a line, short items stand in lines and longer ones in a column.
  - In the authoring kit: both in the setting "Layout", and the starters "Number the sentences" and "Build a chain".
  
  An item that is a picture with an empty alt text now has an issue of its own, `ORDER_ITEM_ALT_EMPTY`; it was reported as
  an empty item.
- cb24c84: Several answers in a row of a matching task: `<astl-match multiple>` is a grid of checkboxes, for "which animals live
  where" or "which statements are true of each planet". A row may fit several columns, or none.
  
  - `column` of a row lists all that fit it, with spaces between them (`column="owl fox"`, `column=""` for none).
  - `scoring`: `per-row` (default) gives a row its share when all its cells are right, a row rightly left blank too;
    `per-cell` counts every cell; `all`, all or nothing. A check marks what counts: the row, or each ticked cell.
  - The grid is one Tab stop: the arrow keys move from cell to cell, Space ticks. On a phone each row is a card.
  - In the authoring kit: the setting "Several answers in a row", a checkbox per column for each row's answers, and the
    starter of the same name.
  
  For components of your own: `items()` of a definition says which slots count together as one item (`ScoringItem`), and
  `feedback.items` has their verdicts (`itemVerdict(id)`, `emitChange(answers, item)`); a `child-choice` field with
  `multiple` offers a checkbox per choice. **An inspector of your own** needs a control for it (`control: 'checkboxes'`).
  **A grader older than this release** counts the cells of a grid scored by the row: upgrade it before the exercises.
- 2bd4d44: Two overlapping sets, a Venn diagram, in `<astl-categorise>`:
  
  - `variant="venn"` draws its two groups as sets that overlap. A card's `category` holds the id of one set, or of both with
    a space between them for the part they share; with `outside` there is a place for the cards of neither (`category=""`).
    Cards are put there as in groups: with the keyboard, dragged, or tapped with a tap on the place. Grading is per card or
    all or nothing, as before.
  - Where there is no room for cards in the drawing (a phone), it is a key with the names of the sets, and the places are a
    list under it, each with a small drawing of its own.
  - New issues: `CATEGORISE_VENN_CATEGORIES` (it takes exactly two groups), `CATEGORISE_CARD_OUTSIDE` (a card of neither set
    without a place outside) and `CATEGORISE_CARD_MANY_CATEGORIES` (a card of several groups in the layout with groups).
  - In the authoring kit: "Layout", "A place outside the sets", the sets of each card, and the starter "Two sets (Venn
    diagram)".
  
  For descriptors of your own: a `child-choice` takes `variants`, as an `attribute` does, and `multiple: true` for children
  that always take several choices.
- bdc8203: A word search in one line of letters, `<astl-word-search layout="line">`:
  
  - Its words read left to right, and right to left where `left` is on; the other directions are of a square. `length` says
    how many letters it has (10 to 200); without it, twice as many as the words. Words never share a letter.
  - The line wraps to the width there is and reads on in the next row, where a small arrow says so: a word may go over the
    end of a row, and so may the finger, the mouse and the arrow keys that mark it. On a phone a finger moved up or down
    over the letters scrolls the page.
  - Screen readers read each letter with its place in the line ("B, 3 of 30"), and so does the solution ("letters 3 to 7").
  - New issue: `WORD_SEARCH_LINE_NO_FIT`, for words with more letters than the line has.
  - In the authoring kit: "Layout", "Letters in the line", and the starter "Word search in one line".
  
  The layout is an attribute of its own, not a variant: a word's place in a line is another answer than its place in a
  square. Answers and grading stay as they were (plain `text` slots), so graders need nothing new; a player older than this
  release cannot draw a line.
  
  For descriptors of your own: an `attribute` field takes `when`, as a `child-choice` does, for a setting that only one of
  an element's layouts reads.

### Patch Changes

- fdf456c: A formula being typed on a board or in a formatted answer stays in sight when its dock grows: once the field of
  formulas has come over a slow connection, and with the table of elements open. The dock covered it until the next
  letter.
- Updated dependencies [fdf456c]
- Updated dependencies [85de573]
- Updated dependencies [1f03752]
- Updated dependencies [cb24c84]
- Updated dependencies [b0c356d]
- Updated dependencies [2bd4d44]
- Updated dependencies [bdc8203]
  - @astl/player@0.33.0
  - @astl/core@0.33.0
  - @astl/engine@0.33.0
  - @astl/tokens@0.33.0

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
- d13af30: `<astl-long-answer tools="format formula">`: an answer written in an editor, with bold, italic and underlined words, lists
  and formulas inside a sentence, for the teacher. Without `tools` a long answer is the plain text area it was.
  
  - A solution step by step: a formula alone in its line is a step, and `Enter` begins the next one under it. The new
    starter is "Solve it step by step".
  - "Full window" opens the same text over the whole window with the question beside it; on a phone the tools stand over
    the screen keyboard.
  - `minwords` asks for a number of words, with `tools` or without: "35 of 40 words". Nothing blocks a shorter answer.
  - All of it works with the keyboard alone: `Ctrl+B` (`Cmd+B` on a Mac), `Ctrl+E` for a formula, `* ` for a list, undo and
    redo. What is pasted keeps its bold words, its lists and its formulas.
  - With `persist` the editor says "Saved in this browser" under the answer (`ElementContext.kept` tells a component of your
    own).
  - The engine is ProseMirror, through `@tiptap/pm`, a new dependency of `@astl/components`. It is a module of its own that
    loads with the first such answer a student can write; until then, and if it cannot load, a plain text area takes the
    answer. A player's first load does not grow.
- ab74222: The inspector offers your picture library (`pickPicture`) wherever an author gives a picture's address: beside the
  upload of a video's poster and of the picture under a drawing, not only in the picture dialog and on pictures with zones
  or pins. A picture that comes with alt text fills in the drawing's while it is empty. For a component of your own, a
  `url` field whose `accept` takes pictures offers it by itself, and `alt` in its descriptor names the attribute to fill
  in.

### Patch Changes

- c7773c8: A tap right after a quick swipe counts in Chrome on Android too. A line drawn through a word search, an item of an
  ordered list, a marker on a timeline and an author's zone on a picture were taken for a scroll, and the next tap was
  spent on stopping it. A marker on a timeline, and the letter of a placed card, now follow a finger at once, with no long
  press. From a locked word search, ordered list or timeline a finger scrolls the page.
- Updated dependencies [c68ca4f]
- Updated dependencies [40b0527]
- Updated dependencies [af98c24]
- Updated dependencies [d13af30]
- Updated dependencies [04f8e07]
- Updated dependencies [38a42bf]
- Updated dependencies [ab74222]
- Updated dependencies [08a3601]
- Updated dependencies [425ed0f]
- Updated dependencies [89d378b]
- Updated dependencies [8f9a2a1]
- Updated dependencies [c7773c8]
- Updated dependencies [34caf7f]
- Updated dependencies [80953d5]
  - @astl/core@0.32.0
  - @astl/engine@0.32.0
  - @astl/player@0.32.0
  - @astl/tokens@0.32.0

## 0.31.2

### Patch Changes

- Updated dependencies [d273bea]
  - @astl/core@0.31.2
  - @astl/engine@0.31.2
  - @astl/player@0.31.2
  - @astl/tokens@0.31.2

## 0.31.1

### Patch Changes

- Updated dependencies [4e8a085]
  - @astl/core@0.31.1
  - @astl/engine@0.31.1
  - @astl/player@0.31.1
  - @astl/tokens@0.31.1

## 0.31.0

### Minor Changes

- f80d4e8: Reference sheets: what students look up while they work, such as formulas, a periodic table or a rule of grammar, is at
  hand on every page, in practice and in a test.
  
  - **The format.** `<astl-reference id label>` stands directly in `<astl-doc>`, beside the pages or the loose content, any
    number of them. It holds what a page holds except anything to answer (`REFERENCE_QUESTION`), its title is required, and
    it is public from the start: never write an answer in one. Sheets are no pages: points, slots, page numbers, the key and
    snapshots stay as they were, and a document without sheets compiles to the same view. `Metadata.references` lists them.
  - **The player.** With `page-nav="contents"` the panel has two tabs, "Contents" and "Reference"; with the bar of pages a
    "Reference" button opens the sheets in a drawer. "Enlarge" shows a sheet in a dialog as wide as the window. Hosts need
    to change nothing; new parts: `contents-bar`, `contents-tab`, `reference-button`, `reference-title`,
    `reference-sheet` and `reference-dialog`. The sheets load as a module of their own, only with a view that has some.
  - **The editor.** "Reference sheet" in the insert menu adds one after the pages, with a head of its own, and offers in it
    only what may stand there. `EditorAdapter` has two more optional methods, `addReference` and `removeReference`;
    `setPagePaper` and `select` take a sheet's id, `getCursor` says `reference: true` in a sheet, and the outline lists
    `references` beside `pages`: a host that lists the pages in a panel of its own may list the sheets under them.
  - **For your own components.** A type without slots may stand in a sheet; one that serves questions, as a word bank does,
    says so with `servesQuestions: true` in its manifest and stays out.
  
  Fixed on the way: the arrow keys no longer turn the pages under an open drawer of contents, a hand-in at the deadline
  closes the drawer before the focus goes to the result, and deleting the only diagram, chart or help box of a page in the
  editor keeps the cursor on that page.

### Patch Changes

- 84aba73: A formula gap (`type="math"`, `type="chemistry"`) keeps the focus, the caret and the text as typed when a student starts
  typing before its formula field has loaded, on a slow connection: the field used to be replaced under the student's
  hands, and the next keys were lost.
- Updated dependencies [f80d4e8]
- Updated dependencies [4ec8901]
- Updated dependencies [366b511]
  - @astl/core@0.31.0
  - @astl/engine@0.31.0
  - @astl/player@0.31.0
  - @astl/tokens@0.31.0

## 0.30.3

### Patch Changes

- Updated dependencies [fcb3580]
  - @astl/player@0.30.3
  - @astl/core@0.30.3
  - @astl/engine@0.30.3
  - @astl/tokens@0.30.3

## 0.30.2

### Patch Changes

- Updated dependencies [2b97525]
  - @astl/player@0.30.2
  - @astl/core@0.30.2
  - @astl/engine@0.30.2
  - @astl/tokens@0.30.2

## 0.30.1

### Patch Changes

- 4843030: A gap keeps its size in a box that has no width of its own (a speech bubble with `display: inline-block`, a box at a
  side). Such a box was as wide as its words alone: the gap was squeezed to a letter or so, the words broke for no reason,
  and letter boxes stood one under another. The box is now as wide as its words and its fields, and wraps only where its
  line has no room for them.
- ac095df: A row or a column of `<astl-match>` may be a picture alone, as an option of a question and a card of a sorting task
  may: it compiled to `MATCH_ROW_EMPTY` or `MATCH_COLUMN_EMPTY` although the picture had its alt text. The picture's alt
  text names it in both layouts (the radio buttons, the tiles, the lists, the announcements and the solution line), and
  two pictures with the same alt text count as two rows or columns that say the same. A picture alone without alt text is
  still an error, with a message of its own that says what to add (`MATCH_ROW_ALT_EMPTY`, `MATCH_COLUMN_ALT_EMPTY`).
  
  In the grid on a phone, where each row is a card and the heads of the columns are hidden, the option buttons show the
  pictures of their columns; they showed the words alone, so a picture beside a word was lost there.
- bcc7e4d: A width in percent in a question's prompt (words beside a picture, a picture at 100%) goes by the question's line, as in
  a paragraph. It went by the words of the prompt, so a box of 68% beside a small picture broke a short sentence in two on
  a wide page. A picture at the end of the line and centred words go by the line too.
- ea17a9f: A crossword, a word search and a timeline no longer paint a blank strip, 2rem wide, over a page's paper at both sides.
  The shadow that says that there is more to scroll to lies on the paper now, and shows only at a side with more to see.
- Updated dependencies [4843030]
- Updated dependencies [6c13426]
- Updated dependencies [f65f8e5]
- Updated dependencies [7058a84]
  - @astl/player@0.30.1
  - @astl/core@0.30.1
  - @astl/engine@0.30.1
  - @astl/tokens@0.30.1

## 0.30.0

### Patch Changes

- Updated dependencies [3728f9f]
  - @astl/core@0.30.0
  - @astl/engine@0.30.0
  - @astl/player@0.30.0
  - @astl/tokens@0.30.0

## 0.29.2

### Patch Changes

- afd58c7: The focus ring of a gap with letter boxes (`variant="boxes"`) sits on the box at the caret wherever the gap stands. It
  was placed from the top of the gap's line, so beside a picture or larger text, or with lines far apart, it rose above
  the box it marks. The ring also takes the box's corners: with `field-look="line"` it is square, as on the other fields.
- @astl/core@0.29.2
  - @astl/engine@0.29.2
  - @astl/player@0.29.2
  - @astl/tokens@0.29.2

## 0.29.1

### Patch Changes

- Updated dependencies [a966f73]
  - @astl/core@0.29.1
  - @astl/engine@0.29.1
  - @astl/player@0.29.1
  - @astl/tokens@0.29.1

## 0.29.0

### Patch Changes

- Updated dependencies [7182fbb]
- Updated dependencies [0d80dcf]
  - @astl/core@0.29.0
  - @astl/player@0.29.0
  - @astl/engine@0.29.0
  - @astl/tokens@0.29.0

## 0.28.0

### Patch Changes

- Updated dependencies [bfb020f]
- Updated dependencies [5b715e4]
- Updated dependencies [f6c2d71]
- Updated dependencies [28cbf01]
- Updated dependencies [84c08d6]
- Updated dependencies [4e2e170]
- Updated dependencies [1877a51]
  - @astl/core@0.28.0
  - @astl/player@0.28.0
  - @astl/engine@0.28.0
  - @astl/tokens@0.28.0

## 0.27.1

### Patch Changes

- 6116148: A gap with letter boxes (`variant="boxes"`) keeps the caret on its last box once that box is filled: the focus ring
  stays on the box, and another character typed there replaces its own, as in a crossword's last square (a space there
  empties nothing). The caret used to move past the boxes, where the gap made room for it while it had the focus, so a
  table sized by its content (a written calculation with a gap per digit) shared its columns out again at every digit
  typed and jumped back when the focus moved on. Now the focus never changes the gap's size, and the text after the gap
  stays in view. From a full gap, one step to the left is the last box but one.
- @astl/core@0.27.1
  - @astl/engine@0.27.1
  - @astl/player@0.27.1
  - @astl/tokens@0.27.1

## 0.27.0

### Minor Changes

- 562a6ea: Scratch fields: `<astl-gap scratch>` is the student's own working, such as the carry of a written multiplication above its digits. It takes no answer (one beside it is the new warning `GAP_SCRATCH_WITH_ANSWER` and never reaches the view), `width` sets its length (with `variant="boxes"`, that many boxes; one by default), and it keeps an open slot: no verdict, no points, no Check (a task's own Check and automatic Checks leave it out), no help, never unanswered at the hand-in. The player gives it no number among the fields, names it "Scratch field", leaves it out of a page's progress and draws it lighter than an answer field (no fill, muted text, the usual solid edge). The editor's gap card has "Scratch field (not graded)", which hides the answer, the alternatives, the example and the scoring (core's `text-list` field takes `unless` for that); its chip says "Not graded", and help cannot move into it.

### Patch Changes

- Updated dependencies [562a6ea]
- Updated dependencies [c93c3f6]
  - @astl/core@0.27.0
  - @astl/player@0.27.0
  - @astl/engine@0.27.0
  - @astl/tokens@0.27.0

## 0.26.2

### Patch Changes

- e40286d: A table with fields in its cells keeps its width when a student checks or asks for help. With `hint-position="top"` a
  check gave each field in a cell its verdict and its "i" beside its "?", so a column of letter boxes grew from one box
  to the width of three buttons, a table that fitted its column started to scroll, and its last columns went out of
  sight. Now what follows a field in a cell (its verdict, its "?" and "i") goes on under it where the column has no room
  for it beside, the buttons together where they fit, so neither a check nor a hint makes a column wider than the field
  itself; a gap's boxes in a cell keep together at their smallest. A hint given or an explanation opened for a field in a
  cell shows under the table, where it no longer widens the field's column.
- Updated dependencies [190cea0]
- Updated dependencies [e40286d]
  - @astl/engine@0.26.2
  - @astl/player@0.26.2
  - @astl/tokens@0.26.2
  - @astl/core@0.26.2

## 0.26.1

### Patch Changes

- Updated dependencies [cd32c55]
  - @astl/player@0.26.1
  - @astl/tokens@0.26.1
  - @astl/core@0.26.1
  - @astl/engine@0.26.1

## 0.26.0

### Patch Changes

- Updated dependencies [36d9737]
  - @astl/core@0.26.0
  - @astl/engine@0.26.0
  - @astl/tokens@0.26.0
  - @astl/player@0.26.0

## 0.25.1

### Patch Changes

- @astl/core@0.25.1
  - @astl/engine@0.25.1
  - @astl/player@0.25.1
  - @astl/tokens@0.25.1

## 0.25.0

### Patch Changes

- Updated dependencies [4e089ba]
  - @astl/core@0.25.0
  - @astl/engine@0.25.0
  - @astl/tokens@0.25.0
  - @astl/player@0.25.0

## 0.24.0

### Minor Changes

- 918c6b6: Formulas in the editor. "Formula" in the insert menu (and the featured insert `formula`) opens a formula dialog, maths
  or chemistry: the author types as students type formula answers (`3/4`, `x^2`, `sin x`; `2H2 + O2 -> 2H2O`) or in
  LaTeX, with a live preview and the palette in tabs, the periodic table in chemistry and, for maths, "More" (sums,
  products, integrals, limits, vectors, a matrix), whose signs write LaTeX the LaTeX converter draws; "On a line of its
  own" sets `display="block"`. It shows what goes into the source and inserts nothing while the formula is unfinished or
  does not convert. A formula on the surface opens it again on a double-click, or Enter while selected, and the new one
  takes its place in one step to undo. The editor option `mathNotation` (`latex`, `mathml`, `both`; default `both`)
  says how the dialog writes formulas: `<astl-latex>`, or `<math>` converted from what is typed, MathML pasted into the
  field kept where MathML is written. `loadFormulaDialog` and the dialog's types are exported for hosts that place it
  themselves.
  
  A fraction or formula gap's chip on the surface draws its answer, and its card takes the answer and the worked example
  in the formula field students type in. An inspector field declares this with `formula` (`{ by, values }`: the
  attribute holds a formula while another attribute has one of these values).
  
  The formula field moves from `@astl/components` to `@astl/player/formula-field`, shared by formula gaps and the editor,
  with `<astl-formula-input>` (`defineFormulaInput`): the field on its own, its panel over it or, with `inline`, always
  open under it, and tabs a host adds (`authorTabsOf`).

### Patch Changes

- Updated dependencies [918c6b6]
  - @astl/core@0.24.0
  - @astl/player@0.24.0
  - @astl/engine@0.24.0
  - @astl/tokens@0.24.0

## 0.23.0

### Minor Changes

- bc6a70e: Fractions and formulas as students' answers. A gap's `type` takes three new values. `fraction`: a numerator's box over
  a denominator's (`mixed` adds a box for the whole part), the answer written `3/8` or `1 3/4`; any equal fraction
  counts, compared exactly as integers, and with the private `exact` only the same numbers. `math`: a formula typed in
  one field as on a calculator (`3/4` is a stacked fraction, `x^2` a power, `√(x+1)` a root, `*` the multiplication dot,
  `<=` ≤, functions by their names such as `sin x` and `tg α`, a decimal comma where the content language writes one),
  or in the LaTeX of a small subset; while the field has the focus, a panel over it shows the formula's preview drawn as
  MathML and a palette of signs in tabs (basic signs, relations and sets, geometry, Greek letters, functions; for
  chemistry reactions and the periodic table; the down arrow goes to it, the arrows move among the signs and up to the
  tabs, Enter writes a sign and goes back, Escape closes it), and at rest the field draws the formula. `chemistry`: the
  same field for mhchem's notation (`2H2 + O2 -> 2H2O`), read the way mhchem reads it. The value of a formula gap is the
  LaTeX of what the student typed (`\frac{3}{4}`, `\ce{2H2 + O2 -> 2H2O}`), graded in one normal form: spaces, braces
  and the spelling of a sign do not count, the order of terms and the form do. New slot kinds `fraction` and `math`; new
  issues `GAP_FRACTION_INVALID`, `GAP_FRACTION_MIXED`, `GAP_FORMULA_INVALID`, `GAP_FORMULA_UNSUPPORTED` and the warning
  `GAP_VARIANT_IGNORED`; a starter with a fraction gap and a formula gap. The notation's reader is the new entry
  `@astl/core/formula` (`readFormula`: its tree, its LaTeX, its normal form, its problems; `mathNodes`, `formulaText`),
  which the engine grades with and needs no LaTeX converter, so grading stays synchronous and never changes with Temml.
  The formula field loads with the first formula gap, never with text gaps or a player's first load.

### Patch Changes

- Updated dependencies [bc6a70e]
  - @astl/core@0.23.0
  - @astl/engine@0.23.0
  - @astl/player@0.23.0
  - @astl/tokens@0.23.0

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

### Patch Changes

- Updated dependencies [e29be12]
  - @astl/core@0.22.0
  - @astl/engine@0.22.0
  - @astl/player@0.22.0
  - @astl/tokens@0.22.0

## 0.21.0

### Minor Changes

- 60bd6ae: Formats of printed tests. `astl-choice` gets the `row` and `grid` variants: the options lettered A, B, C... (round
  letters for one answer, square for several, filled when picked; the letter is part of each option's name), side by
  side in a row that wraps, or in two columns read down, A and B on the left and C and D on the right, one column in a
  block narrower than 30rem. `astl-true-false` gets variants, `list` (as before) and `table`: the statements in the rows
  of a table with one column per answer, headed by the buttons' names, each row a radio group named by its statement,
  the columns kept beside the statements on a phone. `astl-select` gets `slashes`: the options printed in brackets
  between slashes, "(Mars / Saturn / Venus)", the picked one circled, the same radio group as `buttons`, wrapping only
  after a slash. `astl-choice` also gets `opinion`, a question with no correct answer: no option may be `correct`
  (`CHOICE_OPINION_CORRECT`), and the choice is kept as open slots with no verdict, no points, no Check of its own and no
  help. Behind it, a manifest may mark a boolean attribute of a graded type `ungraded`: an element that sets it produces
  open slots only, and core's `isUngradedElement` and `isGradedQuestion` tell it apart for the engine (keys, metadata,
  checks, help), the player (the Check rows, the hand-in's empty answers) and the editor (the outline, the surface, the
  card, where an inspector field's new `unless` hides what an opinion has no use for). Four starters: a test question
  A–D, an opinion question, true or false in a table, options in brackets.
  
  `@astl/astrolabe/editor` exports `loadMenuMessages`, the built-ins' insert menu descriptions (each type's and each
  starter's one line) that `<astl-editor>` loads when a menu first opens: a host that lists the starters itself adds them
  to `createAuthoring`'s `catalogs`, or their descriptions show as keys.

### Patch Changes

- Updated dependencies [60bd6ae]
  - @astl/core@0.21.0
  - @astl/engine@0.21.0
  - @astl/player@0.21.0
  - @astl/tokens@0.21.0

## 0.20.0

### Patch Changes

- Updated dependencies [9fecb4f]
  - @astl/player@0.20.0
  - @astl/core@0.20.0
  - @astl/engine@0.20.0
  - @astl/tokens@0.20.0

## 0.19.6

### Patch Changes

- Updated dependencies [652468c]
  - @astl/player@0.19.6
  - @astl/core@0.19.6
  - @astl/engine@0.19.6
  - @astl/tokens@0.19.6

## 0.19.5

### Patch Changes

- f4f1342: `field-look="line"` on `<astl-player>` (property `fieldLook`; `box`, a frame round each field, stays the default)
  draws the fields in running text as a line under each, as in a notebook: a gap, its letter boxes, a select and a drop,
  with no frame and no fill. After a check the line takes the verdict's colour and edge, thicker (solid, dashed, dotted),
  so it reads without colour; the focus ring is as ever. It sets the properties the built-in fields now read, which a
  host may set itself: `--astl-field-edge`, `--astl-field-line`, `--astl-field-verdict-line`, `--astl-field-radius` and
  `--astl-field-fill`. `<astl-preview>` and `<astl-editor>` pass `field-look` on to their player.
- f89b084: Punctuation that closes a word with a field in it stays right after the word's letters or the field, and the field's
  verdict and "?" come after it, as a footnote's mark does: "wielbłą[d]. ✓ ?" and "(o[ł]ówek), ✓", where the verdict
  and "?" stood before the full stop or the bracket. Opening punctuation stays before the word, and the word with its
  punctuation still never breaks. A worked example (`example` on a gap or a select) ends its line a hair after its last
  letter, and the text right after it follows at once: a full stop after it no longer stands a space away.
- Updated dependencies [f4f1342]
- Updated dependencies [f89b084]
- Updated dependencies [1035ab7]
  - @astl/player@0.19.5
  - @astl/core@0.19.5
  - @astl/engine@0.19.5
  - @astl/tokens@0.19.5

## 0.19.4

### Patch Changes

- 3d8bdbb: An item drags by its picture as by its text, in every type that moves things (order, categorise, image-drop, match,
  the word bank, timeline): a mouse press on a picture in an item no longer lets the browser start its own drag of the
  picture, which took the pointer away and left the item where it was (an order's item every time, a card or a label
  when the drag started slowly). While an item is pressed, also by a touch off an order's grip, the browser opens no
  menu over it, and a long press on a picture in an order's item or a timeline's card opens no callout on iOS.
- Updated dependencies [3d8bdbb]
  - @astl/player@0.19.4
  - @astl/core@0.19.4
  - @astl/engine@0.19.4
  - @astl/tokens@0.19.4

## 0.19.3

### Patch Changes

- cc13c3f: A match's word a fraction of a pixel wider than its side hyphenates again: since 0.19.1 its name counted it as fitting
  (its side's width read rounded, with half a pixel to spare), did not hyphenate, and the word broke without a hyphen. The
  side is now measured in fractions of a pixel, a word within a pixel of it counts as too wide, and the names are measured
  again once a face has loaded, which may widen their words without resizing their boxes.
- @astl/core@0.19.3
  - @astl/engine@0.19.3
  - @astl/player@0.19.3
  - @astl/tokens@0.19.3

## 0.19.2

### Patch Changes

- 397a1f3: A field in running text stays with what is glued to it: the player keeps a field together with the letters and
  punctuation up to the spaces around it, letters in formatting and other fields among them, and its "?" (hints with the
  question), so a line never breaks between "bia" and the field in "bia[ł]e", nor before a full stop after a field. A
  word wider than its whole line still breaks between its letters, never next to a field, so nothing scrolls sideways.
  Where letters follow a field, its verdict and correct answer show at the end of the word ("bia[ł]e ✓"), never inside
  it, and its "?" after them (it stood right after the field and covered the next letter); screen readers still get
  them on the field. Two fields of one word have their "?" side by side after it, parted only where the word is wider
  than its whole line with them. A field's "?" in a table's cell stays in its cell and line: its column takes the field with its "?"
  (buttons included), where the "?" fell under the field into the next cell. Only the mounted copy changes: views,
  answers and sources are as they were. A field of your own (`display: 'inline'`) takes part; given a `wordEnd`
  property, it gets the end of its word to draw its verdict in.
- 3af4dab: A select's list whose options are all short (three letters at most: a letter or two, yes or no) is as wide as its
  longest option, not as "Choose…": it shows "…" for "Choose…" (part `placeholder`), the word kept for screen readers,
  and keeps its width once an option is picked. A host's CSS keeps the whole word, and the old width, with
  `--astl-select-choose: full`. Lists with longer options, the native select, the search and the buttons are as they
  were.
- Updated dependencies [397a1f3]
  - @astl/player@0.19.2
  - @astl/core@0.19.2
  - @astl/engine@0.19.2
  - @astl/tokens@0.19.2

## 0.19.1

### Patch Changes

- d03a27b: Letter boxes leave the "?" after them its room on their last line: where they nearly filled a phone's line, the "?" of
  a hint went alone onto the next line.
- f11078d: A match's names hyphenate only where one of their words is wider than its side, and in such a name only words as
  long as that one; other words go to the next line whole.
  Hyphenated everywhere, a word at a line's end split wherever a part of it fitted, also one that fit whole on the next
  line ("gospodar-skie" on a desktop).
- d25bb1b: Turning to a page reports no ResizeObserver loop. A true or false (wide from 36rem), a picture with labels, a match
  with lines and a picture to drag labels onto changed their layout inside their own observer's delivery when their page
  was shown; the player's height changed there, and the browser skipped the player's own observers of its width and
  reported a loop on window, which a host's error monitoring catches: once on every page with a true or false at a
  desktop's width, and on every page with a picture to drag onto. The new layout now applies a frame later, while the
  page fades in.
- @astl/core@0.19.1
  - @astl/engine@0.19.1
  - @astl/player@0.19.1
  - @astl/tokens@0.19.1

## 0.19.0

### Minor Changes

- e70eae6: A timeline answers in one of four ways, given by its children: fields with the events' letters (as before); markers
  the student moves onto the axis (`<astl-timeline-mark id answer>`, each saying what to mark), sliders by keyboard
  and dragged or tapped into place; letters at ticks whose values the student types under the axis
  (`<astl-timeline-point id at>`, decimals in the content language and fractions such as `3/4`); or events with a
  private place (`<astl-timeline-event id at>`) that the student places as cards (a drag, a tap and a tap on the axis,
  or Space, the arrow keys and Space; Escape puts a card back, Delete takes it off). Markers and cards stand every
  `snap` (the step without one; `snap="1"` lets a card stand at 1957 on an axis ticked every ten years) and are right
  within a private `tolerance`; `labels-at` labels chosen ticks only (`0 5`). Markers, letters and cards are `number`
  slots; eleven new issues (TIMELINE_MIXED, TIMELINE_NO_ANSWER, TIMELINE_SNAP, TIMELINE_OFF_SNAP and others). The
  editor shows the table of the timeline's way of answering and has three more starters. The engine's `number` slot
  takes fractions as typed where its key says `fractions: true`; PickAndPlace moves by `page` destinations with Page
  Up and Page Down, and an item that stands at no destination goes to the first on any move; a `child-table` field can
  show only while the element has a child of its tag or one with an attribute (`present`).

### Patch Changes

- Updated dependencies [4d2c019]
- Updated dependencies [e70eae6]
  - @astl/player@0.19.0
  - @astl/core@0.19.0
  - @astl/engine@0.19.0
  - @astl/tokens@0.19.0

## 0.18.1

### Patch Changes

- e9648a7: A true or false and a picture with labels measure their own width rather than being size containers, so in a float, an
  inline-block, a flex row or a grid column sized by its content they take the width their content needs: they took
  none there (0 px), every statement or field a letter wide. Their layouts switch where they did (true or false beside
  its statements from 36rem, the picture beside its fields from 34rem); a resize applies a frame later, with no
  ResizeObserver loop, as the player and a match with lines measure theirs.
- Updated dependencies [7fec17b]
  - @astl/player@0.18.1
  - @astl/tokens@0.18.1
  - @astl/core@0.18.1
  - @astl/engine@0.18.1

## 0.18.0

### Patch Changes

- 9238b67: A match with lines on a narrow screen (under 30rem, a phone) gives each side the room its names need, as much as the
  other while both need more: short names keep their line and long descriptions take the rest, the lines keeping 2rem
  between the dots. Both sides got half the board, so on a phone descriptions ran to four lines beside a side of short
  names. Names wrap between words and hyphenate a word in the content's language where it has no room of its own; they
  broke anywhere, ordinary words included, with no hyphen. A row's correct partner, shown after a check, wraps at
  the row's width instead of widening its side.
- Updated dependencies [d590307]
  - @astl/player@0.18.0
  - @astl/core@0.18.0
  - @astl/engine@0.18.0
  - @astl/tokens@0.18.0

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

### Patch Changes

- Updated dependencies [6c62454]
  - @astl/core@0.17.0
  - @astl/tokens@0.17.0
  - @astl/engine@0.17.0
  - @astl/player@0.17.0

## 0.16.0

### Minor Changes

- 21a6797: A crossword can lay its words out in rows (`layout="rows"`): one word a row, each with the number of its letter that
  belongs to a keyword (`key`), the rows shifted so those letters stand in one marked column and a number before each
  row. Where that grid does not fit (a phone), every row starts at the left and the key squares stay marked. A crossword
  in rows or in a grid can show its keyword in a row under it: `keyword="auto"` fills it from the key squares as they are
  typed, `keyword="type"` gives it boxes of its own for the student (letter slots, graded as one more word or letter by
  letter), and `keyword-answer` checks that the key letters spell it. Seven new issues: CROSSWORD_SIZE_MISSING and
  CROSSWORD_PLACE_MISSING (a grid's missing size or place, which was ATTRIBUTE_REQUIRED), CROSSWORD_KEY_MISSING,
  CROSSWORD_KEY_OUTSIDE, CROSSWORD_ROWS_WIDE, CROSSWORD_KEYWORD_KEYS and CROSSWORD_KEYWORD_MISMATCH. The editor's card
  gets "Layout", "Keyword letter", "Keyword" and "Keyword to check", and the insert menu a starter "Crossword with a
  keyword". A new word added in the card gets its answer only: the issues ask for its place or its keyword letter.

### Patch Changes

- 20d8e6c: A crossword's columns narrow to 26 px (from 32) before its grid scrolls, while its rows stay at least 32 px, so a
  number and a letter of 14 px still stand one above the other: on a phone an 8-column grid fits a task's 258 px, where
  it scrolled by 12 px, and 9 columns fit. A square stays 24 px wide for a press. A square's verdict (scoring `letter`)
  now stands in its number's place until the next edit, as a two-digit number and the icon do not both fit a narrow
  square's top line.
- Updated dependencies [dfc39d5]
- Updated dependencies [20d8e6c]
  - @astl/tokens@0.16.0
  - @astl/player@0.16.0
  - @astl/core@0.16.0
  - @astl/engine@0.16.0

## 0.15.0

### Patch Changes

- Updated dependencies [f5823e3]
  - @astl/player@0.15.0
  - @astl/core@0.15.0
  - @astl/engine@0.15.0
  - @astl/tokens@0.15.0

## 0.14.1

### Patch Changes

- Updated dependencies [35ed471]
  - @astl/player@0.14.1
  - @astl/core@0.14.1
  - @astl/engine@0.14.1
  - @astl/tokens@0.14.1

## 0.14.0

### Patch Changes

- Updated dependencies [db8fa94]
  - @astl/player@0.14.0
  - @astl/core@0.14.0
  - @astl/engine@0.14.0
  - @astl/tokens@0.14.0

## 0.13.0

### Patch Changes

- Updated dependencies [35372d6]
  - @astl/core@0.13.0
  - @astl/engine@0.13.0
  - @astl/tokens@0.13.0
  - @astl/player@0.13.0

## 0.12.2

### Patch Changes

- Updated dependencies [563dbca]
  - @astl/tokens@0.12.2
  - @astl/player@0.12.2
  - @astl/core@0.12.2
  - @astl/engine@0.12.2

## 0.12.1

### Patch Changes

- 179fa9b: A gap with letter boxes (`variant="boxes"`) whose word is too long for a line even with the smallest boxes shares its
  boxes evenly between the fewest lines that hold them, as a block in the line: an 11-letter word on a phone shows six
  and five boxes, where it used to leave the last box alone on the next line, which read as a word of its own. With its
  boxes full and the focus after the last one, the gap makes room for the caret, whose ring used to cover the comma or
  full stop after the gap.
- 2622e4c: Memory: a confirmed pair shows its number and an edge in its pair's colour on the card's own surface, where its soft
  tint read as a correct answer before any check (a wrong pair looked right until Check turned it red); only a check
  tints the cards. A game whose faces are all short (a number or a word or two, no picture) takes columns from 5.5rem,
  so twelve cards fit a phone's screen in three columns of four rows instead of two columns of six; long faces keep
  columns of at least 8rem.
- Updated dependencies [fb23e86]
- Updated dependencies [2a49f59]
- Updated dependencies [4d843be]
  - @astl/player@0.12.1
  - @astl/tokens@0.12.1
  - @astl/core@0.12.1
  - @astl/engine@0.12.1

## 0.12.0

### Patch Changes

- Updated dependencies [340b244]
  - @astl/core@0.12.0
  - @astl/tokens@0.12.0
  - @astl/player@0.12.0
  - @astl/engine@0.12.0

## 0.11.1

### Patch Changes

- @astl/core@0.11.1
  - @astl/engine@0.11.1
  - @astl/player@0.11.1
  - @astl/tokens@0.11.1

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

### Patch Changes

- Updated dependencies [9ddd0b7]
  - @astl/core@0.11.0
  - @astl/engine@0.11.0
  - @astl/player@0.11.0
  - @astl/tokens@0.11.0

## 0.10.0

### Minor Changes

- 25dd94f: `<astl-image-drop>` stands its fields on the picture wherever they fit, not only when every zone is at least two
  targets wide and one high. Each field keeps the box the widest label gives it, centred on its zone and inside the
  picture; when no two of those boxes come closer than `--astl-space-1` at the element's width, the fields stand on the
  picture, and otherwise in the numbered list under it, as before. The layout is decided from the element's width and
  the labels' sizes, so putting, moving, checking or taking back labels never moves a field; a resize or a new text size
  may, and then the labels stay where they are and the focused field keeps the focus. On the picture a field is as wide
  as its label: once it holds one, its zone's number and its verdict are badges on its top edge, so a check never widens
  it. In forced colours the frame of a zone that holds a label no longer shows around its field.

### Patch Changes

- Updated dependencies [a308fb8]
  - @astl/core@0.10.0
  - @astl/player@0.10.0
  - @astl/engine@0.10.0
  - @astl/tokens@0.10.0

## 0.9.0

### Patch Changes

- Updated dependencies [21ae82f]
  - @astl/core@0.9.0
  - @astl/engine@0.9.0
  - @astl/player@0.9.0
  - @astl/tokens@0.9.0

## 0.8.0

### Patch Changes

- Updated dependencies [33d162e]
- Updated dependencies [10b5c29]
  - @astl/engine@0.8.0
  - @astl/player@0.8.0
  - @astl/tokens@0.8.0
  - @astl/core@0.8.0

## 0.7.0

### Minor Changes

- f106f68: Gaps get the variant `boxes`: one box per character, for a solution word, a code or a number written digit by digit.
  The engine writes the boxes into the view (`boxes`, a run per word of the longest accepted answer, or `width` boxes in
  one run); an answer that cannot be typed into them is the new error `GAP_BOXES_MISFIT`. Typing fills the box at the
  caret and moves on, Backspace clears, the arrow keys, Home and End move, a paste fills from the caret, and a space goes
  to the next word's boxes; number boxes take digits, a minus sign and the content language's decimal separator. The
  answer stays one text and one slot, read by screen readers as one field named as the gap, its boxes described ("Boxes:
  6 + 3", "Kratki: 6 + 3"). The boxes keep together on a line, narrow down to 24 px on a phone, then break between boxes,
  never past the page. The kit offers it as "One box per character, a gap between words" ("Kratka na każdy znak, odstęp
  między słowami").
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

### Patch Changes

- Updated dependencies [f6e720d]
- Updated dependencies [8ae6707]
- Updated dependencies [0f89c80]
  - @astl/tokens@0.7.0
  - @astl/core@0.7.0
  - @astl/engine@0.7.0
  - @astl/player@0.7.0

## 0.6.0

### Minor Changes

- 839e146: Frames: `<astl-box>` groups text and components under a title (a "work with the text" box, a review card, a project sheet), a format element like a layout, so it holds block components, which `astl-callout` cannot. It goes on a page, in the document or in a column; a frame in a frame is the new error `BOX_NESTED`, its content still checked, and it holds a layout only where it is not in a column. `<astl-box-title>` (optional, first) and `<astl-box-tag>` (optional, after it, an outlined label) hold text with formatting, a badge or a picture; then come blocks, components, layouts and Check elements. Its questions grade as outside it, and the Check of a question in it stays in it. `title-place` is `inside`, `border`, `pill` or `tab`; `variant` is `outline`, `soft` or `card`; `icon` is `info`, `tip`, `warning`, `book`, `pencil`, `checklist` or `star`; `palette` 1 to 8. The player draws it with the module of styles, from `boxCss` and `BOX_ICON_PATHS` in `@astl/tokens`: a title that wraps on a phone grows down into the frame, text on a filled title at 4.5:1, and with a title it is a region named by the title's words. In the editor, "Frame" (pl "Ramka") in the Layout menu inserts one with the cursor in its title; its style form (the new style target `frame`, and `frame()` and `editFrame()` of `EditorStyles`) sets its title position, look, icon, colour and tag, removes it keeping its content or deletes it; blocks move into it and out of it, and a block inserted in it stays in it. Also: a component manifest can no longer take the tag `astl-badge`, nor the frame's tags, which are the format's own.
- 9f84f15: Tasks: `<astl-task>` is a numbered exercise of a page, a format element like a frame: its number, its instruction (`<astl-instruction>`), up to 3 tags (`<astl-tag>`, with an optional `icon`: `pair`, `group`, `notebook`), its lettered sub-tasks (`<astl-subtask>`, with `level` A to D) and what a page holds. It goes on a page, in the document, in a column or in a frame; a task in a task is the new error `TASK_NESTED`, its content still checked. Its `id` is required. The document's `task-numbering` (`page`, the default, `doc` or `none`) and a task's own `number`, after which the next ones count on, give its number, which the engine writes into the view. `level` 1 to 3 is a difficulty mark (stars, said in words to screen readers), `palette` 1 to 8 the colour of its number. With `check` it has one Check for every graded question in it, at its end ("Check the task"): core's rule for Check elements takes it (`CheckTree.taskCheck`), and the view holds it as a Check element at the end of the task. The player draws it with the module of styles, from `taskCss`, `TASK_ICON_PATHS` and `TASK_MARK_PATH` in `@astl/tokens`: the number and the stars in a gutter, the tags in the instruction's row, the sub-tasks lettered; on a phone the number beside the instruction. It is a region named "Task 3" in the player's language, its instruction its description. In the editor, "Task" (pl "Zadanie") in the Layout menu inserts one with a fresh id (`insertTask(adapter)` for a host's menu), the cursor in its instruction; its card (the inspector) sets its number, difficulty, Check, colour and tags with their icons, and the document's card how tasks are numbered. On the surface its number and stars are drawn as the player draws them; blocks move into a task and its sub-tasks and out of them. `scanElements` lists tasks, and the outline's checks say which is a task's own (`OutlineCheck.task`).

### Patch Changes

- Updated dependencies [839e146]
- Updated dependencies [9f84f15]
  - @astl/core@0.6.0
  - @astl/engine@0.6.0
  - @astl/player@0.6.0
  - @astl/tokens@0.6.0

## 0.5.1

### Patch Changes

- 206c693: In `<astl-true-false>` each statement's number sits in a ring a space away from its text, so a statement that starts with a number ("7 · 1 = 1") no longer reads as one number with it. In a block of ten statements or more every ring is as wide as two digits, so the texts still start on one line.
- Updated dependencies [bfcc51b]
  - @astl/core@0.5.1
  - @astl/engine@0.5.1
  - @astl/player@0.5.1
  - @astl/tokens@0.5.1

## 0.5.0

### Minor Changes

- a749b74: Badges: `<astl-badge>` is a number or a short text in a shape (a lesson number in a shield, a level pill, a tag), a format element of rich text like a layout, not a component. It sits in text where an inline component may (paragraphs, headings, list items, captions, help, a callout's text), never in a link or in a component's children (`PLACEMENT_INVALID`); it holds plain text, and more than 24 characters is `BADGE_TOO_LONG`, a warning. Its `id` is required and no view holds it. `shape` is `pill`, `circle`, `square`, `shield` or `tag`; `fill` is `solid`, `soft` or `outline`; `palette` 1 to 8 takes the author palette, else the accent. The player draws it with the module of styles (a view with badges loads it), from `badgeCss` in `@astl/tokens`: sized by the text around it, its text at 4.5:1 on its fill, no fill in high contrast. In the editor, "Badge" (pl "Znaczek") in Elements inserts one, selected, and its card edits its text (the new inspector field and change `text`), shape, fill and colour; `insertBadge(adapter)` does the same for a host's menu.
- fc06f74: Horizontal rules: `<hr>` joins the rich-text allow-list as a block that holds nothing, wherever a paragraph may be (a page, the document, a column of a layout, a callout or a passage to mark words in, the help for students); in a prompt, an option or a card it is removed (`ELEMENT_REMOVED`). The player draws it as a thin line in the muted ink colour, as wide as its column. Its line is its top border, so the author's border styles are its look, with `width` and `margin`; in the dark theme the line keeps 3:1 on its ground, and in high contrast it takes the text colour. In the editor, "Horizontal line" (pl "Linia pozioma") closes the Layout menu: it puts a rule after the block with the cursor and the cursor on the line after it. On the surface a rule sits in a box a pointer can take; selected, it is the style target `rule` (`EditorStyleTargetKind`), whose form, "Line style", sets the line's colour, style and thickness, its width and the space around it.

### Patch Changes

- Updated dependencies [a749b74]
- Updated dependencies [fc06f74]
- Updated dependencies [0f09d0b]
  - @astl/core@0.5.0
  - @astl/engine@0.5.0
  - @astl/player@0.5.0
  - @astl/tokens@0.5.0

## 0.4.4

### Patch Changes

- b374609: A host's picture can come with its alt text. `UploadedAsset`, what `uploadAsset` and `pickPicture` give, takes an optional `alt`: the alt text the host suggests for the picture (the one its library keeps, say). The picture dialog fills it in while its own alt text is empty, never over what the author typed and never into a decorative picture; after a pick the focus is on it, as before, so the author reads it and may change it. The inspector's `picture-regions` and `picture-points` fields take `alt`, the element's attribute that holds the picture's alt text, and fill it in the same way while it is empty: "Find it in the picture", "Labels on a picture" and "Label the picture" name theirs. Either way the document keeps its own copy, so a later change in the host's library changes no document.
- Updated dependencies [b374609]
  - @astl/core@0.4.4
  - @astl/engine@0.4.4
  - @astl/player@0.4.4
  - @astl/tokens@0.4.4

## 0.4.3

### Patch Changes

- d05dd34: The match's "Use drop-down lists" under its lines is in the muted ink, no longer the accent: it is another way to answer and stays quiet under the board.
- Updated dependencies [4996246]
- Updated dependencies [92f19e6]
  - @astl/player@0.4.3
  - @astl/core@0.4.3
  - @astl/engine@0.4.3
  - @astl/tokens@0.4.3

## 0.4.2

### Patch Changes

- @astl/core@0.4.2
  - @astl/engine@0.4.2
  - @astl/player@0.4.2
  - @astl/tokens@0.4.2

## 0.4.1

### Patch Changes

- @astl/core@0.4.1
  - @astl/engine@0.4.1
  - @astl/player@0.4.1
  - @astl/tokens@0.4.1

## 0.4.0

### Patch Changes

- @astl/core@0.4.0
  - @astl/engine@0.4.0
  - @astl/player@0.4.0
  - @astl/tokens@0.4.0

## 0.3.3

### Patch Changes

- Updated dependencies [cc4a95d]
  - @astl/player@0.3.3
  - @astl/core@0.3.3
  - @astl/engine@0.3.3
  - @astl/tokens@0.3.3

## 0.3.2

### Patch Changes

- Updated dependencies [3e2e7f6]
  - @astl/player@0.3.2
  - @astl/core@0.3.2
  - @astl/engine@0.3.2
  - @astl/tokens@0.3.2

## 0.3.1

### Patch Changes

- Updated dependencies [8026e49]
  - @astl/player@0.3.1
  - @astl/core@0.3.1
  - @astl/engine@0.3.1
  - @astl/tokens@0.3.1

## 0.3.0

### Minor Changes

- c85c3b9: A Check for several questions. `<astl-check id for label>` gives the questions it names (`for`: graded questions of its page, block ones too; without it, the inline questions of the run of text right above it) one Check, where practice checks one question at a time: one request for all of them, counted once, and they have no Check of their own; their hints, feedback and "Why?" stay theirs. Its row says how they came out ("2 of 3 correct"), read out, and the focus stays on its button. In a test, and where practice checks everything at once, it does not show. The questions of a run of text that no Check element has share an automatic Check after the last of them when there are two or more (three sentences with a gap each: one Check after the third); a question alone keeps its own. A heading starts a new run.
  
  The protocol takes `CheckRequest.elements` (and `GradeOptions.elements`), at most one of `page`, `element` and `elements`, with the problem codes it had. Upgrade the server with the player or before it: a server before 0.3 grades the whole exercise for such a check, and a 0.3 player then takes only the results of the check's own questions. The engine warns with `CHECK_EMPTY`, `CHECK_TARGET_UNKNOWN`, `CHECK_TARGET_NOT_GRADED`, `CHECK_TARGET_OTHER_PAGE` and `CHECK_TARGET_TWICE`, and writes each check into the view with its questions resolved as opaque ids.
  
  In the editor, "Elements" has "Check button": it goes after the block with the cursor with its `for` filled, drawn as the button with a tag ("3 questions") that marks its questions while selected, and a block of its own. Its card ticks the page's questions and sets the button's text; a question it checks says so in its card and goes there. An automatic Check shows where the player puts it, with "Make it a button". For hosts: `insertCheck(authoring, adapter)` for an insert menu of their own, `OutlinePage.checks` and `automatic`, `OutlineComponent.check`, block kind `check`, `InspectorModel.checkedBy`, the field `check-targets`, and from core `CHECK_TAG`, `checkFor`, `checkParts`, `planChecks`, `checkNodes` and `isCheckable`. Grading cases of the conformance fixtures take `elements`, and two gap fixtures show checks of several questions. The insert menu's Explanation icon is a ring again, not a black disc.

### Patch Changes

- Updated dependencies [c85c3b9]
  - @astl/core@0.3.0
  - @astl/engine@0.3.0
  - @astl/player@0.3.0
  - @astl/tokens@0.3.0

## 0.2.3

### Patch Changes

- Updated dependencies [4498fa4]
  - @astl/core@0.2.3
  - @astl/engine@0.2.3
  - @astl/player@0.2.3
  - @astl/tokens@0.2.3

## 0.2.2

### Patch Changes

- @astl/core@0.2.2
  - @astl/engine@0.2.2
  - @astl/player@0.2.2
  - @astl/tokens@0.2.2

## 0.2.1

### Patch Changes

- @astl/core@0.2.1
  - @astl/engine@0.2.1
  - @astl/player@0.2.1
  - @astl/tokens@0.2.1

## 0.2.0

### Patch Changes

- Updated dependencies [d3b80e3]
  - @astl/core@0.2.0
  - @astl/engine@0.2.0
  - @astl/player@0.2.0
  - @astl/tokens@0.2.0

## 0.1.4

### Patch Changes

- 8d3dc51: Selects keep their arrow off the border: the editor's selects (in the card and in a help box on the page) and the lists of the match fallback draw a chevron of their own, inset from the inline end with room for the text, mirrored in right-to-left text; under forced colours the platform's arrow stays. `nativeSelectCss(selector)` from `@astl/tokens` gives a host's own native selects the same chevron.
- Updated dependencies [8d3dc51]
  - @astl/tokens@0.1.4
  - @astl/player@0.1.4
  - @astl/core@0.1.4
  - @astl/engine@0.1.4

## 0.1.3

### Patch Changes

- @astl/core@0.1.3
  - @astl/engine@0.1.3
  - @astl/player@0.1.3

## 0.1.2

### Patch Changes

- Updated dependencies [8b65594]
  - @astl/core@0.1.2
  - @astl/engine@0.1.2
  - @astl/player@0.1.2

## 0.1.1

### Patch Changes

- 2f8247b: Shorter npm description for @astl/astrolabe and keywords for all packages.
- Updated dependencies [2f8247b]
  - @astl/core@0.1.1
  - @astl/engine@0.1.1
  - @astl/player@0.1.1

## 0.1.0

### Minor Changes

- 97e412c: Authors' own styles, column layouts and named styles in the content format.
  
  - `style` on every element, checked by an allow-list (`cleanStyle`, `@astl/core/declarations`): what it refuses goes with
    a warning, `STYLE_REMOVED`. `STYLE_LOW_CONTRAST` warns about text that is hard to read.
  - `<astl-columns>` with 2 to 4 `<astl-column>` on a page, wrapping by themselves on a phone.
  - `<astl-style>` first in `<astl-doc>`, by `name` (applied by `class`) or `for` a tag. The engine writes them into each
    element: a view holds only `style`.
  - The player draws them from a chunk that only such a view loads, through the CSSOM (a strict CSP allows it), following
    the theme, and stays within the column on any screen.
  - The TipTap surface keeps them on every node and mark, shows them, and keeps block moves, page breaks and
    `EditorAdapter.insert` inside a column. A paste keeps what the allow-list allows, and only classes the document defines.
- ec2a249: The editor works like a word processor with block cards.
  
  - `<astl-toolbar>`, part of `<astl-editor>`: the text style menu, bold, italic, underline, link, the two lists, undo and redo, the host's featured inserts as buttons (`featured`, from `defineEditor` or the element; `@astl/astrolabe` features text, gap, closed question, ordering, sort into groups and picture) and "More", the insert menu in a searchable popover. One tab stop with the arrow keys; a press never moves the cursor. Its groups wrap into rows, the inserts on a row of their own; only under 30rem (a phone) is it one row that scrolls sideways.
  - Block cards in the TipTap surface: each block's head gives its number, type and points, with buttons to move it up or down and delete it (one undo step each, said on the status line), and "Add block" ends each page. Chips show their answer with an icon and "+N"; an option's correct marker is a toggle before its text, and "Add option" follows the last one. A card whose block has errors or warnings is dashed, in the colour of its worst issue, and says them under its head without the page ("Gap 1 has no answer."). Each page's head says "Page 2 of 3", and its title field has the visible label "Page title".
  - Hosts theme the surface with `--astl-editor-*` custom properties: the sheet (corners, padding, border, focus ring), the cards (corners, padding), the card with the cursor (a ring, its kicker's colour), the kickers' size, the chips, the correct marker and the option rows (reference/editor.md, "Theming the surface").
  - `label.text` ("{label}: {text}") names the insert menu's entries, the issues, the chips and the markers, so a screen reader says "Gap: The student types a word or a number." with no space before the colon.
  - `EditorAdapter` has optional capabilities: `format` and `formatState`, `undo` and `redo`, `moveBlock` and `removeBlock`, `getCursor` and `onCursorChange`, `selectedText`, `focus`, and `insert(html, { replaceSelection })`. Adapters without them keep working; their controls are left out.
  - `authoring.outline(source)` lists each page's blocks with their points and issue counts; `authoring.describe(issue, source)` names a component as the author sees it, never by its id (a block component by its block's number on its page, "Question 2 on page 1", a component in text by its number among its type), and with `{ page: false }` (`DescribeOptions`) without its page ("Question 2"), for a host that shows the page apart; a template's `{{selection}}` takes the selected text (a gap made from a word).
  - `<astl-editor>`: `ready` and `astl-editor-ready`, `preview()`, `panels` (an empty list leaves the side column to the host's own `<astl-inspector>`).
  - `@astl/astrolabe/editor` exports `createAuthoring` and its types; importing it in Node touches no DOM.
  - The TipTap surface's stylesheet comes with the surface: `<astl-editor>`'s first load no longer carries it.
  
  Breaking: `<astl-editor>` has no `insert-menu` or `tools` part (the menu is the toolbar's `more-menu`, the types' commands are toolbar buttons), and the inspector's heading names the type only, with the id in its `data-id`. The messages `surface.flag` and `surface.chip.title` give way to `label.text`, `surface.pageTitleName` is gone (the title field is named by its label and the page number), and `surface.pageNumber` takes `{pages}`.
- cfa6485: The editor reads like a word processor: one flowing text per page, with its elements framed.
  
  - The TipTap surface frames each block component, with a label tab at the frame's top start: the type's icon, its name in bold and a summary of its items and points ("Closed question · 4 items · 1 pt", "4 elementy · 1 pkt"), never an id. Text runs are unframed. The frame with the cursor is in the accent, its tab filled; a frame with issues is dashed in the colour of the worst one and says them under its tab, without the page.
  - The inspector's head gives the type and "Move up", "Move down" and "Delete" for the block component with the cursor (the adapter's `moveBlock` and `removeBlock`, left out without them): one undo step each, said in the editor's live region.
  - The toolbar, in order: text style, bold, italic, underline, link, lists; the featured inserts, "Elements" (every component, "Picture", "Page break") and "Templates" (the starters), two searchable popovers whose entries have an icon, a name and a line on what they do; "Mark word"; the view switch; undo and redo. `openMenu('elements' | 'templates')` opens a menu; `<astl-insert-menu>` takes `groups`.
  - The insert menus' lines are a catalog of their own per type (`messages/menu/<locale>.json`, `<type>MenuMessages`, all of them in `builtInMenuMessages` of `@astl/components/menu-messages`), which the editors load when a menu first opens: the `menuMessages` option of `defineEditor` and `createAuthoring`, and `authoring.loadMenuMessages()`. Every built-in component and starter has a one-line description in English and Polish.
  - Pages can be deleted: `removePage(id)`, optional in `EditorAdapter` and in the TipTap adapter, deletes a page and everything on it, the cursor at the start of the page before (of the next one for the first page), one undo step; `false` for the only page or an unknown id. Each page head of the TipTap surface has a "Delete page" button while there are other pages, and the status message says "Deleted page 2".
  - A status line under the toolbar (`part="status-line"`) counts the elements and points and says "Ready to share", or how many errors and warnings there are. It is not a live region.
  - Views: `<astl-editor>` has `view` (`visual`, `source` or a host view) and `views` (the host's `{ name, label }`, an option, an attribute in JSON or a property); `source` shows the document's HTML in a monospace text area (`part="source"`), applied on the way back and kept, with its errors listed, while it has errors; a host view shows the `view-{name}` slot. Each change dispatches `astl-editor-view` (`detail: { view }`, bubbles, composed).
  
  Breaking:
  
  - The block cards are gone: no card heads, points fields, move and delete buttons on the surface, no "Add block" and no `astl-add-block` event.
  - The surface hooks `--astl-editor-card-radius`, `--astl-editor-card-padding` and `--astl-editor-card-current-ring` are `--astl-editor-frame-radius`, `--astl-editor-frame-padding` and `--astl-editor-frame-current-ring`; `--astl-editor-card-current-kicker` is gone.
  - `<astl-toolbar>`: "More" is "Elements" and "Templates"; `openMore()` is `openMenu(menu)`; the parts `more` and `more-menu` are `insert` and `insert-menu`, the icon part `icon-more` is `icon-add`.
  - `DEFAULT_FEATURED` is empty: `@astl/astrolabe` features no inserts; pass `featured` to get buttons back.
  - The kit's messages `toolbar.more`, `surface.blockTitle`, `surface.pointsField`, `surface.pointsUnit`, `surface.moveUp`, `surface.moveDown`, `surface.remove` and `surface.addBlock` are gone; `editor.description` and the starters' `template.*.description` moved from each type's `messages/<locale>.json` to `messages/menu/<locale>.json`.
- 6a4f220: The first release on npm, under the scope `@astl`: `@astl/astrolabe` with everything on by default, and the single packages it is built from, all at one version.
- 871b57a: `<astl-mark-words>` takes an optional `<astl-prompt>` before its passage, with inline formatting, shown above the hint as the prompt of every other block type. Passages without one are valid and look as before (the hint now sits in a legend, as everywhere). For type authors: a child of a rich block (`content: 'flow'`) declared with `place: 'lead'` comes first, before the content, and nowhere else (`PLACEMENT_INVALID`); the TipTap surface edits it as a node before the content. The notebook look sets it in the book face, as the other prompts.

### Patch Changes

- 47b19e2: `<astl-crossword>`: squares shrink to 32 px (was 36 px) before the grid scrolls, so a 20-column grid fits a 760 px player and narrow screens scroll less. A square still holds its number at 14 px above its letter, on a line of its own, and the verdict icon in a square scales with it so it never meets a two-digit number.
- bac3ecb: An empty `<astl-drop>` sits on the sentence's baseline again, as a filled one does (it rode about 6 px high), and every field in running text (gap, select, drop) keeps a hair of room before the comma or full stop after it.
- ae90305: `<astl-image-drop>` with its zones in the list under the picture: an empty zone is as wide as an empty drop past its number, so it reads as a place to fill rather than a bare number.
- 1609051: `<astl-select variant="search">` after a check: out of focus, the picked option shows whole and wrapped, its last line on the sentence's baseline, as the dropdown list already did. Before, a long option stayed cut with an ellipsis ("the process in which wa..."), so the student could not read the answer the verdict marked. While the field has the focus it is one line again, as before.
- 36059aa: `<astl-true-false>` in a narrow column (a layout's column, a phone): the two buttons share the row in equal halves while both names fit whole and stack one per row when they do not. A name no longer hyphenates or breaks inside a word unless that word alone is wider than the row; before, the pair stayed side by side, so its names broke ("Praw|da") or the buttons spilled over the statement's border. Both buttons are as wide as the wider name (in its selected weight). Statements from 36rem are unchanged.
- Updated dependencies [402924c]
- Updated dependencies [97e412c]
- Updated dependencies [ec2a249]
- Updated dependencies [ba91084]
- Updated dependencies [cfa6485]
- Updated dependencies [4611aeb]
- Updated dependencies [6a4f220]
- Updated dependencies [c500ae1]
- Updated dependencies [871b57a]
- Updated dependencies [3a4945c]
- Updated dependencies [64af38f]
  - @astl/core@0.1.0
  - @astl/engine@0.1.0
  - @astl/player@0.1.0
