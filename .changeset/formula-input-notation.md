---
"@astl/player": patch
---

`<astl-formula-input>` fires `input` only for the author's changes: a `notation` its host sets no longer reports the
text read again as typed, nor writes that text over a `value` set in the same update. The inspector reuses one field
for the formula answers of two gaps, and selecting a chemistry gap after a maths one showed the maths gap's answer and
wrote it into the chemistry gap's `answer`.
