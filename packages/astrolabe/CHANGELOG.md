# @astl/astrolabe

## 0.40.0

### Minor Changes

- 9004f6d: The time left of a test (a policy with a `deadline`) counts hours ("2:41:07") and stays on the screen while the page
  scrolls: at the head of the panel beside the card, over the buttons of the bar on a narrow player, in a bar of its own
  where a view has neither. Its last five minutes are in the colours of a warning, with an edge in high contrast and forced
  colours, and the result of a test that the time handed in begins with "Time is up. Your answers have been handed in." The
  clock is a new part, `timer`, and no longer in the `header`; it loads only with a policy that has a deadline.

### Patch Changes

- Updated dependencies [9004f6d]
  - @astl/player@0.40.0
  - @astl/components@0.40.0
  - @astl/editor@0.40.0
  - @astl/editor-tiptap@0.40.0
  - @astl/server@0.40.0
  - @astl/core@0.40.0
  - @astl/engine@0.40.0
  - @astl/tokens@0.40.0

## 0.39.1

### Patch Changes

- 4d77db2: The table of contents beside the card (`page-nav="contents"`) shows the page the student is on. A list taller than the
  screen kept its place when the page changed, so the current row could be out of sight; it now scrolls to the row by
  itself, into the part of the list that is on the screen, with reference sheets and a scratchpad beside it too, and never
  moves the page. Between two pages it stays where the student scrolled it.
- 5104b17: A crossword in rows (`layout="rows"`) fits its lines to a new width without the browser's "ResizeObserver loop" error,
  which came when its page was turned to and could show in a host's error monitoring. Students saw nothing of it.
- fb40155: A word of a crossword is wrong only with every square of it filled. After a check, one with a square still empty says "No
  answer" at its clue and counts so in the result, whatever letters the words that cross it left there: a student who had
  written three words across saw the words down, which nobody had started, marked as mistakes. The points are as they were.
  The same holds for the parts of a component of your own (`groups()` in its definition).
- 0d5e94a: A host page's rules for common class names no longer reach a chart or a diagram on the editing surface. The surface draws
  them in the page's own DOM, and the parts of the drawings had names such as `title`, `value`, `bar` and `box`: a page
  with `.title { font-family: … }` set the title of an axis in its own face, and one with a progress bar's
  `.bar { height: 4px }` drew every bar as a line. Those classes carry the library's prefix now (`astl-chart-bar`,
  `astl-diagram-box`). The player was never affected, since its content stands in a shadow root.
- f66a545: The icon of a frame stands beside the words of its title on a phone too. A title too long for one line left its icon
  alone on a line of its own, above the words; now the words wrap beside it. Titles that fit on a line, and tags, are where
  they were.
- 3513d1a: A select with buttons (`variant="buttons"`) in a sentence on a narrow screen: when its buttons take several rows, its box
  is as wide as the widest row, and what follows it (a full stop, its verdict, its "?") stands right after the last row.
  The box used to span the whole line, with the full stop alone at the far edge, beside the first row.
- 253cb6a: The arrow keys in a table on the editing surface go where they point. Up and down go to the cell over or under, in the
  same column, with merged cells counted and the caption over every column; they used to go to the next or the previous
  cell of the source. Left and right go through the cells in reading order, as before, and now also into the table from
  the text before it, which they used to jump over, and out of it from its first cell. Past the table's edge the caret
  goes to the text beside it; where there is none, it stands beside the table and what is typed becomes a paragraph.
- Updated dependencies [4d77db2]
- Updated dependencies [5104b17]
- Updated dependencies [fb40155]
- Updated dependencies [0d5e94a]
- Updated dependencies [f66a545]
- Updated dependencies [3513d1a]
- Updated dependencies [253cb6a]
  - @astl/player@0.39.1
  - @astl/components@0.39.1
  - @astl/engine@0.39.1
  - @astl/editor-tiptap@0.39.1
  - @astl/tokens@0.39.1
  - @astl/editor@0.39.1
  - @astl/server@0.39.1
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
- dbabc35: An author can say that a hint matters more than the others: `<astl-hint importance="key">` (`normal` is the default), on a
  question, a task or a page.
  
  - Students see it stronger, with a star, and named "Important hint 2", from the button that offers it to its label once it
    is given; screen readers say it too. Its order and its cost stay as they were.
  - For a host's stylesheet: `hint-key`, `hint-label-key`, `hint-button-key` and `hint-star`, beside the parts every hint has
    (`preview-*` on `<astl-editor>`).
  - In the authoring kit: "Importance" beside a hint's cost in the card, and in the box of a page's or a task's hint.
  - The view says it in `hint-importance="normal key"`, one word for each hint, only where one of them is `key`. An unknown
    value is the warning `ATTRIBUTE_INVALID`, and reads as `normal`.
- 222e2fb: Margin notes: `<astl-note for="scale">` is a hint, a tip, a list of things to get ready or an explanation beside what it is
  about.
  
  - With room beside the text (a player of 1012px and over at 100% text) the card grows by a margin and the note stands in
    it, level with what it is about and joined to it by an arrow; the text stays as wide as it was. With less room it stands
    in the text, right after what it is about. The player has the custom state `margin-notes` while the margin is there.
  - `for` is the id of what the note is about, on its page: a question, a task, or a paragraph, a picture, a cell or words in
    a `<span>`, which may have an `id` for a note. Without it a note stands beside the block before it. `kind="hint"`,
    `"tip"` or `"materials"` gives it a heading, `palette` a colour. A note whose `for` nothing on the page has gets the
    warning `NOTE_TARGET_UNKNOWN`.
  - A note holds what a step holds, questions too; screen readers read it right after what it is about (`aria-details`).
  - In the editor: "Margin note" in "Layout", about what is selected. The surface says on each note what it points at and
    keeps the tie while the author types, splits, cuts and pastes. The note's form has its kind, its colour and what it
    points at (`EditorStyles.note`, `editNote`, `noteTargetName`).
  - An `id` that no note names still goes from any other element with `ATTRIBUTE_REMOVED`.
  - The strings and the look of notes load with the views that have them. An older player does not know the element: upgrade
    the player with the engine, or before it.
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
- 97b232a: What to do next, by the score: `<astl-score-bands>` holds a text for each band of scores (`<astl-score-band min max>`,
  whole percentages), by the points of the whole document or, with `score="page"`, of the page it stands on.
  
  - Students get the text for their score with the result: in the result card after a hand-in, a check of everything or,
    in practice, once every question has its result; for a page in its row, after its own Check. Screen readers say it with
    the result.
  - The texts are in the answer key (`AnswerKey.scoreBands`), as help is; the view only says that there is some. A checker
    sends the one for the score as `advice`, wherever it sends the points: `CheckResponse`, `SubmitResponse`. The check that
    gives the last question its result says so (`CheckRequest.complete`).
  - In the editor: "Advice by score" in "Elements" puts a box on the page, with a bar of the bands, where each begins and
    ends, and its text. Scores in two bands or in none are said at once.
  - New issue codes: `SCORE_BANDS_OVERLAP`, `SCORE_BAND_RANGE_INVALID` and `SCORE_BANDS_DUPLICATE` are errors,
    `SCORE_BANDS_GAP` and `SCORE_BANDS_UNGRADED` warnings.
  - For a host's stylesheet: `advice` and `advice-icon` (`preview-*` on `<astl-editor>`). For its own insert menu:
    `insertScoreBands(adapter)`.
  - Upgrade the grader with the player or before it: an older one sends no advice.
- 10d2d52: Speech bubbles: `<astl-bubble speaker="Ola">` is what one person or character says; several in a row are a conversation.
  
  - A bubble holds what a paragraph holds, questions in the text too. A picture it opens with, or a figure its author drew,
    is who speaks: round, beside the bubble, over the name. `side="end"` puts them on the other side, on a phone too, and
    in large text on a phone they stand over their words; `palette` colours the bubble.
  - Screen readers say who speaks, then the words as a quotation. A bubble with no name and no picture that tells gets the
    warning `BUBBLE_SPEAKER_MISSING`.
  - In the editor: "Speech bubble" in "Layout". Enter goes on with the answer, on the other side and in the look of the last
    bubble there; Enter in an empty bubble ends the dialogue. The bubble's form has the name, the picture, the side and the
    colour (`EditorStyles.bubble`, `editBubble`).
  - The strings and the look of bubbles load with the views that have them. An older player does not know the element: upgrade
    the player with the engine, or before it.
