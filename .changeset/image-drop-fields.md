---
"@astl/components": minor
---

`<astl-image-drop>` stands its fields on the picture wherever they fit, not only when every zone is at least two
targets wide and one high. Each field keeps the box the widest label gives it, centred on its zone and inside the
picture; when no two of those boxes come closer than `--astl-space-1` at the element's width, the fields stand on the
picture, and otherwise in the numbered list under it, as before. The layout is decided from the element's width and
the labels' sizes, so putting, moving, checking or taking back labels never moves a field; a resize or a new text size
may, and then the labels stay where they are and the focused field keeps the focus. On the picture a field is as wide
as its label: once it holds one, its zone's number and its verdict are badges on its top edge, so a check never widens
it. In forced colours the frame of a zone that holds a label no longer shows around its field.
