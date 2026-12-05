---
"@astl/core": minor
"@astl/engine": minor
"@astl/player": minor
"@astl/components": minor
"@astl/editor": minor
"@astl/editor-tiptap": minor
---

Horizontal rules: `<hr>` joins the rich-text allow-list as a block that holds nothing, wherever a paragraph may be (a page, the document, a column of a layout, a callout or a passage to mark words in, the help for students); in a prompt, an option or a card it is removed (`ELEMENT_REMOVED`). The player draws it as a thin line in the muted ink colour, as wide as its column. Its line is its top border, so the author's border styles are its look, with `width` and `margin`; in the dark theme the line keeps 3:1 on its ground, and in high contrast it takes the text colour. In the editor, "Horizontal line" (pl "Linia pozioma") closes the Layout menu: it puts a rule after the block with the cursor and the cursor on the line after it. On the surface a rule sits in a box a pointer can take; selected, it is the style target `rule` (`EditorStyleTargetKind`), whose form, "Line style", sets the line's colour, style and thickness, its width and the space around it.
