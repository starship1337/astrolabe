---
"@astl/core": minor
"@astl/player": minor
"@astl/components": minor
"@astl/editor": minor
"@astl/editor-tiptap": minor
"@astl/astrolabe": minor
---

Formulas in the editor. "Formula" in the insert menu (and the featured insert `formula`) opens a formula dialog, maths
or chemistry: the author types as students type formula answers (`3/4`, `x^2`, `sin x`; `2H2 + O2 -> 2H2O`) or in
LaTeX, with a live preview and the palette in tabs, the periodic table in chemistry and, for maths, "More" (sums,
products, integrals, limits, vectors, a matrix), whose signs write LaTeX the LaTeX converter draws; "On a line of its
own" sets `display="block"`. It shows what goes into the source and inserts nothing while the formula is unfinished or
does not convert. A formula on the surface opens it again on a double-click, or Enter while selected, and the new one
takes its place in one step to undo. The editor option `mathNotation` (`latex`, `mathml`, `both`; default `both`)
says how the dialog writes formulas: `<astl-latex>`, or `<math>` converted from what is typed, MathML pasted into the
field kept where MathML is written. `loadFormulaDialog` and the dialog's types are exported for hosts that place it
themselves.

A fraction or formula gap's chip on the surface draws its answer, and its card takes the answer and the worked example
in the formula field students type in. An inspector field declares this with `formula` (`{ by, values }`: the
attribute holds a formula while another attribute has one of these values).

The formula field moves from `@astl/components` to `@astl/player/formula-field`, shared by formula gaps and the editor,
with `<astl-formula-input>` (`defineFormulaInput`): the field on its own, its panel over it or, with `inline`, always
open under it, and tabs a host adds (`authorTabsOf`).
