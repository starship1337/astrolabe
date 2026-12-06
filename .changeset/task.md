---
"@astl/core": minor
"@astl/engine": minor
"@astl/player": minor
"@astl/tokens": minor
"@astl/components": minor
"@astl/editor": minor
"@astl/editor-tiptap": minor
---

Tasks: `<astl-task>` is a numbered exercise of a page, a format element like a frame: its number, its instruction (`<astl-instruction>`), up to 3 tags (`<astl-tag>`, with an optional `icon`: `pair`, `group`, `notebook`), its lettered sub-tasks (`<astl-subtask>`, with `level` A to D) and what a page holds. It goes on a page, in the document, in a column or in a frame; a task in a task is the new error `TASK_NESTED`, its content still checked. Its `id` is required. The document's `task-numbering` (`page`, the default, `doc` or `none`) and a task's own `number`, after which the next ones count on, give its number, which the engine writes into the view. `level` 1 to 3 is a difficulty mark (stars, said in words to screen readers), `palette` 1 to 8 the colour of its number. With `check` it has one Check for every graded question in it, at its end ("Check the task"): core's rule for Check elements takes it (`CheckTree.taskCheck`), and the view holds it as a Check element at the end of the task. The player draws it with the module of styles, from `taskCss`, `TASK_ICON_PATHS` and `TASK_MARK_PATH` in `@astl/tokens`: the number and the stars in a gutter, the tags in the instruction's row, the sub-tasks lettered; on a phone the number beside the instruction. It is a region named "Task 3" in the player's language, its instruction its description. In the editor, "Task" (pl "Zadanie") in the Layout menu inserts one with a fresh id (`insertTask(adapter)` for a host's menu), the cursor in its instruction; its card (the inspector) sets its number, difficulty, Check, colour and tags with their icons, and the document's card how tasks are numbered. On the surface its number and stars are drawn as the player draws them; blocks move into a task and its sub-tasks and out of them. `scanElements` lists tasks, and the outline's checks say which is a task's own (`OutlineCheck.task`).
