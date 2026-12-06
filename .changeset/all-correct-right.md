---
"@astl/core": patch
"@astl/engine": patch
---

A right answer under all-or-nothing scoring (a multi-slot `all-correct` group: by default a true/false block, a multiple-answer choice, an order, marked words and hotspots) now marks every answered item right, as per-item scoring does, so the student sees each right answer and not only the block's verdict. A wrong one still shows only the block's verdict, never which item is wrong (`GradeResult.slots`), and a crossword's words keep their verdicts at their clues.
