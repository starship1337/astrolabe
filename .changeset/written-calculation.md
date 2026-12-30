---
'@astl/astrolabe': minor
'@astl/components': minor
'@astl/core': minor
'@astl/editor-tiptap': minor
'@astl/player': minor
'@astl/tokens': minor
---

A written calculation (`<astl-arithmetic op a b>`): an addition, a subtraction or a multiplication in columns on squared
paper, which the student works out digit by digit, from right to left.

- The author gives the two numbers alone, up to 9,999,999 each. The engine works out the result and lays out the boxes: one
  row for a sum or a difference, a row for each partial product and one for the result of a multiplication by a number of
  several digits.
- A typed digit fills its box and moves to the one on its left, after the last digit of a row to the ones of the next row.
  The arrow keys move over the sheet, Enter goes to the next row, Backspace clears a box or the one before.
- `carries` adds small boxes above the first number for what is carried or borrowed. They are the student's own: never
  graded, never sent.
- `scoring="per-digit"` (default) gives points for each digit and marks each, `whole` for the calculation at once.
- In the authoring kit: a component, and the starters "Written subtraction" and "Written multiplication".

For component authors:

- An element that keeps a state of its own (`getUiState`) tells the player to save it with an `astl-change` event whose
  `answers` are empty.
- `EditorDescriptor.summary` is the message key of a line that says what an element's attributes set. `<astl-editor>` draws
  it under the element's text, so the numbers of a calculation can be read on the page too.
