---
"@astl/core": minor
"@astl/editor": minor
---

The handwriting face for authors: the style allow-list keeps `var(--astl-font-hand)` as the first entry of
`font-family`, alone or followed by font names (`var(--astl-font-hand), cursive`). No other custom property passes in a
font list, and the token passes in no other property (`STYLE_REMOVED`, as before). `DEFAULT_FONTS` ends with
Handwriting (`var(--astl-font-hand)`), which the toolbar's font menu shows in its face, "Pismo odręczne" in Polish: a
font's name shows as the kit's message `style.font.<name>` where its catalogs have one. The face is what a host sets
`--astl-font-hand` to on the player and the editor (by default the systems' own handwriting faces, else cursive); the
Looks guide says how to bundle one and what to look for in it.
