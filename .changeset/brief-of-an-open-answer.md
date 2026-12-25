---
'@astl/astrolabe': minor
'@astl/engine': minor
---

Open answers for whoever grades them, a person or a language model that a host asks: `@astl/astrolabe/brief`
(`@astl/engine/brief`). Astrolabe itself calls no model.

- `openBrief(view, key, answers, slot)` gives an open answer as JSON together with its question, the page before it, the
  model answer, the criteria with their points and the grader's note. Every text has the signs of formatted answers, its
  formulas in LaTeX, those of the question too. A drawing is the list of its texts and formulas in the order they are
  read, then its axes, graphs, shapes and lines; `brief.drawing` holds what `drawingSvg` needs for its picture.
- `OPEN_REPLY_SCHEMA` is the JSON Schema of a reply: for each criterion a sentence, whether it is met, and points for a
  teacher; words for the student without points; how sure the model is, and what a person should look at.
- `readOpenReply(reply, brief)` lets through only a reply to that brief, and keeps points between 0 and what the
  criterion is worth. `replyJson(text)` is the JSON object in a model's text, its LaTeX mended, for a reply of any other
  shape.
- The guide "Grade open answers with a model" has an example of each, what to say in the prompt, and what to mind before
  a student's words leave your server.

A brief holds the model answer: like the key, it never goes to a student's browser.
