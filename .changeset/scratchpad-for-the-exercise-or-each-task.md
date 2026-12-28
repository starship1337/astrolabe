---
'@astl/astrolabe': minor
'@astl/core': minor
'@astl/editor': minor
'@astl/engine': minor
'@astl/player': minor
---

The author chooses where a scratchpad is, and a typed function draws its graph on it.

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
