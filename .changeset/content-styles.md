---
"@astl/astrolabe": minor
"@astl/components": minor
"@astl/core": minor
"@astl/editor": minor
"@astl/editor-tiptap": minor
"@astl/engine": minor
"@astl/player": minor
---

Authors' own styles, column layouts and named styles in the content format.

- `style` on every element, checked by an allow-list (`cleanStyle`, `@astl/core/declarations`): what it refuses goes with
  a warning, `STYLE_REMOVED`. `STYLE_LOW_CONTRAST` warns about text that is hard to read.
- `<astl-columns>` with 2 to 4 `<astl-column>` on a page, wrapping by themselves on a phone.
- `<astl-style>` first in `<astl-doc>`, by `name` (applied by `class`) or `for` a tag. The engine writes them into each
  element: a view holds only `style`.
- The player draws them from a chunk that only such a view loads, through the CSSOM (a strict CSP allows it), following
  the theme, and stays within the column on any screen.
- The TipTap surface keeps them on every node and mark, shows them, and keeps block moves, page breaks and
  `EditorAdapter.insert` inside a column. A paste keeps what the allow-list allows, and only classes the document defines.
