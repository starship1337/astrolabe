---
'@astl/player': patch
---

A picture made small with a width in its `style` no longer leaves the room of its file around it: a sorting card, an
inline block, a float or a column of a table is as wide around it as around one with the same `width` attribute. With a
file of 320px drawn at 48px, a card was 384px wide instead of 112. A picture still shrinks to its place, whatever its
`style` says, `max-width: none` included, which let one wider than its column run past it.
