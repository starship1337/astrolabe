---
"@astl/player": minor
---

A host can show the reader's switch between two pages and one in its own toolbar: `book-switch="none"` draws no switch above the card (so the card starts level with the table of contents), the player has the custom state `spread-fits` while the reader may pick (`astl-player:state(spread-fits)`), and it follows the `book-choice` the host's switch sets. The arrow keys turn the pages (`page-keys`): → and ← are "Next" and "Back" (mirrored right to left) while the focus is in the player and not in a control that uses those keys itself; `page` also when nothing is focused, `none` turns them off.
