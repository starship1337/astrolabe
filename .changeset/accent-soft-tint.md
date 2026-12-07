---
"@astl/tokens": minor
"@astl/player": patch
---

A style template that sets `accent` but not `accent-soft` gets a tint of its accent as its soft accent: 8% of it over
the surface in light, 10% in dark (`color-mix()` in sRGB), so soft frames, badges, a gap's chips and the current row of
the contents follow a look's own colour instead of the default blue. `templateColors` and `checkStyleTemplate` measure
the same tint (`ACCENT_SOFT_TINT`, `accentSoftCss`), and no accent that passed the check with the default soft accent
fails it with its tint (checked on every colour). The pick colour (`selected`) stays the theme's own.
