---
'@astl/astrolabe': minor
'@astl/core': minor
'@astl/editor': minor
'@astl/engine': minor
'@astl/player': minor
---

The author chooses whose the scratchpads are, and a typed function draws its graph on them.

- **The default changes.** With `<astl-player scratchpad>` an exercise has one scratchpad for all of it again, at hand on
  every page and the student's alone, whether its tasks are numbered or not. Write `<astl-doc scratchpad="task">` for one
  at the foot of each numbered task, handed in with the answers, as 0.37 had them. What a student drew on the scratchpad
  of a task in 0.37 stays there, is handed in and goes with "Start over".
- **Graphs on the scratchpad:** a formula typed for axes draws its graph, as on a board with `graphs`. Write
  `<astl-doc scratchpad-graphs="off">` where drawing the graph is the task.
- The views of documents that say neither stay as they were, and their hashes with them. Another value of either is
  `ATTRIBUTE_INVALID`.
- `inspectDocument` offers both: `scratchpad` once the document has a task, `scratchpad-graphs` always.
