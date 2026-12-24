---
'@astl/astrolabe': minor
'@astl/core': minor
'@astl/engine': minor
'@astl/components': minor
'@astl/editor': minor
'@astl/editor-tiptap': minor
---

Marking words in colours, and letters inside words, in `<astl-mark-words>`:

- `<astl-mark-category id palette>`: two to four kinds of word ("nouns", "verbs") after the prompt, each with its own
  colour and its own style of line. The student picks a colour, then marks words; another colour changes a mark, the
  same one takes it off. `category` on an `<astl-mark-word>` (private) says where the word belongs; a word without one
  should stay unmarked. A word counts as right in its own colour only, `per-word` or all or nothing as before.
- A letter or a part of a word can be marked without breaking the word: no boxes, one thin line under all that can be
  chosen, room for a finger, and the word around it said by a screen reader. The hint follows what is marked ("Select
  the right letters in the words").
- In the authoring kit: the table "Colours", the colour of each word, "Mark word" on a letter or a part of a word, and
  the starters "Mark words in colours" and "Mark letters in words".

Fixed in the text editor, for every component with a prompt or options:

- "> " typed at the start of an option or a prompt stays text (it put the option in a quote, in a question of its own).
- A passage selected and deleted with the keyboard leaves its prompt as a paragraph (it left an empty question).
- A word marked in the paragraph right before a passage with a prompt gets a passage of its own (it failed), and no word
  is marked inside a prompt.
- Enter at the start of an option puts the new one before it, so the option keeps its `correct` and its id. Headings and
  lists, from the toolbar or the keyboard, leave a prompt as it is.

For components of your own: the slot kind `mark` (one of several categories, or none), `SlotKind.selects` (which answers
select a selection slot), several `place: 'lead'` children in the manifest's order, and in a descriptor `none` of a
`child-choice` and `unless` with the tag of a child. **A grader older than this release** refuses keys with `mark` slots:
upgrade it before the exercises.
