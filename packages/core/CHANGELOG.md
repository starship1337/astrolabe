# @astl/core

## 0.40.0

No changes in this release.

## 0.39.1

No changes in this release.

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

- 2131ea8: A degree sign that follows nothing is one sign in both spellings, `°` and `^\circ`: as the base of a power it no longer
  grades `{^\circ}^3` as another answer than `{°}^3`.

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

## 0.36.0

### Patch Changes

- 2b978eb: A formula's absolute value closes after an exponent, an index or a root that is a function's name (`|x^ln|2`), typed as
  well as in braces. Before, a typed one was read as not closed, while the LaTeX kept of it was read as complete.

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
- 8f9a2a1: The inspector leaves nothing behind that it no longer shows: a setting that rules others out (`unless` in a field's
  descriptor) takes their values away as an author sets it, so no issue names a field that is not there. The checkboxes of
  a list of values can all be unticked where the list is not required, and a text of several lines has a text area
  (`multiline` in the descriptor). An inspector of your own finds both in its models: `CheckboxesFieldModel.required` and
  `TextFieldModel.multiline`.

## 0.31.2

### Patch Changes

- d273bea: A formula with many fractions or roots one in another is read at once: every level used to take twice the time of the
  one in it, for a student's answer as for an author's. A source of over 2000 characters is no longer read; it counts as a
  formula that cannot be read (`too-deep`).

## 0.31.1

### Patch Changes

- 4e8a085: A card, an option, a prompt, a hint or a page that holds only a LaTeX formula is no longer reported as empty while the
  converter is still loading (`lazyLatexConverter()`, the default in browsers): until then `validate` reads the formula as
  its LaTeX, unchecked, and says so with `pending: true`. The editor's outline, and with it the status line, counts again
  once the converter is there.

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
- 4ec8901: A table may have 20 columns (it was 12), so a periodic table, with its 18 groups and a header cell for each period, is an
  ordinary table: it is validated, drawn, edited and read out as any other, and scrolls in its own box where there is no
  room for it. The table picker still stops at 12 columns, so that it fits the menu: more are added in the table.

## 0.30.3

No changes in this release.

## 0.30.2

No changes in this release.

## 0.30.1

No changes in this release.

## 0.30.0

### Minor Changes

- 3728f9f: A picture on the editor's surface is the picture alone, as the page has it: its alt text is on the image, for screen
  readers, and no longer drawn under it, and its buttons ("Edit", its position and width) are in a bar of their own over
  the picture at the cursor, lying over the page. They were drawn inside the picture's box: one of 56px by 35px took 282px
  of the page's height once selected, its alt text broken to a few letters a line and its buttons squeezed or cut. The bar
  fits whatever the picture's size, in a table, a frame, a float and on a phone, nothing on the page moves when a picture
  is selected, and what comes after the picture stays free to click. It goes while the focus is out of the text.
  
  A click on a figure's picture selects the figure, as one on a picture in text selects that. The picture dialog gives the
  cursor back to the picture it was opened for, where Escape could leave it at the start of the document.
  
  The `EditorStyles` contract gains the optional `picture()`, the address and the alt text of the picture at the cursor,
  and `editPicture({ alt })`, which writes another alt text in one undo step: for a host that shows a picture's alt text
  beside the page. The TipTap adapter has both.

## 0.29.2

No changes in this release.

## 0.29.1

### Patch Changes

- a966f73: A formula field draws brackets the size of the line they hold, as an author's `\ce{}` and LaTeX draw the same formula:
  `Ca(OH)₂`, `(NH₄)₂SO₄`, `2(x + 1)`. In a math face whose plain bracket is shorter than a letter's box (Noto Sans Math),
  it drew them a size larger and wider, so they stood apart from what they hold (`Ca ( OH ) ₂`). Brackets around a
  fraction still grow with it; what is graded does not change.

## 0.29.0

### Minor Changes

