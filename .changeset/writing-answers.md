---
'@astl/astrolabe': minor
'@astl/core': minor
'@astl/engine': minor
'@astl/server': minor
---

Answers that are formatted text: a slot kind `writing`, kept for the teacher like an open answer and never graded, at
most 20,000 characters.

- The answer is a text anyone can read as it is, a line for each paragraph, with bold, italics, underlining, lists and
  formulas in LaTeX written with a few signs; the reference describes them one by one. Every string is an answer.
- A new entry, `@astl/astrolabe/writing`: `readWriting` and `writeWriting` between the answer and its lines and
  `writingWords`, their number of words (`@astl/core/writing`), and `writingHtml` (`@astl/engine/writing`), which gives
  an answer as HTML with MathML, in Node as in a browser, for a teacher's list or a report.
