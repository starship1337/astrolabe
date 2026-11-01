---
"@astl/astrolabe": patch
"@astl/editor-tiptap": patch
---

`<astl-editor>` keeps a host's sticky toolbar (`position: sticky` on `::part(toolbar)`) working: its bands are a column of flex items, not a grid, so the toolbar holds through the whole editor in every engine, not only within its grid row, and what the editor scrolls into view (the caret, a picked element or page) stops just below the toolbar instead of under it. The editor reference shows how.
