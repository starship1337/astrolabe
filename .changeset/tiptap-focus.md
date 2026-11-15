---
"@astl/astrolabe": patch
"@astl/editor-tiptap": patch
---

The TipTap adapter's `focus()` leaves a surface that already has the focus as it is. Called a frame after a host closes a panel, it no longer puts the cursor back where it was when the author has just clicked somewhere else.
