---
'@astl/core': minor
'@astl/engine': minor
'@astl/components': minor
'@astl/player': minor
'@astl/editor': minor
'@astl/editor-tiptap': minor
---

Reference sheets: what students look up while they work, such as formulas, a periodic table or a rule of grammar, is at
hand on every page, in practice and in a test.

- **The format.** `<astl-reference id label>` stands directly in `<astl-doc>`, beside the pages or the loose content, any
  number of them. It holds what a page holds except anything to answer (`REFERENCE_QUESTION`), its title is required, and
  it is public from the start: never write an answer in one. Sheets are no pages: points, slots, page numbers, the key and
  snapshots stay as they were, and a document without sheets compiles to the same view. `Metadata.references` lists them.
- **The player.** With `page-nav="contents"` the panel has two tabs, "Contents" and "Reference"; with the bar of pages a
  "Reference" button opens the sheets in a drawer. "Enlarge" shows a sheet in a dialog as wide as the window. Hosts need
  to change nothing; new parts: `contents-bar`, `contents-tab`, `reference-button`, `reference-title`,
  `reference-sheet` and `reference-dialog`. The sheets load as a module of their own, only with a view that has some.
- **The editor.** "Reference sheet" in the insert menu adds one after the pages, with a head of its own, and offers in it
  only what may stand there. `EditorAdapter` has two more optional methods, `addReference` and `removeReference`;
  `setPagePaper` and `select` take a sheet's id, `getCursor` says `reference: true` in a sheet, and the outline lists
  `references` beside `pages`: a host that lists the pages in a panel of its own may list the sheets under them.
- **For your own components.** A type without slots may stand in a sheet; one that serves questions, as a word bank does,
  says so with `servesQuestions: true` in its manifest and stays out.

Fixed on the way: the arrow keys no longer turn the pages under an open drawer of contents, a hand-in at the deadline
closes the drawer before the focus goes to the result, and deleting the only diagram, chart or help box of a page in the
editor keeps the cursor on that page.
