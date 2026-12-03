---
"@astl/editor": patch
"@astl/editor-tiptap": patch
"@astl/core": patch
---

The card keeps its element while the author writes in it. Typing into an empty help field (the explanation, a feedback text, a new hint) with the cursor in the question's prompt closed the card at the first letter, and the rest of the word went into the page; the cross on a hint or on the explanation, and a table's "Add" and "Remove" in the card, closed it the same way. The TipTap adapter's `replaceElement` replaced the whole content of the block whenever a child came or went, which threw the cursor out of the block. It now changes only what changed (attributes in place, the children both versions share patched in place, only a child added or taken away replaced), so the cursor stays in the prompt, the card on its element and the field keeps its focus and caret, through undo and redo too. `EditorAdapter.replaceElement` says so: a cursor inside the element stays inside it.

The editor's focus ring is 2px wide and 1px out (`--astl-editor-focus-width`, `--astl-editor-focus-offset` on `<astl-editor>`), on all its controls (the toolbar and its menus, the card's fields and buttons, the sheet and the authoring controls on it), so it never reaches a field or a text beside it (the card's fields are 4px apart; the player's 3px ring, 2px out, reached 5px). A frame's tag draws its ring around its pill. The students' ring in the player is unchanged.

A hint's "Cost" label keeps its word whole on a phone and its select gives way, ending in an ellipsis: "Koszt" (Polish) broke into "Kosz" and "t" at 390 px. The card's other text still breaks anywhere when it must, so an author's long word or address never widens the card.

A table in the card (a crossword's words, say) shows a select's whole value: "Poziomo" was cut to "Pozior", and "Across" too at 1280 px. A select's cell starts from its natural width and a number's from 3.5rem, and a cell is never narrower than its label's longest word: when they don't fit, cells go on to the next line.
