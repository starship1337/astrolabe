---
"@astl/player": patch
---

On a page with authors' styles or a layout, the card clips what is wider than it at its padding edge, where the page clipped at its own edge: the focus ring of a control as wide as the page (a long answer's box, a choice's option) is drawn whole. Chromium honours `overflow-clip-margin` only when both axes clip, so the page's margin for the ring never applied there.
