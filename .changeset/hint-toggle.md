---
"@astl/player": patch
"@astl/editor": patch
"@astl/editor-tiptap": patch
---

With `hint-position="top"` the "?" asks for the first hint and then opens and closes the hints given, asking for
nothing: the next hint, with its cost, comes from a button under them in the open box, so each hint is asked for, and
its cost counted, once. A field's "i" opens and closes its explanation alike; both say so to screen readers
(`aria-expanded`, and `aria-controls` once there is something to open). An open note has a "×" in its corner, named
"Close the hint" or "Close the explanation" for screen readers, 24 px and taking presses on a 44 px square
(`--astl-target-min`), with the part `hint-close` or `why-close` and the shared `help-close`; Escape closes it too
while the focus is in it or on its "?" or "i". Either gives the focus back to that "?" or "i", and a closed note takes
no room. The editor and the preview forward the new parts (`preview-hint-close`, ...).