- 5262df9: Points a teacher gives open answers are part of the result, and until then it says how many wait.
  
  - `AttemptPolicy.teacherPoints`: a hand-in's result has `openPoints` then, how many points wait and what each open answer
    with a rubric is worth. An answer that waits is never `incorrect`, and `passed` and the advice by score stay out while
    its points could still change them.
  - `engine.grade(key, answers, { hintsUsed, external })` counts the points a teacher gave (`ExternalScores`) in the score,
    the maximum and those of the page. It throws for points nobody could give. Without `external` a result is as it was.
  - `gradeSubmission` grades a kept submission once more and gives the whole response, as the hand-in did.
  - The player says "2 points wait for your teacher." in the result and what is at stake under each answer, then what the
    teacher gave. `response` on `<astl-player>` shows what a hand-in brought, for answers handed in before or graded again
    since; `load()` takes it too.
  - For a host's stylesheet: `teacher-points` with `teacher-points-waiting` or `teacher-points-given` (`preview-*` on
    `<astl-editor>`).
  - A grading case of a fixture may have `external` and `expect.waiting`.
  - A policy without `teacherPoints` changes nothing. With it, upgrade the grader with the player or before it: an older one
    sends no such points, and an older player shows none.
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

- a5741cc: `openBrief` says who speaks in a conversation: the line of a speech bubble begins with the name (`Ola: Is it an oak?`).
  Before, whoever grades an answer about it had the words alone.
- 2131ea8: A degree sign that follows nothing is one sign in both spellings, `°` and `^\circ`: as the base of a power it no longer
  grades `{^\circ}^3` as another answer than `{°}^3`.
- d1cb190: A gap in a speech bubble, a label or any other box as wide as its words has its own size, in Safari too. It was squeezed
  into the room the words left: a field for a whole sentence was four letters wide, on a line of its own.
- 8a29957: In the editor, a press on the tab with a component's name selects the component, so its settings open. So does a press on
  the line under a task that says what only the settings hold, such as the numbers of a written calculation. Neither did
  anything before.
- b4f4300: Words that stand in a step without a paragraph keep together, with a bold word or a picture in its place among them, in
  every look of steps and on a phone. Before, each such part stood by itself in the looks `pictures` and `strip`, and a
  step of a strip with plain words alone lost its card.
- b5704e1: The fields of one step (or of what steps list to get ready) that no Check element has share an automatic Check after the
  last of them, as anywhere else on a page and as the editor shows it. Before, each had a Check of its own there.
- 3266291: The editor's surface in high contrast (`theme="hc"`) draws frames, tasks, steps, tables, diagrams, charts and hand-drawn
  marks as the player does: what a soft colour or a shadow says in the other themes is a line there. Before, a highlighted
  word looked like any other, and a soft frame had no edge.
- Updated dependencies [a5741cc]
- Updated dependencies [386decc]
- Updated dependencies [2131ea8]
- Updated dependencies [e3fe0de]
- Updated dependencies [d1cb190]
- Updated dependencies [dbabc35]
- Updated dependencies [222e2fb]
- Updated dependencies [b16f6e7]
- Updated dependencies [c4df787]
- Updated dependencies [97b232a]
- Updated dependencies [8a29957]
- Updated dependencies [10d2d52]
- Updated dependencies [b4f4300]
- Updated dependencies [b5704e1]
- Updated dependencies [3266291]
- Updated dependencies [5262df9]
- Updated dependencies [023e949]
  - @astl/engine@0.39.0
  - @astl/components@0.39.0
  - @astl/core@0.39.0
  - @astl/editor@0.39.0
  - @astl/editor-tiptap@0.39.0
  - @astl/player@0.39.0
  - @astl/tokens@0.39.0
  - @astl/server@0.39.0

## 0.38.0

### Minor Changes

- 384338f: The author chooses where a scratchpad is, and a typed function draws its graph on it.
  
  - **The default changes.** With `<astl-player scratchpad>` an exercise has one scratchpad for all of it again, at hand on
    every page and the student's alone, whether its tasks are numbered or not. `<astl-doc scratchpad="off">` leaves it out.
  - **A task has one of its own where it says so:** `<astl-task scratchpad>`, with the one for the whole exercise or
    without. It stands at the foot of the task and is handed in with the answers, as 0.37 had one at every numbered task;
    for that write it on each of them, and `scratchpad="off"` on the document. What a student drew on the scratchpad of a
    task in 0.37 stays there, is handed in and goes with "Start over".
  - Each says whose it is: the one for the whole exercise "Only for you", in a test "Not graded", a task's that it is
    handed in with the answers.
  - **Graphs on the scratchpads:** a formula typed for axes draws its graph, as on a board with `graphs`. Write
    `<astl-doc scratchpad-graphs="off">` where drawing the graph is the task.
  - The views of documents that say none of this stay as they were, and their hashes with them. Another value of any of
    these is `ATTRIBUTE_INVALID`.
  - In the editor a task's card has "Scratchpad for this task", the document's card "Scratchpad for the whole exercise"
    and "Graphs on the scratchpad".

### Patch Changes

- 90b6524: `<astl-inspector>`: the grading of an open answer is in the card of its question alone. The card of a task around a
  question with a rubric showed an empty "Grading" as well, and what an author added there was written into the task, where
  no rubric may be.
- dce9266: `<astl-long-answer>`: a drawing in the text stays where a whole list goes from beside it. Enter with all of the list
  selected did nothing and threw an error in the page. Backspace, Delete and a cut left the drawing picked, so the next
  Backspace took it away, a paste replaced it, and what was typed went on the other side of it. An empty line takes the
  place of the list now, with the caret on it.
- Updated dependencies [90b6524]
- Updated dependencies [384338f]
- Updated dependencies [dce9266]
  - @astl/editor@0.38.0
  - @astl/core@0.38.0
  - @astl/engine@0.38.0
  - @astl/player@0.38.0
  - @astl/components@0.38.0
  - @astl/editor-tiptap@0.38.0
  - @astl/server@0.38.0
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
- b95ee39: A scratchpad for every numbered task: with `<astl-player scratchpad>` each has a drawing board of its own, where an
  exercise had one for all of it. An exercise without numbered tasks keeps that one, and an attempt begun with it keeps it
  too.
  
  - Its button stands at the foot of the task, beside its Check, and is a small picture of the scratchpad once there is
    something on it. The board opens beside the card, or over the whole window with what the task says above it.
  - What is on them goes with the hand-in, as a photo of the paper would: `SubmitRequest.scratchpads`, a drawing by the
    place of its task. No check has it and it gives no points. `@astl/server` stores it (`Submission.scratchpads`), and a
    server that does not know the field leaves it aside. A hand-in stays within the size a server takes: a scratchpad that
    would not fit stays out.
  - After the hand-in and in a review it stands under its task, large, with nothing to change on it. A task with something
    on its scratchpad does not count as empty.
  - `Snapshot.scratchpads` and `persist` keep them, `getScratchpads(slot?)` gives them to a host, and `openBrief(view, key,
    answers, slot, { scratchpads })` puts that of an open answer's task in its brief.
  - New parts: `task-scratchpad`, `task-scratchpad-button` and `task-scratchpad-title`.

### Patch Changes

- Updated dependencies [31f0dc8]
- Updated dependencies [4ed7025]
- Updated dependencies [97e37bc]
- Updated dependencies [b95ee39]
  - @astl/components@0.37.0
  - @astl/core@0.37.0
  - @astl/engine@0.37.0
  - @astl/player@0.37.0
  - @astl/server@0.37.0
  - @astl/editor@0.37.0
  - @astl/editor-tiptap@0.37.0
  - @astl/tokens@0.37.0

## 0.36.0

### Minor Changes

- f86e279: Open answers for whoever grades them, a person or a language model that a host asks: `@astl/astrolabe/brief`
  (`@astl/engine/brief`). Astrolabe itself calls no model.
  
  - `openBrief(view, key, answers, slot)` gives an open answer as JSON together with its question, the page before it, the
    model answer, the criteria with their points and the grader's note. Every text has the signs of formatted answers, its
    formulas in LaTeX, those of the question too. A drawing is the list of its texts and formulas in the order they are
    read, then its axes, graphs, shapes and lines; `brief.drawing` holds what `drawingSvg` needs for its picture.
  - `OPEN_REPLY_SCHEMA` is the JSON Schema of a reply: for each criterion a sentence, whether it is met, and points for a
    teacher; words for the student without points; how sure the model is, and what a person should look at.
  - `readOpenReply(reply, brief)` lets through only a reply to that brief, and keeps points between 0 and what the
    criterion is worth. `replyJson(text)` is the JSON object in a model's text, its LaTeX mended, for a reply of any other
    shape.
  - The guide "Grade open answers with a model" has an example of each, what to say in the prompt, and what to mind before
    a student's words leave your server.
  
  A brief holds the model answer: like the key, it never goes to a student's browser.
