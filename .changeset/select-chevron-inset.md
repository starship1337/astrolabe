---
"@astl/tokens": patch
"@astl/editor": patch
"@astl/editor-tiptap": patch
"@astl/components": patch
---

Selects keep their arrow off the border: the editor's selects (in the card and in a help box on the page) and the lists of the match fallback draw a chevron of their own, inset from the inline end with room for the text, mirrored in right-to-left text; under forced colours the platform's arrow stays. `nativeSelectCss(selector)` from `@astl/tokens` gives a host's own native selects the same chevron.
