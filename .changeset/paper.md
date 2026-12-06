---
"@astl/core": minor
"@astl/engine": minor
"@astl/player": minor
"@astl/tokens": minor
"@astl/components": minor
"@astl/editor": minor
"@astl/editor-tiptap": minor
---

Paper on pages and frames: `paper` (`plain`, the default, `lines`, `squares` or `dots`) on `astl-doc` is the paper of
every page without one of its own, on `astl-page` the page's own (`plain` takes the document's away) and on
`astl-box` the frame's. Another value is `ATTRIBUTE_INVALID`. In the view each page says its paper. The player draws it
in `--astl-rule`, a line apart (the new token `--astl-paper-step`, 1.75 times the text size, so it grows with larger
text), with the sheet the long answer now shares (tokens' `paperCss`): a page's paper reaches the edges of its card
(its half in a book's spread), squares and dots stand in a grid half a line apart, and show through a frame without
paper (an outlined one, a soft one's tint; a card covers them), and on lines a frame covers the rules while the text
sits on them, a blank line between blocks, whatever comes after a block of another height starting on the next rule. High contrast and forced colours show plain paper; print keeps it. The
editor offers "Paper" in each page's head (a new `PageAction`, `paper`, in `PAGE_ACTIONS`; the adapter's
`setPagePaper`), "Paper of the pages" in the document's card and "Paper" in the frame's form, in English and Polish.
