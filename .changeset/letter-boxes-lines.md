---
"@astl/components": patch
---

A gap with letter boxes (`variant="boxes"`) whose word is too long for a line even with the smallest boxes shares its
boxes evenly between the fewest lines that hold them, as a block in the line: an 11-letter word on a phone shows six
and five boxes, where it used to leave the last box alone on the next line, which read as a word of its own. With its
boxes full and the focus after the last one, the gap makes room for the caret, whose ring used to cover the comma or
full stop after the gap.
