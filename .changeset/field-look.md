---
"@astl/player": patch
"@astl/components": patch
"@astl/editor": patch
"@astl/editor-tiptap": patch
---

`field-look="line"` on `<astl-player>` (property `fieldLook`; `box`, a frame round each field, stays the default)
draws the fields in running text as a line under each, as in a notebook: a gap, its letter boxes, a select and a drop,
with no frame and no fill. After a check the line takes the verdict's colour and edge, thicker (solid, dashed, dotted),
so it reads without colour; the focus ring is as ever. It sets the properties the built-in fields now read, which a
host may set itself: `--astl-field-edge`, `--astl-field-line`, `--astl-field-verdict-line`, `--astl-field-radius` and
`--astl-field-fill`. `<astl-preview>` and `<astl-editor>` pass `field-look` on to their player.
