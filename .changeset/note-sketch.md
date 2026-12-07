---
"@astl/core": minor
"@astl/tokens": minor
"@astl/player": minor
"@astl/editor": minor
"@astl/editor-tiptap": minor
---

Two more looks for a frame (`astl-box`): `variant="note"`, a sticky note in the new colour token `--astl-note` (pale
yellow; a `palette` slot gives its tint instead) with a soft shadow and a strip of tape across its top edge, which the
player tilts by up to 1.5 degrees, by turns, but never with a component in it, in high contrast, in print or in the
editor; and `variant="sketch"`, a border drawn as if by hand: four strokes in the frame's colour, each a little askew
and past the corners, drawn by the frame's own styles, so it needs no script or picture and works under a strict
Content Security Policy. On squares and dots a sketch lets the page's paper show through, as an outlined frame does;
on lines it covers it, and so does an explicit `variant="outline"` now, as the default look does. In high contrast a
note has a border and no tape or shadow, a sketch a plain border. The editor offers both in the frame form's "Look"
("Sticky note", "Sketch"; Polish "Karteczka", "Szkic"); a look that sets the whole colour scheme sets `note` too.
