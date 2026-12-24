---
'@astl/astrolabe': minor
'@astl/core': minor
'@astl/components': minor
'@astl/editor': minor
---

A word search in one line of letters, `<astl-word-search layout="line">`:

- Its words read left to right, and right to left where `left` is on; the other directions are of a square. `length` says
  how many letters it has (10 to 200); without it, twice as many as the words. Words never share a letter.
- The line wraps to the width there is and reads on in the next row, where a small arrow says so: a word may go over the
  end of a row, and so may the finger, the mouse and the arrow keys that mark it. On a phone a finger moved up or down
  over the letters scrolls the page.
- Screen readers read each letter with its place in the line ("B, 3 of 30"), and so does the solution ("letters 3 to 7").
- New issue: `WORD_SEARCH_LINE_NO_FIT`, for words with more letters than the line has.
- In the authoring kit: "Layout", "Letters in the line", and the starter "Word search in one line".

The layout is an attribute of its own, not a variant: a word's place in a line is another answer than its place in a
square. Answers and grading stay as they were (plain `text` slots), so graders need nothing new; a player older than this
release cannot draw a line.

For descriptors of your own: an `attribute` field takes `when`, as a `child-choice` does, for a setting that only one of
an element's layouts reads.
