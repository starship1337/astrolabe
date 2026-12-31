---
'@astl/astrolabe': patch
'@astl/editor-tiptap': patch
'@astl/player': patch
'@astl/tokens': patch
---

A host page's rules for common class names no longer reach a chart or a diagram on the editing surface. The surface draws
them in the page's own DOM, and the parts of the drawings had names such as `title`, `value`, `bar` and `box`: a page
with `.title { font-family: … }` set the title of an axis in its own face, and one with a progress bar's
`.bar { height: 4px }` drew every bar as a line. Those classes carry the library's prefix now (`astl-chart-bar`,
`astl-diagram-box`). The player was never affected, since its content stands in a shadow root.
