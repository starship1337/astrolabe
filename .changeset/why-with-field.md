---
"@astl/player": patch
"@astl/editor": patch
"@astl/editor-tiptap": patch
---

With `hint-position="top"`, a field's explanation goes with the field, as its hints do: once a check brings it, a
small round "i" after the field's word (after its verdict, right after its "?"), named "Why? (field 2)" for screen
readers, opens it under the field's line. Nothing takes room before that, and the rows under a run of fields no longer
stack a "Why?" per field; the field keeps a room for its "i" as for its "?", so a field as wide as its line keeps both
in it. A hint and an explanation are one thing to see, drawn by the same code and told apart only by their icon, their
label and when they show: the "i" is the same button as the "?" and the explanation the same note as a hint given, so
whatever a host sets for one it sets for the other (`hint-position`, `--astl-hint-size`, and the new shared parts
`help-button`, `help-icon`, `help-offer`, `help-note`, `help-note-label`), each keeping its own parts too (the hint's
as before; the explanation's `why-offer`, `why-button`, `why-icon`, `why`, `why-label`) and its own icon
(`--astl-hint-icon`, `--astl-why-icon: bubble` for a speech bubble in place of the "i"). The editor's preview and
`<astl-preview>` forward the new parts (`preview-help-note`, ...). Block questions keep their "Why?" in their row, a
`help-note` too, and with `hint-position="row"` every explanation stays in its row, as before.
