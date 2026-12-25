---
'@astl/astrolabe': minor
'@astl/core': minor
'@astl/engine': minor
'@astl/player': minor
'@astl/components': minor
'@astl/editor': minor
---

Axes and graphs on a board, in `<astl-drawing>` and on the scratchpad:

- "Axes" (`G`) puts a coordinate system on the sheet to draw on. Each axis has a scale of its own: a square is worth 1,
  2 or 5 times a power of ten, or a part of π. Students set from where to where it runs by pulling its ends or in a
  panel, and one that starts far from 0 begins with a zigzag, as on paper.
- With the new attribute `graphs` a formula typed for the axes draws its graph, up to four on the same axes, which fit
  themselves to where the graphs cross and turn, with a square to spare. It is off unless the question has it: often
  drawing the graph is the task. A model answer drawn in the editor has it either way; the scratchpad never does.
- `tools` takes `axes`, and has it by default: **a board whose question names no `tools` gets the new tool**. Name the
  others (`tools="draw text formula"`) where it should not be there.
- An answer with axes is `drawing/2`, one without them stays `drawing/1`. **A grader older than this release** takes a
  drawing with axes for no answer: upgrade it together with the player, or before it.
- `drawingSvg` draws axes too, their decimals in the language you give it as `lang`.
- What draws axes and graphs is a module of its own, 11 KiB gzip, that loads with the first axes on a board. Formulas
  are read, never run as code, so a strict Content Security Policy allows them.

Fixed on the board:

- A press on the sheet right after a text or a formula drew the focus ring around the whole sheet, as if it came from
  the keyboard.
- The field a formula is typed in had two focus rings, one inside the other. It has one.
- Lines typed low on the sheet went on behind the colours and "Full window", which stand over its lower corners. The
  line being typed stays above them.
- Where a high sheet goes on below the window, the field a formula is typed in covered the colours and "Full window".
  They stand above it.
- The picture `drawingSvg` makes had smaller fractions than the board the student drew on. They are as large as there.
- On a phone on its side the field a formula is typed in was hidden behind the bar once the keyboard came up, on a board
  and in a written answer. It is in sight, and the whole window has a phone's tools there: one row at its bottom.

For components and editors of your own: `InspectorField.when` reads lists too (a field shown while `tools` has `axes`).
`@astl/core/graph` reads a formula as a function of x and draws its line on axes. `drawItem` of `@astl/core/drawing`
draws every item but axes: these are for `drawAxes` of that module.
