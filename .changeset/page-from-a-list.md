---
'@astl/editor-tiptap': patch
---

A page picked in a host's own list of pages (`adapter.select(id)`) comes to the top of the editor, the first time too.
Before, the first pick moved the cursor and scrolled nothing, as the list held the focus, and a later one stopped as soon
as the page's first line showed at the bottom. An element picked first from outside the editor is scrolled into view as
well.
