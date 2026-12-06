---
"@astl/core": minor
"@astl/engine": minor
"@astl/player": minor
"@astl/tokens": minor
"@astl/components": minor
"@astl/editor": minor
"@astl/editor-tiptap": minor
---

Badges: `<astl-badge>` is a number or a short text in a shape (a lesson number in a shield, a level pill, a tag), a format element of rich text like a layout, not a component. It sits in text where an inline component may (paragraphs, headings, list items, captions, help, a callout's text), never in a link or in a component's children (`PLACEMENT_INVALID`); it holds plain text, and more than 24 characters is `BADGE_TOO_LONG`, a warning. Its `id` is required and no view holds it. `shape` is `pill`, `circle`, `square`, `shield` or `tag`; `fill` is `solid`, `soft` or `outline`; `palette` 1 to 8 takes the author palette, else the accent. The player draws it with the module of styles (a view with badges loads it), from `badgeCss` in `@astl/tokens`: sized by the text around it, its text at 4.5:1 on its fill, no fill in high contrast. In the editor, "Badge" (pl "Znaczek") in Elements inserts one, selected, and its card edits its text (the new inspector field and change `text`), shape, fill and colour; `insertBadge(adapter)` does the same for a host's menu.
