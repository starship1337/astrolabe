---
'@astl/astrolabe': minor
'@astl/core': minor
'@astl/engine': minor
'@astl/server': minor
'@astl/player': minor
---

Answers that are drawings: a slot kind `drawing`, kept for the teacher like an open answer and never graded, at most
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
