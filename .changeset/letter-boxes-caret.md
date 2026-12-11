---
"@astl/components": patch
---

A gap with letter boxes (`variant="boxes"`) keeps the caret on its last box once that box is filled: the focus ring
stays on the box, and another character typed there replaces its own, as in a crossword's last square (a space there
empties nothing). The caret used to move past the boxes, where the gap made room for it while it had the focus, so a
table sized by its content (a written calculation with a gap per digit) shared its columns out again at every digit
typed and jumped back when the focus moved on. Now the focus never changes the gap's size, and the text after the gap
stays in view. From a full gap, one step to the left is the last box but one.
