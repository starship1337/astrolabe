---
'@astl/core': patch
'@astl/engine': patch
'@astl/editor': patch
---

A card, an option, a prompt, a hint or a page that holds only a LaTeX formula is no longer reported as empty while the
converter is still loading (`lazyLatexConverter()`, the default in browsers): until then `validate` reads the formula as
its LaTeX, unchecked, and says so with `pending: true`. The editor's outline, and with it the status line, counts again
once the converter is there.
