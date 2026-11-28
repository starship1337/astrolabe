---
"@astl/components": patch
---

`<astl-crossword>`: squares shrink to 32 px (was 36 px) before the grid scrolls, so a 20-column grid fits a 760 px player and narrow screens scroll less. A square still holds its number at 14 px above its letter, on a line of its own, and the verdict icon in a square scales with it so it never meets a two-digit number.