- 2b543ed: Places for a host's own element at an open answer, for a tool that helps to grade it.
  
  - A child of `<astl-player>` with `slot="open-<slot id>"` shows under that question, after its model answer and criteria.
    The place comes with the rubric, so a question without one has none.
  - A child of `<astl-inspector>` with `slot="rubric"` shows at the head of an open answer's "Grading" (`<astl-rubric-form>`
    has it as `start`).
  - `loadRubricForm()` resolves with `setRubric(adapter, id, { modelAnswer, criteria })`, which writes what such a tool
    proposes into the question, with the texts as a brief has them (`openBrief`).
  - `authoring.preview(source)` gives the `metadata` of its view too: which answers are open, and what theirs are worth.

### Patch Changes

- 2b978eb: A formula's absolute value closes after an exponent, an index or a root that is a function's name (`|x^ln|2`), typed as
  well as in braces. Before, a typed one was read as not closed, while the LaTeX kept of it was read as complete.
- Updated dependencies [2b978eb]
- Updated dependencies [f86e279]
- Updated dependencies [2b543ed]
  - @astl/core@0.36.0
  - @astl/engine@0.36.0
  - @astl/editor@0.36.0
  - @astl/player@0.36.0
  - @astl/components@0.36.0
  - @astl/editor-tiptap@0.36.0
  - @astl/server@0.36.0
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

- a98c94a: Absolute values inside one another are read as they are written, in a formula gap, a drawn formula and a graph: in
  `||x|-1|` the second bar closed the first, with an empty box between them, and `|2|x|-3|` was |2|·x·|−3|. Where LaTeX
  says which side a bar is (`\left|`, `\right|`), that counts.
- Updated dependencies [8a39ba4]
- Updated dependencies [a98c94a]
  - @astl/core@0.35.0
  - @astl/engine@0.35.0
  - @astl/player@0.35.0
  - @astl/components@0.35.0
  - @astl/editor@0.35.0
  - @astl/editor-tiptap@0.35.0
  - @astl/server@0.35.0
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
  - @astl/server@0.34.0
  - @astl/player@0.34.0
  - @astl/components@0.34.0
  - @astl/editor@0.34.0
  - @astl/editor-tiptap@0.34.0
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

- Updated dependencies [fdf456c]
- Updated dependencies [85de573]
- Updated dependencies [1f03752]
- Updated dependencies [0f5a133]
- Updated dependencies [cb24c84]
- Updated dependencies [b0c356d]
- Updated dependencies [2bd4d44]
- Updated dependencies [bdc8203]
  - @astl/components@0.33.0
  - @astl/player@0.33.0
  - @astl/core@0.33.0
  - @astl/editor@0.33.0
  - @astl/engine@0.33.0
  - @astl/editor-tiptap@0.33.0
  - @astl/tokens@0.33.0
  - @astl/server@0.33.0

## 0.32.0

### Minor Changes

- c68ca4f: Attributes that list values: `type: 'tokens'` in a manifest, for one or more of its `values` with spaces between them
  (`tools="draw text"`). The engine checks them (`ATTRIBUTE_INVALID`), an element reads them with `tokensAttribute(name)`, and
  the inspector shows a checkbox per value, of which one stays ticked (`control: 'checkboxes'`, `CheckboxesFieldModel`).
  An inspector of your own needs a control for the new kind of field.
- 40b0527: Answers that are drawings: a slot kind `drawing`, kept for the teacher like an open answer and never graded, at most
  100,000 characters.
  
  - The answer is a scene in the format `drawing/1` (lines of the pen, straight lines, arrows, figures, texts and
    formulas), never a bitmap; the reference describes it field by field.
  - A new entry, `@astl/astrolabe/drawing`: `readDrawing` and `writeDrawing` (`@astl/core/drawing`), and `drawingSvg`
    (`@astl/engine/drawing`), which gives a drawing as an SVG document, in Node as in a browser, for a teacher's list or a
    report.
  - `isStorable(value, kind)` of `@astl/engine` says whether an answer may be kept: within its slot kind's length, and a
    drawing for a drawing slot. `@astl/server` stores nothing else.
  - Grading protocol: request bodies may take 1 MiB (`MAX_REQUEST_BYTES`, 256 KiB before), so check the limits of a proxy
    in front of your grader. A check no longer carries the answers of ungraded types (open answers): they go with the
    hand-in.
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
- 425ed0f: `<astl-player persist>` brings back all of a student's work after a reload or a closed tab, and says so.
  
  - The order they saw comes back too (options, cards, rows), also where the host starts an attempt with a new `seed` at
    every visit: `Snapshot.seed`, which `getSnapshot()` and `astl-snapshot` have now. Such an attempt goes on with the
    answers and has its checks to itself; after a hand-in it begins empty, and so does a test of what was an exercise.
  - What was typed last is kept: a snapshot goes out as the page goes out of sight, not only 300 ms after a change.
  - A line above the card says when the work was saved and offers "Start over" to the next student at a shared computer
    (part `saved`).
  - Work nobody touched for 30 days goes. A full storage lets go of the oldest work of other exercises.
  - Where the browser keeps nothing, a notice says so once there is work to lose (`astl-error` with the code `not_saved`).
  
  "Start over" asks first where it would take a written or drawn answer or a scratchpad. A double press on "Hand in" no
  longer answers the question about empty answers too, which handed a test in by accident. `scratchpad` and `page-nav` set
  while a view loads apply to it.
- 89d378b: `<astl-player scratchpad>`: a scratchpad for the student, one drawing board for the whole exercise, at hand on every page
  as the reference sheets are.
  
  - It opens beside the card and stays in view while the page scrolls, or over the whole window where the player has no
    room for both, as on a phone. What the student was reading stays where it was on the screen.
  - What is on it is no answer: it is never checked nor handed in. It is in the snapshot (`Snapshot.scratchpad`), so
    `persist` and a host that stores snapshots keep it over a reload. "Start over" empties it, a step to take back.
  - It works in a test and after the hand-in too.
  - For hosts: the state `scratchpad` while it is open beside the card, to give the player more room, and the parts
    `scratchpad`, `scratchpad-title` and `scratchpad-button`. The buttons over the card stand in a row that stays at the top
    of the screen (`contents-bar`).
  - Off by default, in a module of its own: a player without the attribute loads none of it.
  
  The table of contents and the reference sheets keep their place while the player is hidden, in a tab panel say.
- 80953d5: Answers that are formatted text: a slot kind `writing`, kept for the teacher like an open answer and never graded, at
  most 20,000 characters.
  
  - The answer is a text anyone can read as it is, a line for each paragraph, with bold, italics, underlining, lists and
    formulas in LaTeX written with a few signs; the reference describes them one by one. Every string is an answer.
  - A new entry, `@astl/astrolabe/writing`: `readWriting` and `writeWriting` between the answer and its lines and
    `writingWords`, their number of words (`@astl/core/writing`), and `writingHtml` (`@astl/engine/writing`), which gives
    an answer as HTML with MathML, in Node as in a browser, for a teacher's list or a report.

### Patch Changes

- 04f8e07: A formula a student types draws the sign of a number close to it after another sign too: `x = -5` and `2*-3` have no wide
  gap after the minus any more.
- 38a42bf: A reference sheet that comes to the page late, as its module does on a slow connection, is laid out like any other: a
  table wider than the sheet fades where it goes on and is a stop of the keyboard, and text on lined paper stands on the
  lines.
- 08a3601: A press counts where the player's bar of buttons covers a part of what it is on: a button half under the bar, or an
  answer below another one that is under it. The focus a press brings scrolled the page before the release, so the button
  or the answer had moved from under the pointer and got no click. What a key moves the focus to still comes out from
  under the bar.
- 8f9a2a1: The inspector leaves nothing behind that it no longer shows: a setting that rules others out (`unless` in a field's
  descriptor) takes their values away as an author sets it, so no issue names a field that is not there. The checkboxes of
  a list of values can all be unticked where the list is not required, and a text of several lines has a text area
  (`multiline` in the descriptor). An inspector of your own finds both in its models: `CheckboxesFieldModel.required` and
  `TextFieldModel.multiline`.
