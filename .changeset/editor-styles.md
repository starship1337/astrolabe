---
"@astl/astrolabe": minor
"@astl/core": minor
"@astl/editor": minor
"@astl/editor-tiptap": minor
---

The editor gets styles. `EditorAdapter.style` is a new optional capability, implemented on the TipTap surface. The toolbar has font, size, text colour, highlight, alignment, spacing, a style menu and clear formatting; `defineEditor({ fonts })` sets its fonts. `<astl-style-form>` (with "Own CSS", which shows what the allow-list refused, and "Save as a style") and `<astl-style-rules>` load on first use, and `astl-style-open` lets a host show them in its own place. Pictures and figures show their position and width, with a corner handle and a field that write the same. The insert menu has a group "Layout". A component in a narrow column of the surface keeps its words whole (`--astl-editor-column-with-component`).
