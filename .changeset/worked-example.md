---
"@astl/core": minor
"@astl/engine": minor
"@astl/components": minor
"@astl/player": minor
"@astl/editor": minor
"@astl/editor-tiptap": minor
"@astl/tokens": minor
---

Worked examples: a gap, a long answer or a select with `example` (public) is answered already, so students see what
to do before they start. A gap and a long answer show its text, a select the option whose id it holds as chosen;
written in by hand (the new tokens `--astl-font-hand`, a system cursive stack, and `--astl-example-ink`, in every
theme and built-in look), read-only and never a stop of the keyboard. A gap with boxes shows a letter in each box, a
long answer its box with its paper. Screen readers read "Example: ..." ("Przykład: ..."); the part is `example`.

An example has no slot: it is not graded, adds nothing to the maximum score, is left out of the player's numbers and
of what counts as unanswered, and needs no answer. A gap's `answer` is no longer required by its manifest: a gap
without one reports `GAP_ANSWER_MISSING` instead of `ATTRIBUTE_REQUIRED`. New issues: `GAP_EXAMPLE_WITH_ANSWER` and
`SELECT_EXAMPLE_WITH_CORRECT` (warnings, the example wins), `SELECT_EXAMPLE_UNKNOWN` (an error). The kit offers
"Example" ("Przykład") for all three, a select's from its own options: an attribute field's `options` without `from`
lists the element's own children.
