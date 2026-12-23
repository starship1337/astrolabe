---
title: "Formatted answers"
description: "The answer of a writing slot: text with bold, lists and formulas that anyone can read as it is, its rules sign by sign, its limits, and how to show one outside the player."
---

An answer for the teacher may be more than plain text: a word in bold, a list, a formula inside a sentence, a solution
worked out line by line. Such an answer is the value of a slot of the kind `writing`. Like every answer it is a string,
and this one can be read as it is: in a teacher's list, in a search, in a prompt for a model.

```text
Let the smallest of these numbers be $n$. The next two are $n+1$ and $n+2$.
Their sum is
$n+(n+1)+(n+2)=3n+3$
It is three times $n+1$, so it is **always divisible by 3**.
```

It is never graded: it is kept for the teacher, like the text of a plain long answer
([Open answers](/reference/content-format/#open-answers)).

## The format

Every line is a paragraph or an item of a list.

| Written | Read as |
|---|---|
| `**bold**`, `*italic*`, `<u>underlined</u>` | words with that mark; it ends in the line it begins in, and marks may overlap |
| `$x^{2}-9=0$` | a formula in LaTeX of the students' notation, as in a formula gap |
| `$\ce{2H2 + O2 -> 2H2O}$` | chemistry |
| `* ` at the start of a line | an item of a list |
| `1. ` at the start of a line, then `2. ` and so on | items of a numbered list |
| an empty line | an empty paragraph |
| `\*`, `\$`, `\<`, `\.`, `\\` | the sign itself |

What is no sign of the format is a letter. So every string is an answer, and nothing a student types can break it:

- A star before a space begins nothing and one after a space ends nothing: `2 * 3 * 4` is a sum. A mark without its
  other half in the same line is a letter, and so is a dollar with a space after it: `5 $ or 20 $`.
- `3. May` is a date. A number begins a list with 1 and goes on with the next one.
- A dash begins a line of a dialogue, not an item: `- Good morning`.
- A backslash is written only where a sign would be read otherwise: `1\. May`, `\$7`. Anywhere else it is a backslash:
  `C:\home`.

The signs are those of Markdown wherever Markdown has them, for the people who read them, but an answer is no Markdown:
it has no headings, links, pictures or HTML, and every line is a paragraph. A Markdown renderer would show something
else than the student wrote. Show the answer as text, escaped, or with `writingHtml` below.

## Read one and write one

```ts
import { readWriting, writeWriting, writingWords } from '@astl/core/writing';

const lines = readWriting(answers[slotId]); // WritingLine[], empty when nothing is written
const answer = writeWriting(lines); // the string again; '' without a word or a formula
const words = writingWords(lines);
```

With the umbrella package they come from `@astl/astrolabe/writing`, together with `writingHtml` below.

- A line has `parts` and, when it is an item, `list` with `bullets` or `numbers`. A part is a text with its marks
  (`{ text, bold, italic, underline }`, the marks it has as `true`) or a formula (`{ latex }`).
- `writeWriting` writes an answer in one way: no blank lines around it, no spaces inside a mark at its ends, items
  numbered 1, 2, 3, and backslashes only where they are needed.
- `writingWords` counts what has a letter or a digit in it, between spaces. A formula is no word.

There is no version in the value: every string is an answer, and a reader never refuses one.

## Limits

An answer is at most 20,000 characters long (`MAX_WRITING_LENGTH`, Unicode code points), signs of the format included:
several times the longest essay of an exam. A longer value counts as unanswered. A formula of over 2000 characters is
not read: it is shown as it is written.

## Show one without the player

`writingHtml` gives an answer as HTML, in Node as in a browser: for a teacher's list or a report.

```ts
import { writingHtml } from '@astl/engine/writing';

const html = writingHtml(answers[slotId]); // '' when nothing is written
```

- It holds `p`, `ul`, `ol`, `li`, `strong`, `em`, `u` and MathML only: no address, no handler, no class and no style,
  whatever the answer holds. An empty line is a paragraph with a no-break space.
- Browsers draw the formulas. Where MathML is not drawn, show the answer as it is.
