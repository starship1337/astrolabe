# @astl/server

## 0.40.0

### Patch Changes

- @astl/core@0.40.0
  - @astl/engine@0.40.0

## 0.39.1

### Patch Changes

- Updated dependencies [fb40155]
  - @astl/engine@0.39.1
  - @astl/core@0.39.1

## 0.39.0

### Minor Changes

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

### Patch Changes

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
- Updated dependencies [5262df9]
- Updated dependencies [023e949]
  - @astl/engine@0.39.0
  - @astl/core@0.39.0

## 0.38.0

### Patch Changes

- Updated dependencies [384338f]
  - @astl/core@0.38.0
  - @astl/engine@0.38.0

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
  - @astl/engine@0.37.0

## 0.36.0

### Patch Changes

- Updated dependencies [2b978eb]
- Updated dependencies [f86e279]
  - @astl/core@0.36.0
  - @astl/engine@0.36.0

## 0.35.0

### Patch Changes

- Updated dependencies [8a39ba4]
- Updated dependencies [a98c94a]
  - @astl/core@0.35.0
  - @astl/engine@0.35.0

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

## 0.33.0

### Patch Changes

- Updated dependencies [85de573]
- Updated dependencies [1f03752]
- Updated dependencies [cb24c84]
- Updated dependencies [b0c356d]
- Updated dependencies [2bd4d44]
- Updated dependencies [bdc8203]
  - @astl/core@0.33.0
  - @astl/engine@0.33.0

## 0.32.0

### Minor Changes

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
- 80953d5: Answers that are formatted text: a slot kind `writing`, kept for the teacher like an open answer and never graded, at
  most 20,000 characters.
  
  - The answer is a text anyone can read as it is, a line for each paragraph, with bold, italics, underlining, lists and
    formulas in LaTeX written with a few signs; the reference describes them one by one. Every string is an answer.
  - A new entry, `@astl/astrolabe/writing`: `readWriting` and `writeWriting` between the answer and its lines and
    `writingWords`, their number of words (`@astl/core/writing`), and `writingHtml` (`@astl/engine/writing`), which gives
    an answer as HTML with MathML, in Node as in a browser, for a teacher's list or a report.

### Patch Changes

- Updated dependencies [c68ca4f]
- Updated dependencies [40b0527]
- Updated dependencies [d13af30]
- Updated dependencies [04f8e07]
- Updated dependencies [ab74222]
- Updated dependencies [425ed0f]
- Updated dependencies [89d378b]
- Updated dependencies [8f9a2a1]
- Updated dependencies [80953d5]
  - @astl/core@0.32.0
  - @astl/engine@0.32.0

## 0.31.2

### Patch Changes

- Updated dependencies [d273bea]
  - @astl/core@0.31.2
  - @astl/engine@0.31.2

## 0.31.1

### Patch Changes

- Updated dependencies [4e8a085]
  - @astl/core@0.31.1
  - @astl/engine@0.31.1

## 0.31.0

### Patch Changes

- Updated dependencies [f80d4e8]
- Updated dependencies [4ec8901]
  - @astl/core@0.31.0
  - @astl/engine@0.31.0

## 0.30.3

### Patch Changes

- @astl/core@0.30.3
  - @astl/engine@0.30.3

## 0.30.2

### Patch Changes

- @astl/core@0.30.2
  - @astl/engine@0.30.2

## 0.30.1

### Patch Changes

- @astl/core@0.30.1
  - @astl/engine@0.30.1

## 0.30.0

### Patch Changes

- Updated dependencies [3728f9f]
  - @astl/core@0.30.0
  - @astl/engine@0.30.0

## 0.29.2

### Patch Changes

- @astl/core@0.29.2
  - @astl/engine@0.29.2

## 0.29.1

### Patch Changes

- Updated dependencies [a966f73]
  - @astl/core@0.29.1
  - @astl/engine@0.29.1

## 0.29.0

### Patch Changes

- Updated dependencies [7182fbb]
  - @astl/core@0.29.0
  - @astl/engine@0.29.0

## 0.28.0

### Patch Changes

- Updated dependencies [bfb020f]
- Updated dependencies [5b715e4]
- Updated dependencies [4e2e170]
  - @astl/core@0.28.0
  - @astl/engine@0.28.0

## 0.27.1

### Patch Changes

- @astl/core@0.27.1
  - @astl/engine@0.27.1

## 0.27.0

### Patch Changes

- Updated dependencies [562a6ea]
- Updated dependencies [c93c3f6]
  - @astl/core@0.27.0
  - @astl/engine@0.27.0

## 0.26.2

### Patch Changes

- Updated dependencies [190cea0]
  - @astl/engine@0.26.2
  - @astl/core@0.26.2

