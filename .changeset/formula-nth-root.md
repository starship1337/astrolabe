---
"@astl/player": minor
---

The maths palette of a formula field (a student's `type="math"` gap and the editor's formula dialog) gets a root of
any degree, "ⁿ√" after the cube root ("Nth root", "Pierwiastek n-tego stopnia"): it writes `\sqrt[]{}` with the caret
in the degree, and around a selection the selection under the root. The reader already took `\sqrt[n]{x}`, and a third
root grades as the cube root key's.