- c7773c8: A tap right after a quick swipe counts in Chrome on Android too. A line drawn through a word search, an item of an
  ordered list, a marker on a timeline and an author's zone on a picture were taken for a scroll, and the next tap was
  spent on stopping it. A marker on a timeline, and the letter of a placed card, now follow a finger at once, with no long
  press. From a locked word search, ordered list or timeline a finger scrolls the page.
- 34caf7f: Words on a fill show under forced colours (Windows contrast themes): the tooltip of the help's round buttons, the title
  of a frame that stands on its edge as a pill or a tab, and the view the authors' toolbar is in were empty boxes there.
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
  - @astl/editor@0.32.0
  - @astl/server@0.32.0
  - @astl/components@0.32.0
  - @astl/tokens@0.32.0
  - @astl/editor-tiptap@0.32.0

## 0.31.2

### Patch Changes

- d273bea: A formula with many fractions or roots one in another is read at once: every level used to take twice the time of the
  one in it, for a student's answer as for an author's. A source of over 2000 characters is no longer read; it counts as a
  formula that cannot be read (`too-deep`).
- Updated dependencies [d273bea]
  - @astl/core@0.31.2
  - @astl/components@0.31.2
  - @astl/editor@0.31.2
  - @astl/editor-tiptap@0.31.2
  - @astl/engine@0.31.2
  - @astl/player@0.31.2
  - @astl/server@0.31.2
  - @astl/tokens@0.31.2

## 0.31.1

### Patch Changes

- 3e4de2f: A second `defineEditor` call keeps the `latex`, `groundColors`, `featured` and `menuMessages` of the first one: it put
  the defaults back, and with them a new surface into every editor on the page. So a page can pass a
  `lazyLatexConverter()` of its own once, and check again when it has loaded.
- Updated dependencies [4e8a085]
  - @astl/core@0.31.1
  - @astl/engine@0.31.1
  - @astl/editor@0.31.1
  - @astl/components@0.31.1
  - @astl/editor-tiptap@0.31.1
  - @astl/player@0.31.1
  - @astl/server@0.31.1
  - @astl/tokens@0.31.1

## 0.31.0

### Patch Changes

- Updated dependencies [84aba73]
- Updated dependencies [df9237b]
- Updated dependencies [3ce924b]
- Updated dependencies [9c47f97]
- Updated dependencies [f80d4e8]
- Updated dependencies [4ec8901]
- Updated dependencies [366b511]
  - @astl/components@0.31.0
  - @astl/editor-tiptap@0.31.0
  - @astl/core@0.31.0
  - @astl/engine@0.31.0
  - @astl/player@0.31.0
  - @astl/editor@0.31.0
  - @astl/server@0.31.0
  - @astl/tokens@0.31.0

## 0.30.3

### Patch Changes

- Updated dependencies [fcb3580]
  - @astl/player@0.30.3
  - @astl/components@0.30.3
  - @astl/editor@0.30.3
  - @astl/editor-tiptap@0.30.3
  - @astl/server@0.30.3
  - @astl/core@0.30.3
  - @astl/engine@0.30.3
  - @astl/tokens@0.30.3

## 0.30.2

### Patch Changes

- Updated dependencies [2b97525]
  - @astl/player@0.30.2
  - @astl/components@0.30.2
  - @astl/editor@0.30.2
  - @astl/editor-tiptap@0.30.2
  - @astl/server@0.30.2
  - @astl/core@0.30.2
  - @astl/engine@0.30.2
  - @astl/tokens@0.30.2

## 0.30.1

### Patch Changes

- Updated dependencies [4843030]
- Updated dependencies [6c13426]
- Updated dependencies [ac095df]
- Updated dependencies [f65f8e5]
- Updated dependencies [7058a84]
- Updated dependencies [bcc7e4d]
- Updated dependencies [ea17a9f]
- Updated dependencies [6824ed1]
  - @astl/components@0.30.1
  - @astl/player@0.30.1
  - @astl/editor-tiptap@0.30.1
  - @astl/editor@0.30.1
  - @astl/server@0.30.1
  - @astl/core@0.30.1
  - @astl/engine@0.30.1
  - @astl/tokens@0.30.1

## 0.30.0

### Patch Changes

- Updated dependencies [3728f9f]
  - @astl/core@0.30.0
  - @astl/editor-tiptap@0.30.0
  - @astl/components@0.30.0
  - @astl/editor@0.30.0
  - @astl/engine@0.30.0
  - @astl/player@0.30.0
  - @astl/server@0.30.0
  - @astl/tokens@0.30.0

## 0.29.2

### Patch Changes

- Updated dependencies [afd58c7]
  - @astl/components@0.29.2
  - @astl/core@0.29.2
  - @astl/editor@0.29.2
  - @astl/editor-tiptap@0.29.2
  - @astl/engine@0.29.2
  - @astl/player@0.29.2
  - @astl/server@0.29.2
  - @astl/tokens@0.29.2

## 0.29.1

### Patch Changes

- Updated dependencies [a966f73]
  - @astl/core@0.29.1
  - @astl/components@0.29.1
  - @astl/editor@0.29.1
  - @astl/editor-tiptap@0.29.1
  - @astl/engine@0.29.1
  - @astl/player@0.29.1
  - @astl/server@0.29.1
  - @astl/tokens@0.29.1

## 0.29.0

### Patch Changes

- Updated dependencies [7182fbb]
- Updated dependencies [0d80dcf]
  - @astl/core@0.29.0
  - @astl/editor@0.29.0
  - @astl/editor-tiptap@0.29.0
  - @astl/player@0.29.0
  - @astl/components@0.29.0
  - @astl/engine@0.29.0
  - @astl/server@0.29.0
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
  - @astl/components@0.28.0
  - @astl/editor@0.28.0
  - @astl/editor-tiptap@0.28.0
  - @astl/server@0.28.0
  - @astl/tokens@0.28.0

## 0.27.1

### Patch Changes

- Updated dependencies [6116148]
  - @astl/components@0.27.1
  - @astl/core@0.27.1
  - @astl/editor@0.27.1
  - @astl/editor-tiptap@0.27.1
  - @astl/engine@0.27.1
  - @astl/player@0.27.1
  - @astl/server@0.27.1
  - @astl/tokens@0.27.1

## 0.27.0

### Patch Changes

- Updated dependencies [562a6ea]
- Updated dependencies [c93c3f6]
  - @astl/components@0.27.0
  - @astl/core@0.27.0
  - @astl/player@0.27.0
  - @astl/editor@0.27.0
  - @astl/editor-tiptap@0.27.0
  - @astl/engine@0.27.0
  - @astl/server@0.27.0
  - @astl/tokens@0.27.0

## 0.26.2

### Patch Changes

- Updated dependencies [190cea0]
- Updated dependencies [e40286d]
  - @astl/engine@0.26.2
  - @astl/player@0.26.2
  - @astl/components@0.26.2
  - @astl/tokens@0.26.2
  - @astl/editor@0.26.2
  - @astl/editor-tiptap@0.26.2
  - @astl/server@0.26.2
  - @astl/core@0.26.2

## 0.26.1

### Patch Changes

- Updated dependencies [cd32c55]
  - @astl/player@0.26.1
  - @astl/tokens@0.26.1
  - @astl/components@0.26.1
  - @astl/editor@0.26.1
  - @astl/editor-tiptap@0.26.1
  - @astl/server@0.26.1
  - @astl/core@0.26.1
  - @astl/engine@0.26.1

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

### Patch Changes

- Updated dependencies [36d9737]
  - @astl/core@0.26.0
  - @astl/engine@0.26.0
  - @astl/tokens@0.26.0
  - @astl/player@0.26.0
  - @astl/editor@0.26.0
  - @astl/editor-tiptap@0.26.0
  - @astl/components@0.26.0
  - @astl/server@0.26.0

## 0.25.1

### Patch Changes

- Updated dependencies [8124769]
  - @astl/editor-tiptap@0.25.1
  - @astl/components@0.25.1
  - @astl/core@0.25.1
  - @astl/editor@0.25.1
  - @astl/engine@0.25.1
  - @astl/player@0.25.1
  - @astl/server@0.25.1
  - @astl/tokens@0.25.1

## 0.25.0

### Patch Changes

