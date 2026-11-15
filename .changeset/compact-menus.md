---
"@astl/astrolabe": patch
"@astl/editor": patch
---

The toolbar's menus and insert menus are compact.

- Popovers have a light frame (`--astl-line`), `--astl-radius-m` corners and `--astl-space-2` inside.
- Menus (paragraph style, font, size and the rest): less padding around and in the items, 2px between them; they keep `--astl-target-min`.
- Insert menus ("Elements", "Templates", "Layouts"): no visible "Insert" title (the toolbar's button names the menu; the title is still the section's name), entries without a frame (a disabled one keeps its dashed frame), and the search with `--astl-space-2` around it.
- `<astl-insert-menu>` with one group in `groups` shows that group's title to screen readers only.
