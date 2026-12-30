---
'@astl/astrolabe': minor
'@astl/core': minor
'@astl/devkit': minor
'@astl/editor': minor
'@astl/editor-tiptap': minor
'@astl/engine': minor
'@astl/player': minor
'@astl/server': minor
---

Points a teacher gives open answers are part of the result, and until then it says how many wait.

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
