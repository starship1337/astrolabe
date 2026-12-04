---
"@astl/astrolabe": minor
"@astl/editor": minor
"@astl/editor-tiptap": minor
---

A host lays out the editor's toolbar and page heads without a release of its own. `toolbarLayout` (a `defineEditor` option and an `<astl-editor>` property; `layout` on `<astl-toolbar>`) names the toolbar's items and their order, with `TOOLBAR_ITEMS` and `DEFAULT_TOOLBAR_LAYOUT` to extend or restrict. Every toolbar button is a part of its own, `button-<name>`, which `<astl-editor>` exports as `toolbar-button-<name>`. Children with `slot="toolbar-start"` or `slot="toolbar-end"` sit at the ends of the toolbar's bar, each with its own tab stop. `pageActions` (option, property and `page-actions` attribute; `PAGE_ACTIONS`; also an option of `astrolabeExtensions`) chooses the buttons of the page heads, live, and each of them has `data-action`. `<astl-editor>` keeps `--astl-editor-toolbar-block-size` on itself and has a `toolbar` getter; the toolbar's `popupOpen` says whether a popup is open, and an Escape that closes one, or the picture dialog, no longer reaches a host's keydown listener on the editor. With none of these set, the editor looks and works as before.
