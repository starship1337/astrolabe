---
'@astl/astrolabe': minor
'@astl/components': minor
'@astl/player': minor
'@astl/tokens': minor
---

`<astl-drawing>`: a question answered on a board. Under it lies a sheet of squared paper to draw, write and work out
on, for the teacher: a pen, lines, arrows, rectangles, ellipses, texts, formulas and chemistry, an eraser, undo and redo,
four colours, thick and dashed lines, larger and bold writing.

- What is drawn keeps to the squares, with its length or sides shown while it is made; the sheet grows down as it fills.
- "Full window" opens the board over the whole window with the question at hand, with zoom. Where the page has no room to
  draw in, as on a phone, it shows the drawing and a button that opens the window.
- Every tool has a letter (`L` a line, `T` a text, `F` a formula), shown in its button's tooltip, in the language of the
  page. All of it works with the keyboard alone: the arrow keys move a cursor over the squares.
- `paper` (`squares`, `lines`, `dots`, `plain`), `rows`, `tools` (`draw text formula`: what students get) and a picture
  under the drawing (`src`, `alt`, `width`, `height`). In the authoring kit: a component and the starter "Draw it and
  work it out".
- The board is a module of its own that only views with a drawing load. A player's first load grows by 0.3 KiB gzip.
- Three tokens for its pens, `--astl-pen-blue`, `--astl-pen-red` and `--astl-pen-green`. **A look of your own that sets
  the whole colour scheme sets them too**: `checkStyleTemplate` names the pairs below 4.5:1.
