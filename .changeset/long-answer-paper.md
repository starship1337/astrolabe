---
"@astl/components": minor
"@astl/tokens": minor
---

Long answers get paper: `lines` (1 to 20) is how many lines the box shows, its height, taking the place of `rows`;
`paper` is `plain` (the default, as before), `lines` (ruled), `squares` (squared) or `dots` (dotted lines). The text
sits on the lines, its line height their spacing; a longer answer grows the box by whole lines, the paper with it, and
the rules print as drawn. The kit offers both, "Lines" and "Paper" ("Linie", "Kartka"). The rules take the new token
`--astl-rule`, the colour of paper lines: light grey in the light themes, grey in high contrast (a black grid would
cross every letter), the built-in looks with their own. The visual check gets a run in print media.
