---
"@astl/editor": patch
"@astl/editor-tiptap": patch
---

"Add option" in Select words works: it ends the exercise's last line with a new marked word, selected, so what the author types replaces it and stays a word to select (one undo step). It did nothing before, because the words are marks in the text and the button looked for a node.

The editor's authoring controls are compact, so an exercise looks as students see it: on the surface the page heads' buttons ("Add title", "Check this page"), "Add option" and "Add prompt", a frame's "In the text", a page box's select and cross, the tags and a picture's buttons; in the card (`<astl-inspector>`, its help form and picture fields) its buttons. They are small ghost buttons (no fill or line at rest, muted ink, a subtle fill on hover, the focus ring), 1.75rem high with 0.8125rem text and 0.875rem icons, sized by `--astl-editor-control-size`, `--astl-editor-control-font-size` and `--astl-editor-control-icon-size` on `<astl-editor>`; a target never goes under 24px (WCAG 2.5.8).

`@astl/astrolabe/editor` exports what a host of `<astl-editor>` needs for the help for students, as `@astl/editor` does: `HELP_OPEN` with the types `HelpOpen` and `HelpPart`, `loadHelpForm`, `EDITOR_NAMESPACE`, and the types `AstlInspector`, `AstlIssues` and `AstlHelpForm` for a host that places those elements itself. A test keeps the two entries in step.
