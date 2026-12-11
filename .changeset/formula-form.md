---
"@astl/core": minor
"@astl/editor": minor
"@astl/editor-tiptap": minor
---

A formula selected on the surface shows in the inspector, under the heading "Formula": `<astl-formula-form>` changes it
in place with the formula dialog's field, preview and palette, maths or chemistry, on a line of its own or not. Each
change that makes a whole formula goes onto the page at once, written as `mathNotation` says, the formula still selected
and the focus in the field; typing one formula is one step to undo. While the field holds no whole formula the page
keeps the last one and the form says why. `loadFormulaDialog()` defines it with the dialog. The `EditorAdapter`
contract gains the optional `formula()`, the formula selected as a whole (`{ latex?, mathml?, block }`), and
`setFormula(source)`, which puts a formula in its place; the TipTap adapter has both.
