---
'@astl/astrolabe': minor
'@astl/components': minor
'@astl/core': minor
'@astl/engine': minor
'@astl/player': minor
---

Figures on drawing boards: a tool with triangles, polygons, angles, a sector, a number line and solids, wherever `draw`
is among the tools: `<astl-drawing>`, a sheet in a formatted answer, a scratchpad and the board of a model answer.

- A press draws one of a usual size, a drag one as large as wanted. A figure is one thing to select, move and copy, with a
  grip on each corner; from the keyboard Space takes a corner and the arrow keys move it.
- A panel has a field for the name of each corner, for each angle, each side and the measures of a solid. Every label
  finds its own place and moves with the figure. `90°` draws the mark of a right angle: an arc with a dot in Polish, a
  square in other languages.
- "Fill" tints figures, rectangles and ellipses in their colour.
- A graph may be drawn on a part of the axes, with a full circle, an empty one or none at each end, or go through points
  joined with straight lines or a curve. Its formula need not stand beside it, and axes need not have numbers.
- A number line has intervals, up to four, whether the question has `graphs` or not.
- The answer is `drawing/3` once one of these is on the sheet; any other stays `drawing/1` or `drawing/2`, byte for byte.
  A host that reads drawings with an older version should be upgraded first: to it a `drawing/3` is no drawing.
- `@astl/core/figure` draws a figure and says what a point meets of one; `drawingSvg` and `openBrief` take all of them.
- Mended: a tool that is off for now, "Undo" with nothing to undo, looks it in forced colours too.
