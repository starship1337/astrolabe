---
"@astl/astrolabe": minor
"@astl/core": minor
"@astl/engine": minor
"@astl/editor-tiptap": minor
"@astl/components": minor
"@astl/tokens": minor
---

`<astl-mark-words>` takes an optional `<astl-prompt>` before its passage, with inline formatting, shown above the hint as the prompt of every other block type. Passages without one are valid and look as before (the hint now sits in a legend, as everywhere). For type authors: a child of a rich block (`content: 'flow'`) declared with `place: 'lead'` comes first, before the content, and nowhere else (`PLACEMENT_INVALID`); the TipTap surface edits it as a node before the content. The notebook look sets it in the book face, as the other prompts.
