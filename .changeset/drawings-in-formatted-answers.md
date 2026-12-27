---
'@astl/astrolabe': minor
'@astl/components': minor
'@astl/core': minor
'@astl/engine': minor
'@astl/player': minor
'@astl/server': minor
---

Drawings between the lines of a formatted answer: `<astl-long-answer tools="format formula draw">`, as in an exercise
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
