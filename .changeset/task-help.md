---
'@astl/core': minor
'@astl/engine': minor
'@astl/player': minor
'@astl/editor-tiptap': minor
---

Help for a whole task: `<astl-hint>`, `<astl-explanation>` and `<astl-feedback>` placed directly in a task with `check` are the task's. The view offers them on the task's own Check element and the key holds them by that Check's id with the questions it is for (`KeyHelp.elements`). The player shows one row at the task's end: "Check the task", how its questions came out, the hint's button and, after a check of the task, its explanation ("Explanation for this task") and its feedback by the questions' overall verdict. A task's hint costs its share on each of the task's questions. Help in a task without `check` could never show: it goes, with the new warning `TASK_HELP_UNCHECKED`. The editor keeps such help in the task (from the menu's "Hint", "Explanation" and "Feedback" with the cursor in the task) and moves it only into the task's questions. An exercise of many small fields (the digits of a written calculation) can now have one help instead of one on each field. Upgrade the grader before serving views with task help: an older one serves a task's hints for free and never sends its feedback or explanation.
