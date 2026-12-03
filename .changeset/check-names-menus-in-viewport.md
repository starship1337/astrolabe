---
"@astl/editor": patch
"@astl/editor-tiptap": patch
---

A Check element's card numbers each question among those of its type on its page, in page order ("Gap 1" to "Gap 4", "Closed question 1"), block questions too, which it named by their block ("Closed question 4" on a page with one).

The editor's popups (the style, font, size, colour, alignment and spacing menus, the link form, "Elements", "Templates" and "Layout") and the picture dialog stay inside the viewport: no wider or taller than it (they scroll inside), moved along to fit, and above their button where they fit only there. This holds on a page that enlarges its text with `zoom`, where they ran past the right edge (a 390 px phone at 125%), and when the viewport changes while one is open. The colour swatches stay four a row and narrow where the popup has less room.
