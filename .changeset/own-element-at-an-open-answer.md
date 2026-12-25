---
'@astl/astrolabe': minor
'@astl/editor': minor
'@astl/player': minor
---

Places for a host's own element at an open answer, for a tool that helps to grade it.

- A child of `<astl-player>` with `slot="open-<slot id>"` shows under that question, after its model answer and criteria.
  The place comes with the rubric, so a question without one has none.
- A child of `<astl-inspector>` with `slot="rubric"` shows at the head of an open answer's "Grading" (`<astl-rubric-form>`
  has it as `start`).
- `loadRubricForm()` resolves with `setRubric(adapter, id, { modelAnswer, criteria })`, which writes what such a tool
  proposes into the question, with the texts as a brief has them (`openBrief`).
- `authoring.preview(source)` gives the `metadata` of its view too: which answers are open, and what theirs are worth.
