# @astl/player

## 0.40.0

### Minor Changes

- 9004f6d: The time left of a test (a policy with a `deadline`) counts hours ("2:41:07") and stays on the screen while the page
  scrolls: at the head of the panel beside the card, over the buttons of the bar on a narrow player, in a bar of its own
  where a view has neither. Its last five minutes are in the colours of a warning, with an edge in high contrast and forced
  colours, and the result of a test that the time handed in begins with "Time is up. Your answers have been handed in." The
  clock is a new part, `timer`, and no longer in the `header`; it loads only with a policy that has a deadline.

### Patch Changes

- @astl/core@0.40.0
  - @astl/tokens@0.40.0

## 0.39.1

### Patch Changes

- 4d77db2: The table of contents beside the card (`page-nav="contents"`) shows the page the student is on. A list taller than the
  screen kept its place when the page changed, so the current row could be out of sight; it now scrolls to the row by
  itself, into the part of the list that is on the screen, with reference sheets and a scratchpad beside it too, and never
  moves the page. Between two pages it stays where the student scrolled it.
- 0d5e94a: A host page's rules for common class names no longer reach a chart or a diagram on the editing surface. The surface draws
  them in the page's own DOM, and the parts of the drawings had names such as `title`, `value`, `bar` and `box`: a page
  with `.title { font-family: … }` set the title of an axis in its own face, and one with a progress bar's
  `.bar { height: 4px }` drew every bar as a line. Those classes carry the library's prefix now (`astl-chart-bar`,
  `astl-diagram-box`). The player was never affected, since its content stands in a shadow root.
- 3513d1a: A select with buttons (`variant="buttons"`) in a sentence on a narrow screen: when its buttons take several rows, its box
  is as wide as the widest row, and what follows it (a full stop, its verdict, its "?") stands right after the last row.
  The box used to span the whole line, with the full stop alone at the far edge, beside the first row.
- Updated dependencies [0d5e94a]
- Updated dependencies [f66a545]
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

- b4f4300: Words that stand in a step without a paragraph keep together, with a bold word or a picture in its place among them, in
  every look of steps and on a phone. Before, each such part stood by itself in the looks `pictures` and `strip`, and a
  step of a strip with plain words alone lost its card.
- b5704e1: The fields of one step (or of what steps list to get ready) that no Check element has share an automatic Check after the
  last of them, as anywhere else on a page and as the editor shows it. Before, each had a Check of its own there.
- Updated dependencies [386decc]
- Updated dependencies [2131ea8]
- Updated dependencies [e3fe0de]
- Updated dependencies [dbabc35]
- Updated dependencies [222e2fb]
- Updated dependencies [b16f6e7]
- Updated dependencies [c4df787]
- Updated dependencies [97b232a]
- Updated dependencies [10d2d52]
- Updated dependencies [3266291]
- Updated dependencies [5262df9]
- Updated dependencies [023e949]
  - @astl/core@0.39.0
  - @astl/tokens@0.39.0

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

- Updated dependencies [384338f]
  - @astl/core@0.38.0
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
  - @astl/core@0.37.0
  - @astl/tokens@0.37.0

## 0.36.0

### Minor Changes

- 2b543ed: Places for a host's own element at an open answer, for a tool that helps to grade it.
  
  - A child of `<astl-player>` with `slot="open-<slot id>"` shows under that question, after its model answer and criteria.
    The place comes with the rubric, so a question without one has none.
  - A child of `<astl-inspector>` with `slot="rubric"` shows at the head of an open answer's "Grading" (`<astl-rubric-form>`
    has it as `start`).
  - `loadRubricForm()` resolves with `setRubric(adapter, id, { modelAnswer, criteria })`, which writes what such a tool
    proposes into the question, with the texts as a brief has them (`openBrief`).
  - `authoring.preview(source)` gives the `metadata` of its view too: which answers are open, and what theirs are worth.

### Patch Changes

- Updated dependencies [2b978eb]
  - @astl/core@0.36.0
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
  - @astl/tokens@0.34.0

## 0.33.0

### Minor Changes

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

### Patch Changes

- fdf456c: A formula being typed on a board or in a formatted answer stays in sight when its dock grows: once the field of
  formulas has come over a slow connection, and with the table of elements open. The dock covered it until the next
  letter.
- Updated dependencies [85de573]
- Updated dependencies [1f03752]
- Updated dependencies [cb24c84]
- Updated dependencies [b0c356d]
- Updated dependencies [2bd4d44]
- Updated dependencies [bdc8203]
  - @astl/core@0.33.0
  - @astl/tokens@0.33.0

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

### Patch Changes

- 38a42bf: A reference sheet that comes to the page late, as its module does on a slow connection, is laid out like any other: a
  table wider than the sheet fades where it goes on and is a stop of the keyboard, and text on lined paper stands on the
  lines.
- 08a3601: A press counts where the player's bar of buttons covers a part of what it is on: a button half under the bar, or an
  answer below another one that is under it. The focus a press brings scrolled the page before the release, so the button
  or the answer had moved from under the pointer and got no click. What a key moves the focus to still comes out from
  under the bar.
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
- Updated dependencies [ab74222]
- Updated dependencies [425ed0f]
- Updated dependencies [89d378b]
- Updated dependencies [8f9a2a1]
- Updated dependencies [34caf7f]
- Updated dependencies [80953d5]
  - @astl/core@0.32.0
  - @astl/tokens@0.32.0

## 0.31.2

### Patch Changes

- Updated dependencies [d273bea]
  - @astl/core@0.31.2
  - @astl/tokens@0.31.2

## 0.31.1

### Patch Changes

- Updated dependencies [4e8a085]
  - @astl/core@0.31.1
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

