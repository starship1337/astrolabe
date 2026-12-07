---
"@astl/core": minor
"@astl/engine": minor
"@astl/tokens": minor
"@astl/player": minor
"@astl/editor": minor
"@astl/editor-tiptap": minor
---

Hand-drawn marks: `<astl-ink>` marks words in text as a pen does on paper, a circle around them (the default), a line
under them (`underline`), two lines (`double`), a wavy line (`wavy`), a box, a line through them (`strike`) or a
highlighter's stroke behind them (`highlight`), in the look's accent or a `palette` slot (a highlight in the note colour
or the slot's tint). It sits where a badge may and holds text and formatting, never a link, a picture, a badge, a
component or another mark (`PLACEMENT_INVALID`). Its `id` is required and seeds its wobble: the view holds a number
made from it with the host secret, as an opaque id is (`seed`), never the id. The player draws the strokes in an SVG
over the words, one per line of a mark that wraps and again when the text reflows, taking no room, hidden from screen
readers; a highlight is a background on the words, a role `mark`, and a strike a role `deletion`. The module comes only
with views that have marks. In high contrast the strokes take the text colour and a highlight is a thick underline. The
editor's toolbar has "Hand-drawn mark" (Polish "Zaznaczenie odręczne", item `ink`): a shape and a colour on the
selected words, one mark with its own id per stretch of text and linked text left out, or a change to the mark the
cursor is in, its id kept; "No mark" and clear formatting take marks off. Adapters: `EditorStyles.setInk` and
`state().ink`.
