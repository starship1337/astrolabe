---
'@astl/player': patch
---

A box in a line of text (a speech bubble with `display: inline-block`, a label with a padding or a border) stays one box
when a gap, a drop or a select stands at its start or its end. It was drawn as two, with the field and its full stop
alone in the second one. The text glued to the field still never parts from it, and its verdict and "?" show in the box.