- 366b511: In a page that enlarges its text with `zoom`, the table of contents beside the card and the columns of the editor end
  at the screen's edge. They were taller than the screen by as much as the page was enlarged, so their last rows showed
  only at the end of the page.
- Updated dependencies [f80d4e8]
- Updated dependencies [4ec8901]
  - @astl/core@0.31.0
  - @astl/tokens@0.31.0

## 0.30.3

### Patch Changes

- fcb3580: A word after a picture and a no-break space (`<img …>&nbsp;headphones`) no longer breaks in two where it has a line of its own. A line may always end at a picture, and the space then went to the next line with the word: it pushed the word in, and one as wide as its line ("Germany" in a match on a phone) broke with no hyphen. The space now gives way there as it does between two words.
- @astl/core@0.30.3
  - @astl/tokens@0.30.3

## 0.30.2

### Patch Changes

- 2b97525: Words tied by a no-break space ("z&nbsp;kapturem", a sign and its word) that do not fit one line together no longer break
  in the middle of a word with no hyphen, as in a narrow card or a match on a phone ("z kapture / m"). The no-break space
  gives way there, and the next word goes to the next line whole; where the two fit one line, they stay together as before.
- @astl/core@0.30.2
  - @astl/tokens@0.30.2

## 0.30.1

### Patch Changes

- 4843030: A gap keeps its size in a box that has no width of its own (a speech bubble with `display: inline-block`, a box at a
  side). Such a box was as wide as its words alone: the gap was squeezed to a letter or so, the words broke for no reason,
  and letter boxes stood one under another. The box is now as wide as its words and its fields, and wraps only where its
  line has no room for them.
- 6c13426: A box in a line of text (a speech bubble with `display: inline-block`, a label with a padding or a border) stays one box
  when a gap, a drop or a select stands at its start or its end. It was drawn as two, with the field and its full stop
  alone in the second one. The text glued to the field still never parts from it, and its verdict and "?" show in the box.
- f65f8e5: On a phone a padding at the sides that an author writes gets smaller, never larger: it is at most 12px, and `padding: 0`
  or `padding: 4px` stays as written instead of growing to 12px. A padding at the top or the bottom alone adds none at the
  sides, so a list keeps its indent. A column of a table whose cells have an author's padding is as wide as its words,
  which ran into the next cell, and a padded word no longer wraps in a card or an inline block around it.
- 7058a84: A picture made small with a width in its `style` no longer leaves the room of its file around it: a sorting card, an
  inline block, a float or a column of a table is as wide around it as around one with the same `width` attribute. With a
  file of 320px drawn at 48px, a card was 384px wide instead of 112. A picture still shrinks to its place, whatever its
  `style` says, `max-width: none` included, which let one wider than its column run past it.
- @astl/core@0.30.1
  - @astl/tokens@0.30.1

## 0.30.0

### Patch Changes

- Updated dependencies [3728f9f]
  - @astl/core@0.30.0
  - @astl/tokens@0.30.0

## 0.29.2

### Patch Changes

- @astl/core@0.29.2
  - @astl/tokens@0.29.2

## 0.29.1

### Patch Changes

- Updated dependencies [a966f73]
  - @astl/core@0.29.1
  - @astl/tokens@0.29.1

## 0.29.0

### Patch Changes

- 0d80dcf: `<astl-formula-input>` fires `input` only for the author's changes: a `notation` its host sets no longer reports the
  text read again as typed, nor writes that text over a `value` set in the same update. The inspector reuses one field
  for the formula answers of two gaps, and selecting a chemistry gap after a maths one showed the maths gap's answer and
  wrote it into the chemistry gap's `answer`.
- Updated dependencies [7182fbb]
  - @astl/core@0.29.0
  - @astl/tokens@0.29.0

## 0.28.0

### Minor Changes

- 28cbf01: The maths palette of a formula field (a student's `type="math"` gap and the editor's formula dialog) gets a root of
  any degree, "ⁿ√" after the cube root ("Nth root", "Pierwiastek n-tego stopnia"): it writes `\sqrt[]{}` with the caret
  in the degree, and around a selection the selection under the root. The reader already took `\sqrt[n]{x}`, and a third
  root grades as the cube root key's.
- 1877a51: The chemistry palette's periodic table tints each element by its kind, as school tables do: alkali metals, alkaline
  earth metals, transition metals, other metals, metalloids, nonmetals, halogens, noble gases, lanthanoids and
  actinoids. Each key's tooltip names its kind ("metal alkaliczny"), a legend under the table names the ten with their
  swatches, and the tints are the kind's colour mixed into the theme's surface, so the ink keeps its contrast in every
  theme (7:1 in high contrast). A host sets the colours with `--astl-element-alkali` and its nine siblings.

### Patch Changes

- f6c2d71: The formula palette's signs draw their scripts as raised and lowered letters of the math face: the power's and the
  index's n, the charge's n+, logₐ's a, the root of any degree's n and the binomial's n and k. They were Unicode super-
  and subscript characters, which a host's math face may lack (a subset of it): the charge key showed in a fallback face.
- 84c08d6: A formula field's panel stands centred on its field and moved into the window, as wide as its palette needs, wherever
  the field is. It used to take only the room from the field's start to the window's end: on a phone, a field in the
  right half of the line got a panel 216 px wide with its tabs one under another and four signs to a row.
- Updated dependencies [bfb020f]
- Updated dependencies [5b715e4]
  - @astl/core@0.28.0
  - @astl/tokens@0.28.0

## 0.27.1

### Patch Changes

- @astl/core@0.27.1
  - @astl/tokens@0.27.1

## 0.27.0

### Minor Changes

