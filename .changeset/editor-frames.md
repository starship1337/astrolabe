---
"@astl/astrolabe": minor
"@astl/core": minor
"@astl/components": minor
"@astl/editor": minor
"@astl/editor-tiptap": minor
---

The editor reads like a word processor: one flowing text per page, with its elements framed.

- The TipTap surface frames each block component, with a label tab at the frame's top start: the type's icon, its name in bold and a summary of its items and points ("Closed question · 4 items · 1 pt", "4 elementy · 1 pkt"), never an id. Text runs are unframed. The frame with the cursor is in the accent, its tab filled; a frame with issues is dashed in the colour of the worst one and says them under its tab, without the page.
- The inspector's head gives the type and "Move up", "Move down" and "Delete" for the block component with the cursor (the adapter's `moveBlock` and `removeBlock`, left out without them): one undo step each, said in the editor's live region.
- The toolbar, in order: text style, bold, italic, underline, link, lists; the featured inserts, "Elements" (every component, "Picture", "Page break") and "Templates" (the starters), two searchable popovers whose entries have an icon, a name and a line on what they do; "Mark word"; the view switch; undo and redo. `openMenu('elements' | 'templates')` opens a menu; `<astl-insert-menu>` takes `groups`.
- The insert menus' lines are a catalog of their own per type (`messages/menu/<locale>.json`, `<type>MenuMessages`, all of them in `builtInMenuMessages` of `@astl/components/menu-messages`), which the editors load when a menu first opens: the `menuMessages` option of `defineEditor` and `createAuthoring`, and `authoring.loadMenuMessages()`. Every built-in component and starter has a one-line description in English and Polish.
- Pages can be deleted: `removePage(id)`, optional in `EditorAdapter` and in the TipTap adapter, deletes a page and everything on it, the cursor at the start of the page before (of the next one for the first page), one undo step; `false` for the only page or an unknown id. Each page head of the TipTap surface has a "Delete page" button while there are other pages, and the status message says "Deleted page 2".
- A status line under the toolbar (`part="status-line"`) counts the elements and points and says "Ready to share", or how many errors and warnings there are. It is not a live region.
- Views: `<astl-editor>` has `view` (`visual`, `source` or a host view) and `views` (the host's `{ name, label }`, an option, an attribute in JSON or a property); `source` shows the document's HTML in a monospace text area (`part="source"`), applied on the way back and kept, with its errors listed, while it has errors; a host view shows the `view-{name}` slot. Each change dispatches `astl-editor-view` (`detail: { view }`, bubbles, composed).

Breaking:

- The block cards are gone: no card heads, points fields, move and delete buttons on the surface, no "Add block" and no `astl-add-block` event.
- The surface hooks `--astl-editor-card-radius`, `--astl-editor-card-padding` and `--astl-editor-card-current-ring` are `--astl-editor-frame-radius`, `--astl-editor-frame-padding` and `--astl-editor-frame-current-ring`; `--astl-editor-card-current-kicker` is gone.
- `<astl-toolbar>`: "More" is "Elements" and "Templates"; `openMore()` is `openMenu(menu)`; the parts `more` and `more-menu` are `insert` and `insert-menu`, the icon part `icon-more` is `icon-add`.
- `DEFAULT_FEATURED` is empty: `@astl/astrolabe` features no inserts; pass `featured` to get buttons back.
- The kit's messages `toolbar.more`, `surface.blockTitle`, `surface.pointsField`, `surface.pointsUnit`, `surface.moveUp`, `surface.moveDown`, `surface.remove` and `surface.addBlock` are gone; `editor.description` and the starters' `template.*.description` moved from each type's `messages/<locale>.json` to `messages/menu/<locale>.json`.
