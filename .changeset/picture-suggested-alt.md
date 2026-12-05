---
"@astl/editor": patch
"@astl/core": patch
"@astl/components": patch
---

A host's picture can come with its alt text. `UploadedAsset`, what `uploadAsset` and `pickPicture` give, takes an optional `alt`: the alt text the host suggests for the picture (the one its library keeps, say). The picture dialog fills it in while its own alt text is empty, never over what the author typed and never into a decorative picture; after a pick the focus is on it, as before, so the author reads it and may change it. The inspector's `picture-regions` and `picture-points` fields take `alt`, the element's attribute that holds the picture's alt text, and fill it in the same way while it is empty: "Find it in the picture", "Labels on a picture" and "Label the picture" name theirs. Either way the document keeps its own copy, so a later change in the host's library changes no document.
