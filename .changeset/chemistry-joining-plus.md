---
"@astl/core": patch
---

A chemistry answer typed with no spaces around the plus between two substances (`2Mg+O2->2MgO`, `NaCl->Na++Cl-`,
`H++OH-->H2O`) reads as the equation it is: the plus joins them, as one with spaces does, and the value writes its
spaces (`\ce{2Mg + O2 -> 2MgO}`), so it grades as the author's spaced answer. It used to read as a charge, a sign the
field did not know, and grade wrong. A plus at the end of a substance stays its charge, before a state of matter too
(`Na+(aq)`, which used to be a sign the field did not know).
