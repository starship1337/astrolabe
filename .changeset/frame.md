---
"@astl/core": minor
"@astl/engine": minor
"@astl/player": minor
"@astl/tokens": minor
"@astl/components": minor
"@astl/editor": minor
"@astl/editor-tiptap": minor
---

Frames: `<astl-box>` groups text and components under a title (a "work with the text" box, a review card, a project sheet), a format element like a layout, so it holds block components, which `astl-callout` cannot. It goes on a page, in the document or in a column; a frame in a frame is the new error `BOX_NESTED`, its content still checked, and it holds a layout only where it is not in a column. `<astl-box-title>` (optional, first) and `<astl-box-tag>` (optional, after it, an outlined label) hold text with formatting, a badge or a picture; then come blocks, components, layouts and Check elements. Its questions grade as outside it, and the Check of a question in it stays in it. `title-place` is `inside`, `border`, `pill` or `tab`; `variant` is `outline`, `soft` or `card`; `icon` is `info`, `tip`, `warning`, `book`, `pencil`, `checklist` or `star`; `palette` 1 to 8. The player draws it with the module of styles, from `boxCss` and `BOX_ICON_PATHS` in `@astl/tokens`: a title that wraps on a phone grows down into the frame, text on a filled title at 4.5:1, and with a title it is a region named by the title's words. In the editor, "Frame" (pl "Ramka") in the Layout menu inserts one with the cursor in its title; its style form (the new style target `frame`, and `frame()` and `editFrame()` of `EditorStyles`) sets its title position, look, icon, colour and tag, removes it keeping its content or deletes it; blocks move into it and out of it, and a block inserted in it stays in it. Also: a component manifest can no longer take the tag `astl-badge`, nor the frame's tags, which are the format's own.
