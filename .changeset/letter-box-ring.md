---
"@astl/components": patch
---

The focus ring of a gap with letter boxes (`variant="boxes"`) sits on the box at the caret wherever the gap stands. It
was placed from the top of the gap's line, so beside a picture or larger text, or with lines far apart, it rose above
the box it marks. The ring also takes the box's corners: with `field-look="line"` it is square, as on the other fields.
