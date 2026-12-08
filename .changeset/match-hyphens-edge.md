---
"@astl/components": patch
---

A match's word a fraction of a pixel wider than its side hyphenates again: since 0.19.1 its name counted it as fitting
(its side's width read rounded, with half a pixel to spare), did not hyphenate, and the word broke without a hyphen. The
side is now measured in fractions of a pixel, a word within a pixel of it counts as too wide, and the names are measured
again once a face has loaded, which may widen their words without resizing their boxes.
