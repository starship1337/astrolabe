---
'@astl/astrolabe': minor
'@astl/core': minor
'@astl/editor': minor
'@astl/editor-tiptap': minor
'@astl/engine': minor
'@astl/player': minor
'@astl/tokens': minor
---

Speech bubbles: `<astl-bubble speaker="Ola">` is what one person or character says; several in a row are a conversation.

- A bubble holds what a paragraph holds, questions in the text too. A picture it opens with, or a figure its author drew,
  is who speaks: round, beside the bubble, over the name. `side="end"` puts them on the other side, on a phone too, and
  in large text on a phone they stand over their words; `palette` colours the bubble.
- Screen readers say who speaks, then the words as a quotation. A bubble with no name and no picture that tells gets the
  warning `BUBBLE_SPEAKER_MISSING`.
- In the editor: "Speech bubble" in "Layout". Enter goes on with the answer, on the other side and in the look of the last
  bubble there; Enter in an empty bubble ends the dialogue. The bubble's form has the name, the picture, the side and the
  colour (`EditorStyles.bubble`, `editBubble`).
- The strings and the look of bubbles load with the views that have them. An older player does not know the element: upgrade
  the player with the engine, or before it.
