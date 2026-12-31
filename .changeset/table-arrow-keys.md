---
'@astl/astrolabe': patch
'@astl/editor-tiptap': patch
---

The arrow keys in a table on the editing surface go where they point. Up and down go to the cell over or under, in the
same column, with merged cells counted and the caption over every column; they used to go to the next or the previous
cell of the source. Left and right go through the cells in reading order, as before, and now also into the table from
the text before it, which they used to jump over, and out of it from its first cell. Past the table's edge the caret
goes to the text beside it; where there is none, it stands beside the table and what is typed becomes a paragraph.
