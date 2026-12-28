---
'@astl/astrolabe': patch
'@astl/components': patch
---

`<astl-long-answer>`: a drawing in the text stays where a whole list goes from beside it. Enter with all of the list
selected did nothing and threw an error in the page. Backspace, Delete and a cut left the drawing picked, so the next
Backspace took it away, a paste replaced it, and what was typed went on the other side of it. An empty line takes the
place of the list now, with the caret on it.
