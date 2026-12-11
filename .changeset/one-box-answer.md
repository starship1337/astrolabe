---
"@astl/engine": patch
---

A gap of one box whose answer is 1 compiles. The view guard took the gap's count of boxes (`boxes="1"`) for its answer
leaking into the view and failed the compile, so a digit 1 could not be asked in a box: a written sum or product of
digits in boxes broke on its first 1. A one-character answer or alternative is no longer looked for in a view, as it
matches a short value or a word by chance; longer ones still are.
