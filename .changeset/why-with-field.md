---
"@astl/player": patch
---

With `hint-position="top"`, a field's explanation goes with the field, as its hints do: once a check brings it, a
small round "i" after the field's word (after its verdict and its "?"), named "Why? (field 2)" for screen readers,
opens it under the field's line, framed as a hint given is (parts `why-offer`, `why-button`, `why-icon`, `why`,
`why-label`). Nothing takes room before that, and the rows under a run of fields no longer stack a "Why?" per field.
`--astl-why-icon: bubble` draws a speech bubble in place of the "i". Block questions keep their "Why?" in their row,
and with `hint-position="row"` every explanation stays in its row, as before.
