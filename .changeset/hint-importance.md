---
'@astl/astrolabe': minor
'@astl/core': minor
'@astl/editor': minor
'@astl/editor-tiptap': minor
'@astl/engine': minor
'@astl/player': minor
---

An author can say that a hint matters more than the others: `<astl-hint importance="key">` (`normal` is the default), on a
question, a task or a page.

- Students see it stronger, with a star, and named "Important hint 2", from the button that offers it to its label once it
  is given; screen readers say it too. Its order and its cost stay as they were.
- For a host's stylesheet: `hint-key`, `hint-label-key`, `hint-button-key` and `hint-star`, beside the parts every hint has
  (`preview-*` on `<astl-editor>`).
- In the authoring kit: "Importance" beside a hint's cost in the card, and in the box of a page's or a task's hint.
- The view says it in `hint-importance="normal key"`, one word for each hint, only where one of them is `key`. An unknown
  value is the warning `ATTRIBUTE_INVALID`, and reads as `normal`.
