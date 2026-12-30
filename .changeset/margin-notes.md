---
'@astl/astrolabe': minor
'@astl/core': minor
'@astl/editor': minor
'@astl/editor-tiptap': minor
'@astl/engine': minor
'@astl/player': minor
'@astl/tokens': minor
---

Margin notes: `<astl-note for="scale">` is a hint, a tip, a list of things to get ready or an explanation beside what it is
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
