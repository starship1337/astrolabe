---
'@astl/player': patch
---

On a phone a padding at the sides that an author writes gets smaller, never larger: it is at most 12px, and `padding: 0`
or `padding: 4px` stays as written instead of growing to 12px. A padding at the top or the bottom alone adds none at the
sides, so a list keeps its indent. A column of a table whose cells have an author's padding is as wide as its words,
which ran into the next cell, and a padded word no longer wraps in a card or an inline block around it.
