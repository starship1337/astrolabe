---
"@astl/player": patch
"@astl/components": patch
---

A field in running text stays with what is glued to it: the player keeps a field together with the letters and
punctuation up to the spaces around it, letters in formatting and other fields among them, and its "?" (hints with the
question), so a line never breaks between "bia" and the field in "bia[ł]e", nor before a full stop after a field. A
word wider than its whole line still breaks between its letters, never next to a field, so nothing scrolls sideways.
Where letters follow a field, its verdict and correct answer show at the end of the word ("bia[ł]e ✓"), never inside
it, and its "?" after them (it stood right after the field and covered the next letter); screen readers still get
them on the field. Two fields of one word have their "?" side by side after it, parted only where the word is wider
than its whole line with them. A field's "?" in a table's cell stays in its cell and line: its column takes the field with its "?"
(buttons included), where the "?" fell under the field into the next cell. Only the mounted copy changes: views,
answers and sources are as they were. A field of your own (`display: 'inline'`) takes part; given a `wordEnd`
property, it gets the end of its word to draw its verdict in.