## 0.26.1

### Patch Changes

- @astl/core@0.26.1
  - @astl/engine@0.26.1

## 0.26.0

### Patch Changes

- Updated dependencies [36d9737]
  - @astl/core@0.26.0
  - @astl/engine@0.26.0

## 0.25.1

### Patch Changes

- @astl/core@0.25.1
  - @astl/engine@0.25.1

## 0.25.0

### Patch Changes

- Updated dependencies [4e089ba]
  - @astl/core@0.25.0
  - @astl/engine@0.25.0

## 0.24.0

### Patch Changes

- Updated dependencies [918c6b6]
  - @astl/core@0.24.0
  - @astl/engine@0.24.0

## 0.23.0

### Patch Changes

- Updated dependencies [bc6a70e]
  - @astl/core@0.23.0
  - @astl/engine@0.23.0

## 0.22.0

### Patch Changes

- Updated dependencies [e29be12]
  - @astl/core@0.22.0
  - @astl/engine@0.22.0

## 0.21.0

### Patch Changes

- Updated dependencies [60bd6ae]
  - @astl/core@0.21.0
  - @astl/engine@0.21.0

## 0.20.0

### Patch Changes

- @astl/core@0.20.0
  - @astl/engine@0.20.0

## 0.19.6

### Patch Changes

- @astl/core@0.19.6
  - @astl/engine@0.19.6

## 0.19.5

### Patch Changes

- @astl/core@0.19.5
  - @astl/engine@0.19.5

## 0.19.4

### Patch Changes

- @astl/core@0.19.4
  - @astl/engine@0.19.4

## 0.19.3

### Patch Changes

- @astl/core@0.19.3
  - @astl/engine@0.19.3

## 0.19.2

### Patch Changes

- @astl/core@0.19.2
  - @astl/engine@0.19.2

## 0.19.1

### Patch Changes

- @astl/core@0.19.1
  - @astl/engine@0.19.1

## 0.19.0

### Patch Changes

- Updated dependencies [e70eae6]
  - @astl/core@0.19.0
  - @astl/engine@0.19.0

## 0.18.1

### Patch Changes

- @astl/core@0.18.1
  - @astl/engine@0.18.1

## 0.18.0

### Patch Changes

- @astl/core@0.18.0
  - @astl/engine@0.18.0

## 0.17.0

### Patch Changes

- Updated dependencies [6c62454]
  - @astl/core@0.17.0
  - @astl/engine@0.17.0

## 0.16.0

### Patch Changes

- @astl/core@0.16.0
  - @astl/engine@0.16.0

## 0.15.0

### Patch Changes

- @astl/core@0.15.0
  - @astl/engine@0.15.0

## 0.14.1

### Patch Changes

- @astl/core@0.14.1
  - @astl/engine@0.14.1

## 0.14.0

### Patch Changes

- Updated dependencies [db8fa94]
  - @astl/core@0.14.0
  - @astl/engine@0.14.0

## 0.13.0

### Patch Changes

- Updated dependencies [35372d6]
  - @astl/core@0.13.0
  - @astl/engine@0.13.0

## 0.12.2

### Patch Changes

- @astl/core@0.12.2
  - @astl/engine@0.12.2

## 0.12.1

### Patch Changes

- @astl/core@0.12.1
  - @astl/engine@0.12.1

## 0.12.0

### Patch Changes

- Updated dependencies [340b244]
  - @astl/core@0.12.0
  - @astl/engine@0.12.0

## 0.11.1

### Patch Changes

- @astl/core@0.11.1
  - @astl/engine@0.11.1

## 0.11.0

### Patch Changes

- Updated dependencies [9ddd0b7]
  - @astl/core@0.11.0
  - @astl/engine@0.11.0

## 0.10.0

### Patch Changes

- Updated dependencies [a308fb8]
  - @astl/core@0.10.0
  - @astl/engine@0.10.0

## 0.9.0

### Patch Changes

- Updated dependencies [21ae82f]
  - @astl/core@0.9.0
  - @astl/engine@0.9.0

## 0.8.0

### Patch Changes

- Updated dependencies [33d162e]
- Updated dependencies [10b5c29]
  - @astl/engine@0.8.0
  - @astl/core@0.8.0

## 0.7.0

### Patch Changes

- Updated dependencies [8ae6707]
- Updated dependencies [0f89c80]
  - @astl/core@0.7.0
  - @astl/engine@0.7.0

## 0.6.0

### Patch Changes

- Updated dependencies [839e146]
- Updated dependencies [9f84f15]
  - @astl/core@0.6.0
  - @astl/engine@0.6.0

## 0.5.1

### Patch Changes

