---
"@astl/engine": minor
"@astl/player": minor
"@astl/editor-tiptap": minor
"@astl/tokens": minor
---

Questions in table cells: a data cell (`td`) may hold one block component, a choice, true or false or a long answer
standing in the cell, with text before it, and rich blocks (paragraphs, lists) beside inline content. A second one in
a cell, or one in a header cell or deeper in a cell, is `PLACEMENT_INVALID`; a header cell keeps inline content only.
The player gives a question in a cell the width it works at (10em at least), its row as tall as it is, and a table
that cannot fit even wrapped tight now gets at most a third more room than that tightest layout (a table of short
cells still unwraps whole), so sentences stay readable beside their questions. The TipTap surface keeps a question in
its cell (loose text before it goes in a paragraph), one at most.
