---
"@astl/player": minor
"@astl/editor": minor
"@astl/editor-tiptap": minor
---

With `hint-position="top"` every help control with a question is a round button. A block question's explanation goes
with the question as a field's does: an "i" right after its "?" at the end of its first line (alone there without
hints), which keeps a room for each, opening the explanation above the question where its hints show, so no "Why?"
stays in its row. A page's help, and a floated or placed question's, stays in its row, round there too: the hint's
button after the Check, an "i" after it opening the explanation under them. The next hint comes from a round button
with the "?"'s look and icon at the end of the last hint's note, its cost before it, in place of the "Hint 2 of 2" text
button under the notes; it goes on into each new note, and the focus goes to the hint given. Each round button (the
"?", the "i", the next hint's, the "×") says what it is in a tooltip while a mouse is over it or the keyboard's focus is
on it, never on a touch: one popover per player in the top layer (part `help-tip`), anchored above its button with CSS
anchor positioning, below it where the window has no room, never clipped, staying while the pointer goes on to it and
going with Escape (WCAG 1.4.13); the buttons carry their words in `data-tip` in place of `title`. An explanation's name
for screen readers is "Explanation (field 2)", "Explanation for this question" or "Explanation for this page", its
note's label "Explanation". The editor and the preview forward the new part (`preview-help-tip`).