- Updated dependencies [bfcc51b]
  - @astl/core@0.5.1
  - @astl/engine@0.5.1

## 0.5.0

### Patch Changes

- Updated dependencies [a749b74]
- Updated dependencies [fc06f74]
  - @astl/core@0.5.0
  - @astl/engine@0.5.0

## 0.4.4

### Patch Changes

- Updated dependencies [b374609]
  - @astl/core@0.4.4
  - @astl/engine@0.4.4

## 0.4.3

### Patch Changes

- @astl/core@0.4.3
  - @astl/engine@0.4.3

## 0.4.2

### Patch Changes

- @astl/core@0.4.2
  - @astl/engine@0.4.2

## 0.4.1

### Patch Changes

- @astl/core@0.4.1
  - @astl/engine@0.4.1

## 0.4.0

### Patch Changes

- @astl/core@0.4.0
  - @astl/engine@0.4.0

## 0.3.3

### Patch Changes

- @astl/core@0.3.3
  - @astl/engine@0.3.3

## 0.3.2

### Patch Changes

- @astl/core@0.3.2
  - @astl/engine@0.3.2

## 0.3.1

### Patch Changes

- @astl/core@0.3.1
  - @astl/engine@0.3.1

## 0.3.0

### Minor Changes

- c85c3b9: A Check for several questions. `<astl-check id for label>` gives the questions it names (`for`: graded questions of its page, block ones too; without it, the inline questions of the run of text right above it) one Check, where practice checks one question at a time: one request for all of them, counted once, and they have no Check of their own; their hints, feedback and "Why?" stay theirs. Its row says how they came out ("2 of 3 correct"), read out, and the focus stays on its button. In a test, and where practice checks everything at once, it does not show. The questions of a run of text that no Check element has share an automatic Check after the last of them when there are two or more (three sentences with a gap each: one Check after the third); a question alone keeps its own. A heading starts a new run.
  
  The protocol takes `CheckRequest.elements` (and `GradeOptions.elements`), at most one of `page`, `element` and `elements`, with the problem codes it had. Upgrade the server with the player or before it: a server before 0.3 grades the whole exercise for such a check, and a 0.3 player then takes only the results of the check's own questions. The engine warns with `CHECK_EMPTY`, `CHECK_TARGET_UNKNOWN`, `CHECK_TARGET_NOT_GRADED`, `CHECK_TARGET_OTHER_PAGE` and `CHECK_TARGET_TWICE`, and writes each check into the view with its questions resolved as opaque ids.
  
  In the editor, "Elements" has "Check button": it goes after the block with the cursor with its `for` filled, drawn as the button with a tag ("3 questions") that marks its questions while selected, and a block of its own. Its card ticks the page's questions and sets the button's text; a question it checks says so in its card and goes there. An automatic Check shows where the player puts it, with "Make it a button". For hosts: `insertCheck(authoring, adapter)` for an insert menu of their own, `OutlinePage.checks` and `automatic`, `OutlineComponent.check`, block kind `check`, `InspectorModel.checkedBy`, the field `check-targets`, and from core `CHECK_TAG`, `checkFor`, `checkParts`, `planChecks`, `checkNodes` and `isCheckable`. Grading cases of the conformance fixtures take `elements`, and two gap fixtures show checks of several questions. The insert menu's Explanation icon is a ring again, not a black disc.

### Patch Changes

- Updated dependencies [c85c3b9]
  - @astl/core@0.3.0
  - @astl/engine@0.3.0

## 0.2.3

### Patch Changes

- Updated dependencies [4498fa4]
  - @astl/core@0.2.3
  - @astl/engine@0.2.3

## 0.2.2

### Patch Changes

- @astl/core@0.2.2
  - @astl/engine@0.2.2

## 0.2.1

### Patch Changes

- @astl/core@0.2.1
  - @astl/engine@0.2.1

## 0.2.0

### Patch Changes

- Updated dependencies [d3b80e3]
  - @astl/core@0.2.0
  - @astl/engine@0.2.0

## 0.1.4

### Patch Changes

- @astl/core@0.1.4
  - @astl/engine@0.1.4

## 0.1.3

### Patch Changes

- @astl/core@0.1.3
  - @astl/engine@0.1.3

## 0.1.2

### Patch Changes

- Updated dependencies [8b65594]
  - @astl/core@0.1.2
  - @astl/engine@0.1.2

## 0.1.1

### Patch Changes

- 2f8247b: Shorter npm description for @astl/astrolabe and keywords for all packages.
- Updated dependencies [2f8247b]
  - @astl/core@0.1.1
  - @astl/engine@0.1.1

## 0.1.0

### Minor Changes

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
  - @astl/engine@0.1.0
