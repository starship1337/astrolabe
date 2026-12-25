---
'@astl/astrolabe': patch
'@astl/core': patch
---

A formula's absolute value closes after an exponent, an index or a root that is a function's name (`|x^ln|2`), typed as
well as in braces. Before, a typed one was read as not closed, while the LaTeX kept of it was read as complete.
