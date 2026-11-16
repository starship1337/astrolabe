---
"@astl/astrolabe": minor
"@astl/editor-tiptap": minor
---

The editor's HTML view lays the source out for reading: each page, block, layout, column, list and component on a line of its own, indented by its level; a paragraph's text with its gaps and selects stays on one line as it was. White space goes only where Astrolabe, the editor and browsers ignore it, so the layout is the same document. The source the editor keeps and hands to the host (`value`) is unchanged, and only looking at the HTML, or laying it out another way, changes nothing: no change event, no undo step. The text area grows with the text where the browser supports `field-sizing`. The layout comes with the view's module, outside the editor's first load.
