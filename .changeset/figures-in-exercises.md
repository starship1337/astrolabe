---
'@astl/astrolabe': minor
'@astl/components': minor
'@astl/core': minor
'@astl/editor': minor
'@astl/editor-tiptap': minor
'@astl/engine': minor
'@astl/player': minor
'@astl/tokens': minor
---

Figures and graphs that an author draws: `<astl-figure>` holds a drawing, the JSON of a board, and stands wherever a
picture does: in text, under a caption in a `<figure>`, in a prompt, an option, a card, a table's cell, a reference sheet
and help.

- The player draws it in the colours of its place and the reader's theme, as large as what is on it. In a narrower column
  it scales down while its letters and numbers stay large enough to read. `paper` puts squares, lines or dots under it.
- Whoever cannot see it hears what it shows. Without an `alt` the engine describes the drawing in the language of its
  place: "Triangle ABC. Angle A: 45°, angle B: 61°, angle C: ?". English and Polish are in `engineMessages`; a catalog for
  the namespace `astl.figure` adds a language. `openBrief` has the same words.
- In the editor, "Figure or graph" in "Elements" opens the board students draw on, over the whole window and with every
  tool. A double-click on a figure, or "Change the drawing" in its card, opens it there again. The caption, the place and
  the size are those of a picture.
- For a host's own menu: `loadFigureDialog()`, `<astl-figure-dialog>` and `insertFigure(adapter, drawing)`;
  `authoring.figureText(drawing, lang)` gives the description. `EditorAdapter.insert` takes `{ inline }`, what goes in
  instead where no block does.
- For components of your own: `PICTURES` in `@astl/core` selects pictures of both kinds, and `loadFigures(element)` of
  `@astl/player/figure` draws the ones in it.
- New issue: `FIGURE_DRAWING_INVALID`, for a figure that holds no drawing that can be read.
- Mended: with the cursor in a prompt or an option, a picture or a formula from the insert menu goes in there; it went
  after the question. An arrow key at the end of a table's cell goes on to the next cell; it could stop between the two,
  and what was typed there made a cell of its own.
