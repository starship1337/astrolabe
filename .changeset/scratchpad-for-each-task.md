---
'@astl/astrolabe': minor
'@astl/core': minor
'@astl/engine': minor
'@astl/player': minor
'@astl/server': minor
---

A scratchpad for every numbered task: with `<astl-player scratchpad>` each has a drawing board of its own, where an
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