- Updated dependencies [4e089ba]
  - @astl/core@0.25.0
  - @astl/engine@0.25.0
  - @astl/tokens@0.25.0
  - @astl/player@0.25.0
  - @astl/editor@0.25.0
  - @astl/editor-tiptap@0.25.0
  - @astl/components@0.25.0
  - @astl/server@0.25.0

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
  - @astl/components@0.24.0
  - @astl/editor@0.24.0
  - @astl/editor-tiptap@0.24.0
  - @astl/engine@0.24.0
  - @astl/server@0.24.0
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
  - @astl/components@0.23.0
  - @astl/editor@0.23.0
  - @astl/editor-tiptap@0.23.0
  - @astl/player@0.23.0
  - @astl/server@0.23.0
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
  - @astl/components@0.22.0
  - @astl/editor-tiptap@0.22.0
  - @astl/tokens@0.22.0
  - @astl/editor@0.22.0
  - @astl/server@0.22.0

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
  - @astl/components@0.21.0
  - @astl/editor@0.21.0
  - @astl/editor-tiptap@0.21.0
  - @astl/server@0.21.0
  - @astl/tokens@0.21.0

## 0.20.0

### Patch Changes

- Updated dependencies [9fecb4f]
  - @astl/player@0.20.0
  - @astl/editor@0.20.0
  - @astl/editor-tiptap@0.20.0
  - @astl/components@0.20.0
  - @astl/server@0.20.0
  - @astl/core@0.20.0
  - @astl/engine@0.20.0
  - @astl/tokens@0.20.0

## 0.19.6

### Patch Changes

- Updated dependencies [652468c]
  - @astl/player@0.19.6
  - @astl/editor@0.19.6
  - @astl/editor-tiptap@0.19.6
  - @astl/components@0.19.6
  - @astl/server@0.19.6
  - @astl/core@0.19.6
  - @astl/engine@0.19.6
  - @astl/tokens@0.19.6

## 0.19.5

### Patch Changes

- Updated dependencies [f4f1342]
- Updated dependencies [f89b084]
- Updated dependencies [1035ab7]
  - @astl/player@0.19.5
  - @astl/components@0.19.5
  - @astl/editor@0.19.5
  - @astl/editor-tiptap@0.19.5
  - @astl/server@0.19.5
  - @astl/core@0.19.5
  - @astl/engine@0.19.5
  - @astl/tokens@0.19.5

## 0.19.4

### Patch Changes

- Updated dependencies [3d8bdbb]
  - @astl/player@0.19.4
  - @astl/components@0.19.4
  - @astl/editor@0.19.4
  - @astl/editor-tiptap@0.19.4
  - @astl/server@0.19.4
  - @astl/core@0.19.4
  - @astl/engine@0.19.4
  - @astl/tokens@0.19.4

## 0.19.3

### Patch Changes

- Updated dependencies [cc13c3f]
  - @astl/components@0.19.3
  - @astl/core@0.19.3
  - @astl/editor@0.19.3
  - @astl/editor-tiptap@0.19.3
  - @astl/engine@0.19.3
  - @astl/player@0.19.3
  - @astl/server@0.19.3
  - @astl/tokens@0.19.3

## 0.19.2

### Patch Changes

- Updated dependencies [397a1f3]
- Updated dependencies [3af4dab]
  - @astl/player@0.19.2
  - @astl/components@0.19.2
  - @astl/editor@0.19.2
  - @astl/editor-tiptap@0.19.2
  - @astl/server@0.19.2
  - @astl/core@0.19.2
  - @astl/engine@0.19.2
  - @astl/tokens@0.19.2

## 0.19.1

### Patch Changes

- Updated dependencies [d03a27b]
- Updated dependencies [f11078d]
- Updated dependencies [d25bb1b]
  - @astl/components@0.19.1
  - @astl/core@0.19.1
  - @astl/editor@0.19.1
  - @astl/editor-tiptap@0.19.1
  - @astl/engine@0.19.1
  - @astl/player@0.19.1
  - @astl/server@0.19.1
  - @astl/tokens@0.19.1

## 0.19.0

### Patch Changes

- Updated dependencies [4d2c019]
- Updated dependencies [e70eae6]
  - @astl/player@0.19.0
  - @astl/components@0.19.0
  - @astl/core@0.19.0
  - @astl/editor@0.19.0
  - @astl/engine@0.19.0
  - @astl/editor-tiptap@0.19.0
  - @astl/server@0.19.0
  - @astl/tokens@0.19.0

## 0.18.1

### Patch Changes

- Updated dependencies [7fec17b]
- Updated dependencies [e9648a7]
  - @astl/player@0.18.1
  - @astl/tokens@0.18.1
  - @astl/components@0.18.1
  - @astl/editor@0.18.1
  - @astl/editor-tiptap@0.18.1
  - @astl/server@0.18.1
  - @astl/core@0.18.1
  - @astl/engine@0.18.1

## 0.18.0

### Patch Changes

- Updated dependencies [d590307]
- Updated dependencies [9238b67]
  - @astl/player@0.18.0
  - @astl/editor@0.18.0
  - @astl/editor-tiptap@0.18.0
  - @astl/components@0.18.0
  - @astl/server@0.18.0
  - @astl/core@0.18.0
  - @astl/engine@0.18.0
  - @astl/tokens@0.18.0

## 0.17.0

### Patch Changes

- Updated dependencies [6c62454]
  - @astl/components@0.17.0
  - @astl/core@0.17.0
  - @astl/editor@0.17.0
  - @astl/tokens@0.17.0
  - @astl/editor-tiptap@0.17.0
  - @astl/engine@0.17.0
  - @astl/player@0.17.0
  - @astl/server@0.17.0

## 0.16.0

### Patch Changes

- Updated dependencies [dfc39d5]
- Updated dependencies [21a6797]
- Updated dependencies [20d8e6c]
- Updated dependencies [20d8e6c]
  - @astl/tokens@0.16.0
  - @astl/player@0.16.0
  - @astl/components@0.16.0
  - @astl/editor@0.16.0
  - @astl/editor-tiptap@0.16.0
  - @astl/server@0.16.0
  - @astl/core@0.16.0
  - @astl/engine@0.16.0

## 0.15.0

### Patch Changes

- Updated dependencies [f5823e3]
  - @astl/player@0.15.0
  - @astl/components@0.15.0
  - @astl/editor@0.15.0
  - @astl/editor-tiptap@0.15.0
  - @astl/server@0.15.0
  - @astl/core@0.15.0
  - @astl/engine@0.15.0
  - @astl/tokens@0.15.0

## 0.14.1

### Patch Changes

- Updated dependencies [35ed471]
  - @astl/player@0.14.1
  - @astl/components@0.14.1
  - @astl/editor@0.14.1
  - @astl/editor-tiptap@0.14.1
  - @astl/server@0.14.1
  - @astl/core@0.14.1
  - @astl/engine@0.14.1
  - @astl/tokens@0.14.1

## 0.14.0

### Patch Changes

- Updated dependencies [db8fa94]
  - @astl/player@0.14.0
  - @astl/core@0.14.0
  - @astl/components@0.14.0
  - @astl/editor@0.14.0
  - @astl/editor-tiptap@0.14.0
  - @astl/server@0.14.0
  - @astl/engine@0.14.0
  - @astl/tokens@0.14.0

## 0.13.0

### Patch Changes

- Updated dependencies [35372d6]
  - @astl/core@0.13.0
  - @astl/engine@0.13.0
  - @astl/tokens@0.13.0
  - @astl/player@0.13.0
  - @astl/editor@0.13.0
  - @astl/editor-tiptap@0.13.0
  - @astl/components@0.13.0
  - @astl/server@0.13.0

## 0.12.2

### Patch Changes

- Updated dependencies [563dbca]
  - @astl/tokens@0.12.2
  - @astl/components@0.12.2
  - @astl/editor@0.12.2
  - @astl/editor-tiptap@0.12.2
  - @astl/player@0.12.2
  - @astl/server@0.12.2
  - @astl/core@0.12.2
  - @astl/engine@0.12.2

## 0.12.1

### Patch Changes

- Updated dependencies [179fa9b]
- Updated dependencies [2622e4c]
- Updated dependencies [fb23e86]
- Updated dependencies [2a49f59]
- Updated dependencies [4d843be]
  - @astl/components@0.12.1
  - @astl/player@0.12.1
  - @astl/tokens@0.12.1
  - @astl/editor@0.12.1
  - @astl/editor-tiptap@0.12.1
  - @astl/server@0.12.1
  - @astl/core@0.12.1
  - @astl/engine@0.12.1

## 0.12.0

### Patch Changes

- Updated dependencies [340b244]
  - @astl/core@0.12.0
  - @astl/tokens@0.12.0
  - @astl/player@0.12.0
  - @astl/editor@0.12.0
  - @astl/editor-tiptap@0.12.0
  - @astl/components@0.12.0
  - @astl/engine@0.12.0
  - @astl/server@0.12.0

## 0.11.1

### Patch Changes

