---
"@astl/editor": patch
"@astl/editor-tiptap": patch
---

The editor shows an exercise closer to the students' view: a question's help for students is no longer drawn on the surface. Its frame's tab says what it has with tags ("2 hints", "Explanation", "Feedback"), and a tag puts the cursor in the question and opens that help in the card, focused (`astl-help-open`, cancelable, `detail: { element, part }`; `AstlInspector.openHelp(part)`). The source keeps the help as the question's children, so a copy or an undo keeps it.

The card's "Help for students" is a disclosure, closed for each element until opened, that says what the element has ("2 hints · explanation"). Its buttons to order and remove hints, and to remove the explanation or a feedback text, are icons named by their task. "Add a hint" (in the card or "Elements") adds a draft that reaches the source with its first text, and the menu's "Explanation" and "Feedback" open their field, so adding help no longer raises `HELP_EMPTY`. Parts: `help-toggle`, `help-summary`, `help-body`, `help-add`, `help-move`, `help-remove` (on `<astl-editor>` as `inspector-help-*`).

Help on the page stays a box, more compact, with a cross to remove it; an empty one has a line that says what to write there.
