---
title: "Formatted answers"
description: "The editor students write bold text, lists, formulas and drawings in, its keys, and its answer: the format of a writing slot sign by sign, its limits, and how to show one outside the player."
---

[`<astl-long-answer>`](/reference/components/astl-long-answer/) with `tools` is a question answered in an editor: words
in bold, a list, a formula inside a sentence, a solution worked out line by line with a drawing between the lines. This
page is about the editor and about the answer it gives.

```html
<astl-long-answer id="proof" tools="format formula" rows="8">
  <astl-prompt>Show that the sum of any three consecutive whole numbers can be divided by 3.</astl-prompt>
</astl-long-answer>
```

## The editor

The tools stand in a bar above the text. "Full window" opens the same text over the whole window, the question beside it
or, on a phone, one press away. A formula is typed in the field that formula gaps have, under the text, and shows where
it goes as it is typed.

- `tools` says what students get: `format` (bold, italics, underline and lists), `formula` (formulas, calculations and
  chemistry) and `draw` ([drawings](#drawings) between the lines). Without it the answer is plain text, in the browser's
  own text area.
- A solution step by step needs nothing more. A formula alone in its line is a step: `Enter` finishes it and begins the
  next one under it.
- `minwords` asks for a number of words, with `tools` or without: the student sees "35 of 40 words" while they write.
  Nothing blocks a shorter answer.
- `rows` is the height of the text on the page, in lines; it grows with a longer answer. `placeholder` is a hint in
  the empty text. `paper`, `minlength` and `maxlength` are for plain text only (`LONG_ANSWER_PLAIN_ONLY`).
- What is pasted keeps its bold words, its lists, its formulas and the drawings of another answer, as far as the tools
  go. Colours, links and pictures stay out.
- What would go over the limit below is not taken: the text stays as it was, and the editor tells the student to delete
  something.
- The editor is loaded with the first answer a student has to write with it. Until it is there, and if it cannot be
  loaded, a plain text area takes the same answer.

| Keys | What they do |
|---|---|
| `Ctrl+B`, `Ctrl+I`, `Ctrl+U` | bold, italics, underline (here and below, `⌘` on a Mac) |
| `*` or `1.` and a space, at the start of a line | a list or a numbered list; also `Ctrl+Shift+8` and `Ctrl+Shift+7` |
| `Enter` in an empty item | the end of the list |
| `Ctrl+E` | a formula at the caret, or of the text that is selected; once more, back to the text |
| `Enter` in the field of a formula | the next line of the solution; in a sentence, back to the text |
| an arrow key, then `Enter` | selects the formula or the drawing beside the caret, then opens it |
| `Delete` or `Backspace` | takes away what is selected, a drawing too |
| `Escape` | from a formula or a drawing back to the text; then closes the whole window |
| `Ctrl+Z`, `Ctrl+Shift+Z` or `Ctrl+Y` | undo and redo |

After a hand-in the text is shown as it looks, with nothing to press. It has no verdict and no points.

### Drawings

```html
<astl-long-answer id="path" tools="format formula draw" rows="8">
  <astl-prompt>A garden is 24 m long and 10 m wide. How long is a path from one corner to the opposite one? Draw the garden and show how you work it out.</astl-prompt>
</astl-long-answer>
```

With `draw` the bar has a pen after the formulas. It puts a sheet of squared paper into the text, where the caret is: a
[board](/reference/drawings/#the-board) with all its tools and keys, which stand in the place of the text's own while
the sheet is open.

- The sheet grows down as it fills. "Done", `Escape` once nothing on it is selected, or a press on the text around it ends
  the work: what is on it is a picture on squared paper then, as large as it was drawn, and the text goes on in the line
  under it. A sheet with nothing on it goes.
- A press on the picture selects it. "Draw on" opens it again, as a double click does, and "Remove" takes it away; "Undo"
  brings it back.
- Where the answer is narrower than 35rem, as on a phone, there is no room to draw between the lines: the sheet has a
  window of its own, with the question, and "Done" leads back to the text.
- A student draws the graphs on axes. In a [model answer](/reference/editor/#grading-an-open-answer), which the author
  makes with the same tools, a formula typed for axes draws its graph.
- What would go over the limit of all the drawings in the answer is not taken, and the board says so.

## The answer

What a student writes is the answer of a slot of the kind `writing`. Like every answer it is a string, and this one can
be read as it is: in a teacher's list, in a search, in [a prompt for a model](/guides/grading-with-a-model/).

```text
Let the smallest of these numbers be $n$. The next two are $n+1$ and $n+2$.
Their sum is
$n+(n+1)+(n+2)=3n+3$
It is three times $n+1$, so it is **always divisible by 3**.
```

It is never graded: it is kept for the teacher, like the text of a plain long answer
([Open answers](/reference/content-format/#open-answers)).

## The format

Every line is a paragraph, an item of a list or a drawing.

| Written | Read as |
|---|---|
| `**bold**`, `*italic*`, `<u>underlined</u>` | words with that mark; it ends in the line it begins in, and marks may overlap |
| `$x^{2}-9=0$` | a formula in LaTeX of the students' notation, as in a formula gap |
| `$\ce{2H2 + O2 -> 2H2O}$` | chemistry |
| `* ` at the start of a line | an item of a list |
| `1. ` at the start of a line, then `2. ` and so on | items of a numbered list |
| `{"format":"drawing/1","items":[...]}`, alone in its line | a drawing: the JSON of [a drawing's answer](/reference/drawings/#the-answer) |
| an empty line | an empty paragraph |
| `\*`, `\$`, `\<`, `\.`, `\{`, `\\` | the sign itself |

What is no sign of the format is a letter. So every string is an answer, and nothing a student types can break it:

- A star before a space begins nothing and one after a space ends nothing: `2 * 3 * 4` is a sum. A mark without its
  other half in the same line is a letter, and so is a dollar with a space after it: `5 $ or 20 $`.
- `3. May` is a date. A number begins a list with 1 and goes on with the next one.
- A dash begins a line of a dialogue, not an item: `- Good morning`.
- Only a whole line of JSON with a drawing in it is one. The same typed as words gets a backslash, and a line that was cut
  short is text.
- A backslash is written only where a sign would be read otherwise: `1\. May`, `\$7`. Anywhere else it is a backslash:
  `C:\home`.

The signs are those of Markdown wherever Markdown has them, for the people who read them, but an answer is no Markdown:
it has no headings, links, pictures or HTML, and every line is a paragraph. A Markdown renderer would show something
else than the student wrote. Show the answer as text, escaped, or with `writingHtml` below.

## Read one and write one

```ts
import { readWriting, writeWriting, writingDrawings, writingWords } from '@astl/core/writing';

const lines = readWriting(answers[slotId]); // WritingLine[], empty when nothing is written
const answer = writeWriting(lines); // the string again; '' without a word, a formula or a drawing
const words = writingWords(lines);
const drawings = writingDrawings(answer); // string[], each like the answer of a drawing slot
```

With the umbrella package they come from `@astl/astrolabe/writing`, together with `writingHtml` below.

- A line has `parts` and, when it is an item, `list` with `bullets` or `numbers`. A part is a text with its marks
  (`{ text, bold, italic, underline }`, the marks it has as `true`) or a formula (`{ latex }`). A line with a drawing has
  no parts and its JSON as `drawing`.
- `writeWriting` writes an answer in one way: no blank lines around it nor between two drawings, no spaces inside a mark
  at its ends, items numbered 1, 2, 3, and backslashes only where they are needed.
- `writingWords` counts what has a letter or a digit in it, between spaces. A formula is no word, nor is a drawing.

There is no version in the value: every string is an answer, and a reader never refuses one. A drawing in it has
[its own](/reference/drawings/#versions); one of a later version than the reader knows stays in the answer as it is, and
shows as a sheet with nothing on it.

## Limits

The text of an answer is at most 20,000 characters long (`MAX_WRITING_LENGTH`, Unicode code points), signs of the format
and line breaks included: several times the longest essay of an exam. Its drawings, all of them together, have 100,000
more (`MAX_DRAWING_LENGTH`), so that they take no room from the words. Every line that begins as a drawing's JSON does
counts for the drawings, whatever is on it. A longer value counts as unanswered; `fitsAnswer(value, 'writing')` of
`@astl/core` says whether one is within both limits.

A formula of over 2000 characters is not read: it is shown as it is written.

## Show one without the player

`writingHtml` gives an answer as HTML, in Node as in a browser: for a teacher's list or a report.

```ts
import { writingHtml } from '@astl/engine/writing';

const html = writingHtml(answers[slotId], { lang: 'pl' }); // '' when nothing is written
```

- It holds `p`, `ul`, `ol`, `li`, `strong`, `em`, `u`, MathML and, in a paragraph of its own, the SVG of each drawing
  ([`drawingSvg`](/reference/drawings/#show-a-drawing-without-the-player)): no address, no handler, no class and no
  style, whatever the answer holds. An empty line is a paragraph with a no-break space.
- `lang` is the language of the question, for the decimals on axes (`0.5` or `0,5`); English when it is left out.
- Browsers draw the formulas. Where MathML is not drawn, show the answer as it is.