- Updated dependencies [f907547]
  - @astl/editor-tiptap@0.11.1
  - @astl/components@0.11.1
  - @astl/core@0.11.1
  - @astl/editor@0.11.1
  - @astl/engine@0.11.1
  - @astl/player@0.11.1
  - @astl/server@0.11.1
  - @astl/tokens@0.11.1

## 0.11.0

### Patch Changes

- Updated dependencies [9ddd0b7]
  - @astl/core@0.11.0
  - @astl/engine@0.11.0
  - @astl/player@0.11.0
  - @astl/tokens@0.11.0
  - @astl/components@0.11.0
  - @astl/editor@0.11.0
  - @astl/editor-tiptap@0.11.0
  - @astl/server@0.11.0

## 0.10.0

### Patch Changes

- Updated dependencies [a308fb8]
- Updated dependencies [25dd94f]
  - @astl/core@0.10.0
  - @astl/player@0.10.0
  - @astl/components@0.10.0
  - @astl/editor@0.10.0
  - @astl/editor-tiptap@0.10.0
  - @astl/engine@0.10.0
  - @astl/server@0.10.0
  - @astl/tokens@0.10.0

## 0.9.0

### Patch Changes

- Updated dependencies [21ae82f]
  - @astl/core@0.9.0
  - @astl/editor@0.9.0
  - @astl/components@0.9.0
  - @astl/editor-tiptap@0.9.0
  - @astl/engine@0.9.0
  - @astl/player@0.9.0
  - @astl/server@0.9.0
  - @astl/tokens@0.9.0

## 0.8.0

### Patch Changes

- Updated dependencies [33d162e]
- Updated dependencies [10b5c29]
  - @astl/engine@0.8.0
  - @astl/player@0.8.0
  - @astl/editor-tiptap@0.8.0
  - @astl/tokens@0.8.0
  - @astl/core@0.8.0
  - @astl/editor@0.8.0
  - @astl/components@0.8.0
  - @astl/server@0.8.0

## 0.7.0

### Minor Changes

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

### Patch Changes

- Updated dependencies [f106f68]
- Updated dependencies [f6e720d]
- Updated dependencies [8ae6707]
- Updated dependencies [0f89c80]
  - @astl/components@0.7.0
  - @astl/tokens@0.7.0
  - @astl/core@0.7.0
  - @astl/engine@0.7.0
  - @astl/player@0.7.0
  - @astl/editor@0.7.0
  - @astl/editor-tiptap@0.7.0
  - @astl/server@0.7.0

## 0.6.0

### Patch Changes

- Updated dependencies [839e146]
- Updated dependencies [9f84f15]
  - @astl/core@0.6.0
  - @astl/engine@0.6.0
  - @astl/player@0.6.0
  - @astl/tokens@0.6.0
  - @astl/components@0.6.0
  - @astl/editor@0.6.0
  - @astl/editor-tiptap@0.6.0
  - @astl/server@0.6.0

## 0.5.1

### Patch Changes

- Updated dependencies [bfcc51b]
- Updated dependencies [206c693]
  - @astl/core@0.5.1
  - @astl/engine@0.5.1
  - @astl/components@0.5.1
  - @astl/editor@0.5.1
  - @astl/editor-tiptap@0.5.1
  - @astl/player@0.5.1
  - @astl/server@0.5.1
  - @astl/tokens@0.5.1

## 0.5.0

### Patch Changes

- Updated dependencies [a749b74]
- Updated dependencies [fc06f74]
- Updated dependencies [0f09d0b]
  - @astl/core@0.5.0
  - @astl/engine@0.5.0
  - @astl/player@0.5.0
  - @astl/tokens@0.5.0
  - @astl/components@0.5.0
  - @astl/editor@0.5.0
  - @astl/editor-tiptap@0.5.0
  - @astl/server@0.5.0

## 0.4.4

### Patch Changes

- Updated dependencies [b374609]
  - @astl/editor@0.4.4
  - @astl/core@0.4.4
  - @astl/components@0.4.4
  - @astl/editor-tiptap@0.4.4
  - @astl/engine@0.4.4
  - @astl/player@0.4.4
  - @astl/server@0.4.4
  - @astl/tokens@0.4.4

## 0.4.3

### Patch Changes

- Updated dependencies [4996246]
- Updated dependencies [92f19e6]
- Updated dependencies [d05dd34]
  - @astl/player@0.4.3
  - @astl/editor-tiptap@0.4.3
  - @astl/components@0.4.3
  - @astl/editor@0.4.3
  - @astl/server@0.4.3
  - @astl/core@0.4.3
  - @astl/engine@0.4.3
  - @astl/tokens@0.4.3

## 0.4.2

### Patch Changes

- Updated dependencies [366b3d0]
  - @astl/editor@0.4.2
  - @astl/editor-tiptap@0.4.2
  - @astl/components@0.4.2
  - @astl/core@0.4.2
  - @astl/engine@0.4.2
  - @astl/player@0.4.2
  - @astl/server@0.4.2
  - @astl/tokens@0.4.2

## 0.4.1

### Patch Changes

- Updated dependencies [f882033]
  - @astl/editor-tiptap@0.4.1
  - @astl/components@0.4.1
  - @astl/core@0.4.1
  - @astl/editor@0.4.1
  - @astl/engine@0.4.1
  - @astl/player@0.4.1
  - @astl/server@0.4.1
  - @astl/tokens@0.4.1

## 0.4.0

### Minor Changes

- 69856ce: A host lays out the editor's toolbar and page heads without a release of its own. `toolbarLayout` (a `defineEditor` option and an `<astl-editor>` property; `layout` on `<astl-toolbar>`) names the toolbar's items and their order, with `TOOLBAR_ITEMS` and `DEFAULT_TOOLBAR_LAYOUT` to extend or restrict. Every toolbar button is a part of its own, `button-<name>`, which `<astl-editor>` exports as `toolbar-button-<name>`. Children with `slot="toolbar-start"` or `slot="toolbar-end"` sit at the ends of the toolbar's bar, each with its own tab stop. `pageActions` (option, property and `page-actions` attribute; `PAGE_ACTIONS`; also an option of `astrolabeExtensions`) chooses the buttons of the page heads, live, and each of them has `data-action`. `<astl-editor>` keeps `--astl-editor-toolbar-block-size` on itself and has a `toolbar` getter; the toolbar's `popupOpen` says whether a popup is open, and an Escape that closes one, or the picture dialog, no longer reaches a host's keydown listener on the editor. With none of these set, the editor looks and works as before.

### Patch Changes

- Updated dependencies [69856ce]
  - @astl/editor@0.4.0
  - @astl/editor-tiptap@0.4.0
  - @astl/components@0.4.0
  - @astl/core@0.4.0
  - @astl/engine@0.4.0
  - @astl/player@0.4.0
  - @astl/server@0.4.0
  - @astl/tokens@0.4.0

## 0.3.3

### Patch Changes

- Updated dependencies [cc4a95d]
- Updated dependencies [268750f]
  - @astl/player@0.3.3
  - @astl/editor@0.3.3
  - @astl/editor-tiptap@0.3.3
  - @astl/components@0.3.3
  - @astl/server@0.3.3
  - @astl/core@0.3.3
  - @astl/engine@0.3.3
  - @astl/tokens@0.3.3

## 0.3.2

### Patch Changes

- Updated dependencies [3e2e7f6]
  - @astl/player@0.3.2
  - @astl/components@0.3.2
  - @astl/editor@0.3.2
  - @astl/editor-tiptap@0.3.2
  - @astl/server@0.3.2
  - @astl/core@0.3.2
  - @astl/engine@0.3.2
  - @astl/tokens@0.3.2

## 0.3.1

### Patch Changes

- Updated dependencies [83f0eed]
- Updated dependencies [8026e49]
  - @astl/editor@0.3.1
  - @astl/editor-tiptap@0.3.1
  - @astl/player@0.3.1
  - @astl/components@0.3.1
  - @astl/server@0.3.1
  - @astl/core@0.3.1
  - @astl/engine@0.3.1
  - @astl/tokens@0.3.1

## 0.3.0

### Patch Changes

- Updated dependencies [c85c3b9]
  - @astl/core@0.3.0
  - @astl/engine@0.3.0
  - @astl/server@0.3.0
  - @astl/player@0.3.0
  - @astl/components@0.3.0
  - @astl/editor@0.3.0
  - @astl/editor-tiptap@0.3.0
  - @astl/tokens@0.3.0

## 0.2.3

### Patch Changes

