---
'@astl/components': patch
'@astl/player': patch
---

A gap keeps its size in a box that has no width of its own (a speech bubble with `display: inline-block`, a box at a
side). Such a box was as wide as its words alone: the gap was squeezed to a letter or so, the words broke for no reason,
and letter boxes stood one under another. The box is now as wide as its words and its fields, and wraps only where its
line has no room for them.
