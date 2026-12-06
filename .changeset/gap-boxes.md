---
"@astl/components": minor
---

Gaps get the variant `boxes`: one box per character, for a solution word, a code or a number written digit by digit.
The engine writes the boxes into the view (`boxes`, a run per word of the longest accepted answer, or `width` boxes in
one run); an answer that cannot be typed into them is the new error `GAP_BOXES_MISFIT`. Typing fills the box at the
caret and moves on, Backspace clears, the arrow keys, Home and End move, a paste fills from the caret, and a space goes
to the next word's boxes; number boxes take digits, a minus sign and the content language's decimal separator. The
answer stays one text and one slot, read by screen readers as one field named as the gap, its boxes described ("Boxes:
6 + 3", "Kratki: 6 + 3"). The boxes keep together on a line, narrow down to 24 px on a phone, then break between boxes,
never past the page. The kit offers it as "One box per character, a gap between words" ("Kratka na każdy znak, odstęp
między słowami").