- Updated dependencies [4498fa4]
  - @astl/editor@0.2.3
  - @astl/editor-tiptap@0.2.3
  - @astl/core@0.2.3
  - @astl/components@0.2.3
  - @astl/engine@0.2.3
  - @astl/player@0.2.3
  - @astl/server@0.2.3
  - @astl/tokens@0.2.3

## 0.2.2

### Patch Changes

- Updated dependencies [f86ccf1]
  - @astl/editor@0.2.2
  - @astl/editor-tiptap@0.2.2
  - @astl/components@0.2.2
  - @astl/core@0.2.2
  - @astl/engine@0.2.2
  - @astl/player@0.2.2
  - @astl/server@0.2.2
  - @astl/tokens@0.2.2

## 0.2.1

### Patch Changes

- Updated dependencies [8ce6118]
  - @astl/editor@0.2.1
  - @astl/editor-tiptap@0.2.1
  - @astl/components@0.2.1
  - @astl/core@0.2.1
  - @astl/engine@0.2.1
  - @astl/player@0.2.1
  - @astl/server@0.2.1
  - @astl/tokens@0.2.1

## 0.2.0

### Patch Changes

- Updated dependencies [d3b80e3]
  - @astl/core@0.2.0
  - @astl/engine@0.2.0
  - @astl/player@0.2.0
  - @astl/editor@0.2.0
  - @astl/editor-tiptap@0.2.0
  - @astl/tokens@0.2.0
  - @astl/components@0.2.0
  - @astl/server@0.2.0

## 0.1.4

### Patch Changes

- Updated dependencies [8d3dc51]
  - @astl/tokens@0.1.4
  - @astl/editor@0.1.4
  - @astl/editor-tiptap@0.1.4
  - @astl/components@0.1.4
  - @astl/player@0.1.4
  - @astl/server@0.1.4
  - @astl/core@0.1.4
  - @astl/engine@0.1.4

## 0.1.3

### Patch Changes

- Updated dependencies [8b0f9f6]
- Updated dependencies [8b0f9f6]
- Updated dependencies [8b0f9f6]
  - @astl/editor-tiptap@0.1.3
  - @astl/editor@0.1.3
  - @astl/components@0.1.3
  - @astl/core@0.1.3
  - @astl/engine@0.1.3
  - @astl/player@0.1.3
  - @astl/server@0.1.3
  - @astl/tokens@0.1.3

## 0.1.2

### Patch Changes

- Updated dependencies [8b65594]
- Updated dependencies [8b65594]
- Updated dependencies [8b65594]
  - @astl/editor@0.1.2
  - @astl/editor-tiptap@0.1.2
  - @astl/core@0.1.2
  - @astl/components@0.1.2
  - @astl/engine@0.1.2
  - @astl/player@0.1.2
  - @astl/server@0.1.2
  - @astl/tokens@0.1.2

## 0.1.1

### Patch Changes

- 2f8247b: Shorter npm description for @astl/astrolabe and keywords for all packages.
- Updated dependencies [2f8247b]
  - @astl/components@0.1.1
  - @astl/core@0.1.1
  - @astl/editor@0.1.1
  - @astl/editor-tiptap@0.1.1
  - @astl/engine@0.1.1
  - @astl/player@0.1.1
  - @astl/server@0.1.1
  - @astl/tokens@0.1.1

## 0.1.0

### Minor Changes

- 402924c: A document can be a book: `<astl-doc lang="en" kind="book">`. `kind` is how it shows, never how it grades: `exercise` (the default, as before) one page at a time; `book` two pages side by side (1-2, 3-4, ...) once the player is at least 56rem wide, where "Next" and "Back" turn a spread with a short slide (none under reduced motion or forced colours) and the counter says "Pages 1-2 of 5"; narrower, one page at a time. Another value is `ATTRIBUTE_INVALID`. The compiled view and `Metadata.kind` carry the kind only when it is not `exercise`, so views and metadata of existing content stay byte for byte as they were. `DOC_KINDS`, `DocKind` and `DEFAULT_DOC_KIND` are exported from `@astl/core`. Example: `examples/book`.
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
- ba91084: `<astl-editor>` is laid out by its host: columns, bands and two states for a frame; page titles are optional.
  
  - The work row (`part="work"`) takes two host slots: `start`, a column before the surface, and `end`, a column after the surface and the side column. A column is there only while its slot has elements (no track, no gap); from 48rem they are columns, below it `start` is above the surface and `end` below it; in another view both are hidden. Like the side column they stay in view (`--astl-editor-sticky-top`, default `--astl-space-4`, which the side column uses too) and scroll on their own when taller than the window. `--astl-editor-layout-gap` is the space between the toolbar, the status line, the work row and the preview. New parts `work`, `start` and `end`.
  - The toolbar's icon-only buttons also have the part `icon-button`, the view switch `views`, its options `view` and the rule between groups `separator` (an element now, not a border of the group; it is drawn the same), exported by `<astl-editor>` as `toolbar-icon-button`, `toolbar-views`, `toolbar-view` and `toolbar-separator`.
  - Frames: the hooks `--astl-editor-frame-border-width`, `--astl-editor-frame-current-border-width` (the frame keeps its size when the cursor comes in), `--astl-editor-frame-tab-background`, `--astl-editor-frame-tab-ink` and `--astl-editor-frame-tab-border` draw a rest state and the cursor's; defaults are today's look, a frame with issues keeps its dashed colour, the tab with the cursor stays the accent. The frame with the cursor has `data-astl-current` in the light DOM, for a host that draws a line from it.
  - Page titles are optional. A page without a label shows its number and a small "Add title" button before "Join with page n" and "Delete page"; it shows the field (placeholder "Page title", named "Title of page 2", no visible label) and focuses it, and an empty field goes again on blur without changing the document. With a label, the field has a "Remove title" button: one undo step, the focus moves to "Add title", the notice line says "Removed the title of page 2". New hooks `--astl-editor-page-number-{font-family,size,letter-spacing,text-transform}` and `--astl-editor-page-title-{font-family,size,weight}`. New messages `surface.pageAddTitle`, `surface.pageRemoveTitle`, `surface.pageTitleOf` and `surface.pageTitleRemoved`.
  - The player's generated "Page n" heading (a page without a label in a view of several pages) is visually hidden, still a heading in the accessibility tree that takes the focus; labelled pages are unchanged.
  - The inspector's header shows the type's icon and name, the `id` in a monospace chip and icon buttons "Move up", "Move down" and "Delete" (their texts are the names and tooltips); under it the element's own issues as banners (icon, severity word, the sentence its frame shows). Parts `header`, `issue`, `field`, `label` and `id`. `--astl-inspector-columns` (default 1): with 2, selects, numbers and short texts sit side by side and everything else spans the row.
  
  Changed:
  
  - The inspector's per-element look field is "Element style" ("Styl elementu", message `inspector.styleTemplate`), not "Look" ("Wygląd").
  - On the surface the page head has no visible title label: `.astl-page-title` is gone and `.astl-page-field` is a `div` that holds the title field and "Remove title"; a page without a label has no title field until "Add title".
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
- 4611aeb: The editor gets styles. `EditorAdapter.style` is a new optional capability, implemented on the TipTap surface. The toolbar has font, size, text colour, highlight, alignment, spacing, a style menu and clear formatting; `defineEditor({ fonts })` sets its fonts. `<astl-style-form>` (with "Own CSS", which shows what the allow-list refused, and "Save as a style") and `<astl-style-rules>` load on first use, and `astl-style-open` lets a host show them in its own place. Pictures and figures show their position and width, with a corner handle and a field that write the same. The insert menu has a group "Layout". A component in a narrow column of the surface keeps its words whole (`--astl-editor-column-with-component`).
- 6a4f220: The first release on npm, under the scope `@astl`: `@astl/astrolabe` with everything on by default, and the single packages it is built from, all at one version.
- 45245e1: The editor's HTML view lays the source out for reading: each page, block, layout, column, list and component on a line of its own, indented by its level; a paragraph's text with its gaps and selects stays on one line as it was. White space goes only where Astrolabe, the editor and browsers ignore it, so the layout is the same document. The source the editor keeps and hands to the host (`value`) is unchanged, and only looking at the HTML, or laying it out another way, changes nothing: no change event, no undo step. The text area grows with the text where the browser supports `field-sizing`. The layout comes with the view's module, outside the editor's first load.
- c500ae1: Layouts get a toolbar button of their own, "Layout", and "Elements" no longer lists them. A layout can now be removed or changed once inserted: a tab over every layout (its commands in the same row while the cursor is in it) and the layout's style form have "Change layout" (the content stays), "Remove layout" (the columns go, their content stays in place) and "Delete with content" (asked first when it holds anything), and Backspace removes an empty one; `EditorStyles.layout()` and `EditorStyles.editLayout(edit)` (optional) do the same for any adapter. Exercises are placed and sized like pictures: position and width in their card, a handle on the frame edge away from the float and the position line in the tab row, text beside them in the player from 30rem and stacked below. `Placement` and `PLACEMENTS` name the positions (`PicturePosition` and `PICTURE_POSITIONS` stay, deprecated); `LAYOUT_SHAPES`, `LAYOUT_COLUMNS` and `splitPlacement` are new.
- 3d2f905: A layout has no tab over it on the surface any more, so the page keeps the place the student sees. While the cursor is in a layout's text (in no exercise or figure there), its columns' edges turn solid in the accent colour (as wide as before, so nothing moves) and it carries `data-astl-current` (class `astl-layout-current`), as the frame with the cursor does: a host shows the layout's settings beside the page and draws its line to it. The layout's style form starts with its commands, open, under "Columns" ("Change layout", "Remove layout", "Delete with content"); its style sections follow, closed.
- 871b57a: `<astl-mark-words>` takes an optional `<astl-prompt>` before its passage, with inline formatting, shown above the hint as the prompt of every other block type. Passages without one are valid and look as before (the hint now sits in a legend, as everywhere). For type authors: a child of a rich block (`content: 'flow'`) declared with `place: 'lead'` comes first, before the content, and nowhere else (`PLACEMENT_INVALID`); the TipTap surface edits it as a node before the content. The notebook look sets it in the book face, as the other prompts.
- 2e4cc4a: Pictures from the host's own library, and refusals in the host's words.
  
  - `pickPicture({ signal })`, an option of `createAuthoring` and `defineEditor` (type `PickPicture`), opens the host's picture library and resolves with `{ src, width?, height? }`, or `null` when the author closes it without one. The picture dialog offers "Choose from the library" beside the upload (alone without one), and so do the inspector's picture fields; the address must pass `urlPolicy`, or the dialog says the library returned an address the policy does not allow. The dialog closes while the library is open, keeping what the author typed, so a modal of the host's own takes the pointer and the keys; it opens again when the library settles, with the picture's address, size and preview, "Chosen from the library." and the focus on the alt text. `signal` aborts when the editor no longer waits (the dialog was asked for another picture or left the page, the field started another upload or pick). The note that pictures are added by address only shows only without both hooks. `Authoring.pickPicture` is the library, or `null`. New messages `picture.library`, `picture.picked`, `picture.pickFailed` and `picture.pickBlocked`.
  - `UploadRefused` (from `@astl/editor` and `@astl/astrolabe/editor`): an `uploadAsset` or `pickPicture` that rejects with it has its message, already in the editor's locale, shown as it is in the picture dialog, the picture fields and the inspector's `url` fields, instead of the generic failure text.
