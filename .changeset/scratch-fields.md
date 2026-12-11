---
'@astl/components': minor
'@astl/core': minor
'@astl/player': minor
'@astl/editor': minor
'@astl/editor-tiptap': minor
---

Scratch fields: `<astl-gap scratch>` is the student's own working, such as the carry of a written multiplication above its digits. It takes no answer (one beside it is the new warning `GAP_SCRATCH_WITH_ANSWER` and never reaches the view), `width` sets its length (with `variant="boxes"`, that many boxes; one by default), and it keeps an open slot: no verdict, no points, no Check (a task's own Check and automatic Checks leave it out), no help, never unanswered at the hand-in. The player gives it no number among the fields, names it "Scratch field", leaves it out of a page's progress and draws it lighter than an answer field (no fill, muted text, the usual solid edge). The editor's gap card has "Scratch field (not graded)", which hides the answer, the alternatives, the example and the scoring (core's `text-list` field takes `unless` for that); its chip says "Not graded", and help cannot move into it.