- 562a6ea: Scratch fields: `<astl-gap scratch>` is the student's own working, such as the carry of a written multiplication above its digits. It takes no answer (one beside it is the new warning `GAP_SCRATCH_WITH_ANSWER` and never reaches the view), `width` sets its length (with `variant="boxes"`, that many boxes; one by default), and it keeps an open slot: no verdict, no points, no Check (a task's own Check and automatic Checks leave it out), no help, never unanswered at the hand-in. The player gives it no number among the fields, names it "Scratch field", leaves it out of a page's progress and draws it lighter than an answer field (no fill, muted text, the usual solid edge). The editor's gap card has "Scratch field (not graded)", which hides the answer, the alternatives, the example and the scoring (core's `text-list` field takes `unless` for that); its chip says "Not graded", and help cannot move into it.
- c93c3f6: Help for a whole task: `<astl-hint>`, `<astl-explanation>` and `<astl-feedback>` placed directly in a task with `check` are the task's. The view offers them on the task's own Check element and the key holds them by that Check's id with the questions it is for (`KeyHelp.elements`). The player shows one row at the task's end: "Check the task", how its questions came out, the hint's button and, after a check of the task, its explanation ("Explanation for this task") and its feedback by the questions' overall verdict. A task's hint costs its share on each of the task's questions. Help in a task without `check` could never show: it goes, with the new warning `TASK_HELP_UNCHECKED`. The editor keeps such help in the task (from the menu's "Hint", "Explanation" and "Feedback" with the cursor in the task) and moves it only into the task's questions. An exercise of many small fields (the digits of a written calculation) can now have one help instead of one on each field. Upgrade the grader before serving views with task help: an older one serves a task's hints for free and never sends its feedback or explanation.

### Patch Changes

- Updated dependencies [562a6ea]
- Updated dependencies [c93c3f6]
  - @astl/core@0.27.0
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
- Updated dependencies [e40286d]
  - @astl/tokens@0.26.2
  - @astl/core@0.26.2

## 0.26.1

### Patch Changes

- cd32c55: Charts read better. Where a line's series run close at a category, a number goes below its point (or further) rather
  than on another number or on the other series' point; every number keeps a halo of the ground, so a grid line or the
  paper under it never crosses it; a pictogram's row that wraps on a narrow screen keeps its number right after its last
  icon. A chart's caption shows as its title above the drawing whatever `data` says (behind "Show data" or hidden, the
  chart kept no title before), hidden from assistive technology, which hears the caption with the table. On the editor's
  surface a chart's drawing takes the chart's face (a named style, its own style), as the player's does.
- Updated dependencies [cd32c55]
  - @astl/tokens@0.26.1
  - @astl/core@0.26.1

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
  - @astl/tokens@0.26.0

## 0.25.1

### Patch Changes

- @astl/core@0.25.1
  - @astl/tokens@0.25.1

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

### Patch Changes

- Updated dependencies [4e089ba]
  - @astl/core@0.25.0
  - @astl/tokens@0.25.0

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
  - @astl/tokens@0.24.0

## 0.23.0

### Patch Changes

- Updated dependencies [bc6a70e]
  - @astl/core@0.23.0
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
  - @astl/tokens@0.21.0

## 0.20.0

### Minor Changes

- 9fecb4f: With `hint-position="top"` every help control with a question is a round button. A block question's explanation goes
  with the question as a field's does: an "i" right after its "?" at the end of its first line (alone there without
  hints), which keeps a room for each, opening the explanation above the question where its hints show, so no "Why?"
  stays in its row. A page's help, and a floated or placed question's, stays in its row, round there too: the hint's
  button after the Check, an "i" after it opening the explanation under them. The next hint comes from a round button
  with the "?"'s look and icon at the end of the last hint's note, its cost before it, in place of the "Hint 2 of 2" text
  button under the notes; it goes on into each new note, and the focus goes to the hint given. Each round button (the
  "?", the "i", the next hint's, the "×") says what it is in a tooltip while a mouse is over it or the keyboard's focus is
  on it, never on a touch: one popover per player in the top layer (part `help-tip`), anchored above its button with CSS
  anchor positioning, below it where the window has no room, never clipped, staying while the pointer goes on to it and
  going with Escape (WCAG 1.4.13); the buttons carry their words in `data-tip` in place of `title`. An explanation's name
  for screen readers is "Explanation (field 2)", "Explanation for this question" or "Explanation for this page", its
  note's label "Explanation". The editor and the preview forward the new part (`preview-help-tip`).

### Patch Changes

- @astl/core@0.20.0
  - @astl/tokens@0.20.0

## 0.19.6

### Patch Changes

- 652468c: With `hint-position="top"` the "?" asks for the first hint and then opens and closes the hints given, asking for
  nothing: the next hint, with its cost, comes from a button under them in the open box, so each hint is asked for, and
  its cost counted, once. A field's "i" opens and closes its explanation alike; both say so to screen readers
  (`aria-expanded`, and `aria-controls` once there is something to open). An open note has a "×" in its corner, named
  "Close the hint" or "Close the explanation" for screen readers, 24 px and taking presses on a 44 px square
  (`--astl-target-min`), with the part `hint-close` or `why-close` and the shared `help-close`; Escape closes it too
  while the focus is in it or on its "?" or "i". Either gives the focus back to that "?" or "i", and a closed note takes
  no room. The editor and the preview forward the new parts (`preview-hint-close`, ...).
- @astl/core@0.19.6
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
- 1035ab7: With `hint-position="top"`, a field's explanation goes with the field, as its hints do: once a check brings it, a
  small round "i" after the field's word (after its verdict, right after its "?"), named "Why? (field 2)" for screen
  readers, opens it under the field's line. Nothing takes room before that, and the rows under a run of fields no longer
  stack a "Why?" per field; the field keeps a room for its "i" as for its "?", so a field as wide as its line keeps both
  in it. A hint and an explanation are one thing to see, drawn by the same code and told apart only by their icon, their
  label and when they show: the "i" is the same button as the "?" and the explanation the same note as a hint given, so
  whatever a host sets for one it sets for the other (`hint-position`, `--astl-hint-size`, and the new shared parts
  `help-button`, `help-icon`, `help-offer`, `help-note`, `help-note-label`), each keeping its own parts too (the hint's
  as before; the explanation's `why-offer`, `why-button`, `why-icon`, `why`, `why-label`) and its own icon
  (`--astl-hint-icon`, `--astl-why-icon: bubble` for a speech bubble in place of the "i"). The editor's preview and
  `<astl-preview>` forward the new parts (`preview-help-note`, ...). Block questions keep their "Why?" in their row, a
  `help-note` too, and with `hint-position="row"` every explanation stays in its row, as before.
- @astl/core@0.19.5
  - @astl/tokens@0.19.5

## 0.19.4

### Patch Changes

- 3d8bdbb: An item drags by its picture as by its text, in every type that moves things (order, categorise, image-drop, match,
  the word bank, timeline): a mouse press on a picture in an item no longer lets the browser start its own drag of the
  picture, which took the pointer away and left the item where it was (an order's item every time, a card or a label
  when the drag started slowly). While an item is pressed, also by a touch off an order's grip, the browser opens no
  menu over it, and a long press on a picture in an order's item or a timeline's card opens no callout on iOS.
- @astl/core@0.19.4
  - @astl/tokens@0.19.4

## 0.19.3

### Patch Changes

- @astl/core@0.19.3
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
- @astl/core@0.19.2
  - @astl/tokens@0.19.2

## 0.19.1

### Patch Changes

- @astl/core@0.19.1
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

- 4d2c019: A player takes the width a host gives it whatever its view holds: content wider than its box (a table that scrolls,
  an address with no place to break, a wide picture) widened the player past the page in a host's grid or flex column
  (since the canvas measures its room rather than being a size container), so a phone's page scrolled sideways. The
  canvas is one column that may be 0 at its narrowest and as wide as the content at its widest: content never sets the
  player's minimum, and in a float or an inline-block the player still takes the width its content wants, up to its box.
- Updated dependencies [e70eae6]
  - @astl/core@0.19.0
  - @astl/tokens@0.19.0

## 0.18.1

### Patch Changes

- 7fec17b: A player whose view has styles or layouts (columns, a frame, a styled paragraph) takes the width it had in any layout
  a host puts it in: in a flex column, a flex row, a grid column sized auto or an inline-block it was 12 px wide, as its
  canvas was a size container. The canvas now measures its room (`data-tight` at 30rem or less, as the player measures
  its own width), and its floats, margins, paddings and tasks follow that. `taskCss` takes the selector of narrow content
  (`.canvas[data-tight]`) as well as a container query.
- Updated dependencies [7fec17b]
  - @astl/tokens@0.18.1
  - @astl/core@0.18.1

## 0.18.0

### Minor Changes

- d590307: With `hint-position="top"` a question's hint goes with the question and takes no room before a hint is given. A field
  in a line of text gets a small round "?" right after it, in its line, and the hints given show under that line; a block
  question gets its "?" at the end of its first line, which keeps room for it (its `prompt` part), and the hints given
  show right above it. Each "?" stood alone on a line of its own above the block that held its question, so a list of
  fields put a stack of "?" above the list, none by its field. The "?" is 1.75rem round: `--astl-hint-size` sets another
  size (at least 24 px) and `--astl-hint-icon: bulb` draws a light bulb in its place. A block's "?" takes presses on a
  44 px square around it (`--astl-target-min`); a field's, in its line, on itself. New parts `hint-icon` (the "?" or the
  bulb), `hint` (each hint given) and `hint-label` (its "Hint 1"), forwarded by `<astl-preview>` and as `preview-*` by
  `<astl-editor>`. A sub-task's help rows now stay in its body, under its question, where they stood beside it.

### Patch Changes

- @astl/core@0.18.0
  - @astl/tokens@0.18.0

## 0.17.0

### Patch Changes

- Updated dependencies [6c62454]
  - @astl/core@0.17.0
  - @astl/tokens@0.17.0

## 0.16.0

### Patch Changes

- dfc39d5: A style template that sets `accent` but not `accent-soft` gets a tint of its accent as its soft accent: 8% of it over
  the surface in light, 10% in dark (`color-mix()` in sRGB), so soft frames, badges, a gap's chips and the current row of
  the contents follow a look's own colour instead of the default blue. `templateColors` and `checkStyleTemplate` measure
  the same tint (`ACCENT_SOFT_TINT`, `accentSoftCss`), and no accent that passed the check with the default soft accent
  fails it with its tint (checked on every colour). The pick colour (`selected`) stays the theme's own.
- Updated dependencies [dfc39d5]
- Updated dependencies [20d8e6c]
  - @astl/tokens@0.16.0
  - @astl/core@0.16.0

## 0.15.0

### Minor Changes

- f5823e3: A host can show the reader's switch between two pages and one in its own toolbar: `book-switch="none"` draws no switch above the card (so the card starts level with the table of contents), the player has the custom state `spread-fits` while the reader may pick (`astl-player:state(spread-fits)`), and it follows the `book-choice` the host's switch sets. The arrow keys turn the pages (`page-keys`): → and ← are "Next" and "Back" (mirrored right to left) while the focus is in the player and not in a control that uses those keys itself; `page` also when nothing is focused, `none` turns them off.

### Patch Changes

- @astl/core@0.15.0
  - @astl/tokens@0.15.0

## 0.14.1

### Patch Changes

- 35ed471: Hand-drawn marks are drawn again when the page's faces finish loading. A face that arrives after the marks were drawn
  can move a mark's words to another line without its paragraph changing size, so the player redrew nothing: a circle
  around two words stayed on one line, past the card's edge, and the line the words moved to had none.
- @astl/core@0.14.1
  - @astl/tokens@0.14.1

## 0.14.0

### Minor Changes

- db8fa94: Two pages or one in every document of several pages, the reader's choice (#115). The switch "Two pages / One page" (its group now named "Page layout", "Układ stron") shows for an exercise too, wherever a spread fits, and `kind` only sets the view a reader starts in: a book with two pages, an exercise with one. The reader's pick (`book-choice`, kept with `persist`, sent as `astl-book-view`) wins over the kind, for every document. A spread that fits only without the table of contents beside the card folds the contents into their drawer, so with the contents it shows from a player of 1334px (it took 1678px); they come back beside the card when the reader picks one page or the player has room for both. A host that keeps a document on one page sets `book-view="single"`. While two pages show, the player has the custom state `spread` (`astl-player:state(spread)`), so a host can lay its own parts out around the view.

### Patch Changes

- Updated dependencies [db8fa94]
  - @astl/core@0.14.0
  - @astl/tokens@0.14.0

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

### Patch Changes

- Updated dependencies [35372d6]
  - @astl/core@0.13.0
  - @astl/tokens@0.13.0

## 0.12.2

### Patch Changes

- Updated dependencies [563dbca]
  - @astl/tokens@0.12.2
  - @astl/core@0.12.2

## 0.12.1

### Patch Changes

- fb23e86: After Next, Back, a page picked in the table of contents or Start again, the new page starts at the top of the screen
  when its heading was out of view: the player moves the focus to the heading without the browser's own scroll (which
  centred it, so the page started mid-screen under the host page's content) and brings its own top into view, under the
  page's `scroll-padding-top`. Nothing moves when the heading is already in view.
- 2a49f59: A table's caption shows above the part that scrolls sideways, so on a phone it no longer scrolls away with the
  columns, and the table's rounded corner no longer cuts its first letter: the player shows a copy of it there for the
  eyes, and the caption stays the table's name for screen readers, visually hidden. The fading edge that says a table
  goes on is darker and a little wider, so it shows on white rows as well as on the tinted head.
- 4d843be: A check, a hint or a hand-in that takes longer than about half a second shows that it waits: a ring turns in place of
  the button's name, and the button keeps its size, so nothing around it moves (under reduced motion an ellipsis stands
  there instead; the ring keeps to the text's colour, so forced colours show it). The button says "Checking…", "Getting
  the hint…" or "Handing in…" to screen readers (Polish "Sprawdzam…", "Wczytuję podpowiedź…", "Oddaję…"). A quick answer
  never shows it. While a test is handed in, its "Hand in" stays, unavailable, where it used to vanish until the result
  came.
- Updated dependencies [2a49f59]
  - @astl/tokens@0.12.1
  - @astl/core@0.12.1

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

### Patch Changes

- Updated dependencies [340b244]
  - @astl/core@0.12.0
  - @astl/tokens@0.12.0

## 0.11.1

### Patch Changes

- @astl/core@0.11.1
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
  - @astl/tokens@0.11.0

## 0.10.0

### Minor Changes

- a308fb8: Books show two pages side by side only when each page has room, and each page as wide as an exercise's at most. A
  spread now needs each of its pages to get 37.5rem (in the page's root font size) after the player's and the card's
  padding, the spine and a table of contents beside the card, in place of a player 56rem wide; the canvas then grows to
  two pages of an exercise (1518px) in place of 1240px, and the spine sits in the middle of the gap, so both pages are as
  wide. While a spread fits, a switch at the end of the header lets the reader pick "Two pages" or "One page" (a group
  of two toggle buttons, part `book-views`); a pick keeps the page and the focus, sets the new `book-choice` attribute and
  sends the new `astl-book-view` event (`PlayerEvent.bookView`, detail `BookViewDetail`), and with `persist` the player
  keeps it in `localStorage` for the next book. The new `book-view` attribute (`auto` by default) fixes the view with
  `spread` or `single`, with no switch for the reader.

### Patch Changes

- Updated dependencies [a308fb8]
  - @astl/core@0.10.0
  - @astl/tokens@0.10.0

## 0.9.0

### Patch Changes

- Updated dependencies [21ae82f]
  - @astl/core@0.9.0
  - @astl/tokens@0.9.0

## 0.8.0

### Minor Changes

- 33d162e: Questions in table cells: a data cell (`td`) may hold one block component, a choice, true or false or a long answer
  standing in the cell, with text before it, and rich blocks (paragraphs, lists) beside inline content. A second one in
  a cell, or one in a header cell or deeper in a cell, is `PLACEMENT_INVALID`; a header cell keeps inline content only.
  The player gives a question in a cell the width it works at (10em at least), its row as tall as it is, and a table
  that cannot fit even wrapped tight now gets at most a third more room than that tightest layout (a table of short
  cells still unwraps whole), so sentences stay readable beside their questions. The TipTap surface keeps a question in
  its cell (loose text before it goes in a paragraph), one at most.

### Patch Changes

- Updated dependencies [33d162e]
- Updated dependencies [10b5c29]
  - @astl/tokens@0.8.0
  - @astl/core@0.8.0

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

## 0.6.0

### Minor Changes

- 839e146: Frames: `<astl-box>` groups text and components under a title (a "work with the text" box, a review card, a project sheet), a format element like a layout, so it holds block components, which `astl-callout` cannot. It goes on a page, in the document or in a column; a frame in a frame is the new error `BOX_NESTED`, its content still checked, and it holds a layout only where it is not in a column. `<astl-box-title>` (optional, first) and `<astl-box-tag>` (optional, after it, an outlined label) hold text with formatting, a badge or a picture; then come blocks, components, layouts and Check elements. Its questions grade as outside it, and the Check of a question in it stays in it. `title-place` is `inside`, `border`, `pill` or `tab`; `variant` is `outline`, `soft` or `card`; `icon` is `info`, `tip`, `warning`, `book`, `pencil`, `checklist` or `star`; `palette` 1 to 8. The player draws it with the module of styles, from `boxCss` and `BOX_ICON_PATHS` in `@astl/tokens`: a title that wraps on a phone grows down into the frame, text on a filled title at 4.5:1, and with a title it is a region named by the title's words. In the editor, "Frame" (pl "Ramka") in the Layout menu inserts one with the cursor in its title; its style form (the new style target `frame`, and `frame()` and `editFrame()` of `EditorStyles`) sets its title position, look, icon, colour and tag, removes it keeping its content or deletes it; blocks move into it and out of it, and a block inserted in it stays in it. Also: a component manifest can no longer take the tag `astl-badge`, nor the frame's tags, which are the format's own.
- 9f84f15: Tasks: `<astl-task>` is a numbered exercise of a page, a format element like a frame: its number, its instruction (`<astl-instruction>`), up to 3 tags (`<astl-tag>`, with an optional `icon`: `pair`, `group`, `notebook`), its lettered sub-tasks (`<astl-subtask>`, with `level` A to D) and what a page holds. It goes on a page, in the document, in a column or in a frame; a task in a task is the new error `TASK_NESTED`, its content still checked. Its `id` is required. The document's `task-numbering` (`page`, the default, `doc` or `none`) and a task's own `number`, after which the next ones count on, give its number, which the engine writes into the view. `level` 1 to 3 is a difficulty mark (stars, said in words to screen readers), `palette` 1 to 8 the colour of its number. With `check` it has one Check for every graded question in it, at its end ("Check the task"): core's rule for Check elements takes it (`CheckTree.taskCheck`), and the view holds it as a Check element at the end of the task. The player draws it with the module of styles, from `taskCss`, `TASK_ICON_PATHS` and `TASK_MARK_PATH` in `@astl/tokens`: the number and the stars in a gutter, the tags in the instruction's row, the sub-tasks lettered; on a phone the number beside the instruction. It is a region named "Task 3" in the player's language, its instruction its description. In the editor, "Task" (pl "Zadanie") in the Layout menu inserts one with a fresh id (`insertTask(adapter)` for a host's menu), the cursor in its instruction; its card (the inspector) sets its number, difficulty, Check, colour and tags with their icons, and the document's card how tasks are numbered. On the surface its number and stars are drawn as the player draws them; blocks move into a task and its sub-tasks and out of them. `scanElements` lists tasks, and the outline's checks say which is a task's own (`OutlineCheck.task`).

### Patch Changes

- Updated dependencies [839e146]
- Updated dependencies [9f84f15]
  - @astl/core@0.6.0
  - @astl/tokens@0.6.0

## 0.5.1

### Patch Changes

- Updated dependencies [bfcc51b]
  - @astl/core@0.5.1
  - @astl/tokens@0.5.1

## 0.5.0

### Minor Changes

- a749b74: Badges: `<astl-badge>` is a number or a short text in a shape (a lesson number in a shield, a level pill, a tag), a format element of rich text like a layout, not a component. It sits in text where an inline component may (paragraphs, headings, list items, captions, help, a callout's text), never in a link or in a component's children (`PLACEMENT_INVALID`); it holds plain text, and more than 24 characters is `BADGE_TOO_LONG`, a warning. Its `id` is required and no view holds it. `shape` is `pill`, `circle`, `square`, `shield` or `tag`; `fill` is `solid`, `soft` or `outline`; `palette` 1 to 8 takes the author palette, else the accent. The player draws it with the module of styles (a view with badges loads it), from `badgeCss` in `@astl/tokens`: sized by the text around it, its text at 4.5:1 on its fill, no fill in high contrast. In the editor, "Badge" (pl "Znaczek") in Elements inserts one, selected, and its card edits its text (the new inspector field and change `text`), shape, fill and colour; `insertBadge(adapter)` does the same for a host's menu.
- fc06f74: Horizontal rules: `<hr>` joins the rich-text allow-list as a block that holds nothing, wherever a paragraph may be (a page, the document, a column of a layout, a callout or a passage to mark words in, the help for students); in a prompt, an option or a card it is removed (`ELEMENT_REMOVED`). The player draws it as a thin line in the muted ink colour, as wide as its column. Its line is its top border, so the author's border styles are its look, with `width` and `margin`; in the dark theme the line keeps 3:1 on its ground, and in high contrast it takes the text colour. In the editor, "Horizontal line" (pl "Linia pozioma") closes the Layout menu: it puts a rule after the block with the cursor and the cursor on the line after it. On the surface a rule sits in a box a pointer can take; selected, it is the style target `rule` (`EditorStyleTargetKind`), whose form, "Line style", sets the line's colour, style and thickness, its width and the space around it.
- 0f09d0b: A table of contents for views of several pages: `page-nav="contents"` on `<astl-player>` shows one row per page with its number, its title and what it holds (theory, practice or both, as icons), and on a page with something to answer a ring around the number that fills as it is answered; the current page is marked. At 50rem and over the list sits in a column of its own beside the card and stays in view while the page scrolls; narrower, a "Contents" button with the counter opens it in a drawer from the start edge. `--astl-contents-size` and `--astl-contents-drawer-size` size them, the parts `contents`, `contents-title`, `contents-item`, `contents-button` and `contents-drawer` style them, and the module loads only with players that show it. `<astl-editor>` and `<astl-preview>` pass `page-nav` on to the preview's player. In the page bar (`page-nav="bar"`, the default), a page with nothing to answer no longer shows a full circle from the start and is read by its number only.

### Patch Changes

- Updated dependencies [a749b74]
- Updated dependencies [fc06f74]
  - @astl/core@0.5.0
  - @astl/tokens@0.5.0

## 0.4.4

### Patch Changes

- Updated dependencies [b374609]
  - @astl/core@0.4.4
  - @astl/tokens@0.4.4

## 0.4.3

### Patch Changes

- 4996246: On a page with authors' styles or a layout, the card clips what is wider than it at its padding edge, where the page clipped at its own edge: the focus ring of a control as wide as the page (a long answer's box, a choice's option) is drawn whole. Chromium honours `overflow-clip-margin` only when both axes clip, so the page's margin for the ring never applied there.
- 92f19e6: A list item's text in a paragraph, as the editor writes every item, starts on its marker's line in the player and on the editor's surface, also with the marker inside (`list-style-position: inside`), where the marker stood on a line of its own above it. Paragraphs add no space between items, so such a list looks as one with bare text does.
- @astl/core@0.4.3
  - @astl/tokens@0.4.3

## 0.4.2

### Patch Changes

- @astl/core@0.4.2
  - @astl/tokens@0.4.2

## 0.4.1

### Patch Changes

- @astl/core@0.4.1
  - @astl/tokens@0.4.1

## 0.4.0

### Patch Changes

- @astl/core@0.4.0
  - @astl/tokens@0.4.0

## 0.3.3

### Patch Changes

- cc4a95d: With `hint-position="top"`, the box at the top of a question is a group named "Hints for this question" ("Podpowiedzi do tego pytania"; for a field in a line of text "Hints for field 2"), messages `help.topLabel` and `help.topLabelField`, so a screen reader no longer hears two groups named "Help with this question" on one question; the row keeps its name, and nothing changes with `hint-position="row"`. The "?" stays round with larger text (as wide as a button of one line is tall, at least 44 px, where it grew only in height), and when its cost wraps in a narrow column, the cost's lines and the "?" keep to the end of the line.
- @astl/core@0.3.3
  - @astl/tokens@0.3.3

## 0.3.2

### Patch Changes

- 3e2e7f6: Help rows put "Check" first, then the hint with its cost beside it, then the feedback and "Why?"; a Check element's row and a page's go the same way, and the DOM, so the reading and tab order, is the order shown. Every control and text of a row has a part of its own (`help-actions`, `check-button`, `hint-offer`, `hint-button`, `hint-cost`, `hints`, `help-feedback`, `help-why`, `help-problem`), the controls in a flex row inside the row's flex column, so a host orders, aligns, spaces or hides them in its own stylesheet. `<astl-player hint-position="top">` (property `hintPosition`, type `HintPosition`) puts a question's hint at the top of the question: a round "?" at the end of its line, the next hint's cost before it and the hints given under them (`help-top`); a page's hint, and that of a question that floats or is placed, stays in its row. A change of it applies at once.
- @astl/core@0.3.2
  - @astl/tokens@0.3.2

## 0.3.1

### Patch Changes

- 8026e49: A narrow player gives the exercise more of its width. It sizes its spacing from its own width, in the page's root font size, so it follows larger text, by zoom or by font size. At 18rem and under the space around its card is halved and the card's sides go from 1.5rem to 0.75rem; at 12rem and under the card reaches the player's sides with 0.25rem inside them. The cards of `<astl-preview>`, `<astl-inspector>` and `<astl-issues>` do the same from their width (0.5rem at 20rem and under, 0.25rem at their sides at 13rem and under), so the cards of a narrow column switch together. A closed question on a 390 px phone with 200% text was about one letter wide and its options could not be pressed; now its words stay whole and its options take a press. A phone of 360 px or more at 100% text, and wider screens, keep the spacing they had. The player and the cards measure their width rather than being size containers, so in any layout (a block, a flex or grid item, an inline-block) they take the width they had; in a box that sizes to its content, one that narrow because its content is narrow takes the smaller padding too.
  
  On the editor's surface, a frame's add buttons ("Add option", "Add prompt") wrap their words where one alone is wider than its row: in Polish at 320 px with 200% text, "Dodaj odpowiedź" ran past the frame and the page scrolled sideways. A page's "Remove title" goes under its title where the two do not fit side by side, rather than past the screen.
- @astl/core@0.3.1
  - @astl/tokens@0.3.1

## 0.3.0

### Minor Changes

- c85c3b9: A Check for several questions. `<astl-check id for label>` gives the questions it names (`for`: graded questions of its page, block ones too; without it, the inline questions of the run of text right above it) one Check, where practice checks one question at a time: one request for all of them, counted once, and they have no Check of their own; their hints, feedback and "Why?" stay theirs. Its row says how they came out ("2 of 3 correct"), read out, and the focus stays on its button. In a test, and where practice checks everything at once, it does not show. The questions of a run of text that no Check element has share an automatic Check after the last of them when there are two or more (three sentences with a gap each: one Check after the third); a question alone keeps its own. A heading starts a new run.
  
  The protocol takes `CheckRequest.elements` (and `GradeOptions.elements`), at most one of `page`, `element` and `elements`, with the problem codes it had. Upgrade the server with the player or before it: a server before 0.3 grades the whole exercise for such a check, and a 0.3 player then takes only the results of the check's own questions. The engine warns with `CHECK_EMPTY`, `CHECK_TARGET_UNKNOWN`, `CHECK_TARGET_NOT_GRADED`, `CHECK_TARGET_OTHER_PAGE` and `CHECK_TARGET_TWICE`, and writes each check into the view with its questions resolved as opaque ids.
  
  In the editor, "Elements" has "Check button": it goes after the block with the cursor with its `for` filled, drawn as the button with a tag ("3 questions") that marks its questions while selected, and a block of its own. Its card ticks the page's questions and sets the button's text; a question it checks says so in its card and goes there. An automatic Check shows where the player puts it, with "Make it a button". For hosts: `insertCheck(authoring, adapter)` for an insert menu of their own, `OutlinePage.checks` and `automatic`, `OutlineComponent.check`, block kind `check`, `InspectorModel.checkedBy`, the field `check-targets`, and from core `CHECK_TAG`, `checkFor`, `checkParts`, `planChecks`, `checkNodes` and `isCheckable`. Grading cases of the conformance fixtures take `elements`, and two gap fixtures show checks of several questions. The insert menu's Explanation icon is a ring again, not a black disc.

### Patch Changes

- Updated dependencies [c85c3b9]
  - @astl/core@0.3.0
  - @astl/tokens@0.3.0

## 0.2.3

### Patch Changes

- Updated dependencies [4498fa4]
  - @astl/core@0.2.3
  - @astl/tokens@0.2.3

## 0.2.2

### Patch Changes

- @astl/core@0.2.2
  - @astl/tokens@0.2.2

## 0.2.1

### Patch Changes

- @astl/core@0.2.1
  - @astl/tokens@0.2.1

## 0.2.0

### Minor Changes

- d3b80e3: Help and checks per question. Practice checks each question on its own by default (`checkScope: 'interaction'`, as in `PRACTICE_POLICY`): every graded question has its own "Check" and verdict, with help or without, and the foot has no Check for everything; `checkScope: 'exercise'` keeps that one Check. Once every question has a result the foot shows the overall result, composed from those checks with no request of its own, and "Start over"; "x checks left" counts the attempt's checks once.
  
  A page can have a Check of its own: `<astl-page check>` ("Check this page") checks all its questions at once, and only a check of a page (or of everything) brings the page's feedback and explanation, never one question's check. A page with help and without `check`, as 0.1 sources have it, gets that Check all the same, and the warning `PAGE_HELP_UNCHECKED`. `AttemptController.check(page)` now comes as a `page-check` change and leaves `result`, `response` and `astl-result` to whole checks and hand-ins; `player.check(id)` takes a page id too.
  
  A hint says what it costs in points ("Hint 1 of 2", "Costs 0.5 points") from the new view attribute `hint-points` (`ElementHelp.hintPoints`), in percent for older views. The editor's card opens with the help for students, its hint cost a select of free, 10%, 25% or 50% of the question's points, shown in points; a page's hints are free (one with a cost from a 0.1 source keeps scoring, with "Make it free"), a hint or the explanation on a page moves into one of its questions with "Move to question...", and the page head has "Check this page".
  
  For hosts: `OutlinePage.check`, `Authoring.setPageCheck(source, check, page?)` and `EditorAdapter.setPageCheck?(check, page?)` (one undo step; a document without pages becomes one page with `check`). The chevron of `nativeSelectCss` takes `--astl-select-arrow-color`, `--astl-select-arrow-size`, `--astl-select-arrow-stroke` and `--astl-select-arrow-inset`.

### Patch Changes

- Updated dependencies [d3b80e3]
  - @astl/core@0.2.0
  - @astl/tokens@0.2.0

## 0.1.4

### Patch Changes

- Updated dependencies [8d3dc51]
  - @astl/tokens@0.1.4
  - @astl/core@0.1.4

## 0.1.3

### Patch Changes

- @astl/core@0.1.3
  - @astl/tokens@0.1.3

## 0.1.2

### Patch Changes

- Updated dependencies [8b65594]
  - @astl/core@0.1.2
  - @astl/tokens@0.1.2

## 0.1.1

### Patch Changes

- 2f8247b: Shorter npm description for @astl/astrolabe and keywords for all packages.
- Updated dependencies [2f8247b]
  - @astl/core@0.1.1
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
- 6a4f220: The first release on npm, under the scope `@astl`: `@astl/astrolabe` with everything on by default, and the single packages it is built from, all at one version.
- 64af38f: Help for students. Three elements of the content format, inside a graded component or on a page: `<astl-hint cost>` (hints on request, one at a time, each costing a share of the points), `<astl-explanation>` (under "Why?" after a check) and `<astl-feedback when="correct|incorrect|partial|omitted">` (a text by the verdict). Compiling moves them into the key (`AnswerKey.help`); the view keeps only what is offered (`hints`, `explanation`, `feedback`). `AttemptPolicy` gets optional `hints`, `checkScope`, `feedback` and `explanations`, whose defaults by mode (`helpPolicy`, `PRACTICE_POLICY`, `TEST_POLICY`) keep old hosts working. The protocol gets `check({ answers, element })` for one interaction, `feedback` and `explanations` on responses, and `POST /hint` (`Checker.hint`, `hints_not_allowed`, `hints_exhausted`); grading takes `hintsUsed`. The server binding serves all of it and records hints with `AttemptStore.recordHint`. The player loads its help module only for views with help: "Hint (1/2)" with the cost said first, "Check" of one interaction, a feedback box by the verdict, "Why?", a page's help at its foot. The editor's card has "Help for students" (hints with cost and order, the explanation, the four feedback texts), "Elements" has "Hint", "Explanation" and "Feedback", the surface shows labelled boxes, and the preview plays them in practice. New issues: `HINT_COST_INVALID`, `FEEDBACK_WHEN_INVALID`, `FEEDBACK_DUPLICATE`, `EXPLANATION_DUPLICATE`, `HELP_UNGRADED`, `HELP_EMPTY`.

### Patch Changes

- Updated dependencies [402924c]
- Updated dependencies [97e412c]
- Updated dependencies [ec2a249]
- Updated dependencies [cfa6485]
- Updated dependencies [4611aeb]
- Updated dependencies [6a4f220]
- Updated dependencies [c500ae1]
- Updated dependencies [871b57a]
- Updated dependencies [3a4945c]
- Updated dependencies [64af38f]
  - @astl/core@0.1.0
  - @astl/tokens@0.1.0
