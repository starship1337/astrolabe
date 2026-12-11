---
"@astl/engine": patch
---

`\overset` in an `<astl-latex>` stacks its mark over an ordinary base, as LaTeX does: `\overset{IV}{C}`, a valence over
an element, and `\overset{\frown}{AB}`, an arc over a segment, came out beside the base as a superscript (Temml 0.14.0
writes them as an msup). The converter takes `\overset` as `\stackrel`, which Temml stacks; an error still points at its
character in the source.