- 0e45514: The preview plays under the host's policy: `<astl-editor>` takes `previewPolicy` (null: `PRACTICE_POLICY`), `<astl-preview>` takes `policy`, and `Authoring.preview(source, { policy })` grades under it (`PreviewOptions`). A host whose students get less help than practice offers (an author turned hints off) previews what they get; a change plays a shown preview again. On the surface, the selects of help boxes are the kit's controls, and the card's hint cost has a short label ("Cost (% of the points)", named "Hint 2: cost" for assistive tech).
- 3a4945c: Ready styles, like a word processor's built-in ones. The style menu has a group "Ready styles" after "My styles", and the style form's named field a group of the same name: Note, Tip, Important, Definition, Example and Quote go on what the cursor is in, Highlight and Small print on the selected words. Picking one adds its `<astl-style>` rule to the document, labelled in the editor's language, and sets the class in one undo step; from then on it is one of "My styles", and a document with its own rule of that name keeps it. `defineEditor({ styles })` and `createAuthoring({ styles })` replace them (`[]`: none; type `EditorStylePreset`, default `DEFAULT_STYLES`, `Authoring.styles`), and a style the allow-list refuses throws. `EditorStyles.setClass(where, name, rule)` takes the rule of a ready style. The style menu scrolls when it is taller than the window.
- 5304924: `dist/cdn/astrolabe.standalone.js`: the player, the engine and the editor in one classic script (no `type="module"`, no chunks to fetch, the tokens added to the page), its exports on `window.Astrolabe`. Each GitHub release carries it under the same name.
- 64af38f: Help for students. Three elements of the content format, inside a graded component or on a page: `<astl-hint cost>` (hints on request, one at a time, each costing a share of the points), `<astl-explanation>` (under "Why?" after a check) and `<astl-feedback when="correct|incorrect|partial|omitted">` (a text by the verdict). Compiling moves them into the key (`AnswerKey.help`); the view keeps only what is offered (`hints`, `explanation`, `feedback`). `AttemptPolicy` gets optional `hints`, `checkScope`, `feedback` and `explanations`, whose defaults by mode (`helpPolicy`, `PRACTICE_POLICY`, `TEST_POLICY`) keep old hosts working. The protocol gets `check({ answers, element })` for one interaction, `feedback` and `explanations` on responses, and `POST /hint` (`Checker.hint`, `hints_not_allowed`, `hints_exhausted`); grading takes `hintsUsed`. The server binding serves all of it and records hints with `AttemptStore.recordHint`. The player loads its help module only for views with help: "Hint (1/2)" with the cost said first, "Check" of one interaction, a feedback box by the verdict, "Why?", a page's help at its foot. The editor's card has "Help for students" (hints with cost and order, the explanation, the four feedback texts), "Elements" has "Hint", "Explanation" and "Feedback", the surface shows labelled boxes, and the preview plays them in practice. New issues: `HINT_COST_INVALID`, `FEEDBACK_WHEN_INVALID`, `FEEDBACK_DUPLICATE`, `EXPLANATION_DUPLICATE`, `HELP_UNGRADED`, `HELP_EMPTY`.

### Patch Changes

- c912f91: The toolbar's menus and insert menus are compact.
  
  - Popovers have a light frame (`--astl-line`), `--astl-radius-m` corners and `--astl-space-2` inside.
  - Menus (paragraph style, font, size and the rest): less padding around and in the items, 2px between them; they keep `--astl-target-min`.
  - Insert menus ("Elements", "Templates", "Layouts"): no visible "Insert" title (the toolbar's button names the menu; the title is still the section's name), entries without a frame (a disabled one keeps its dashed frame), and the search with `--astl-space-2` around it.
  - `<astl-insert-menu>` with one group in `groups` shows that group's title to screen readers only.
- 7bd41aa: The picture dialog asks for the next picture with an empty alt text and caption: what the author typed for the last one no longer stays in those fields.
- b2a6d40: `<astl-editor>` keeps a host's sticky toolbar (`position: sticky` on `::part(toolbar)`) working: its bands are a column of flex items, not a grid, so the toolbar holds through the whole editor in every engine, not only within its grid row, and what the editor scrolls into view (the caret, a picked element or page) stops just below the toolbar instead of under it. The editor reference shows how.
- 2ac19c0: The TipTap adapter's `focus()` leaves a surface that already has the focus as it is. Called a frame after a host closes a panel, it no longer puts the cursor back where it was when the author has just clicked somewhere else.
- Updated dependencies [402924c]
- Updated dependencies [c912f91]
- Updated dependencies [97e412c]
- Updated dependencies [47b19e2]
- Updated dependencies [bac3ecb]
- Updated dependencies [ec2a249]
- Updated dependencies [ba91084]
- Updated dependencies [cfa6485]
- Updated dependencies [4611aeb]
- Updated dependencies [6a4f220]
- Updated dependencies [45245e1]
- Updated dependencies [ae90305]
- Updated dependencies [c500ae1]
- Updated dependencies [3d2f905]
- Updated dependencies [871b57a]
- Updated dependencies [2e4cc4a]
- Updated dependencies [7bd41aa]
- Updated dependencies [0e45514]
- Updated dependencies [3a4945c]
- Updated dependencies [1609051]
- Updated dependencies [b2a6d40]
- Updated dependencies [64af38f]
- Updated dependencies [2ac19c0]
- Updated dependencies [36059aa]
  - @astl/core@0.1.0
  - @astl/engine@0.1.0
  - @astl/player@0.1.0
  - @astl/editor@0.1.0
  - @astl/components@0.1.0
  - @astl/editor-tiptap@0.1.0
  - @astl/server@0.1.0
  - @astl/tokens@0.1.0
