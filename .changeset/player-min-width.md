---
"@astl/player": patch
---

A player takes the width a host gives it whatever its view holds: content wider than its box (a table that scrolls,
an address with no place to break, a wide picture) widened the player past the page in a host's grid or flex column
(since the canvas measures its room rather than being a size container), so a phone's page scrolled sideways. The
canvas is one column that may be 0 at its narrowest and as wide as the content at its widest: content never sets the
player's minimum, and in a float or an inline-block the player still takes the width its content wants, up to its box.
