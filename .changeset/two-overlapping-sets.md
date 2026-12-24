---
'@astl/astrolabe': minor
'@astl/core': minor
'@astl/components': minor
'@astl/editor': minor
---

Two overlapping sets, a Venn diagram, in `<astl-categorise>`:

- `variant="venn"` draws its two groups as sets that overlap. A card's `category` holds the id of one set, or of both with
  a space between them for the part they share; with `outside` there is a place for the cards of neither (`category=""`).
  Cards are put there as in groups: with the keyboard, dragged, or tapped with a tap on the place. Grading is per card or
  all or nothing, as before.
- Where there is no room for cards in the drawing (a phone), it is a key with the names of the sets, and the places are a
  list under it, each with a small drawing of its own.
- New issues: `CATEGORISE_VENN_CATEGORIES` (it takes exactly two groups), `CATEGORISE_CARD_OUTSIDE` (a card of neither set
  without a place outside) and `CATEGORISE_CARD_MANY_CATEGORIES` (a card of several groups in the layout with groups).
- In the authoring kit: "Layout", "A place outside the sets", the sets of each card, and the starter "Two sets (Venn
  diagram)".

For descriptors of your own: a `child-choice` takes `variants`, as an `attribute` does, and `multiple: true` for children
that always take several choices.
