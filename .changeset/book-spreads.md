---
"@astl/core": minor
"@astl/player": minor
---

Books show two pages side by side only when each page has room, and each page as wide as an exercise's at most. A
spread now needs each of its pages to get 37.5rem (in the page's root font size) after the player's and the card's
padding, the spine and a table of contents beside the card, in place of a player 56rem wide; the canvas then grows to
two pages of an exercise (1518px) in place of 1240px, and the spine sits in the middle of the gap, so both pages are as
wide. While a spread fits, a switch at the end of the header lets the reader pick "Two pages" or "One page" (a group
of two toggle buttons, part `book-views`); a pick keeps the page and the focus, sets the new `book-choice` attribute and
sends the new `astl-book-view` event (`PlayerEvent.bookView`, detail `BookViewDetail`), and with `persist` the player
keeps it in `localStorage` for the next book. The new `book-view` attribute (`auto` by default) fixes the view with
`spread` or `single`, with no switch for the reader.
