---
'@astl/astrolabe': minor
'@astl/components': minor
'@astl/core': minor
'@astl/editor': minor
'@astl/editor-tiptap': minor
'@astl/engine': minor
'@astl/player': minor
'@astl/tokens': minor
---

A photo or a file as an answer (`<astl-upload accept max>`): the student attaches a photo of work done on paper, or a PDF,
for the teacher to mark.

- Files go where the page puts them. The host gives the player a store, `AstlPlayer.fileStore`, whose `upload` keeps a
  file and says its address; that address is the answer. Without a store, which is the default, files are off: the
  question says that nothing can be attached, takes no answer and is not counted as left empty.
- A button for a file, one for the camera where the device has it, and dropping a file on the question. The student sees
  the picture or the file's name, how much is sent, and can stop, replace it or take it out until the work is handed in.
- `accept` (`image`, `pdf`, both by default) and `max` in MB (1 to 100, 10 by default), with the store's own `kinds` and
  `maxBytes`. A file of another type, or one too large, is refused in words, and nothing is sent.
- A store refuses a file in its own words with `UploadRefused`, now in `@astl/core` (`@astl/editor` still exports it). Any
  other failure, or a minute with no news, ends in "try again".
- Handing in, or starting over, while a file is still on its way asks first. A rubric stands under such a question as
  under any open one, where files are off too.
- In the authoring kit: a component and the starter "A photo of your work". The preview says that files are off until
  `<astl-editor>` gets a `fileStore` of its own.
- New in the docs: "Files from students", with a store, a server and what to mind when children send photos.

Upgrade the server with the player, or before it: a new slot kind, `file`, holds the address (at most 2000 characters,
never graded), and an older server drops an address longer than 500. An older player does not know the element.

For component authors: `PlayerContext.fileStore` in an element's context is the page's place for files, or null. An element
whose answer is still on its way says so with `pending`.
