---
"@astl/core": patch
"@astl/editor": patch
"@astl/editor-tiptap": patch
---

The view switch says what each view shows (its tooltip and its description for a screen reader), and an adapter that edits the source as text sets the new `EditorAdapter.editsSource`, as the textarea adapter does: `<astl-editor>` then names its view "HTML" and offers no second HTML view of the same text, so the textarea editor has no switch unless the host adds views.
