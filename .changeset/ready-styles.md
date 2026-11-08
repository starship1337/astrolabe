---
"@astl/astrolabe": minor
"@astl/core": minor
"@astl/editor": minor
"@astl/editor-tiptap": minor
---

Ready styles, like a word processor's built-in ones. The style menu has a group "Ready styles" after "My styles", and the style form's named field a group of the same name: Note, Tip, Important, Definition, Example and Quote go on what the cursor is in, Highlight and Small print on the selected words. Picking one adds its `<astl-style>` rule to the document, labelled in the editor's language, and sets the class in one undo step; from then on it is one of "My styles", and a document with its own rule of that name keeps it. `defineEditor({ styles })` and `createAuthoring({ styles })` replace them (`[]`: none; type `EditorStylePreset`, default `DEFAULT_STYLES`, `Authoring.styles`), and a style the allow-list refuses throws. `EditorStyles.setClass(where, name, rule)` takes the rule of a ready style. The style menu scrolls when it is taller than the window.
