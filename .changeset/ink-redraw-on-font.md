---
"@astl/player": patch
---

Hand-drawn marks are drawn again when the page's faces finish loading. A face that arrives after the marks were drawn
can move a mark's words to another line without its paragraph changing size, so the player redrew nothing: a circle
around two words stayed on one line, past the card's edge, and the line the words moved to had none.
