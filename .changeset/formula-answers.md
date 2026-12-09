---
"@astl/core": minor
"@astl/engine": minor
"@astl/components": minor
"@astl/astrolabe": minor
---

Fractions and formulas as students' answers. A gap's `type` takes three new values. `fraction`: a numerator's box over
a denominator's (`mixed` adds a box for the whole part), the answer written `3/8` or `1 3/4`; any equal fraction
counts, compared exactly as integers, and with the private `exact` only the same numbers. `math`: a formula typed in
one field as on a calculator (`3/4` is a stacked fraction, `x^2` a power, `√(x+1)` a root, `*` the multiplication dot,
`<=` ≤, functions by their names such as `sin x` and `tg α`, a decimal comma where the content language writes one),
or in the LaTeX of a small subset; while the field has the focus, a panel over it shows the formula's preview drawn as
MathML and a palette of signs in tabs (basic signs, relations and sets, geometry, Greek letters, functions; for
chemistry reactions and the periodic table; the down arrow goes to it, the arrows move among the signs and up to the
tabs, Enter writes a sign and goes back, Escape closes it), and at rest the field draws the formula. `chemistry`: the
same field for mhchem's notation (`2H2 + O2 -> 2H2O`), read the way mhchem reads it. The value of a formula gap is the
LaTeX of what the student typed (`\frac{3}{4}`, `\ce{2H2 + O2 -> 2H2O}`), graded in one normal form: spaces, braces
and the spelling of a sign do not count, the order of terms and the form do. New slot kinds `fraction` and `math`; new
issues `GAP_FRACTION_INVALID`, `GAP_FRACTION_MIXED`, `GAP_FORMULA_INVALID`, `GAP_FORMULA_UNSUPPORTED` and the warning
`GAP_VARIANT_IGNORED`; a starter with a fraction gap and a formula gap. The notation's reader is the new entry
`@astl/core/formula` (`readFormula`: its tree, its LaTeX, its normal form, its problems; `mathNodes`, `formulaText`),
which the engine grades with and needs no LaTeX converter, so grading stays synchronous and never changes with Temml.
The formula field loads with the first formula gap, never with text gaps or a player's first load.
