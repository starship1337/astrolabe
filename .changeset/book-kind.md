---
"@astl/astrolabe": minor
"@astl/core": minor
"@astl/engine": minor
"@astl/player": minor
---

A document can be a book: `<astl-doc lang="en" kind="book">`. `kind` is how it shows, never how it grades: `exercise` (the default, as before) one page at a time; `book` two pages side by side (1-2, 3-4, ...) once the player is at least 56rem wide, where "Next" and "Back" turn a spread with a short slide (none under reduced motion or forced colours) and the counter says "Pages 1-2 of 5"; narrower, one page at a time. Another value is `ATTRIBUTE_INVALID`. The compiled view and `Metadata.kind` carry the kind only when it is not `exercise`, so views and metadata of existing content stay byte for byte as they were. `DOC_KINDS`, `DocKind` and `DEFAULT_DOC_KIND` are exported from `@astl/core`. Example: `examples/book`.
