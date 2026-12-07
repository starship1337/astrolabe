---
"@astl/components": patch
---

A crossword's columns narrow to 26 px (from 32) before its grid scrolls, while its rows stay at least 32 px, so a
number and a letter of 14 px still stand one above the other: on a phone an 8-column grid fits a task's 258 px, where
it scrolled by 12 px, and 9 columns fit. A square stays 24 px wide for a press. A square's verdict (scoring `letter`)
now stands in its number's place until the next edit, as a two-digit number and the icon do not both fit a narrow
square's top line.
