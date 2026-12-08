---
"@astl/components": minor
---

A crossword can lay its words out in rows (`layout="rows"`): one word a row, each with the number of its letter that
belongs to a keyword (`key`), the rows shifted so those letters stand in one marked column and a number before each
row. Where that grid does not fit (a phone), every row starts at the left and the key squares stay marked. A crossword
in rows or in a grid can show its keyword in a row under it: `keyword="auto"` fills it from the key squares as they are
typed, `keyword="type"` gives it boxes of its own for the student (letter slots, graded as one more word or letter by
letter), and `keyword-answer` checks that the key letters spell it. Seven new issues: CROSSWORD_SIZE_MISSING and
CROSSWORD_PLACE_MISSING (a grid's missing size or place, which was ATTRIBUTE_REQUIRED), CROSSWORD_KEY_MISSING,
CROSSWORD_KEY_OUTSIDE, CROSSWORD_ROWS_WIDE, CROSSWORD_KEYWORD_KEYS and CROSSWORD_KEYWORD_MISMATCH. The editor's card
gets "Layout", "Keyword letter", "Keyword" and "Keyword to check", and the insert menu a starter "Crossword with a
keyword". A new word added in the card gets its answer only: the issues ask for its place or its keyword letter.
