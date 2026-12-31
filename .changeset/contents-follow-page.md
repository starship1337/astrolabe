---
'@astl/astrolabe': patch
'@astl/player': patch
---

The table of contents beside the card (`page-nav="contents"`) shows the page the student is on. A list taller than the
screen kept its place when the page changed, so the current row could be out of sight; it now scrolls to the row by
itself, into the part of the list that is on the screen, with reference sheets and a scratchpad beside it too, and never
moves the page. Between two pages it stays where the student scrolled it.
