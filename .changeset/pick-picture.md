---
"@astl/astrolabe": minor
"@astl/editor": minor
"@astl/editor-tiptap": minor
---

Pictures from the host's own library, and refusals in the host's words.

- `pickPicture({ signal })`, an option of `createAuthoring` and `defineEditor` (type `PickPicture`), opens the host's picture library and resolves with `{ src, width?, height? }`, or `null` when the author closes it without one. The picture dialog offers "Choose from the library" beside the upload (alone without one), and so do the inspector's picture fields; the address must pass `urlPolicy`, or the dialog says the library returned an address the policy does not allow. The dialog closes while the library is open, keeping what the author typed, so a modal of the host's own takes the pointer and the keys; it opens again when the library settles, with the picture's address, size and preview, "Chosen from the library." and the focus on the alt text. `signal` aborts when the editor no longer waits (the dialog was asked for another picture or left the page, the field started another upload or pick). The note that pictures are added by address only shows only without both hooks. `Authoring.pickPicture` is the library, or `null`. New messages `picture.library`, `picture.picked`, `picture.pickFailed` and `picture.pickBlocked`.
- `UploadRefused` (from `@astl/editor` and `@astl/astrolabe/editor`): an `uploadAsset` or `pickPicture` that rejects with it has its message, already in the editor's locale, shown as it is in the picture dialog, the picture fields and the inspector's `url` fields, instead of the generic failure text.
