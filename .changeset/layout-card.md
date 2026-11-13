---
"@astl/astrolabe": minor
"@astl/editor": minor
"@astl/editor-tiptap": minor
---

A layout has no tab over it on the surface any more, so the page keeps the place the student sees. While the cursor is in a layout's text (in no exercise or figure there), its columns' edges turn solid in the accent colour (as wide as before, so nothing moves) and it carries `data-astl-current` (class `astl-layout-current`), as the frame with the cursor does: a host shows the layout's settings beside the page and draws its line to it. The layout's style form starts with its commands, open, under "Columns" ("Change layout", "Remove layout", "Delete with content"); its style sections follow, closed.
