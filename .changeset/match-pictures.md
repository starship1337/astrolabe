---
'@astl/components': patch
---

A row or a column of `<astl-match>` may be a picture alone, as an option of a question and a card of a sorting task
may: it compiled to `MATCH_ROW_EMPTY` or `MATCH_COLUMN_EMPTY` although the picture had its alt text. The picture's alt
text names it in both layouts (the radio buttons, the tiles, the lists, the announcements and the solution line), and
two pictures with the same alt text count as two rows or columns that say the same. A picture alone without alt text is
still an error, with a message of its own that says what to add (`MATCH_ROW_ALT_EMPTY`, `MATCH_COLUMN_ALT_EMPTY`).

In the grid on a phone, where each row is a card and the heads of the columns are hidden, the option buttons show the
pictures of their columns; they showed the words alone, so a picture beside a word was lost there.