- 7182fbb: A formula selected on the surface shows in the inspector, under the heading "Formula": `<astl-formula-form>` changes it
  in place with the formula dialog's field, preview and palette, maths or chemistry, on a line of its own or not. Each
  change that makes a whole formula goes onto the page at once, written as `mathNotation` says, the formula still selected
  and the focus in the field; typing one formula is one step to undo. While the field holds no whole formula the page
  keeps the last one and the form says why. `loadFormulaDialog()` defines it with the dialog. The `EditorAdapter`
  contract gains the optional `formula()`, the formula selected as a whole (`{ latex?, mathml?, block }`), and
  `setFormula(source)`, which puts a formula in its place; the TipTap adapter has both.

## 0.28.0

### Patch Changes

- bfb020f: A chemistry field draws a thin space between a coefficient and its formula (2 H₂O), as mhchem sets an author's `\ce{}`;
  what is graded does not change.
- 5b715e4: A chemistry answer typed with no spaces around the plus between two substances (`2Mg+O2->2MgO`, `NaCl->Na++Cl-`,
  `H++OH-->H2O`) reads as the equation it is: the plus joins them, as one with spaces does, and the value writes its
  spaces (`\ce{2Mg + O2 -> 2MgO}`), so it grades as the author's spaced answer. It used to read as a charge, a sign the
  field did not know, and grade wrong. A plus at the end of a substance stays its charge, before a state of matter too
  (`Na+(aq)`, which used to be a sign the field did not know).

## 0.27.1

No changes in this release.

## 0.27.0

### Minor Changes

