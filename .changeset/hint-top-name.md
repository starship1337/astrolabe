---
"@astl/player": patch
---

With `hint-position="top"`, the box at the top of a question is a group named "Hints for this question" ("Podpowiedzi do tego pytania"; for a field in a line of text "Hints for field 2"), messages `help.topLabel` and `help.topLabelField`, so a screen reader no longer hears two groups named "Help with this question" on one question; the row keeps its name, and nothing changes with `hint-position="row"`. The "?" stays round with larger text (as wide as a button of one line is tall, at least 44 px, where it grew only in height), and when its cost wraps in a narrow column, the cost's lines and the "?" keep to the end of the line.
