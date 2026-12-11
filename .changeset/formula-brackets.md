---
'@astl/core': patch
---

A formula field draws brackets the size of the line they hold, as an author's `\ce{}` and LaTeX draw the same formula:
`Ca(OH)₂`, `(NH₄)₂SO₄`, `2(x + 1)`. In a math face whose plain bracket is shorter than a letter's box (Noto Sans Math),
it drew them a size larger and wider, so they stood apart from what they hold (`Ca ( OH ) ₂`). Brackets around a
fraction still grow with it; what is graded does not change.