- 562a6ea: Scratch fields: `<astl-gap scratch>` is the student's own working, such as the carry of a written multiplication above its digits. It takes no answer (one beside it is the new warning `GAP_SCRATCH_WITH_ANSWER` and never reaches the view), `width` sets its length (with `variant="boxes"`, that many boxes; one by default), and it keeps an open slot: no verdict, no points, no Check (a task's own Check and automatic Checks leave it out), no help, never unanswered at the hand-in. The player gives it no number among the fields, names it "Scratch field", leaves it out of a page's progress and draws it lighter than an answer field (no fill, muted text, the usual solid edge). The editor's gap card has "Scratch field (not graded)", which hides the answer, the alternatives, the example and the scoring (core's `text-list` field takes `unless` for that); its chip says "Not graded", and help cannot move into it.
- c93c3f6: Help for a whole task: `<astl-hint>`, `<astl-explanation>` and `<astl-feedback>` placed directly in a task with `check` are the task's. The view offers them on the task's own Check element and the key holds them by that Check's id with the questions it is for (`KeyHelp.elements`). The player shows one row at the task's end: "Check the task", how its questions came out, the hint's button and, after a check of the task, its explanation ("Explanation for this task") and its feedback by the questions' overall verdict. A task's hint costs its share on each of the task's questions. Help in a task without `check` could never show: it goes, with the new warning `TASK_HELP_UNCHECKED`. The editor keeps such help in the task (from the menu's "Hint", "Explanation" and "Feedback" with the cursor in the task) and moves it only into the task's questions. An exercise of many small fields (the digits of a written calculation) can now have one help instead of one on each field. Upgrade the grader before serving views with task help: an older one serves a task's hints for free and never sends its feedback or explanation.

## 0.26.2

No changes in this release.

## 0.26.1

No changes in this release.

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

## 0.18.1

No changes in this release.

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

No changes in this release.

## 0.15.0

No changes in this release.

## 0.14.1

No changes in this release.

## 0.14.0

### Minor Changes

- db8fa94: Two pages or one in every document of several pages, the reader's choice (#115). The switch "Two pages / One page" (its group now named "Page layout", "Układ stron") shows for an exercise too, wherever a spread fits, and `kind` only sets the view a reader starts in: a book with two pages, an exercise with one. The reader's pick (`book-choice`, kept with `persist`, sent as `astl-book-view`) wins over the kind, for every document. A spread that fits only without the table of contents beside the card folds the contents into their drawer, so with the contents it shows from a player of 1334px (it took 1678px); they come back beside the card when the reader picks one page or the player has room for both. A host that keeps a document on one page sets `book-view="single"`. While two pages show, the player has the custom state `spread` (`astl-player:state(spread)`), so a host can lay its own parts out around the view.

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

No changes in this release.

## 0.12.1

No changes in this release.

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

## 0.9.0

### Minor Changes

- 21ae82f: The handwriting face for authors: the style allow-list keeps `var(--astl-font-hand)` as the first entry of
  `font-family`, alone or followed by font names (`var(--astl-font-hand), cursive`). No other custom property passes in a
  font list, and the token passes in no other property (`STYLE_REMOVED`, as before). `DEFAULT_FONTS` ends with
  Handwriting (`var(--astl-font-hand)`), which the toolbar's font menu shows in its face, "Pismo odręczne" in Polish: a
  font's name shows as the kit's message `style.font.<name>` where its catalogs have one. The face is what a host sets
  `--astl-font-hand` to on the player and the editor (by default the systems' own handwriting faces, else cursive); the
  Looks guide says how to bundle one and what to look for in it.

## 0.8.0

### Minor Changes

- 10b5c29: Tables in the editor. "Table" in the toolbar's "Layout" shows a picker beside the list: a grid of squares to point at
  or size with the arrow keys, "Header row" (on by default) and "Header column", then a click or Enter inserts the table
  (`tableHtml`), the cursor in its first cell; on a phone the picker has counters and "Insert table" in the list's
  place. Tab goes from cell to cell and past the last one into a new row, Shift+Tab goes back. `EditorStyles.table()` and
  `editTable(edit)` read and change the table at the cursor: rows and columns added and deleted (a merged cell across the
  line grows or shrinks), cells merged right or down and split, the header row and header column, the caption, the table
  deleted; the style form's "Table" section (a new style target, `table`) has them as buttons at the cell with the cursor,
  which the surface marks with a dashed line, the table carrying `data-astl-current`. A question goes into the empty data
  cell with the cursor.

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

## 0.6.0

### Minor Changes

- 839e146: Frames: `<astl-box>` groups text and components under a title (a "work with the text" box, a review card, a project sheet), a format element like a layout, so it holds block components, which `astl-callout` cannot. It goes on a page, in the document or in a column; a frame in a frame is the new error `BOX_NESTED`, its content still checked, and it holds a layout only where it is not in a column. `<astl-box-title>` (optional, first) and `<astl-box-tag>` (optional, after it, an outlined label) hold text with formatting, a badge or a picture; then come blocks, components, layouts and Check elements. Its questions grade as outside it, and the Check of a question in it stays in it. `title-place` is `inside`, `border`, `pill` or `tab`; `variant` is `outline`, `soft` or `card`; `icon` is `info`, `tip`, `warning`, `book`, `pencil`, `checklist` or `star`; `palette` 1 to 8. The player draws it with the module of styles, from `boxCss` and `BOX_ICON_PATHS` in `@astl/tokens`: a title that wraps on a phone grows down into the frame, text on a filled title at 4.5:1, and with a title it is a region named by the title's words. In the editor, "Frame" (pl "Ramka") in the Layout menu inserts one with the cursor in its title; its style form (the new style target `frame`, and `frame()` and `editFrame()` of `EditorStyles`) sets its title position, look, icon, colour and tag, removes it keeping its content or deletes it; blocks move into it and out of it, and a block inserted in it stays in it. Also: a component manifest can no longer take the tag `astl-badge`, nor the frame's tags, which are the format's own.
- 9f84f15: Tasks: `<astl-task>` is a numbered exercise of a page, a format element like a frame: its number, its instruction (`<astl-instruction>`), up to 3 tags (`<astl-tag>`, with an optional `icon`: `pair`, `group`, `notebook`), its lettered sub-tasks (`<astl-subtask>`, with `level` A to D) and what a page holds. It goes on a page, in the document, in a column or in a frame; a task in a task is the new error `TASK_NESTED`, its content still checked. Its `id` is required. The document's `task-numbering` (`page`, the default, `doc` or `none`) and a task's own `number`, after which the next ones count on, give its number, which the engine writes into the view. `level` 1 to 3 is a difficulty mark (stars, said in words to screen readers), `palette` 1 to 8 the colour of its number. With `check` it has one Check for every graded question in it, at its end ("Check the task"): core's rule for Check elements takes it (`CheckTree.taskCheck`), and the view holds it as a Check element at the end of the task. The player draws it with the module of styles, from `taskCss`, `TASK_ICON_PATHS` and `TASK_MARK_PATH` in `@astl/tokens`: the number and the stars in a gutter, the tags in the instruction's row, the sub-tasks lettered; on a phone the number beside the instruction. It is a region named "Task 3" in the player's language, its instruction its description. In the editor, "Task" (pl "Zadanie") in the Layout menu inserts one with a fresh id (`insertTask(adapter)` for a host's menu), the cursor in its instruction; its card (the inspector) sets its number, difficulty, Check, colour and tags with their icons, and the document's card how tasks are numbered. On the surface its number and stars are drawn as the player draws them; blocks move into a task and its sub-tasks and out of them. `scanElements` lists tasks, and the outline's checks say which is a task's own (`OutlineCheck.task`).

## 0.5.1

### Patch Changes

- bfcc51b: A right answer under all-or-nothing scoring (a multi-slot `all-correct` group: by default a true/false block, a multiple-answer choice, an order, marked words and hotspots) now marks every answered item right, as per-item scoring does, so the student sees each right answer and not only the block's verdict. A wrong one still shows only the block's verdict, never which item is wrong (`GradeResult.slots`), and a crossword's words keep their verdicts at their clues.

## 0.5.0

### Minor Changes

- a749b74: Badges: `<astl-badge>` is a number or a short text in a shape (a lesson number in a shield, a level pill, a tag), a format element of rich text like a layout, not a component. It sits in text where an inline component may (paragraphs, headings, list items, captions, help, a callout's text), never in a link or in a component's children (`PLACEMENT_INVALID`); it holds plain text, and more than 24 characters is `BADGE_TOO_LONG`, a warning. Its `id` is required and no view holds it. `shape` is `pill`, `circle`, `square`, `shield` or `tag`; `fill` is `solid`, `soft` or `outline`; `palette` 1 to 8 takes the author palette, else the accent. The player draws it with the module of styles (a view with badges loads it), from `badgeCss` in `@astl/tokens`: sized by the text around it, its text at 4.5:1 on its fill, no fill in high contrast. In the editor, "Badge" (pl "Znaczek") in Elements inserts one, selected, and its card edits its text (the new inspector field and change `text`), shape, fill and colour; `insertBadge(adapter)` does the same for a host's menu.
- fc06f74: Horizontal rules: `<hr>` joins the rich-text allow-list as a block that holds nothing, wherever a paragraph may be (a page, the document, a column of a layout, a callout or a passage to mark words in, the help for students); in a prompt, an option or a card it is removed (`ELEMENT_REMOVED`). The player draws it as a thin line in the muted ink colour, as wide as its column. Its line is its top border, so the author's border styles are its look, with `width` and `margin`; in the dark theme the line keeps 3:1 on its ground, and in high contrast it takes the text colour. In the editor, "Horizontal line" (pl "Linia pozioma") closes the Layout menu: it puts a rule after the block with the cursor and the cursor on the line after it. On the surface a rule sits in a box a pointer can take; selected, it is the style target `rule` (`EditorStyleTargetKind`), whose form, "Line style", sets the line's colour, style and thickness, its width and the space around it.

## 0.4.4

### Patch Changes

- b374609: A host's picture can come with its alt text. `UploadedAsset`, what `uploadAsset` and `pickPicture` give, takes an optional `alt`: the alt text the host suggests for the picture (the one its library keeps, say). The picture dialog fills it in while its own alt text is empty, never over what the author typed and never into a decorative picture; after a pick the focus is on it, as before, so the author reads it and may change it. The inspector's `picture-regions` and `picture-points` fields take `alt`, the element's attribute that holds the picture's alt text, and fill it in the same way while it is empty: "Find it in the picture", "Labels on a picture" and "Label the picture" name theirs. Either way the document keeps its own copy, so a later change in the host's library changes no document.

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

### Minor Changes

- c85c3b9: A Check for several questions. `<astl-check id for label>` gives the questions it names (`for`: graded questions of its page, block ones too; without it, the inline questions of the run of text right above it) one Check, where practice checks one question at a time: one request for all of them, counted once, and they have no Check of their own; their hints, feedback and "Why?" stay theirs. Its row says how they came out ("2 of 3 correct"), read out, and the focus stays on its button. In a test, and where practice checks everything at once, it does not show. The questions of a run of text that no Check element has share an automatic Check after the last of them when there are two or more (three sentences with a gap each: one Check after the third); a question alone keeps its own. A heading starts a new run.
  
  The protocol takes `CheckRequest.elements` (and `GradeOptions.elements`), at most one of `page`, `element` and `elements`, with the problem codes it had. Upgrade the server with the player or before it: a server before 0.3 grades the whole exercise for such a check, and a 0.3 player then takes only the results of the check's own questions. The engine warns with `CHECK_EMPTY`, `CHECK_TARGET_UNKNOWN`, `CHECK_TARGET_NOT_GRADED`, `CHECK_TARGET_OTHER_PAGE` and `CHECK_TARGET_TWICE`, and writes each check into the view with its questions resolved as opaque ids.
  
  In the editor, "Elements" has "Check button": it goes after the block with the cursor with its `for` filled, drawn as the button with a tag ("3 questions") that marks its questions while selected, and a block of its own. Its card ticks the page's questions and sets the button's text; a question it checks says so in its card and goes there. An automatic Check shows where the player puts it, with "Make it a button". For hosts: `insertCheck(authoring, adapter)` for an insert menu of their own, `OutlinePage.checks` and `automatic`, `OutlineComponent.check`, block kind `check`, `InspectorModel.checkedBy`, the field `check-targets`, and from core `CHECK_TAG`, `checkFor`, `checkParts`, `planChecks`, `checkNodes` and `isCheckable`. Grading cases of the conformance fixtures take `elements`, and two gap fixtures show checks of several questions. The insert menu's Explanation icon is a ring again, not a black disc.

## 0.2.3

### Patch Changes

- 4498fa4: The card keeps its element while the author writes in it. Typing into an empty help field (the explanation, a feedback text, a new hint) with the cursor in the question's prompt closed the card at the first letter, and the rest of the word went into the page; the cross on a hint or on the explanation, and a table's "Add" and "Remove" in the card, closed it the same way. The TipTap adapter's `replaceElement` replaced the whole content of the block whenever a child came or went, which threw the cursor out of the block. It now changes only what changed (attributes in place, the children both versions share patched in place, only a child added or taken away replaced), so the cursor stays in the prompt, the card on its element and the field keeps its focus and caret, through undo and redo too. `EditorAdapter.replaceElement` says so: a cursor inside the element stays inside it.
  
  The editor's focus ring is 2px wide and 1px out (`--astl-editor-focus-width`, `--astl-editor-focus-offset` on `<astl-editor>`), on all its controls (the toolbar and its menus, the card's fields and buttons, the sheet and the authoring controls on it), so it never reaches a field or a text beside it (the card's fields are 4px apart; the player's 3px ring, 2px out, reached 5px). A frame's tag draws its ring around its pill. The students' ring in the player is unchanged.
  
  A hint's "Cost" label keeps its word whole on a phone and its select gives way, ending in an ellipsis: "Koszt" (Polish) broke into "Kosz" and "t" at 390 px. The card's other text still breaks anywhere when it must, so an author's long word or address never widens the card.
  
  A table in the card (a crossword's words, say) shows a select's whole value: "Poziomo" was cut to "Pozior", and "Across" too at 1280 px. A select's cell starts from its natural width and a number's from 3.5rem, and a cell is never narrower than its label's longest word: when they don't fit, cells go on to the next line.
  
  Every compact control is recognisable as a button at rest, without hover: an add action ("Add option", "Add prompt", "Add title", "Add a hint", a list's or a table's "Add", a picture field's "Add a zone") has a plus and the accent colour; any other text button ("Check this page", "Join with page 1", "Delete page", "Remove title", "Make it free", "Remove", the style targets, a picture's buttons) a 1px line in the outline colour, 3:1 at least in every theme; "In the text" also the selects' chevron, as it opens the style form; an icon alone keeps only its icon. "Add a hint" read as a label before. A page box's "Move to question" select has the same 1px line, height and corners (it had a 2px line), and a picture field's remove buttons are as wide as their words.
  
  In a narrow page column a page head's button that wraps stays at the end, under the others, instead of under the page number.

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

No changes in this release.

## 0.1.3

No changes in this release.

## 0.1.2

### Patch Changes

- 8b65594: The view switch says what each view shows (its tooltip and its description for a screen reader), and an adapter that edits the source as text sets the new `EditorAdapter.editsSource`, as the textarea adapter does: `<astl-editor>` then names its view "HTML" and offers no second HTML view of the same text, so the textarea editor has no switch unless the host adds views.

## 0.1.1

### Patch Changes

- 2f8247b: Shorter npm description for @astl/astrolabe and keywords for all packages.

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
- c500ae1: Layouts get a toolbar button of their own, "Layout", and "Elements" no longer lists them. A layout can now be removed or changed once inserted: a tab over every layout (its commands in the same row while the cursor is in it) and the layout's style form have "Change layout" (the content stays), "Remove layout" (the columns go, their content stays in place) and "Delete with content" (asked first when it holds anything), and Backspace removes an empty one; `EditorStyles.layout()` and `EditorStyles.editLayout(edit)` (optional) do the same for any adapter. Exercises are placed and sized like pictures: position and width in their card, a handle on the frame edge away from the float and the position line in the tab row, text beside them in the player from 30rem and stacked below. `Placement` and `PLACEMENTS` name the positions (`PicturePosition` and `PICTURE_POSITIONS` stay, deprecated); `LAYOUT_SHAPES`, `LAYOUT_COLUMNS` and `splitPlacement` are new.
- 871b57a: `<astl-mark-words>` takes an optional `<astl-prompt>` before its passage, with inline formatting, shown above the hint as the prompt of every other block type. Passages without one are valid and look as before (the hint now sits in a legend, as everywhere). For type authors: a child of a rich block (`content: 'flow'`) declared with `place: 'lead'` comes first, before the content, and nowhere else (`PLACEMENT_INVALID`); the TipTap surface edits it as a node before the content. The notebook look sets it in the book face, as the other prompts.
- 3a4945c: Ready styles, like a word processor's built-in ones. The style menu has a group "Ready styles" after "My styles", and the style form's named field a group of the same name: Note, Tip, Important, Definition, Example and Quote go on what the cursor is in, Highlight and Small print on the selected words. Picking one adds its `<astl-style>` rule to the document, labelled in the editor's language, and sets the class in one undo step; from then on it is one of "My styles", and a document with its own rule of that name keeps it. `defineEditor({ styles })` and `createAuthoring({ styles })` replace them (`[]`: none; type `EditorStylePreset`, default `DEFAULT_STYLES`, `Authoring.styles`), and a style the allow-list refuses throws. `EditorStyles.setClass(where, name, rule)` takes the rule of a ready style. The style menu scrolls when it is taller than the window.
- 64af38f: Help for students. Three elements of the content format, inside a graded component or on a page: `<astl-hint cost>` (hints on request, one at a time, each costing a share of the points), `<astl-explanation>` (under "Why?" after a check) and `<astl-feedback when="correct|incorrect|partial|omitted">` (a text by the verdict). Compiling moves them into the key (`AnswerKey.help`); the view keeps only what is offered (`hints`, `explanation`, `feedback`). `AttemptPolicy` gets optional `hints`, `checkScope`, `feedback` and `explanations`, whose defaults by mode (`helpPolicy`, `PRACTICE_POLICY`, `TEST_POLICY`) keep old hosts working. The protocol gets `check({ answers, element })` for one interaction, `feedback` and `explanations` on responses, and `POST /hint` (`Checker.hint`, `hints_not_allowed`, `hints_exhausted`); grading takes `hintsUsed`. The server binding serves all of it and records hints with `AttemptStore.recordHint`. The player loads its help module only for views with help: "Hint (1/2)" with the cost said first, "Check" of one interaction, a feedback box by the verdict, "Why?", a page's help at its foot. The editor's card has "Help for students" (hints with cost and order, the explanation, the four feedback texts), "Elements" has "Hint", "Explanation" and "Feedback", the surface shows labelled boxes, and the preview plays them in practice. New issues: `HINT_COST_INVALID`, `FEEDBACK_WHEN_INVALID`, `FEEDBACK_DUPLICATE`, `EXPLANATION_DUPLICATE`, `HELP_UNGRADED`, `HELP_EMPTY`.
