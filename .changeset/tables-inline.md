---
"@astl/core": minor
"@astl/engine": minor
"@astl/player": minor
"@astl/components": minor
"@astl/editor": minor
"@astl/editor-tiptap": minor
"@astl/tokens": minor
"@astl/astrolabe": minor
---

Tables in rich text: `table`, `caption`, `thead`, `tbody`, `tr`, `th` (`scope`, `colspan`, `rowspan`) and `td`
(`colspan`, `rowspan`), a block wherever a figure may be. Cells and the caption hold inline content, inline components
among it, which keep their ids and slots as anywhere. The source is read as a browser reads it; what stays broken is
`TABLE_INVALID` (parts out of order or missing, rows that cover different columns, a span past its rows), more than
12 columns or 50 rows `TABLE_TOO_LARGE`. The style allow-list adds `border-collapse` and `border-spacing`; tag rules
and named styles reach every part.

The player draws a table as wide as its column, its head tinted and its row headers lighter (lines only in high
contrast), in a box of its own that scrolls sideways when the table is too wide, never the page: at its content
width when it cannot fit wrapped tight, with fading edges where there is more to see, the box then a stop of the
keyboard named by the caption ("Table" otherwise). Fields in cells (a gap, a select, a drop) keep their size and
their words whole instead of being squeezed: inline components read `--astl-inline-line`, `--astl-inline-wrap`,
`--astl-inline-hyphens` and `--astl-inline-min`, which a cell sets. The TipTap surface keeps tables, their cells
written in place, a wide one scrolling in its box; tools to change a table's shape come with the table's editing.
