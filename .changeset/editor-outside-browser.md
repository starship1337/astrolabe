---
"@astl/editor-tiptap": patch
---

`new AstlEditor()` works outside a browser again (Node, a server that reads the element's `authoring`): 0.4.0 made the observer that keeps `--astl-editor-toolbar-block-size` up to date in the constructor, which threw "ResizeObserver is not defined" there; the editor now makes it when it first connects.
