---
"@astl/core": minor
"@astl/editor": minor
"@astl/editor-tiptap": minor
---

Tables in the editor. "Table" in the toolbar's "Layout" shows a picker beside the list: a grid of squares to point at
or size with the arrow keys, "Header row" (on by default) and "Header column", then a click or Enter inserts the table
(`tableHtml`), the cursor in its first cell; on a phone the picker has counters and "Insert table" in the list's
place. Tab goes from cell to cell and past the last one into a new row, Shift+Tab goes back. `EditorStyles.table()` and
`editTable(edit)` read and change the table at the cursor: rows and columns added and deleted (a merged cell across the
line grows or shrinks), cells merged right or down and split, the header row and header column, the caption, the table
deleted; the style form's "Table" section (a new style target, `table`) has them as buttons at the cell with the cursor,
which the surface marks with a dashed line, the table carrying `data-astl-current`. A question goes into the empty data
cell with the cursor.
