---
'@astl/astrolabe': minor
'@astl/components': minor
'@astl/core': minor
'@astl/player': minor
---

`<astl-long-answer tools="format formula">`: an answer written in an editor, with bold, italic and underlined words, lists
and formulas inside a sentence, for the teacher. Without `tools` a long answer is the plain text area it was.

- A solution step by step: a formula alone in its line is a step, and `Enter` begins the next one under it. The new
  starter is "Solve it step by step".
- "Full window" opens the same text over the whole window with the question beside it; on a phone the tools stand over
  the screen keyboard.
- `minwords` asks for a number of words, with `tools` or without: "35 of 40 words". Nothing blocks a shorter answer.
- All of it works with the keyboard alone: `Ctrl+B` (`Cmd+B` on a Mac), `Ctrl+E` for a formula, `* ` for a list, undo and
  redo. What is pasted keeps its bold words, its lists and its formulas.
- With `persist` the editor says "Saved in this browser" under the answer (`ElementContext.kept` tells a component of your
  own).
- The engine is ProseMirror, through `@tiptap/pm`, a new dependency of `@astl/components`. It is a module of its own that
  loads with the first such answer a student can write; until then, and if it cannot load, a plain text area takes the
  answer. A player's first load does not grow.
