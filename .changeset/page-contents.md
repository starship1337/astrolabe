---
"@astl/player": minor
"@astl/editor": minor
"@astl/editor-tiptap": minor
---

A table of contents for views of several pages: `page-nav="contents"` on `<astl-player>` shows one row per page with its number, its title and what it holds (theory, practice or both, as icons), and on a page with something to answer a ring around the number that fills as it is answered; the current page is marked. At 50rem and over the list sits in a column of its own beside the card and stays in view while the page scrolls; narrower, a "Contents" button with the counter opens it in a drawer from the start edge. `--astl-contents-size` and `--astl-contents-drawer-size` size them, the parts `contents`, `contents-title`, `contents-item`, `contents-button` and `contents-drawer` style them, and the module loads only with players that show it. `<astl-editor>` and `<astl-preview>` pass `page-nav` on to the preview's player. In the page bar (`page-nav="bar"`, the default), a page with nothing to answer no longer shows a full circle from the start and is read by its number only.
