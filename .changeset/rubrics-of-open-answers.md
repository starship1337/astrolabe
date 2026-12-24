---
'@astl/astrolabe': minor
'@astl/core': minor
'@astl/engine': minor
'@astl/server': minor
'@astl/player': minor
'@astl/components': minor
'@astl/editor': minor
'@astl/editor-tiptap': minor
---

A model answer and what the points are for, in a question students answer in their own words or with a drawing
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
