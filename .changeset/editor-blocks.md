---
"@astl/astrolabe": minor
"@astl/components": minor
"@astl/core": minor
"@astl/editor": minor
"@astl/editor-tiptap": minor
---

The editor works like a word processor with block cards.

- `<astl-toolbar>`, part of `<astl-editor>`: the text style menu, bold, italic, underline, link, the two lists, undo and redo, the host's featured inserts as buttons (`featured`, from `defineEditor` or the element; `@astl/astrolabe` features text, gap, closed question, ordering, sort into groups and picture) and "More", the insert menu in a searchable popover. One tab stop with the arrow keys; a press never moves the cursor. Its groups wrap into rows, the inserts on a row of their own; only under 30rem (a phone) is it one row that scrolls sideways.
- Block cards in the TipTap surface: each block's head gives its number, type and points, with buttons to move it up or down and delete it (one undo step each, said on the status line), and "Add block" ends each page. Chips show their answer with an icon and "+N"; an option's correct marker is a toggle before its text, and "Add option" follows the last one. A card whose block has errors or warnings is dashed, in the colour of its worst issue, and says them under its head without the page ("Gap 1 has no answer."). Each page's head says "Page 2 of 3", and its title field has the visible label "Page title".
- Hosts theme the surface with `--astl-editor-*` custom properties: the sheet (corners, padding, border, focus ring), the cards (corners, padding), the card with the cursor (a ring, its kicker's colour), the kickers' size, the chips, the correct marker and the option rows (reference/editor.md, "Theming the surface").
- `label.text` ("{label}: {text}") names the insert menu's entries, the issues, the chips and the markers, so a screen reader says "Gap: The student types a word or a number." with no space before the colon.
- `EditorAdapter` has optional capabilities: `format` and `formatState`, `undo` and `redo`, `moveBlock` and `removeBlock`, `getCursor` and `onCursorChange`, `selectedText`, `focus`, and `insert(html, { replaceSelection })`. Adapters without them keep working; their controls are left out.
- `authoring.outline(source)` lists each page's blocks with their points and issue counts; `authoring.describe(issue, source)` names a component as the author sees it, never by its id (a block component by its block's number on its page, "Question 2 on page 1", a component in text by its number among its type), and with `{ page: false }` (`DescribeOptions`) without its page ("Question 2"), for a host that shows the page apart; a template's `{{selection}}` takes the selected text (a gap made from a word).
- `<astl-editor>`: `ready` and `astl-editor-ready`, `preview()`, `panels` (an empty list leaves the side column to the host's own `<astl-inspector>`).
- `@astl/astrolabe/editor` exports `createAuthoring` and its types; importing it in Node touches no DOM.
- The TipTap surface's stylesheet comes with the surface: `<astl-editor>`'s first load no longer carries it.

Breaking: `<astl-editor>` has no `insert-menu` or `tools` part (the menu is the toolbar's `more-menu`, the types' commands are toolbar buttons), and the inspector's heading names the type only, with the id in its `data-id`. The messages `surface.flag` and `surface.chip.title` give way to `label.text`, `surface.pageTitleName` is gone (the title field is named by its label and the page number), and `surface.pageNumber` takes `{pages}`.
