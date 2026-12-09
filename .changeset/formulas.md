---
"@astl/core": minor
"@astl/engine": minor
"@astl/player": minor
"@astl/components": minor
"@astl/editor-tiptap": minor
"@astl/tokens": minor
"@astl/devkit": minor
"@astl/astrolabe": minor
---

Formulas, maths and chemistry. Content may hold `<math>`, a formula in MathML that browsers draw themselves, kept as
the MathML Core subset of `@astl/core/mathml` (rows, fractions, roots, scripts and limits, prescripts, spaces, tables,
`menclose` with `top`, `bottom` and `box`); anything else in it goes with a warning. `<astl-latex>` holds a formula in
LaTeX, mhchem's `\ce{}` and `\pu{}` for chemistry included, and the engine turns it into a `math` element, so views
hold MathML only. Both sit wherever inline formatting may, the inline children of components included (prompts,
options, items, clues); text-only children, badges and hand-drawn marks refuse them (`PLACEMENT_INVALID`). The engine
takes a LaTeX converter as the option `latex`: `latexConverter` of the new entry `@astl/engine/latex` (Temml) converts
at once, `lazyLatexConverter()` of `@astl/engine` loads it with the first formula (the default of `@astl/astrolabe`'s
`createEngine` and `defineEditor`; `compile` waits for it). New issues: `LATEX_INVALID` (with the character where the
LaTeX stops making sense), `LATEX_UNSUPPORTED` (with the command), `LATEX_TOO_COMPLEX`, `LATEX_UNAVAILABLE`. The player
loads a module of formulas with the views that hold them and with help: it cleans them with the subset and names each by
a line of text for screen readers (`1/2 + 1/4`, `x² + 1`, `2H₂ + O₂ → 2H₂O`), which elements also use in their
announcements. Formulas draw in the new token `font-math` (a host's own math face loads only with formulas), with
fractions in running text at full size and indices never under the small text size. The editor's surface keeps
formulas as written and draws them; inserting and editing them comes later.
